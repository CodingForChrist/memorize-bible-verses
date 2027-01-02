import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { BasePage } from "../base-page-mixin";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import { getAllBibleTranslations } from "../../data/bible-translation-model";
import { getStateFromURL } from "../../services/router";
import {
  getActiveSessionDisplayName,
  getFavoriteVerseKey,
  getFavoriteVersesFromLocalStorage,
  getMemorizedVersesFromLocalStorage,
  type FavoriteVerse,
} from "../../services/sessions";
import {
  getTranslationScopedMemorizedKeySet,
  sortFavoritesNewestFirst,
} from "./favorite-verses-helpers";

import "../verse-text-page-template";
import "../../components/bible-verse-fetch-result";
import "./picker/favorite-verses-picker";

import type { BibleTranslation } from "../../schemas/bible-translation-schema";

@customElement("favorite-verses-page")
export class FavoriteVersesPage extends BasePage(LitElement) {
  static defaultPageTitle = "Favorite Verses";

  static styles = css`
    :host {
      display: block;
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
  `;

  @state()
  favoriteVerses: FavoriteVerse[] = [];

  @state()
  memorizedVerseKeys = new Set<string>();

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
    this.favoriteVerses = sortFavoritesNewestFirst(
      getFavoriteVersesFromLocalStorage(),
    );
    this.memorizedVerseKeys = getTranslationScopedMemorizedKeySet(
      getMemorizedVersesFromLocalStorage(),
    );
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

  #handleSelectFavorite(event: CustomEvent<{ verse: FavoriteVerse }>) {
    this.#selectFavorite(event.detail.verse);
  }

  #handleFavoriteChange() {
    // Keep the currently previewed verse visible so an accidental unfavorite is easy to undo
    this.#syncFromStorage();
  }

  #handleVerseLoaded() {
    this.isForwardButtonHighlighted = true;
    this.highlightForwardButtonTrigger += 1;
  }

  #isSelectedVerseRemoved() {
    if (!this.selectedVerse) {
      return false;
    }

    const selectedKey = getFavoriteVerseKey(this.selectedVerse);
    return this.favoriteVerses.every(
      (entry) => getFavoriteVerseKey(entry) !== selectedKey,
    );
  }

  render() {
    const description = this.profileDisplayName
      ? `Pick a favorite for ${this.profileDisplayName}, then go to Step 2.`
      : "Pick a favorite to practice, then go to Step 2.";
    const isSelectedVerseRemoved = this.#isSelectedVerseRemoved();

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
              <favorite-verses-picker
                .favorites=${this.favoriteVerses}
                .selectedVerse=${this.selectedVerse}
                ?selected-removed=${isSelectedVerseRemoved}
                .memorizedVerseKeys=${this.memorizedVerseKeys}
                @select-favorite=${this.#handleSelectFavorite}
              ></favorite-verses-picker>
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
}
