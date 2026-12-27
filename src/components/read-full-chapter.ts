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
        display: block;
      }
      .read-full-chapter-button {
        background: none;
        border: none;
        padding: 0;
        font-size: 0.875rem;
        color: var(--color-primary-bright-pink);
        text-decoration: underline;
        border-radius: 0.25rem;
      }
      @media (hover: hover) {
        .read-full-chapter-button:hover {
          background-color: var(--color-primary-bright-pink);
          color: var(--color-primary-mint-cream);
        }
      }
      .read-full-chapter-button:focus-visible {
        outline: none;
        box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.4);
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
        Read the full chapter
      </button>
      <modal-dialog ?open=${this.isOpen} @close=${this.#handleClose}>
        ${this.#renderModalContent()}
      </modal-dialog>
    `;
  }
}
