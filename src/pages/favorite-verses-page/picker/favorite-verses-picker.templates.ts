import { html } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { when } from "lit/directives/when.js";

import {
  checkCircleIcon,
  magnifyingGlassIcon,
  xMarkIcon,
} from "../../../components/icons";
import type { FavoriteVerse } from "../../../services/sessions";
import {
  formatSavedDate,
  isFavoriteMemorized,
  type FavoriteStatusFilter,
} from "../favorite-verses-helpers";

function renderMemorizedBadge() {
  return html`
    <span class="memorized-badge" title="Memorized">
      ${checkCircleIcon}
      <span class="sr-only">Memorized</span>
    </span>
  `;
}

type RenderControlsOptions = {
  searchQuery: string;
  translationFilter: string;
  statusFilter: FavoriteStatusFilter;
  translations: string[];
  hasAnyMemorized: boolean;
  onSearchInput: (event: Event) => void;
  onClearSearch: () => void;
  onTranslationChange: (event: Event) => void;
  onStatusChange: (event: Event) => void;
};

export function renderFavoriteControls(options: RenderControlsOptions) {
  const shouldShowFilterRow =
    options.translations.length > 1 || options.hasAnyMemorized;

  return html`
    <div class="controls">
      <div class="search-wrapper">
        <label for="favorite-search" class="sr-only"
          >Search favorite verses</label
        >
        <span class="search-icon">${magnifyingGlassIcon}</span>
        <input
          id="favorite-search"
          type="search"
          placeholder="Search by book, verse, or translation..."
          .value=${options.searchQuery}
          @input=${options.onSearchInput}
        />
        ${when(
          Boolean(options.searchQuery),
          () => html`
            <button
              type="button"
              class="clear-search"
              aria-label="Clear search"
              @click=${options.onClearSearch}
            >
              ${xMarkIcon}
            </button>
          `,
        )}
      </div>

      ${when(
        shouldShowFilterRow,
        () => html`
          <div class="filter-row">
            ${when(
              options.translations.length > 1,
              () => html`
                <label for="favorite-translation-filter" class="sr-only"
                  >Filter by translation</label
                >
                <select
                  id="favorite-translation-filter"
                  .value=${options.translationFilter}
                  @change=${options.onTranslationChange}
                >
                  <option value="">All translations</option>
                  ${options.translations.map(
                    (abbreviation) => html`
                      <option value=${abbreviation}>${abbreviation}</option>
                    `,
                  )}
                </select>
              `,
            )}
            ${when(
              options.hasAnyMemorized,
              () => html`
                <label for="favorite-status-filter" class="sr-only"
                  >Filter by memorization status</label
                >
                <select
                  id="favorite-status-filter"
                  .value=${options.statusFilter}
                  @change=${options.onStatusChange}
                >
                  <option value="all">All verses</option>
                  <option value="to-practice">To practice</option>
                  <option value="memorized">Memorized</option>
                </select>
              `,
            )}
          </div>
        `,
      )}
    </div>
  `;
}

type RenderSelectedBarOptions = {
  selectedVerse: FavoriteVerse;
  isSelectedRemoved: boolean;
  memorizedVerseKeys: Set<string>;
  onChangeClick: () => void;
};

export function renderSelectedBar(options: RenderSelectedBarOptions) {
  const isMemorized = isFavoriteMemorized(
    options.selectedVerse,
    options.memorizedVerseKeys,
  );

  return html`
    <div class="selected-bar">
      <div class="selected-summary">
        <span class="selected-reference"
          >${options.selectedVerse.reference}</span
        >
        <span class="translation-badge"
          >${options.selectedVerse.bibleAbbreviation}</span
        >
        ${when(isMemorized && !options.isSelectedRemoved, renderMemorizedBadge)}
      </div>
      <button
        type="button"
        class="action-pill"
        aria-expanded="false"
        @click=${options.onChangeClick}
      >
        Change verse
      </button>
    </div>
  `;
}

type RenderVerseRowOptions = {
  verse: FavoriteVerse;
  isSelected: boolean;
  shouldShowSavedDate: boolean;
  memorizedVerseKeys: Set<string>;
  onSelect: () => void;
};

export function renderFavoriteVerseRow(options: RenderVerseRowOptions) {
  const { verse } = options;
  const isMemorized = isFavoriteMemorized(verse, options.memorizedVerseKeys);
  const savedDate = options.shouldShowSavedDate
    ? formatSavedDate(verse.favoritedAt)
    : "";

  return html`
    <li class=${classMap({ "verse-row": true, selected: options.isSelected })}>
      <button
        type="button"
        class="verse-select-button"
        aria-pressed=${options.isSelected ? "true" : "false"}
        @click=${options.onSelect}
      >
        <span class="verse-main">
          <span class="verse-ref">${verse.reference}</span>
          <span class="translation-badge">${verse.bibleAbbreviation}</span>
          ${when(isMemorized, renderMemorizedBadge)}
        </span>
        ${when(
          Boolean(savedDate),
          () => html`<span class="saved-date">${savedDate}</span>`,
        )}
      </button>
    </li>
  `;
}
