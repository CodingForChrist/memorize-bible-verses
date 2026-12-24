import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import {
  clearMemorizedVersesFromLocalStorage,
  getMemorizedVersesFromLocalStorage,
  type MemorizedVerse,
} from "../services/local-storage";
import {
  getTotalMemorizedPoints,
  getVerseCountForReference,
} from "../services/memorized-verses-points";
import { buttonStyles } from "./shared-styles";

import "./collapsible-content";

@customElement("memorized-verses-progress")
export class MemorizedVersesProgress extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
        margin: 1.5rem 0;
        text-align: center;
      }
      .points-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.4rem 1rem;
        border-radius: 999px;
        background-color: var(--color-primary-sunglow);
        color: var(--color-primary-prussian-blue);
        font-weight: 700;
        font-size: 1rem;
        box-shadow: 0 2px 6px rgba(var(--color-primary-prussian-blue-rgb), 0.12);
      }
      .points-badge svg {
        width: 1.15rem;
        height: 1.15rem;
        flex-shrink: 0;
      }
      .points-hint {
        margin: 0.5rem 0 0;
        font-size: 0.9rem;
        color: var(--color-gray);
      }
      collapsible-content {
        margin-top: 1rem;
        text-align: left;
        background-color: var(--color-primary-mint-cream);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.5rem 0;
        border-bottom: 1px solid var(--color-lighter-gray);
      }
      li:last-child {
        border-bottom: none;
      }
      .item-meta {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
      }
      .points-pill {
        font-size: 0.75rem;
        padding: 0.15rem 0.5rem;
        border-radius: 999px;
        background-color: var(--color-primary-sunglow);
        color: var(--color-primary-prussian-blue);
        font-weight: 700;
        white-space: nowrap;
      }
      .translation-pill {
        font-size: 0.75rem;
        padding: 0.15rem 0.5rem;
        border-radius: 999px;
        background-color: var(--color-lighter-gray);
        color: var(--color-gray);
        white-space: nowrap;
      }
      .reset-section {
        margin-top: 1rem;
        padding-top: 0.75rem;
        border-top: 1px solid var(--color-light-gray);
        display: flex;
        align-items: center;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-size: 0.875rem;
      }
      .reset-button {
        background: none;
        border: none;
        padding: 0.25rem 0.5rem;
        font-size: 0.875rem;
        color: var(--status-danger-color);
        text-decoration: underline;
        border-radius: 0.25rem;
      }
      .reset-button:hover {
        background-color: var(--status-danger-background-color);
      }
      .reset-section button.secondary {
        font-size: 0.875rem;
        padding: 0.2rem 0.75rem;
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
    `,
  ];

  @state()
  memorizedVerses: MemorizedVerse[] = getMemorizedVersesFromLocalStorage();

  @state()
  isConfirmingReset: boolean = false;

  @state()
  isListExpanded: boolean = false;

  get #starIcon() {
    // star (solid) from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z"
          clip-rule="evenodd"
        />
      </svg>
    `;
  }

  #handleRequestReset() {
    this.isConfirmingReset = true;
  }

  #handleCancelReset() {
    this.isConfirmingReset = false;
  }

  #handleListToggle(event: CustomEvent<{ expanded: boolean }>) {
    this.isListExpanded = event.detail.expanded;
  }

  #handleConfirmReset() {
    clearMemorizedVersesFromLocalStorage();
    this.memorizedVerses = [];
    this.isConfirmingReset = false;
    this.isListExpanded = false;
  }

  #renderResetControls() {
    if (!this.isConfirmingReset) {
      return html`
        <button
          type="button"
          class="reset-button"
          @click=${this.#handleRequestReset}
        >
          Reset points
        </button>
      `;
    }

    return html`
      <span>Reset all points?</span>
      <button type="button" class="primary" @click=${this.#handleConfirmReset}>
        Yes, reset
      </button>
      <button type="button" class="secondary" @click=${this.#handleCancelReset}>
        Cancel
      </button>
    `;
  }

  #renderMemorizedList(totalPoints: number) {
    return html`
      <collapsible-content
        heading=${`Memorized Verses (${totalPoints})`}
        ?expanded=${this.isListExpanded}
        @expanded-change=${this.#handleListToggle}
      >
        ${when(
          this.isListExpanded,
          () => html`
            <ul>
              ${this.memorizedVerses.map(({ reference, bibleAbbreviation }) => {
                const versePoints = getVerseCountForReference(reference);
                const pointsLabel = `${versePoints} ${versePoints === 1 ? "pt" : "pts"}`;
                return html`
                  <li>
                    <span>${reference}</span>
                    <span class="item-meta">
                      <span class="points-pill">${pointsLabel}</span>
                      <span class="translation-pill">${bibleAbbreviation}</span>
                    </span>
                  </li>
                `;
              })}
            </ul>
            <div class="reset-section">${this.#renderResetControls()}</div>
          `,
        )}
      </collapsible-content>
    `;
  }

  render() {
    const count = getTotalMemorizedPoints(this.memorizedVerses);
    const label = `${count} ${count === 1 ? "point" : "points"}`;

    return html`
      <div class="points-badge" role="status">
        ${this.#starIcon}
        <span>${label}</span>
      </div>
      ${when(
        count > 0,
        () => this.#renderMemorizedList(count),
        () =>
          html`<p class="points-hint">
            Get 100% on a verse to earn your first point!
          </p>`,
      )}
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.memorizedVerses = getMemorizedVersesFromLocalStorage();
    this.isConfirmingReset = false;
    this.isListExpanded = false;
  }
}
