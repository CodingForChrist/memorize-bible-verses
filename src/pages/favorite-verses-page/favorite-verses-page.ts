import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { BasePage } from "../base-page-mixin";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import { getAllBibleTranslations } from "../../data/bible-translation-model";
import { getStateFromURL } from "../../services/router";
import {
  getActiveSessionDisplayName,
  getFavoriteVersesFromLocalStorage,
  type FavoriteVerse,
} from "../../services/sessions";
import { formControlStyles } from "../../components/shared-styles";

import "../verse-text-page-template";
import "../../components/bible-verse-fetch-result";

import type { BibleTranslation } from "../../schemas/bible-translation-schema";

function getFavoriteKey(verse: FavoriteVerse) {
  return `${verse.bibleAbbreviation.trim().toUpperCase()}::${verse.reference.trim().toLowerCase()}`;
}

@customElement("favorite-verses-page")
export class FavoriteVersesPage extends BasePage(LitElement) {
  static defaultPageTitle = "Favorite Verses";

  static styles = [
    formControlStyles,
    css`
      :host {
        display: block;
      }
      .select-label-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        margin-bottom: 0.35rem;
      }
      .count-pill {
        font-size: 0.75rem;
        font-weight: 700;
        line-height: 1.2;
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.14);
        background-color: var(--color-primary-sunglow);
        color: var(--color-primary-prussian-blue);
        white-space: nowrap;
      }
      .removed-note {
        margin: 0.5rem 0 0;
        font-size: 0.875rem;
        color: var(--color-gray);
      }
      .empty-state {
        margin: 2rem 0;
        text-align: center;
        color: var(--color-gray);
        text-wrap: balance;
      }
    `,
  ];

  @state()
  favoriteVerses: FavoriteVerse[] = [];

  @state()
  profileDisplayName?: string;

  @state()
  selectedVerse?: FavoriteVerse;

  @state()
  selectedBibleId?: string;

  @state()
  isForwardButtonHighlighted: boolean = false;

  @state()
  highlightForwardButtonTrigger: number = 0;

  pageTitle = FavoriteVersesPage.defaultPageTitle;

