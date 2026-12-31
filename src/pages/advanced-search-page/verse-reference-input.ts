import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { map } from "lit/directives/map.js";
import { classMap } from "lit/directives/class-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { xMarkIcon } from "../../components/icons";
import {
  formControlStyles,
  visuallyHiddenStyles,
} from "../../components/shared-styles";

import { ComboboxController } from "./combobox-controller";
import { VerseSuggestionsController } from "./verse-suggestions-controller";
import {
  findMatchedBook,
  parseReferenceInput,
} from "./suggestions/reference-parser";

@customElement("verse-reference-input")
export class VerseReferenceInput extends LitElement {
  static styles = [
    formControlStyles,
    visuallyHiddenStyles,
    css`
      :host {
        position: relative;
        display: block;
        width: 100%;
      }

      .input-wrap {
        position: relative;
      }

      input {
        padding-right: 2.6rem;
      }

      .clear-button {
        position: absolute;
        top: 50%;
        right: 0.125rem;
        transform: translateY(-50%);
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.25rem;
        height: 2.25rem;
        padding: 0.25rem;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--color-gray);
        cursor: pointer;
        opacity: 0.7;
        transition: opacity 120ms ease;
      }

      @media (hover: hover) {
        .clear-button:hover {
          opacity: 1;
        }
      }

      .clear-button:focus-visible {
        opacity: 1;
        outline: 0;
        box-shadow: 0 0 0 0.2rem var(--color-focus-ring);
      }

      .clear-button svg {
        width: 1.25rem;
        height: 1.25rem;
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
        overscroll-behavior: contain;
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

      @media (prefers-reduced-motion: reduce) {
        .clear-button,
        .suggestion-option {
          transition: none;
        }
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

  #suggestionsController = new VerseSuggestionsController(this, {
    getBibleId: () => this.bibleId,
    getValue: () => this.value,
  });

  #combobox: ComboboxController = new ComboboxController(this, {
    getSuggestions: () => this.#suggestionsController.suggestions,
    getValue: () => this.value,
    onSelect: (suggestion) => this.#selectSuggestion(suggestion),
    onSubmit: () => this.#internals.form?.requestSubmit(),
  });

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ type: String })
  value = "";

  @property({ type: Boolean })
  invalid = false;

  @property({ type: String, attribute: "error-message" })
  errorMessage = "";

  @property({ type: String })
  label = "Enter a Bible verse reference";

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
    const books = this.#suggestionsController.books ?? [];
    const matchedBook = findMatchedBook(suggestion, books);
    const parsed = parseReferenceInput(suggestion);
    const hasChapter = Boolean(parsed?.chapter);
    const hasVerse = Boolean(parsed?.verse);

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
    this.#emitValueChange();

    if (hasVerse) {
      this.#emitCompleteVerseReference();
    } else {
      this.focus();
    }
  }

  #handleClear() {
    this.value = "";
    this.#combobox.resetIndex();
    this.#emitValueChange();
    this.focus();
  }

  #handleInput(event: Event) {
    if (!(event.currentTarget instanceof HTMLInputElement)) {
      return;
    }
    this.value = event.currentTarget.value;
    this.#combobox.open();
    this.#combobox.resetIndex();
    this.#emitValueChange();
  }

  #renderListbox(suggestions: string[]) {
    const status = this.#suggestionsController.getStatusMessage(
      this.#combobox.isOpen,
    );
    if (!status && suggestions.length === 0) {
      return;
    }

    return html`
      <ul
        id="verse-suggestions-listbox"
        role="listbox"
        aria-label="Verse suggestions"
        aria-busy=${ifDefined(status?.isBusy ? "true" : undefined)}
        class="suggestions-listbox"
      >
        ${
          status
            ? html`<li role="status" class="suggestion-status">
                ${status.text}
              </li>`
            : map(suggestions, (suggestion, index) => {
                const isSelected = index === this.#combobox.activeIndex;
                return html`
                  <li
                    id=${`verse-option-${index}`}
                    role="option"
                    aria-selected=${isSelected}
                    class="suggestion-option"
                    @mousedown=${(event: MouseEvent) => event.preventDefault()}
                    @click=${() => this.#selectSuggestion(suggestion)}
                  >
                    ${suggestion}
                  </li>
                `;
              })
        }
      </ul>
    `;
  }

  #renderInput(isExpanded: boolean) {
    const hasErrorDescription = this.invalid && Boolean(this.errorMessage);
    return html`
      <div class="input-wrap">
        <input
          type="text"
          id="input-verse-reference"
          role="combobox"
          enterkeyhint="search"
          spellcheck="false"
          aria-label=${this.label}
          aria-invalid=${this.invalid}
          aria-describedby=${ifDefined(
            hasErrorDescription ? "input-error-description" : undefined,
          )}
          aria-autocomplete="list"
          aria-expanded=${isExpanded}
          aria-controls=${ifDefined(
            isExpanded ? "verse-suggestions-listbox" : undefined,
          )}
          aria-activedescendant=${ifDefined(
            this.#combobox.activeOptionId || undefined,
          )}
          autocomplete="off"
          .value=${this.value}
          @focus=${() => this.#combobox.open()}
          @blur=${() => this.#combobox.close()}
          @input=${this.#handleInput}
          @keydown=${(event: KeyboardEvent) =>
            this.#combobox.handleKeyDown(event)}
          ${ref(this.#inputRef)}
          class=${classMap({ invalid: this.invalid })}
        />
        ${
          this.value
            ? html`<button
                type="button"
                class="clear-button"
                aria-label="Clear verse reference"
                @mousedown=${(event: MouseEvent) => event.preventDefault()}
                @click=${this.#handleClear}
              >
                ${xMarkIcon}
              </button>`
            : undefined
        }
        ${
          hasErrorDescription
            ? html`<span id="input-error-description" class="sr-only"
                >${this.errorMessage}</span
              >`
            : undefined
        }
      </div>
    `;
  }

  get matchedChapterId() {
    return this.#suggestionsController.matchedChapterId;
  }

  render() {
    if (!this.bibleId) {
      return;
    }

    const suggestions = this.#combobox.visibleSuggestions;
    const isExpanded =
      Boolean(
        this.#suggestionsController.getStatusMessage(this.#combobox.isOpen),
      ) || suggestions.length > 0;

    return html`
      ${this.#renderInput(isExpanded)} ${this.#renderListbox(suggestions)}
    `;
  }

  focus(options?: FocusOptions) {
    this.#inputRef.value?.focus(options);
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has("value")) {
      this.#internals.setFormValue(this.value);
    }

    this.#suggestionsController.sync({
      isBibleIdChanged: changedProperties.has("bibleId"),
    });
  }
}
