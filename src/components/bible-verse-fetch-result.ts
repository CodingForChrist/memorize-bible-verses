import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { Task, TaskStatus } from "@lit/task";

import { fetchBibleVerseWithCache } from "../services/api";
import { getAllBibleTranslations } from "../data/bible-translation-model";
import { CUSTOM_EVENT } from "../constants";
import { buttonStyles } from "./shared-styles";

import "./alert-message";
import "./loading-spinner";
import "./bible-verse-blockquote";
import "./favorite-verse-button";
import "./read-full-chapter";

import type { BibleVerse } from "../schemas/bible-verse-schema";

@customElement("bible-verse-fetch-result")
export class BibleVerseFetchResult extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
        scroll-margin-top: 1rem;
        scroll-margin-bottom: calc(4rem + env(safe-area-inset-bottom));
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

  #bibleVerseTask = new Task(this, {
    task: async ([bibleId, verseReference, includeTitles], { signal }) => {
      if (!bibleId || !verseReference) {
        return;
      }
      const bibleVerse = await fetchBibleVerseWithCache({
        bibleId,
        verseReference,
        includeTitles,
      });
      if (signal.aborted || !this.isConnected) {
        return;
      }
      this.#lastLoadedVerse = bibleVerse;
      this.#sendEventForSelectedBibleVerse(bibleVerse);
      return bibleVerse;
    },
    args: () => [this.bibleId, this.verseReference, this.includeTitles],
  });

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({
    type: Boolean,
    attribute: "include-titles",
    reflect: true,
  })
  includeTitles: boolean = false;

  @property({
    type: Boolean,
    attribute: "include-chapter-labels",
    reflect: true,
  })
  includeChapterLabels: boolean = false;

  @property({
    type: Boolean,
    attribute: "hide-link-for-read-full-chapter",
    reflect: true,
  })
  hideLinkForReadFullChapter: boolean = false;

  get #loadingLabel() {
    return `Loading ${this.verseReference}…`;
  }

  #renderLoading() {
    if (!this.#lastLoadedVerse) {
      return html`<loading-spinner
        label=${this.#loadingLabel}
      ></loading-spinner>`;
    }

    return html`
      <div class="loading-overlay-container">
        <div class="stale-verse" aria-hidden="true" inert>
          ${this.#renderVerse(this.#lastLoadedVerse)}
        </div>
        <div class="loading-overlay">
          <loading-spinner label=${this.#loadingLabel}></loading-spinner>
        </div>
      </div>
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

  #renderVerse(bibleVerse?: BibleVerse) {
    if (!bibleVerse || !this.bibleId) {
      return;
    }
    const {
      content,
      reference,
      verseCount,
      bibleId,
      citationText,
      citationLink,
    } = bibleVerse;
    const bibleAbbreviation = getAllBibleTranslations().find(
      (entry) => entry.id === bibleId,
    )?.abbreviation;
    return html`
      <bible-verse-blockquote
        .content=${content}
        ?display-verse-numbers=${verseCount > 1}
        ?include-chapter-labels=${this.includeChapterLabels}
        bible-id=${bibleId}
        citation-text=${citationText}
        citation-link=${ifDefined(citationLink)}
      >
        <div class="verse-actions">
          ${
            this.hideLinkForReadFullChapter
              ? undefined
              : html`<read-full-chapter
                  .bibleVerse=${bibleVerse}
                ></read-full-chapter>`
          }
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

  get isLoading() {
    return this.#bibleVerseTask.status === TaskStatus.PENDING;
  }

  get scrollVisibilityElement(): Element | undefined {
    const blockquoteElement = this.shadowRoot?.querySelector(
      "bible-verse-blockquote",
    );
    return (
      blockquoteElement?.shadowRoot?.querySelector("blockquote") ?? undefined
    );
  }

  render() {
    if (!this.bibleId || !this.verseReference) {
      this.#lastLoadedVerse = undefined;
      return;
    }

    return this.#bibleVerseTask.render({
      pending: () => this.#renderLoading(),
      complete: (bibleVerse) => this.#renderVerse(bibleVerse),
      error: (error) => {
        const errorMessage =
          error instanceof Error ? error.message : "Internal Server Error";
        return html`
          <alert-message type="danger">
            <p><strong>Failed to load bible verse reference</strong></p>
            <p>${errorMessage}</p>
            <button
              type="button"
              class="secondary retry-button"
              @click=${() => this.#bibleVerseTask.run()}
            >
              Try again
            </button>
          </alert-message>
        `;
      },
    });
  }

  updated() {
    if (this.isLoading) {
      this.setAttribute("aria-busy", "true");
      return;
    }
    this.removeAttribute("aria-busy");
  }
}
