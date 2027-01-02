import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { Task, TaskStatus } from "@lit/task";

import { fetchBibleVerseOfTheDayWithCache } from "../../services/api";
import { getAllBibleTranslations } from "../../data/bible-translation-model";
import { parseDate, formatDate } from "./date-time-utility";
import { CUSTOM_EVENT } from "../../constants";
import { buttonStyles } from "../../components/shared-styles";

import "../../components/alert-message";
import "../../components/loading-spinner";
import "../../components/bible-verse-blockquote";
import "../../components/favorite-verse-button";
import "../../components/read-full-chapter";

import type { BibleVerse } from "../../schemas/bible-verse-schema";

@customElement("bible-verse-of-the-day-fetch-result")
export class BibleVerseOfTheDayFetchResult extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
      }
      bible-verse-blockquote,
      alert-message {
        margin-top: 3rem;
      }
      .verse-actions {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        flex-wrap: wrap;
        gap: 0.65rem;
        margin-top: 2.5rem;
        padding-top: 1.25rem;
        border-top: 1px solid var(--color-lighter-gray);
      }
      .stale-verse favorite-verse-button {
        visibility: hidden;
      }
      alert-message {
        margin-bottom: 2rem;
      }
      h2 {
        font-size: 1.5rem;
        font-weight: 400;
        text-align: center;
      }
      .loading-overlay-container {
        position: relative;
      }
      .stale-verse {
        opacity: 0.35;
        pointer-events: none;
      }
      .loading-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 2rem;
      }
      .loading-overlay loading-spinner {
        margin: 0;
        padding: 1rem 1.5rem;
        border-radius: 0.9rem;
        background-color: rgba(var(--color-primary-mint-cream-rgb), 0.94);
        backdrop-filter: blur(4px);
        border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.14);
        box-shadow: 0 6px 20px
          rgba(var(--color-primary-prussian-blue-rgb), 0.12);
        color: var(--color-primary-prussian-blue);
        opacity: 0;
        animation: overlay-fade-in 150ms ease-out 180ms forwards;
      }
      @keyframes overlay-fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .loading-overlay loading-spinner {
          opacity: 1;
          animation: none;
        }
      }
      .retry-button {
        display: block;
        margin-top: 0.75rem;
      }
    `,
  ];

  #lastLoadedVerse?: BibleVerse;

  #bibleVerseOfTheDayTask = new Task(this, {
    task: async ([bibleId, date], { signal }) => {
      if (!bibleId || !date) {
        return;
      }
      const dateISOStringWithTimezoneOffset = formatDate(
        parseDate(date, "YYYY-MM-DD"),
        "ISO8601",
      );
      const bibleVerse = await fetchBibleVerseOfTheDayWithCache({
        bibleId,
        date: dateISOStringWithTimezoneOffset,
      });
      if (signal.aborted || !this.isConnected) {
        return;
      }
      this.#lastLoadedVerse = bibleVerse;
      this.#sendEventForSelectedBibleVerse(bibleVerse);
      return bibleVerse;
    },
    args: () => [this.bibleId, this.date],
  });

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ reflect: true })
  date?: string;

  #renderLoading() {
    if (!this.#lastLoadedVerse) {
      return html`<loading-spinner
        label="Loading the verse of the day…"
      ></loading-spinner>`;
    }

    return html`
      <div class="loading-overlay-container">
        <div class="stale-verse" aria-hidden="true" inert>
          ${this.#renderVerse(this.#lastLoadedVerse)}
        </div>
        <div class="loading-overlay">
          <loading-spinner
            label="Loading the verse of the day…"
          ></loading-spinner>
        </div>
      </div>
    `;
  }

  #renderVerse(bibleVerse?: BibleVerse) {
    if (!bibleVerse || !this.bibleId) {
      return;
    }

    const {
      content,
      reference,
      verseCount,
      bibleId,
      citationLink,
      citationText,
    } = bibleVerse;
    const bibleAbbreviation = getAllBibleTranslations().find(
      (entry) => entry.id === bibleId,
    )?.abbreviation;

    return html`
      <h2>${reference}</h2>
      <bible-verse-blockquote
        .content=${content}
        ?display-verse-numbers=${verseCount > 1}
        bible-id=${bibleId}
        citation-text=${citationText}
        citation-link=${ifDefined(citationLink)}
      >
        <div class="verse-actions">
          <read-full-chapter .bibleVerse=${bibleVerse}></read-full-chapter>
          ${
            bibleAbbreviation
              ? html`<favorite-verse-button
                  verse-reference=${reference}
                  bible-abbreviation=${bibleAbbreviation}
                ></favorite-verse-button>`
              : undefined
          }
        </div>
      </bible-verse-blockquote>
    `;
  }

  #sendEventForSelectedBibleVerse(bibleVerse: BibleVerse) {
    const eventUpdateSelectedBible = new CustomEvent<{
      bibleVerse: BibleVerse;
    }>(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
      detail: { bibleVerse },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(eventUpdateSelectedBible);
  }

  render() {
    if (!this.bibleId || !this.date) {
      this.#lastLoadedVerse = undefined;
      return;
    }

    return this.#bibleVerseOfTheDayTask.render({
      pending: () => this.#renderLoading(),
      complete: (bibleVerse) => this.#renderVerse(bibleVerse),
      error: (error) => {
        const errorMessage =
          error instanceof Error ? error.message : "Internal Server Error";
        return html`
          <alert-message type="danger">
            <p><strong>Failed to load verse of the day</strong></p>
            <p>${errorMessage}</p>
            <button
              type="button"
              class="secondary retry-button"
              @click=${() => this.#bibleVerseOfTheDayTask.run()}
            >
              Try again
            </button>
          </alert-message>
        `;
      },
    });
  }

  updated() {
    if (this.#bibleVerseOfTheDayTask.status === TaskStatus.PENDING) {
      this.setAttribute("aria-busy", "true");
      return;
    }
    this.removeAttribute("aria-busy");
  }
}
