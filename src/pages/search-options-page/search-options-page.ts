import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";
import { logLocalStorageSupport } from "../../services/local-storage";

import "./memorized-verses-progress";

@customElement("search-options-page")
export class SearchOptionsPage extends BasePage(LitElement) {
  static styles = [
    buttonStyles,
    css`
      :host {
        margin: 1rem auto;
        text-align: center;
        display: block;
        padding: 0 0.5rem;
      }
      h1 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: 2rem;
        font-weight: 400;
        margin: 2rem 0 1rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          font-size: 2.5rem;
          margin: 2rem 0;
        }
      }
      p {
        margin: 0 1rem 1rem;
        text-wrap: balance;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin: 0 2.5rem 1rem;
        }
      }
      .buttons-container {
        display: flex;
        flex-direction: column;
        gap: clamp(0.75rem, 2vh, 1.25rem);
        gap: clamp(0.75rem, 2dvh, 1.25rem);
        margin-top: 2rem;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin-left: 1rem;
          margin-right: 1rem;
        }
      }
      memorized-verses-progress {
        @media (min-width: ${breakpointsREM.small}rem) {
          margin-left: 1rem;
          margin-right: 1rem;
        }
      }
      .buttons-container button {
        --base-padding: 1rem 1.25rem;
        display: block;
        font-size: 1.5rem;
        font-family: var(--font-heading);
        letter-spacing: 0.04em;
        text-shadow: 0 1px 2px rgba(var(--color-primary-prussian-blue-rgb), 0.3);
        width: 100%;
      }
      .button-color-blue-green {
        --primary-background-color: var(
          --color-secondary-blue-green-darker-one
        );
        --primary-box-shadow-color-rgb: var(--color-secondary-blue-green-rgb);
        --primary-background-color-hover: var(
          --color-secondary-blue-green-darker-two
        );
        --primary-border-color-hover: var(
          --color-secondary-blue-green-darker-two
        );
      }
      .button-color-bright-pink {
        --primary-background-color: var(--color-primary-bright-pink);
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        --primary-background-color-hover: var(
          --color-primary-bright-pink-darker-one
        );
        --primary-border-color-hover: var(
          --color-primary-bright-pink-darker-two
        );
      }
      .button-color-soft-copper {
        --primary-background-color: var(--color-secondary-soft-copper);
        --primary-box-shadow-color-rgb: var(--color-secondary-soft-copper-rgb);
        --primary-background-color-hover: var(
          --color-secondary-soft-copper-darker-one
        );
        --primary-border-color-hover: var(
          --color-secondary-soft-copper-darker-two
        );
      }
      .button-color-jade {
        --primary-background-color: var(--color-secondary-jade-darker-one);
        --primary-box-shadow-color-rgb: var(--color-secondary-jade-rgb);
        --primary-background-color-hover: var(
          --color-secondary-jade-darker-two
        );
        --primary-border-color-hover: var(--color-secondary-jade-darker-two);
      }
      .button-color-cerulean {
        --primary-background-color: var(--color-secondary-cerulean);
        --primary-box-shadow-color-rgb: var(--color-secondary-cerulean-rgb);
        --primary-background-color-hover: var(
          --color-secondary-cerulean-darker-one
        );
        --primary-border-color-hover: var(
          --color-secondary-cerulean-darker-two
        );
      }
      .button-color-muted-lavender {
        --primary-background-color: var(--color-secondary-muted-lavender);
        --primary-box-shadow-color-rgb: var(
          --color-secondary-muted-lavender-rgb
        );
        --primary-background-color-hover: var(
          --color-secondary-muted-lavender-darker-one
        );
        --primary-border-color-hover: var(
          --color-secondary-muted-lavender-darker-two
        );
      }
    `,
  ];

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  pageTitle = "Search Options";

  render() {
    const {
      VERSE_OF_THE_DAY_PAGE,
      SHARE_THE_GOSPEL_PAGE,
      PSALM_23_PAGE,
      VERSES_FOR_AWANA_PAGE,
      ADVANCED_SEARCH_PAGE,
      FAVORITE_VERSES_PAGE,
    } = PAGE_NAME;

    return html`
      <h1>Search</h1>

      <p>Ready to memorize? Pick a verse below!</p>

      <memorized-verses-progress></memorized-verses-progress>

      <nav class="buttons-container" aria-label="Search options">
        <button
          type="button"
          class="primary button-color-blue-green"
          @click=${() =>
            this.navigateToPage({
              nextPage: VERSE_OF_THE_DAY_PAGE,
            })}
        >
          Verse of the Day
        </button>

        <button
          type="button"
          class="primary button-color-bright-pink"
          @click=${() =>
            this.navigateToPage({
              nextPage: FAVORITE_VERSES_PAGE,
            })}
        >
          Favorite Verses
        </button>

        <button
          type="button"
          class="primary button-color-jade"
          @click=${() =>
            this.navigateToPage({
              nextPage: ADVANCED_SEARCH_PAGE,
            })}
        >
          Search Any Verse
        </button>

        <button
          type="button"
          class="primary button-color-muted-lavender"
          @click=${() =>
            this.navigateToPage({
              nextPage: SHARE_THE_GOSPEL_PAGE,
            })}
        >
          Share the Gospel
        </button>

        <button
          type="button"
          class="primary button-color-soft-copper"
          @click=${() =>
            this.navigateToPage({
              nextPage: PSALM_23_PAGE,
            })}
        >
          Psalm 23
        </button>

        <button
          type="button"
          class="primary button-color-cerulean"
          @click=${() =>
            this.navigateToPage({
              nextPage: VERSES_FOR_AWANA_PAGE,
            })}
        >
          Awana Club for Kids
        </button>
      </nav>
    `;
  }

  firstUpdated() {
    logLocalStorageSupport();
  }
}
