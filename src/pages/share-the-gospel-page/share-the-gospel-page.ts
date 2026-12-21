import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";

import "./accordion-gospel-verses";
import "../verse-text-page-template";
import "../../components/bible-translation-drop-down-list";
import "../../components/bible-verse-fetch-result";

@customElement("share-the-gospel-page")
export class ShareTheGospelPage extends BasePage(LitElement) {
  static defaultPageTitle = "Verses for Sharing the Gospel";

  static styles = css`
    bible-translation-drop-down-list {
      margin-bottom: 1.5rem;
    }
  `;

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property()
  verseReference?: string;

  @state()
  isForwardButtonHighlighted: boolean = false;

  pageTitle = ShareTheGospelPage.defaultPageTitle;

  #handleVerseReferenceChange(
    event: CustomEventInit<{ verseReference: string }>,
  ) {
    const verseReference = event.detail?.verseReference;

    if (!verseReference || verseReference === this.verseReference) {
      return;
    }

    this.isForwardButtonHighlighted = false;
    this.verseReference = verseReference;
  }

  #handleBibleVerseUpdated() {
    this.isForwardButtonHighlighted = true;
  }

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
      previousPage: PAGE_NAME.SHARE_THE_GOSPEL_PAGE,
    });
  }

  render() {
    return html`
      <verse-text-page-template
        ?highlight-forward-button=${this.isForwardButtonHighlighted}
        ?disable-forward-button=${!this.isForwardButtonHighlighted}
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Share the Gospel</span>

        <p slot="page-description">
          Pick and practice a verse for sharing the gospel.
        </p>
        <p slot="page-description">
          When you have the verse memorized go to Step 2.
        </p>

        <div class="page-content" slot="page-content">
          <bible-translation-drop-down-list></bible-translation-drop-down-list>

          <accordion-gospel-verses
            ?hidden=${this.bibleId === undefined}
            @change=${this.#handleVerseReferenceChange}
          ></accordion-gospel-verses>

          <bible-verse-fetch-result
            verse-reference=${ifDefined(this.verseReference)}
            bible-id=${ifDefined(this.bibleId)}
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
      ? `${this.verseReference} - ${ShareTheGospelPage.defaultPageTitle}`
      : ShareTheGospelPage.defaultPageTitle;
  }
}
