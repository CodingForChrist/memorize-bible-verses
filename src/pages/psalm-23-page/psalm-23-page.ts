import { LitElement, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";

import "../verse-text-page-template";
import "../../components/bible-translation-drop-down-list";
import "../../components/bible-verse-fetch-result";

@customElement("psalm-23-page")
export class Psalm23Page extends BasePage(LitElement) {
  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @state()
  isForwardButtonHighlighted: boolean = false;

  pageTitle = "Psalm 23";

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
      previousPage: PAGE_NAME.PSALM_23_PAGE,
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
        <span slot="page-heading">Psalm 23</span>

        <p slot="page-description">
          When you have Psalm 23 memorized go to Step 2.
        </p>

        <div slot="page-content">
          <bible-translation-drop-down-list></bible-translation-drop-down-list>

          <bible-verse-fetch-result
            verse-reference="Psalm 23:1-6"
            ?include-titles=${true}
            ?include-chapter-labels=${true}
            ?hide-link-for-read-full-chapter=${true}
            bible-id=${ifDefined(this.bibleId)}
            @update-bible-verse=${() => {
              this.isForwardButtonHighlighted = true;
            }}
          ></bible-verse-fetch-result>
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">Step 2 &gt;</span>
      </verse-text-page-template>
    `;
  }
}
