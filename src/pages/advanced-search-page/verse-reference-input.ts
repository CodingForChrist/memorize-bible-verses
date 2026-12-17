import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { map } from "lit/directives/map.js";
import { classMap } from "lit/directives/class-map.js";
import { Task, TaskStatus } from "@lit/task";

import { formControlStyles } from "../../components/shared-styles";
import {
  fetchBookListWithCache,
  fetchChapterVerseListWithCache,
} from "../../services/api";
import type { Book } from "../../schemas/book-list-schema";

import { ComboboxController } from "./combobox-controller";
import { getVerseSuggestions } from "./suggestions/verse-suggestions";
import {
  findMatchedBook,
  findMatchedChapterId,
} from "./suggestions/reference-parser";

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

      .suggestion-status {
        padding: 8px 12px;
        color: var(--color-secondary-cerulean);
        font-style: italic;
        user-select: none;
      }
    `,
  ];

  static formAssociated = true;

  #internals = this.attachInternals();
  #inputRef: Ref<HTMLInputElement> = createRef();

  #combobox: ComboboxController = new ComboboxController(this, {
    getSuggestions: () => this.#getSuggestions(this.#booksTask.value),
    getValue: () => this.value,
    onSelect: (suggestion) => this.#selectSuggestion(suggestion),
    onSubmit: () => this.#internals.form?.requestSubmit(),
  });

  #booksTask = new Task(this, {
    task: async ([bibleId]) => {
      if (!bibleId) {
        return;
      }
      const books = await fetchBookListWithCache({
        bibleId,
        includeChapters: true,
        includeChaptersAndSections: false,
      });
      this.matchedChapterId = findMatchedChapterId(this.value, books);
      return books;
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

  #getSuggestions(books?: Book[]): string[] {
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

  get #isLoadingBooks() {
    return (
      this.#combobox.isOpen && this.#booksTask.status === TaskStatus.PENDING
    );
  }

  get #isLoadingVerses() {
    return (
      this.#combobox.isOpen &&
      Boolean(this.matchedChapterId) &&
      this.#chapterVerseListTask.status === TaskStatus.PENDING
    );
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

  #emitCompleteVerseReference() {
    this.dispatchEvent(
      new CustomEvent<{ value: string }>("complete-verse-reference", {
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

    if (!hasVerse && hasChapter) {
      this.value = `${suggestion}:`;
      this.#combobox.open();
    } else if (!hasVerse && matchedBook) {
      this.value = `${suggestion} `;
      this.#combobox.open();
    } else {
      this.value = suggestion;
      this.#combobox.close();
    }

    this.#combobox.resetIndex();
    this.#updateMatchedChapterId();
    this.#emitValueChange();

    if (hasVerse) {
      this.#emitCompleteVerseReference();
    } else {
      this.focus();
    }
  }

  #handleInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    this.value = target.value;
    this.#combobox.open();
    this.#combobox.resetIndex();

    this.#updateMatchedChapterId();
    this.#emitValueChange();
  }

  get #loadingChapterLabel() {
    const books = this.#booksTask.value ?? [];
    const matchedBook = findMatchedBook(this.value, books);
    const chapterMatch = this.value.trim().match(/\s+(\d+)(?::\d*)?$/);

    return matchedBook && chapterMatch
      ? `${matchedBook.name} ${chapterMatch[1]}`
      : undefined;
  }

  #renderListbox() {
    if (this.#isLoadingBooks) {
      return html`
        <ul
          id="verse-suggestions-listbox"
          role="listbox"
          aria-label="Verse suggestions"
          aria-busy="true"
          class="suggestions-listbox"
        >
          <li role="status" class="suggestion-status">Loading books...</li>
        </ul>
      `;
    }

    if (this.#isLoadingVerses) {
      const label = this.#loadingChapterLabel;
      return html`
        <ul
          id="verse-suggestions-listbox"
          role="listbox"
          aria-label="Verse suggestions"
          aria-busy="true"
          class="suggestions-listbox"
        >
          <li role="status" class="suggestion-status">
            ${label ? `Loading verses for ${label}...` : "Loading verses..."}
          </li>
        </ul>
      `;
    }

    const suggestions = this.#combobox.visibleSuggestions;
    if (suggestions.length === 0) {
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
          const isSelected = index === this.#combobox.activeIndex;
          return html`
            <li
              id=${`verse-option-${index}`}
              role="option"
              aria-selected=${isSelected}
              class="suggestion-option"
              @mousedown=${(event: MouseEvent) => {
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

  #renderInput() {
    const isExpanded =
      this.#isLoadingBooks ||
      this.#isLoadingVerses ||
      this.#combobox.visibleSuggestions.length > 0;

    return html`
      <input
        type="text"
        id="input-verse-reference"
        role="combobox"
        aria-label=${this.label}
        aria-autocomplete="list"
        aria-expanded=${isExpanded}
        aria-controls="verse-suggestions-listbox"
        aria-activedescendant=${this.#combobox.activeOptionId}
        autocomplete="off"
        .value=${this.value}
        @focus=${() => this.#combobox.open()}
        @blur=${() => this.#combobox.close()}
        @input=${this.#handleInput}
        @keydown=${(event: KeyboardEvent) => this.#combobox.handleKeyDown(event)}
        ${ref(this.#inputRef)}
        class=${classMap({ invalid: this.invalid })}
      />
    `;
  }

  render() {
    if (!this.bibleId) {
      return;
    }

    return html` ${this.#renderInput()} ${this.#renderListbox()} `;
  }

  focus(options?: FocusOptions) {
    this.#inputRef.value?.focus(options);
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has("value") || changedProperties.has("bibleId")) {
      this.#updateMatchedChapterId();
    }
  }
}
