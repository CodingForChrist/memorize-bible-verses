import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import {
  getActiveSessionDisplayName,
  getFavoriteVersesFromLocalStorage,
  removeFavoriteVerse,
  type FavoriteVerse,
} from "../../services/sessions";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";

@customElement("favorite-verses-page")
export class FavoriteVersesPage extends BasePage(LitElement) {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
      }
      h1 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: 2rem;
        font-weight: 400;
        margin: 2rem 0 1rem;
        text-align: center;

        @media (min-width: ${breakpointsREM.large}rem) {
          font-size: 2.5rem;
          margin: 2rem 0;
        }
      }
      .page-description {
        margin: 0 1.5rem;
        text-align: center;
        text-wrap: balance;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin: 0 2.5rem;
        }
      }
      .page-description p {
        margin: 0 0 1rem;
        text-wrap: balance;
      }
      main {
        margin: 0;
        border-radius: 1.5rem;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin-left: 1rem;
          margin-right: 1rem;
        }
      }
      .page-content {
        background-color: var(--color-primary-mint-cream);
        border-radius: 1.5rem;
        color: var(--color-gray);
        text-align: left;
        min-height: 12rem;
        margin: 2rem 0;
        padding: 1.5rem 1rem;

        @media (min-width: ${breakpointsREM.small}rem) {
          padding: 1.5rem;
        }
      }
      .empty-state {
        margin: 2rem 0;
        text-align: center;
        color: var(--color-gray);
        text-wrap: balance;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        display: flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.15rem 0;
        border-bottom: 1px solid var(--color-lighter-gray);
      }
      li:last-child {
        border-bottom: none;
      }
      .verse-button {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.6rem 0.5rem;
        margin: 0;
        background: none;
        border: none;
        border-radius: 0.75rem;
        color: var(--color-primary-prussian-blue);
        text-align: left;
        cursor: pointer;
        font: inherit;
      }
      @media (hover: hover) {
        .verse-button:hover {
          background-color: var(--color-primary-mint-cream-darker-one);
        }
        .verse-button:hover .verse-reference,
        .verse-button:hover .chevron-icon {
          color: var(--color-primary-bright-pink-darker-one);
        }
        .verse-button:hover .chevron-icon {
          transform: translateX(3px);
        }
      }
      .verse-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.2rem var(--color-focus-ring);
      }
      .verse-reference {
        color: var(--color-primary-bright-pink);
        text-decoration: underline;
      }
      .item-meta {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        flex-shrink: 0;
      }
      .translation-pill {
        font-size: 0.75rem;
        padding: 0.15rem 0.5rem;
        border-radius: 999px;
        background-color: var(--color-lighter-gray);
        color: var(--color-gray);
        white-space: nowrap;
      }
      .chevron-icon {
        width: 1rem;
        height: 1rem;
        flex-shrink: 0;
        color: var(--color-gray);
        transition:
          transform 150ms ease,
          color 150ms ease;
      }
      .remove-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        padding: 0.35rem;
        flex-shrink: 0;
        border: none;
        border-radius: 999px;
        background: none;
        color: var(--color-primary-bright-pink);
        cursor: pointer;
      }
      @media (hover: hover) {
        .remove-button:hover {
          background-color: var(--color-primary-mint-cream-darker-one);
          color: var(--color-primary-bright-pink-darker-one);
        }
      }
      .remove-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem
          rgba(var(--color-primary-bright-pink-rgb), 0.4);
      }
      .remove-button svg {
        width: 1.25rem;
        height: 1.25rem;
      }
      .page-navigation {
        display: flex;
        justify-content: flex-start;
        align-items: center;
      }
      .page-navigation button {
        --base-padding: 0.55rem 1.4rem;
        min-width: 7.5rem;
      }
      @media (prefers-reduced-motion: reduce) {
        .chevron-icon {
          transition: none;
        }
      }
    `,
  ];

  @state()
  favoriteVerses: FavoriteVerse[] = [];

  @state()
  profileDisplayName?: string;

  pageTitle = "Favorite Verses";

  get #chevronRightIcon() {
    // chevron-right from https://heroicons.com/
    return html`
      <svg
        class="chevron-icon"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="m8.25 4.5 7.5 7.5-7.5 7.5"
        />
      </svg>
    `;
  }

  get #solidHeartIcon() {
    // heart (solid) from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z"
        />
      </svg>
    `;
  }

  #syncFromStorage() {
    const favorites = getFavoriteVersesFromLocalStorage();
    const newestFirst: FavoriteVerse[] = [];
    for (let index = favorites.length - 1; index >= 0; index -= 1) {
      newestFirst.push(favorites[index]);
    }
    this.favoriteVerses = newestFirst;
    this.profileDisplayName = getActiveSessionDisplayName();
  }

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #handleVerseClick(verse: FavoriteVerse) {
    this.navigateToPage({
      nextPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
      verse: verse.reference,
      translation: verse.bibleAbbreviation,
    });
  }

  #handleRemoveClick(verse: FavoriteVerse) {
    removeFavoriteVerse({
      reference: verse.reference,
      bibleAbbreviation: verse.bibleAbbreviation,
    });
    this.#syncFromStorage();
  }

  render() {
    const description = this.profileDisplayName
      ? `Saved favorite verses for ${this.profileDisplayName}.`
      : "Your saved favorite verses.";

    return html`
      <header>
        <h1>Favorite Verses</h1>
        <div class="page-description">
          <p>${description}</p>
        </div>
      </header>

      <main>
        <div class="page-content">
          ${when(
            this.favoriteVerses.length > 0,
            () => html`
              <ul>
                ${this.favoriteVerses.map(
                  (verse) => html`
                    <li>
                      <button
                        type="button"
                        class="verse-button"
                        @click=${() => this.#handleVerseClick(verse)}
                      >
                        <span class="verse-reference">${verse.reference}</span>
                        <span class="item-meta">
                          <span class="translation-pill"
                            >${verse.bibleAbbreviation}</span
                          >
                          ${this.#chevronRightIcon}
                        </span>
                      </button>
                      <button
                        type="button"
                        class="remove-button"
                        aria-label=${`Remove ${verse.reference} (${verse.bibleAbbreviation}) from favorites`}
                        @click=${() => this.#handleRemoveClick(verse)}
                      >
                        ${this.#solidHeartIcon}
                      </button>
                    </li>
                  `,
                )}
              </ul>
            `,
            () => html`
              <p class="empty-state">
                No favorite verses yet. Tap the heart icon on any verse to save
                it here!
              </p>
            `,
          )}
        </div>

        <nav aria-label="Step navigation" class="page-navigation">
          <button
            type="button"
            class="secondary"
            @click=${this.#handleBackButtonClick}
          >
            &lt; Back
          </button>
        </nav>
      </main>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#syncFromStorage();
  }
}
