import { LitElement, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { when } from "lit/directives/when.js";

import {
  formControlStyles,
  visuallyHiddenStyles,
} from "../../../components/shared-styles";
import {
  getFavoriteVerseKey,
  type FavoriteVerse,
} from "../../../services/sessions";
import {
  filterFavorites,
  getUniqueTranslations,
  isFavoriteMemorized,
  isFavoriteStatusFilter,
  type FavoriteStatusFilter,
} from "../favorite-verses-helpers";
import { favoriteVersesPickerStyles } from "./favorite-verses-picker-styles";
import {
  renderFavoriteControls,
  renderFavoriteVerseRow,
  renderSelectedBar,
} from "./favorite-verses-picker.templates";

/*
 * Progressive disclosure thresholds based on total saved favorites:
 * - 1–2:   Plain list only.
 * - 3+:    Shows "Pick random" when at least 2 matching favorites exist.
 * - 7+:    Collapses into a selected-verse bar with "Change verse" after a verse
 *          is selected (and shows "Hide list" while expanded).
 * - 11+:   Shows search and saved dates. The translation dropdown appears only
 *          with 2+ translations, and the status dropdown only when at least 1
 *          favorite is memorized.
 */
const SEARCH_AND_FILTERS_THRESHOLD = 10;
const COLLAPSE_THRESHOLD = 6;
const RANDOM_BUTTON_THRESHOLD = 3;

@customElement("favorite-verses-picker")
export class FavoriteVersesPicker extends LitElement {
  static styles = [
    formControlStyles,
    visuallyHiddenStyles,
    favoriteVersesPickerStyles,
  ];

  #hasAutoCollapsed: boolean = false;

  #translations: string[] = [];

  #hasAnyMemorized: boolean = false;

  #filteredFavorites: FavoriteVerse[] = [];

  @property({ attribute: false })
  favorites: FavoriteVerse[] = [];

  @property({ attribute: false })
  selectedVerse?: FavoriteVerse;

  @property({ type: Boolean, attribute: "selected-removed" })
  isSelectedRemoved: boolean = false;

  @property({ attribute: false })
  memorizedVerseKeys = new Set<string>();

  @state()
  searchQuery: string = "";

  @state()
  translationFilter: string = "";

  @state()
  statusFilter: FavoriteStatusFilter = "all";

  @state()
  isExpanded: boolean = true;

  #dispatchSelect(verse: FavoriteVerse) {
    if (this.favorites.length > COLLAPSE_THRESHOLD) {
      this.isExpanded = false;
    }

    this.dispatchEvent(
      new CustomEvent<{ verse: FavoriteVerse }>("select-favorite", {
        detail: { verse },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #handleSearchInput(event: Event) {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    this.searchQuery = event.target.value;
  }

  async #handleClearSearch() {
    this.searchQuery = "";
    await this.updateComplete;
    const searchInput =
      this.shadowRoot?.querySelector<HTMLInputElement>("#favorite-search");
    searchInput?.focus();
  }

  #handleTranslationFilterChange(event: Event) {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    this.translationFilter = event.target.value;
  }

  #handleStatusFilterChange(event: Event) {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    const { value } = event.target;
    if (!isFavoriteStatusFilter(value)) {
      return;
    }
    this.statusFilter = value;
  }

  #handleClearFilters() {
    this.searchQuery = "";
    this.translationFilter = "";
    this.statusFilter = "all";
  }

  async #handleToggleExpanded() {
    const shouldExpand = !this.isExpanded;
    this.isExpanded = shouldExpand;
    await this.updateComplete;

    if (shouldExpand) {
      const selectedRow = this.shadowRoot?.querySelector<HTMLElement>(
        "li.verse-row.selected",
      );
      if (selectedRow && typeof selectedRow.scrollIntoView === "function") {
        selectedRow.scrollIntoView({ block: "nearest" });
      }
      const hideButton = this.shadowRoot?.querySelector<HTMLButtonElement>(
        'button[aria-expanded="true"]',
      );
      hideButton?.focus();
      return;
    }

    const changeButton = this.shadowRoot?.querySelector<HTMLButtonElement>(
      'button[aria-expanded="false"]',
    );
    changeButton?.focus();
  }

  #handlePickRandom(candidates: FavoriteVerse[]) {
    if (candidates.length === 0) {
      return;
    }

    const selectedKey = this.selectedVerse
      ? getFavoriteVerseKey(this.selectedVerse)
      : "";
    const pool =
      candidates.length > 1
        ? candidates.filter(
            (entry) => getFavoriteVerseKey(entry) !== selectedKey,
          )
        : candidates;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    if (choice) {
      this.#dispatchSelect(choice);
    }
  }

  #getCountPillLabel(totalCount: number, filteredCount: number) {
    const hasFilters = Boolean(
      this.searchQuery.trim() ||
      this.translationFilter ||
      this.statusFilter !== "all",
    );
    return hasFilters && totalCount > SEARCH_AND_FILTERS_THRESHOLD
      ? `${filteredCount} of ${totalCount} saved`
      : `${totalCount} saved`;
  }

  #resetHiddenFilters() {
    if (this.favorites.length <= SEARCH_AND_FILTERS_THRESHOLD) {
      this.searchQuery = "";
      this.translationFilter = "";
      this.statusFilter = "all";
      return;
    }

    if (
      this.translationFilter &&
      (this.#translations.length <= 1 ||
        !this.#translations.includes(this.translationFilter))
    ) {
      this.translationFilter = "";
    }

    if (this.statusFilter !== "all" && !this.#hasAnyMemorized) {
      this.statusFilter = "all";
    }
  }

  #updateDerivedFavoritesState(changedProperties: PropertyValues<this>) {
    const didFavoritesOrMemorizedChange =
      changedProperties.has("favorites") ||
      changedProperties.has("memorizedVerseKeys");

    if (didFavoritesOrMemorizedChange) {
      this.#translations = getUniqueTranslations(this.favorites);
      this.#hasAnyMemorized = this.favorites.some((verse) =>
        isFavoriteMemorized(verse, this.memorizedVerseKeys),
      );
      this.#resetHiddenFilters();
    }

    const didFilterInputsChange =
      didFavoritesOrMemorizedChange ||
      changedProperties.has("searchQuery") ||
      changedProperties.has("translationFilter") ||
      changedProperties.has("statusFilter");

    if (!didFilterInputsChange) {
      return;
    }

    const shouldShowControls =
      this.favorites.length > SEARCH_AND_FILTERS_THRESHOLD;
    this.#filteredFavorites = shouldShowControls
      ? filterFavorites(this.favorites, {
          searchQuery: this.searchQuery,
          translationFilter: this.translationFilter,
          statusFilter: this.statusFilter,
          memorizedVerseKeys: this.memorizedVerseKeys,
        })
      : this.favorites;
  }

  #renderPickerBody({
    totalCount,
    shouldShowControls,
    shouldShowCollapsedBar,
    filteredFavorites,
    selectedKey,
  }: {
    totalCount: number;
    shouldShowControls: boolean;
    shouldShowCollapsedBar: boolean;
    filteredFavorites: FavoriteVerse[];
    selectedKey: string;
  }) {
    const { selectedVerse } = this;
    if (shouldShowCollapsedBar && selectedVerse) {
      return renderSelectedBar({
        selectedVerse,
        isSelectedRemoved: this.isSelectedRemoved,
        memorizedVerseKeys: this.memorizedVerseKeys,
        onChangeClick: () => {
          void this.#handleToggleExpanded();
        },
      });
    }

    if (totalCount === 0) {
      return "";
    }

    return html`
      <div class="picker-panel">
        ${when(shouldShowControls, () =>
          renderFavoriteControls({
            searchQuery: this.searchQuery,
            translationFilter: this.translationFilter,
            statusFilter: this.statusFilter,
            translations: this.#translations,
            hasAnyMemorized: this.#hasAnyMemorized,
            onSearchInput: (event) => this.#handleSearchInput(event),
            onClearSearch: () => {
              void this.#handleClearSearch();
            },
            onTranslationChange: (event) =>
              this.#handleTranslationFilterChange(event),
            onStatusChange: (event) => this.#handleStatusFilterChange(event),
          }),
        )}
        ${when(
          filteredFavorites.length > 0,
          () => html`
            <div class="verse-list-scroll">
              <ul class="verse-list" aria-label="Favorite verses">
                ${repeat(
                  filteredFavorites,
                  (verse) => getFavoriteVerseKey(verse),
                  (verse) =>
                    renderFavoriteVerseRow({
                      verse,
                      isSelected: Boolean(
                        selectedVerse &&
                        getFavoriteVerseKey(verse) === selectedKey,
                      ),
                      shouldShowSavedDate: shouldShowControls,
                      memorizedVerseKeys: this.memorizedVerseKeys,
                      onSelect: () => this.#dispatchSelect(verse),
                    }),
                )}
              </ul>
            </div>
          `,
          () => html`
            <div class="empty-filter-state" role="status">
              <p>No saved verses match your filters.</p>
              <button
                type="button"
                class="action-pill"
                @click=${this.#handleClearFilters}
              >
                Clear filters
              </button>
            </div>
          `,
        )}
      </div>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    this.#updateDerivedFavoritesState(changedProperties);

    if (
      this.#hasAutoCollapsed ||
      !this.selectedVerse ||
      this.favorites.length <= COLLAPSE_THRESHOLD
    ) {
      return;
    }

    this.isExpanded = false;
    this.#hasAutoCollapsed = true;
  }

  render() {
    const totalCount = this.favorites.length;
    const shouldShowControls = totalCount > SEARCH_AND_FILTERS_THRESHOLD;
    const filteredFavorites = this.#filteredFavorites;
    const { selectedVerse } = this;
    const isCollapsible =
      Boolean(selectedVerse) && totalCount > COLLAPSE_THRESHOLD;
    const shouldShowCollapsedBar = isCollapsible && !this.isExpanded;
    const selectedKey = selectedVerse ? getFavoriteVerseKey(selectedVerse) : "";
    // When collapsed, the filter bar is hidden — pick from all saved favorites so it matches user expectation
    const randomPool = shouldShowCollapsedBar
      ? this.favorites
      : filteredFavorites;
    const shouldShowRandomButton =
      totalCount >= RANDOM_BUTTON_THRESHOLD && randomPool.length > 1;

    return html`
      <div class="header-row">
        <div class="title-group">
          <h2 class="picker-heading">Saved verses</h2>
          <span class="count-pill" role="status">
            ${this.#getCountPillLabel(totalCount, filteredFavorites.length)}
          </span>
        </div>
        <div class="header-actions">
          ${when(
            shouldShowRandomButton,
            () => html`
              <button
                type="button"
                class="action-pill"
                @click=${() => this.#handlePickRandom(randomPool)}
              >
                Pick random
              </button>
            `,
          )}
          ${when(
            isCollapsible && this.isExpanded,
            () => html`
              <button
                type="button"
                class="action-pill"
                aria-expanded="true"
                @click=${() => {
                  void this.#handleToggleExpanded();
                }}
              >
                Hide list
              </button>
            `,
          )}
        </div>
      </div>

      ${this.#renderPickerBody({
        totalCount,
        shouldShowControls,
        shouldShowCollapsedBar,
        filteredFavorites,
        selectedKey,
      })}
    `;
  }
}
