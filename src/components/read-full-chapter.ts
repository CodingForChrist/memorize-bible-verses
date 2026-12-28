import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { Task } from "@lit/task";

import {
  fetchBibleVerseWithCache,
  fetchChapterVerseListWithCache,
} from "../services/api";
import { VerseReferenceSchema } from "../schemas/verse-reference-schema";
import { buttonStyles } from "./shared-styles";

import "./alert-message";
import "./bible-chapter-blockquote";
import "./loading-spinner";
import "./modal-dialog";

import type { BibleVerse } from "../schemas/bible-verse-schema";

export function getChapterIdFromBibleVerse(bibleVerse: BibleVerse) {
  if (bibleVerse.chapterIds?.[0]) {
    return bibleVerse.chapterIds[0];
  }

  const firstSegment = bibleVerse.id.split("-", 1)[0];
  const parts = firstSegment.split(".");
  if (parts.length >= 2) {
    return `${parts[0]}.${parts[1]}`;
  }
}

type ChapterModalData = {
  chapterVerse: BibleVerse;
  highlightVerseStart: number;
  highlightVerseEnd: number;
};

@customElement("read-full-chapter")
export class ReadFullChapter extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: inline-block;
      }
      .read-full-chapter-button {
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
      @media (hover: hover) {
        .read-full-chapter-button:hover {
          background-color: var(--color-primary-mint-cream-darker-one);
          color: var(--color-primary-bright-pink);
          border-color: rgba(var(--color-primary-bright-pink-rgb), 0.45);
        }
      }
      .read-full-chapter-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.4);
      }
      .read-full-chapter-button:active {
        transform: scale(0.95);
      }
      .read-full-chapter-button svg {
        display: block;
        width: 1.05rem;
        height: 1.05rem;
        flex-shrink: 0;
      }
      @media (prefers-reduced-motion: reduce) {
        .read-full-chapter-button {
          transition: none;
        }
      }
      .retry-button {
        display: block;
        margin-top: 0.75rem;
      }
    `,
  ];

  #chapterTask = new Task(this, {
    task: async ([isOpen, bibleVerse], { signal }) => {
      if (!isOpen || !bibleVerse) {
        return;
      }

      const chapterId = getChapterIdFromBibleVerse(bibleVerse);
      if (!chapterId) {
        throw new Error("Unable to determine chapter for this verse.");
      }

      const { fullBookName, chapter, verseNumberStart, verseNumberEnd } =
        VerseReferenceSchema.parse(bibleVerse.reference);

      const chapterVerses = await fetchChapterVerseListWithCache({
        bibleId: bibleVerse.bibleId,
        chapterId,
      });
      if (signal.aborted || !this.isConnected) {
        return;
      }

      if (chapterVerses.length === 0) {
        throw new Error("No verses found for this chapter.");
      }

      const lastVerseReference = chapterVerses.at(-1)?.reference;
      const parsedLastVerse = lastVerseReference
        ? VerseReferenceSchema.safeParse(lastVerseReference)
        : undefined;
      const lastVerseNumber = parsedLastVerse?.success
        ? parsedLastVerse.data.verseNumberEnd
        : chapterVerses.length;
      const fullChapterReference =
        lastVerseNumber > 1
          ? `${fullBookName} ${chapter}:1-${lastVerseNumber}`
          : `${fullBookName} ${chapter}:1`;

      const chapterVerse = await fetchBibleVerseWithCache({
        bibleId: bibleVerse.bibleId,
        verseReference: fullChapterReference,
        includeTitles: true,
      });
      if (signal.aborted || !this.isConnected) {
        return;
      }

      return {
        chapterVerse,
        highlightVerseStart: verseNumberStart,
        highlightVerseEnd: verseNumberEnd,
      } satisfies ChapterModalData;
    },
    args: () => [this.isOpen, this.bibleVerse] as const,
  });

  @property({ type: Object })
  bibleVerse?: BibleVerse;

  @state()
  isOpen: boolean = false;

  get #bookOpenIcon() {
    // book-open (outline) from https://heroicons.com/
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
          d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
        />
      </svg>
    `;
  }

  get #chapterHeading() {
    if (!this.bibleVerse) {
      return "Chapter";
    }

    const parsedReference = VerseReferenceSchema.safeParse(
      this.bibleVerse.reference,
    );
    if (!parsedReference.success) {
      return this.bibleVerse.reference;
    }

    const { fullBookName, chapter } = parsedReference.data;
    return `${fullBookName} ${chapter}`;
  }

  #handleOpen() {
    this.isOpen = true;
  }

  #handleClose() {
    this.isOpen = false;
  }

  #renderChapterContent(data?: ChapterModalData) {
    if (!data) {
      return;
    }

    const { chapterVerse, highlightVerseStart, highlightVerseEnd } = data;
    return html`
      <bible-chapter-blockquote
        .content=${chapterVerse.content}
        ?display-verse-numbers=${true}
        ?include-chapter-labels=${true}
        bible-id=${chapterVerse.bibleId}
        citation-text=${chapterVerse.citationText}
        citation-link=${ifDefined(chapterVerse.citationLink)}
        highlight-verse-start=${highlightVerseStart}
        highlight-verse-end=${highlightVerseEnd}
      ></bible-chapter-blockquote>
    `;
  }

  #renderModalContent() {
    if (!this.isOpen) {
      return;
    }

    return html`
      <span slot="heading">${this.#chapterHeading}</span>
      <div slot="body">
        ${this.#chapterTask.render({
          pending: () =>
            html`<loading-spinner
              label="Loading ${this.#chapterHeading}…"
            ></loading-spinner>`,
          complete: (data) => this.#renderChapterContent(data),
          error: (error) => {
            const errorMessage =
              error instanceof Error ? error.message : "Internal Server Error";
            return html`
              <alert-message type="danger">
                <p><strong>Failed to load chapter</strong></p>
                <p>${errorMessage}</p>
                <button
                  type="button"
                  class="secondary retry-button"
                  @click=${() => this.#chapterTask.run()}
                >
                  Try again
                </button>
              </alert-message>
            `;
          },
        })}
      </div>
    `;
  }

  render() {
    if (!this.bibleVerse) {
      return;
    }

    return html`
      <button
        type="button"
        class="read-full-chapter-button"
        aria-label=${`Read the full chapter: ${this.#chapterHeading}`}
        @click=${this.#handleOpen}
      >
        ${this.#bookOpenIcon}
        <span>Read the full chapter</span>
      </button>
      <modal-dialog ?open=${this.isOpen} @close=${this.#handleClose}>
        ${this.#renderModalContent()}
      </modal-dialog>
    `;
  }
}
