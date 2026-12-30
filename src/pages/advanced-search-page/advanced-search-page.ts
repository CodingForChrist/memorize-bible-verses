import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { createRef, ref, type Ref } from "lit/directives/ref.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import { VerseReferenceSchema } from "../../schemas/verse-reference-schema";
import { getStateFromURL } from "../../services/router";
import { scrollFullElementIntoViewAfterUpdate } from "../../services/scroll";

import "./search-form";
import "../verse-text-page-template";
import "../../components/bible-translation-drop-down-list";
import "../../components/bible-verse-fetch-result";

@customElement("advanced-search-page")
export class AdvancedSearchPage extends BasePage(LitElement) {
  static defaultPageTitle = "Advanced Search";

  static styles = css`
    bible-translation-drop-down-list {
      margin-bottom: 1.5rem;
    }
  `;

  #verseFetchResultReference: Ref<HTMLElement> = createRef();
  #shouldScrollVerseIntoView = false;
  #initialSearchQuery = "";
  #initialValidationError = "";

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @state()
  verseReference?: string;

  @state()
  isForwardButtonHighlighted: boolean = false;

  pageTitle = AdvancedSearchPage.defaultPageTitle;

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
      previousPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
    });
  }

  #handleFormSubmit(event: CustomEventInit<{ verseReference: string }>) {
    const verseReference = event.detail?.verseReference;

    if (
      typeof verseReference !== "string" ||
      verseReference.trim().toLowerCase() ===
        this.verseReference?.trim().toLowerCase()
    ) {
      return;
    }

    this.isForwardButtonHighlighted = false;
    this.verseReference = verseReference;
    this.#shouldScrollVerseIntoView = true;
  }

  async #handleBibleVerseUpdated() {
    this.isForwardButtonHighlighted = true;
    if (!this.#shouldScrollVerseIntoView) {
      return;
    }

    this.#shouldScrollVerseIntoView = false;
    await scrollFullElementIntoViewAfterUpdate(
      this,
      this.#verseFetchResultReference.value,
    );
  }

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #renderSearchForm() {
    if (!this.bibleId) {
      return;
    }

    return html`
      <search-form
        bible-id=${ifDefined(this.bibleId)}
        .initialValue=${this.#initialSearchQuery}
        .initialErrorMessage=${this.#initialValidationError}
        @submit=${this.#handleFormSubmit}
      ></search-form>
    `;
  }

  render() {
    return html`
      <verse-text-page-template
        ?highlight-forward-button=${this.isForwardButtonHighlighted}
        ?disable-forward-button=${!this.isForwardButtonHighlighted}
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Advanced Search</span>

        <p slot="page-description">
          Enter any book, chapter, and verse (or range) you want to memorize.
        </p>
        <p slot="page-description">When you're ready, go to Step 2.</p>

        <div slot="page-content">
          <bible-translation-drop-down-list></bible-translation-drop-down-list>

          ${this.#renderSearchForm()}

          <bible-verse-fetch-result
            ${ref(this.#verseFetchResultReference)}
            bible-id=${ifDefined(this.bibleId)}
            verse-reference=${ifDefined(this.verseReference)}
            @update-bible-verse=${this.#handleBibleVerseUpdated}
          ></bible-verse-fetch-result>
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">Step 2 &gt;</span>
      </verse-text-page-template>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    const rawVerse = getStateFromURL()?.verse?.trim() ?? "";
    this.#initialSearchQuery = rawVerse;
    if (!rawVerse) {
      return;
    }

    const results = VerseReferenceSchema.safeParse(rawVerse);
    if (results.success) {
      this.verseReference = rawVerse;
      this.#initialValidationError = "";
    } else {
      this.verseReference = undefined;
      this.#initialValidationError = results.error.issues[0].message;
    }
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has("bibleId") &&
      changedProperties.get("bibleId") !== undefined &&
      this.verseReference
    ) {
      this.isForwardButtonHighlighted = false;
    }

    if (!changedProperties.has("verseReference")) {
      return;
    }

    this.pageTitle = this.verseReference
      ? `${this.verseReference} - ${AdvancedSearchPage.defaultPageTitle}`
      : AdvancedSearchPage.defaultPageTitle;
  }
}
