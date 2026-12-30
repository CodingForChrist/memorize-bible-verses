import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";

import { isFavoriteVerse, toggleFavoriteVerse } from "../services/sessions";

@customElement("favorite-verse-button")
export class FavoriteVerseButton extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      padding: 0.3rem 0.8rem;
      border: 1px solid var(--color-light-gray);
      border-radius: 999px;
      background-color: transparent;
      color: var(--color-gray);
      font: inherit;
      font-size: 0.875rem;
      line-height: 1.4;
      white-space: nowrap;
      cursor: pointer;
      transition:
        color 150ms ease,
        background-color 150ms ease,
        border-color 150ms ease;
    }
    button.favorited {
      color: var(--color-primary-bright-pink);
      border-color: rgba(var(--color-primary-bright-pink-rgb), 0.45);
      background-color: rgba(var(--color-primary-bright-pink-rgb), 0.08);
    }
    @media (hover: hover) {
      button:hover {
        background-color: var(--color-primary-mint-cream-darker-one);
        color: var(--color-primary-bright-pink);
        border-color: rgba(var(--color-primary-bright-pink-rgb), 0.45);
      }
      button.favorited:hover {
        color: var(--color-primary-bright-pink-darker-one);
      }
    }
    button:focus-visible {
      outline: 0;
      box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.4);
    }
    button:active {
      transform: scale(0.95);
    }
    @keyframes heart-pop {
      0% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.22);
      }
      100% {
        transform: scale(1);
      }
    }
    button.pop svg {
      animation: heart-pop 240ms ease-out;
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        transition: none;
      }
      button.pop svg {
        animation: none;
      }
    }
    svg {
      display: block;
      width: 1.05rem;
      height: 1.05rem;
      flex-shrink: 0;
    }
  `;

  #animationFrameId?: number;

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({ attribute: "bible-abbreviation", reflect: true })
  bibleAbbreviation?: string;

  @state()
  isFavorite: boolean = false;

  @state()
  isAnimating: boolean = false;

  get #outlineHeartIcon() {
    // heart (outline) from https://heroicons.com/
    return html`
      <svg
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
          d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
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

  #syncFavoriteState() {
    if (!this.verseReference || !this.bibleAbbreviation) {
      this.isFavorite = false;
      return;
    }

    this.isFavorite = isFavoriteVerse(
      this.verseReference,
      this.bibleAbbreviation,
    );
  }

  #handleClick() {
    if (!this.verseReference || !this.bibleAbbreviation) {
      return;
    }

    const nextIsFavorite = toggleFavoriteVerse({
      reference: this.verseReference,
      bibleAbbreviation: this.bibleAbbreviation,
    });
    this.isFavorite = nextIsFavorite;
    this.isAnimating = false;
    if (this.#animationFrameId !== undefined) {
      cancelAnimationFrame(this.#animationFrameId);
    }
    this.#animationFrameId = requestAnimationFrame(() => {
      this.#animationFrameId = undefined;
      this.isAnimating = true;
    });

    this.dispatchEvent(
      new CustomEvent("favorite-change", {
        detail: {
          isFavorite: nextIsFavorite,
          reference: this.verseReference,
          bibleAbbreviation: this.bibleAbbreviation,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    if (!this.verseReference || !this.bibleAbbreviation) {
      return;
    }

    const label = this.isFavorite
      ? `Remove ${this.verseReference} (${this.bibleAbbreviation}) from favorites`
      : `Save ${this.verseReference} (${this.bibleAbbreviation}) to favorites`;

    return html`
      <button
        type="button"
        class=${classMap({
          favorited: this.isFavorite,
          pop: this.isAnimating,
        })}
        aria-pressed=${this.isFavorite ? "true" : "false"}
        aria-label=${label}
        @click=${this.#handleClick}
        @animationend=${() => {
          this.isAnimating = false;
        }}
      >
        ${this.isFavorite ? this.#solidHeartIcon : this.#outlineHeartIcon}
        <span>${this.isFavorite ? "Saved" : "Save"}</span>
      </button>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#syncFavoriteState();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.#animationFrameId === undefined) {
      return;
    }

    cancelAnimationFrame(this.#animationFrameId);
    this.#animationFrameId = undefined;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has("verseReference") ||
      changedProperties.has("bibleAbbreviation")
    ) {
      this.#syncFavoriteState();
    }
  }
}