  #syncFromStorage() {
    const favorites = getFavoriteVersesFromLocalStorage();
    const newestFirst: FavoriteVerse[] = [];
    for (let index = favorites.length - 1; index >= 0; index -= 1) {
      newestFirst.push(favorites[index]);
    }
    this.favoriteVerses = newestFirst;
    this.profileDisplayName = getActiveSessionDisplayName();
  }

  #dispatchTranslationUpdate(bibleTranslation: BibleTranslation) {
    this.dispatchEvent(
      new CustomEvent<{ bibleTranslation: BibleTranslation }>(
        CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION,
        {
          detail: { bibleTranslation },
          bubbles: true,
          composed: true,
        },
      ),
    );
  }

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
      previousPage: PAGE_NAME.FAVORITE_VERSES_PAGE,
    });
  }

  #selectFavorite(verse: FavoriteVerse) {
    const bibleTranslation = getAllBibleTranslations().find(
      (entry) =>
        entry.abbreviation.toUpperCase() ===
        verse.bibleAbbreviation.toUpperCase(),
    );

    this.selectedVerse = verse;
    this.selectedBibleId = bibleTranslation?.id;
    this.isForwardButtonHighlighted = false;

    if (bibleTranslation) {
      this.#dispatchTranslationUpdate(bibleTranslation);
    }
  }

  #selectFavoriteFromUrl() {
    const urlState = getStateFromURL();
    const verseFromUrl = urlState?.verse?.trim().toLowerCase();
    if (!verseFromUrl) {
      return;
    }

    const translationFromUrl = urlState?.translation?.trim().toUpperCase();
    const matchedFavorite = this.favoriteVerses.find(
      (entry) =>
        entry.reference.trim().toLowerCase() === verseFromUrl &&
        (!translationFromUrl ||
          entry.bibleAbbreviation.trim().toUpperCase() === translationFromUrl),
    );

    if (!matchedFavorite) {
      return;
    }

    this.#selectFavorite(matchedFavorite);
  }

  #handleSelectChange(event: Event) {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    const selectedKey = event.target.value;
    const verse = this.favoriteVerses.find(
      (entry) => getFavoriteKey(entry) === selectedKey,
    );
    if (!verse) {
      return;
    }

    this.#selectFavorite(verse);
  }

  #handleFavoriteChange() {
    // Keep the currently previewed verse visible so an accidental unfavorite is easy to undo
    this.#syncFromStorage();
  }

  #handleVerseLoaded() {
    this.isForwardButtonHighlighted = true;
    this.highlightForwardButtonTrigger += 1;
  }

  #getSelectValue() {
    if (!this.selectedVerse) {
      return "";
    }

    const selectedKey = getFavoriteKey(this.selectedVerse);
    const isSelectedInFavorites = this.favoriteVerses.some(
      (entry) => getFavoriteKey(entry) === selectedKey,
    );
    return isSelectedInFavorites ? selectedKey : "";
  }

  render() {
    const description = this.profileDisplayName
      ? `Pick a favorite for ${this.profileDisplayName}, then go to Step 2.`
      : "Pick a favorite to practice, then go to Step 2.";
    const selectValue = this.#getSelectValue();
    const isSelectedVerseRemoved = Boolean(!selectValue && this.selectedVerse);
    const placeholderLabel =
      this.favoriteVerses.length === 0
        ? "-- no saved verses --"
        : "-- select a verse --";

    return html`
      <verse-text-page-template
        ?highlight-forward-button=${this.isForwardButtonHighlighted}
        .highlightForwardButtonTrigger=${this.highlightForwardButtonTrigger}
        ?disable-forward-button=${!this.isForwardButtonHighlighted}
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Favorite Verses</span>

        <p slot="page-description">${description}</p>

        <div slot="page-content">
          ${when(
            Boolean(this.selectedVerse) || this.favoriteVerses.length > 0,
            () => html`
              <div class="select-label-row">
                <label for="select-favorite-verse"
                  >Favorite verse reference</label
                >
                <span class="count-pill" role="status">
                  ${this.favoriteVerses.length} saved
                </span>
              </div>
              <select
                id="select-favorite-verse"
                aria-label="Favorite Verse Selection"
                @change=${this.#handleSelectChange}
              >
                <option disabled value="" .selected=${!selectValue}>
                  ${placeholderLabel}
                </option>
                ${this.favoriteVerses.map((verse) => {
                  const key = getFavoriteKey(verse);
                  return html`
                    <option value=${key} .selected=${key === selectValue}>
                      ${verse.reference} (${verse.bibleAbbreviation})
                    </option>
                  `;
                })}
              </select>
              ${when(
                isSelectedVerseRemoved,
                () => html`
                  <p class="removed-note" role="status">
                    Removed from favorites — tap Save to undo.
                  </p>
                `,
              )}
            `,
            () => html`
              <p class="empty-state">
                No favorite verses yet. Tap the heart icon on any verse to save
                it here!
              </p>
            `,
          )}

          <bible-verse-fetch-result
            verse-reference=${this.selectedVerse?.reference ?? ""}
            bible-id=${this.selectedBibleId ?? ""}
            @update-bible-verse=${this.#handleVerseLoaded}
            @favorite-change=${this.#handleFavoriteChange}
          ></bible-verse-fetch-result>
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">Step 2 &gt;</span>
      </verse-text-page-template>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#syncFromStorage();
    this.#selectFavoriteFromUrl();
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("selectedVerse")) {
      return;
    }

    this.pageTitle = this.selectedVerse
      ? `${this.selectedVerse.reference} - ${FavoriteVersesPage.defaultPageTitle}`
      : FavoriteVersesPage.defaultPageTitle;
  }

  updated() {
    const select = this.shadowRoot?.querySelector<HTMLSelectElement>(
      "select#select-favorite-verse",
    );
    if (select) {
      select.value = this.#getSelectValue();
    }
  }
}
