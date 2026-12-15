import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { map } from "lit/directives/map.js";
import { classMap } from "lit/directives/class-map.js";
import { Task } from "@lit/task";

import { formControlStyles } from "../../components/shared-styles";
import {
  fetchBookListWithCache,
  fetchChapterVerseListWithCache,
} from "../../services/api";
import type { Book } from "../../schemas/book-list-schema";

import { findMatchedChapterId, getVerseSuggestions } from "./verse-suggestions";

@customElement("verse-reference-input")
export class VerseReferenceInput extends LitElement {
  static styles = [
    formControlStyles,
    css`
      :host {
        display: block;
        width: 100%;
      }
      input.invalid {
        color: var(--form-invalid-color);
        border-color: var(--form-invalid-border-color);
        --color-focus-ring: var(--form-invalid-color-focus-ring);
      }
    `,
  ];

  static formAssociated = true;

  #internals = this.attachInternals();
  #inputRef: Ref<HTMLInputElement> = createRef();
  #isDatalistNavigating = false;

  #booksTask = new Task(this, {
    task: async ([bibleId]) => {
      if (!bibleId) {
        return;
      }
      return fetchBookListWithCache({
        bibleId,
        includeChapters: true,
        includeChaptersAndSections: false,
      });
    },
    args: () => [this.bibleId],
  });

  #chapterVerseListTask = new Task(this, {
    task: async ([bibleId, chapterId]) => {
      if (!bibleId || !chapterId) {
        return;
      }
      return fetchChapterVerseListWithCache({
        bibleId,
        chapterId,
      });
    },
    args: () => [this.bibleId, this.matchedChapterId],
  });

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ type: String })
  value = "";

  @property({ type: Boolean })
  invalid = false;

  @property({ type: String })
  label = "Enter a bible verse reference";

  @state()
  matchedChapterId?: string;

  #updateMatchedChapterId() {
    const books = this.#booksTask.value ?? [];
    this.matchedChapterId = findMatchedChapterId(this.value, books);
  }

  #handleInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    const inputEvent = event as InputEvent;

    // Reset navigation flag once Safari inserts the selected datalist option
    if (
      !inputEvent.inputType ||
      inputEvent.inputType === "insertReplacementText"
    ) {
      this.#isDatalistNavigating = false;
    }

    this.value = target.value;

    // Immediately match chapter on user input so #chapterVerseListTask triggers right away
    this.#updateMatchedChapterId();

    this.dispatchEvent(
      new CustomEvent<{ value: string }>("verse-input", {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #handleKeyDown(event: KeyboardEvent) {
    if (event.isComposing) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      this.#isDatalistNavigating = true;
      return;
    }

    if (event.key === "Escape" || event.key === "Tab") {
      this.#isDatalistNavigating = false;
      return;
    }

    if (event.key !== "Enter") {
      return;
    }

    if (this.#isDatalistNavigating) {
      this.#isDatalistNavigating = false;
      return;
    }

    const form = this.#internals.form;
    if (!form) {
      return;
    }

    form.requestSubmit();
  }

  #handleBlur() {
    this.#isDatalistNavigating = false;
  }

  #renderWithUnknownChapter(books?: Book[]) {
    const suggestions = getVerseSuggestions({
      rawInput: this.value,
      books,
    });

    return html`
      <datalist id="verse-suggestions">
        ${map(
          suggestions,
          (suggestion) => html`<option value=${suggestion}></option>`,
        )}
      </datalist>
    `;
  }

  #renderWithKnownChapter(books?: Book[]) {
    return this.#chapterVerseListTask.render({
      pending: () => this.#renderWithUnknownChapter(books),
      complete: (chapterVerses) => {
        const suggestions = getVerseSuggestions({
          rawInput: this.value,
          books,
          chapterVerses,
        });
        return html`
          <datalist id="verse-suggestions">
            ${map(
              suggestions,
              (suggestion) => html`<option value=${suggestion}></option>`,
            )}
          </datalist>
        `;
      },
      error: () => this.#renderWithUnknownChapter(books),
    });
  }

  #renderInput(books?: Book[], isDisabled = false) {
    return html`
      <input
        type="text"
        id="input-verse-reference"
        aria-label=${this.label}
        list="verse-suggestions"
        autocomplete="off"
        ?disabled=${isDisabled}
        .value=${this.value}
        @input=${this.#handleInput}
        @keydown=${this.#handleKeyDown}
        @blur=${this.#handleBlur}
        ${ref(this.#inputRef)}
        class=${classMap({ invalid: this.invalid })}
      />
      ${
        this.matchedChapterId
          ? this.#renderWithKnownChapter(books)
          : this.#renderWithUnknownChapter(books)
      }
    `;
  }

  render() {
    if (!this.bibleId) {
      return;
    }

    return this.#booksTask.render({
      pending: () => this.#renderInput(undefined, true),
      complete: (books) => this.#renderInput(books, false),
      error: () => this.#renderInput(undefined, false),
    });
  }

  focus(options?: FocusOptions) {
    this.#inputRef.value?.focus(options);
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    // Re-evaluate matchedChapterId if `value` changes programmatically or via typing
    if (changedProperties.has("value") || changedProperties.has("bibleId")) {
      this.#updateMatchedChapterId();
    }
  }
}
