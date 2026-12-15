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

import {
  findMatchedBook,
  findMatchedChapterId,
  getVerseSuggestions,
} from "./verse-suggestions";

@customElement("verse-reference-input")
export class VerseReferenceInput extends LitElement {
  static styles = [
    formControlStyles,
    css`
      :host {
        position: relative;
        display: block;
        width: 100%;
      }

      input.invalid {
        color: var(--form-invalid-color);
        border-color: var(--form-invalid-border-color);
        --color-focus-ring: var(--form-invalid-color-focus-ring);
      }

      .suggestions-listbox {
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        right: 0;
        z-index: 100;
        margin: 0;
        padding: 4px 0;
        list-style: none;
        max-height: 160px;
        overflow-y: auto;
        background-color: var(--color-primary-mint-cream);
        color: var(--color-primary-prussian-blue);
        border: 1px solid var(--color-light-gray);
        border-radius: 6px;
        box-shadow: 0 4px 12px
          rgba(var(--color-primary-prussian-blue-rgb), 0.16);
      }

      .suggestion-option {
        padding: 8px 12px;
        cursor: pointer;
        user-select: none;
        transition:
          background-color 120ms ease,
          color 120ms ease;
      }

      .suggestion-option[aria-selected="true"],
      .suggestion-option:hover {
        background-color: rgba(var(--color-primary-sky-blue-rgb), 0.35);
        color: var(--color-primary-prussian-blue-darker-one);
      }

      .suggestion-option[aria-selected="true"] {
        border-left: 3px solid var(--color-secondary-cerulean);
        padding-left: 9px;
      }
    `,
  ];

  static formAssociated = true;

  #internals = this.attachInternals();
  #inputRef: Ref<HTMLInputElement> = createRef();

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

  @state()
  isOpen = false;

  @state()
  activeIndex = -1;

  get #currentSuggestions() {
    const books = this.#booksTask.value;
    if (!books) {
      return [];
    }

    const chapterVerses =
      this.matchedChapterId && this.#chapterVerseListTask.value
        ? this.#chapterVerseListTask.value
        : undefined;

    return getVerseSuggestions({
      rawInput: this.value,
      books,
      chapterVerses,
    });
  }

  #updateMatchedChapterId() {
    const books = this.#booksTask.value ?? [];
    this.matchedChapterId = findMatchedChapterId(this.value, books);
  }

  #emitValueChange() {
    this.#internals.setFormValue(this.value);
    this.dispatchEvent(
      new CustomEvent<{ value: string }>("verse-input", {
        detail: { value: this.value },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #selectSuggestion(suggestion: string) {
    const books = this.#booksTask.value ?? [];
    const matchedBook = findMatchedBook(suggestion, books);
    const hasChapter = /\s+\d+$/.test(suggestion);
    const hasVerse = /:\d+/.test(suggestion);

    // Progressive drill-down:
    // 1. Selected a book ("Genesis") -> append space & keep open for chapters
    // 2. Selected a chapter ("Genesis 1") -> append colon & keep open for verses
    // 3. Selected a full verse ("Genesis 1:1") -> set exact value & close
    if (!hasVerse && hasChapter) {
      this.value = `${suggestion}:`;
      this.isOpen = true;
    } else if (!hasVerse && matchedBook) {
      this.value = `${suggestion} `;
      this.isOpen = true;
    } else {
      this.value = suggestion;
      this.isOpen = false;
    }

    this.activeIndex = -1;
    this.#updateMatchedChapterId();
    this.#emitValueChange();
    this.focus();
  }

  #handleFocus() {
    this.isOpen = true;
  }

  #handleBlur() {
    this.isOpen = false;
    this.activeIndex = -1;
  }

  #handleInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    this.value = target.value;
    this.isOpen = true;
    this.activeIndex = -1;

    this.#updateMatchedChapterId();
    this.#emitValueChange();
  }

  #handleKeyDown(event: KeyboardEvent) {
    if (event.isComposing) {
      return;
    }

    const suggestions = this.#currentSuggestions;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!this.isOpen) {
        this.isOpen = true;
        this.activeIndex = suggestions.length > 0 ? 0 : -1;
      } else if (suggestions.length > 0) {
        this.activeIndex = (this.activeIndex + 1) % suggestions.length;
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (this.isOpen && suggestions.length > 0) {
        this.activeIndex =
          (this.activeIndex <= 0 ? suggestions.length : this.activeIndex) - 1;
      }
      return;
    }

    if (event.key === "Escape") {
      if (this.isOpen) {
        event.preventDefault();
        this.isOpen = false;
        this.activeIndex = -1;
      }
      return;
    }

    if (event.key === "Tab") {
      this.isOpen = false;
      this.activeIndex = -1;
      return;
    }

    if (event.key !== "Enter") {
      return;
    }

    if (
      this.isOpen &&
      this.activeIndex >= 0 &&
      this.activeIndex < suggestions.length
    ) {
      event.preventDefault();
      this.#selectSuggestion(suggestions[this.activeIndex]);
      return;
    }

    this.isOpen = false;
    this.#internals.form?.requestSubmit();
  }

  #renderListbox(suggestions: string[]) {
    if (!this.isOpen || suggestions.length === 0) {
      return;
    }

    return html`
      <ul
        id="verse-suggestions-listbox"
        role="listbox"
        aria-label="Verse suggestions"
        class="suggestions-listbox"
      >
        ${map(suggestions, (suggestion, index) => {
          const isSelected = index === this.activeIndex;
          return html`
            <li
              id=${`verse-option-${index}`}
              role="option"
              aria-selected=${isSelected}
              class="suggestion-option"
              @mousedown=${(event: MouseEvent) => {
                // Prevent input blur before selection completes
                event.preventDefault();
                this.#selectSuggestion(suggestion);
              }}
            >
              ${suggestion}
            </li>
          `;
        })}
      </ul>
    `;
  }

  #renderInput(books?: Book[], isDisabled = false) {
    const suggestions = books
      ? getVerseSuggestions({
          rawInput: this.value,
          books,
          chapterVerses:
            this.matchedChapterId && this.#chapterVerseListTask.value
              ? this.#chapterVerseListTask.value
              : undefined,
        })
      : [];

    const activeOptionId =
      this.isOpen && this.activeIndex >= 0
        ? `verse-option-${this.activeIndex}`
        : "";

    return html`
      <input
        type="text"
        id="input-verse-reference"
        role="combobox"
        aria-label=${this.label}
        aria-autocomplete="list"
        aria-expanded=${this.isOpen && suggestions.length > 0}
        aria-controls="verse-suggestions-listbox"
        aria-activedescendant=${activeOptionId}
        autocomplete="off"
        ?disabled=${isDisabled}
        .value=${this.value}
        @focus=${this.#handleFocus}
        @blur=${this.#handleBlur}
        @input=${this.#handleInput}
        @keydown=${this.#handleKeyDown}
        ${ref(this.#inputRef)}
        class=${classMap({ invalid: this.invalid })}
      />
      ${this.#renderListbox(suggestions)}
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
    if (changedProperties.has("value") || changedProperties.has("bibleId")) {
      this.#updateMatchedChapterId();
    }
  }

  updated(changedProperties: PropertyValues<this>) {
    if (!(
      (changedProperties.has("activeIndex") ||
        changedProperties.has("isOpen")) &&
      this.isOpen &&
      this.activeIndex >= 0
    )) {
      return;
    }

    const activeOption = this.renderRoot.querySelector<HTMLElement>(
      `#verse-option-${this.activeIndex}`,
    );
    activeOption?.scrollIntoView({ block: "nearest" });
  }
}
