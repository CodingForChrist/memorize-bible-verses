import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import {
  clearMemorizedVersesFromLocalStorage,
  getActiveSessionDisplayName,
  getMemorizedVersesFromLocalStorage,
  type MemorizedVerse,
} from "../../services/sessions";
import {
  getTotalMemorizedPoints,
  getVerseCountForReference,
} from "../../services/memorized-verses-points";
import { chevronRightIcon, starIcon } from "../../components/icons";
import {
  buttonStyles,
  visuallyHiddenStyles,
} from "../../components/shared-styles";

import "../../components/modal-dialog";
import "../../components/storage-warning-banner";
import "./profile-switcher";

@customElement("memorized-verses-progress")
export class MemorizedVersesProgress extends LitElement {
  static styles = [
    buttonStyles,
    visuallyHiddenStyles,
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
        padding: 0.45rem 1.1rem;
        border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.16);
        border-radius: 999px;
        background-color: var(--color-primary-sunglow);
        color: var(--color-primary-prussian-blue);
        font-family: inherit;
        font-weight: 700;
        font-size: 1rem;
        cursor: pointer;
        box-shadow: 0 2px 6px rgba(var(--color-primary-prussian-blue-rgb), 0.12);
        transition:
          transform 120ms ease,
          filter 120ms ease,
          box-shadow 120ms ease;
      }
      @media (hover: hover) {
        .points-badge:hover {
          filter: brightness(0.96);
          box-shadow: 0 3px 8px
            rgba(var(--color-primary-prussian-blue-rgb), 0.18);
        }
        .points-badge:hover .badge-chevron {
          transform: translateX(2px);
        }
      }
      .points-badge:active {
        transform: translateY(1px);
      }
      .points-badge:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem
          rgba(var(--color-primary-sunglow-darker-two-rgb), 0.6);
      }
      .points-badge svg {
        width: 1.15rem;
        height: 1.15rem;
        flex-shrink: 0;
      }
      .points-badge .badge-chevron {
        display: inline-flex;
        opacity: 0.7;
        transition: transform 150ms ease;
      }
      .points-badge .badge-chevron svg {
        width: 0.95rem;
        height: 0.95rem;
      }
      @media (prefers-reduced-motion: reduce) {
        .points-badge,
        .points-badge .badge-chevron {
          transition: none;
        }
      }
      .modal-body-content {
        text-align: left;
      }
      .points-hint {
        margin: 0.5rem 0 0;
        font-size: 0.9rem;
        color: var(--color-gray);
        text-align: center;
      }
      .profile-section {
        padding-bottom: 0.75rem;
        margin-bottom: 0.75rem;
        border-bottom: 1px solid var(--color-lighter-gray);
        text-align: center;
      }
      .profile-section profile-switcher {
        margin-bottom: 0;
      }
      modal-dialog {
        text-align: left;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        padding: 0.15rem 0;
        border-bottom: 1px solid var(--color-lighter-gray);
      }
      li:last-child {
        border-bottom: none;
      }
      .verse-button {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.5rem 0.4rem;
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
        .verse-button:hover .item-meta svg {
          color: var(--color-primary-bright-pink-darker-one);
        }
        .verse-button:hover .item-meta svg {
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
      .item-meta svg {
        width: 1rem;
        height: 1rem;
        flex-shrink: 0;
        color: var(--color-gray);
        transition:
          transform 150ms ease,
          color 150ms ease;
      }
      @media (prefers-reduced-motion: reduce) {
        .item-meta svg {
          transition: none;
        }
      }
      .item-meta {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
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
      @media (hover: hover) {
        .reset-button:hover {
          background-color: var(--status-danger-background-color);
        }
      }
      .reset-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      }
      .reset-section button.primary,
      .reset-section button.secondary {
        font-size: 0.875rem;
        padding: 0.2rem 0.75rem;
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
    `,
  ];

  @state()
  memorizedVerses: MemorizedVerse[] = getMemorizedVersesFromLocalStorage();

  @state()
  profileDisplayName?: string = getActiveSessionDisplayName();

  @state()
  isConfirmingReset: boolean = false;

  @state()
  isModalOpen: boolean = false;

  #handleVerseClick(verse: MemorizedVerse) {
    this.isModalOpen = false;
    this.isConfirmingReset = false;
    this.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.NAVIGATE_TO_PAGE, {
        detail: {
          pageNavigation: {
            nextPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
            verse: verse.reference,
            translation: verse.bibleAbbreviation,
          },
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #handleRequestReset() {
    this.isConfirmingReset = true;
  }

  #handleCancelReset() {
    this.isConfirmingReset = false;
  }

  #handleOpenModal() {
    this.isModalOpen = true;
  }

  #handleCloseModal() {
    this.isModalOpen = false;
    this.isConfirmingReset = false;
  }

  #handleSessionChange() {
    this.memorizedVerses = getMemorizedVersesFromLocalStorage();
    this.profileDisplayName = getActiveSessionDisplayName();
    this.isConfirmingReset = false;
  }

  #handleConfirmReset() {
    clearMemorizedVersesFromLocalStorage();
    this.memorizedVerses = [];
    this.isConfirmingReset = false;
    this.isModalOpen = false;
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

    const resetPrompt = this.profileDisplayName
      ? `Reset ${this.profileDisplayName}'s points?`
      : "Reset all points?";

    return html`
      <span>${resetPrompt}</span>
      <button type="button" class="primary" @click=${this.#handleConfirmReset}>
        Yes, reset
      </button>
      <button type="button" class="secondary" @click=${this.#handleCancelReset}>
        Cancel
      </button>
    `;
  }

  #renderModalContent(totalPoints: number) {
    if (!this.isModalOpen) {
      return;
    }

    const headingPointsLabel = `${totalPoints} ${totalPoints === 1 ? "pt" : "pts"}`;

    return html`
      <span slot="heading">Memorized Verses (${headingPointsLabel})</span>
      <div slot="body" class="modal-body-content">
        <storage-warning-banner></storage-warning-banner>
        <div class="profile-section">
          <profile-switcher
            @update-session=${this.#handleSessionChange}
          ></profile-switcher>
        </div>
        ${when(
          totalPoints > 0,
          () => html`
            <ul>
              ${this.memorizedVerses.map((verse) => {
                const { reference, bibleAbbreviation } = verse;
                const versePoints = getVerseCountForReference(reference);
                const pointsLabel = `${versePoints} ${versePoints === 1 ? "pt" : "pts"}`;
                return html`
                  <li>
                    <button
                      type="button"
                      class="verse-button"
                      @click=${() => this.#handleVerseClick(verse)}
                    >
                      <span class="verse-reference">${reference}</span>
                      <span class="item-meta">
                        <span class="points-pill">${pointsLabel}</span>
                        <span class="translation-pill"
                          >${bibleAbbreviation}</span
                        >
                        ${chevronRightIcon}
                      </span>
                    </button>
                  </li>
                `;
              })}
            </ul>
            <div class="reset-section">${this.#renderResetControls()}</div>
          `,
          () => html`
            <p class="points-hint">
              Get 100% on a verse to earn your first point!
            </p>
          `,
        )}
      </div>
    `;
  }

  render() {
    const count = getTotalMemorizedPoints(this.memorizedVerses);
    const pointsLabel = `${count} ${count === 1 ? "point" : "points"}`;
    const badgeLabel = this.profileDisplayName
      ? `${this.profileDisplayName} • ${pointsLabel}`
      : pointsLabel;

    return html`
      <span class="sr-only" role="status">${badgeLabel}</span>
      <button
        type="button"
        class="points-badge"
        aria-haspopup="dialog"
        @click=${this.#handleOpenModal}
      >
        ${starIcon}
        <span>${badgeLabel}</span>
        <span class="badge-chevron">${chevronRightIcon}</span>
      </button>
      <modal-dialog ?open=${this.isModalOpen} @close=${this.#handleCloseModal}>
        ${this.#renderModalContent(count)}
      </modal-dialog>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.memorizedVerses = getMemorizedVersesFromLocalStorage();
    this.profileDisplayName = getActiveSessionDisplayName();
    this.isConfirmingReset = false;
    this.isModalOpen = false;
  }
}
