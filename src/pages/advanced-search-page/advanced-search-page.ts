import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { createRef, ref, type Ref } from "lit/directives/ref.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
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
      verseReference === this.verseReference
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
          Power Users can enter specific verses. Simply type in the book,
          chapter number and verse number you wish to learn.
        </p>
        <p slot="page-description">
          When you have the verse memorized go to Step 2.
        </p>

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

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("verseReference")) {
      return;
    }

    this.pageTitle = this.verseReference
      ? `${this.verseReference} - ${AdvancedSearchPage.defaultPageTitle}`
      : AdvancedSearchPage.defaultPageTitle;
  }
}
