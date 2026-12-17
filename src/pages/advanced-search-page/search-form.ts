import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { classMap } from "lit/directives/class-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { VerseReferenceSchema } from "../../schemas/verse-reference-schema";
import { getStateFromURL } from "../../services/router";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";

import "./verse-reference-input";
import type { VerseReferenceInput } from "./verse-reference-input";
import "../verse-text-page-template";
import "../../components/bible-translation-drop-down-list";
import "../../components/bible-verse-fetch-result";

@customElement("search-form")
export class SearchForm extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        --form-invalid-color: #dc3545;
        --form-invalid-border-color: #dc3545;
        --form-invalid-color-focus-ring: rgba(220, 53, 69, 0.25);
      }

      label {
        display: block;
      }
      label small {
        font-size: 0.75rem;
        line-height: calc(1.25 / 0.875);
      }
      form {
        display: flex;
        gap: 0.25rem;
        margin-top: 0.25rem;
      }
      button[type="submit"] {
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        height: 2.5rem;
        align-self: flex-start;

        @media (min-width: ${breakpointsREM.medium}rem) {
          min-width: 6rem;
        }
      }
      .input-container {
        width: 100%;
      }
      .invalid-feedback {
        color: var(--form-invalid-color);
        width: 100%;
        margin-top: 0.5rem;
        font-size: 0.875rem;
      }
      .hidden {
        display: none;
      }
    `,
  ];

  #textInput = getStateFromURL()?.verse ?? "";
  #submitButtonRef: Ref<HTMLButtonElement> = createRef();
  inputElementReference: Ref<VerseReferenceInput> = createRef();

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @state()
  verseReference = "";

  @state()
  isValidVerseReference = true;

  @state()
  validationErrorMessage = "";

  #handleVerseInput(event: CustomEvent<{ value: string }>) {
    const nextValue = event.detail.value;
    if (nextValue === this.#textInput) {
      return;
    }

    this.#textInput = nextValue;

    if (this.isValidVerseReference && !this.validationErrorMessage) {
      return;
    }

    this.isValidVerseReference = true;
    this.validationErrorMessage = "";
  }

  #handleCompleteVerseReference() {
    if (!VerseReferenceSchema.safeParse(this.#textInput).success) {
      return;
    }

    this.#submitButtonRef.value?.focus();
    this.#handleFormSubmit(new Event("submit"));
  }

  #handleFormSubmit(event: Event) {
    event.preventDefault();

    const results = VerseReferenceSchema.safeParse(this.#textInput);
    if (results.success) {
      this.verseReference = this.#textInput;
      this.isValidVerseReference = true;
      this.validationErrorMessage = "";
    } else {
      this.isValidVerseReference = false;
      this.validationErrorMessage = results.error.issues[0].message;
      this.verseReference = "";
      this.inputElementReference.value?.focus();
    }

    this.#sendFormSubmitEvent(this.verseReference);
  }

  #sendFormSubmitEvent(verseReference: string) {
    const formSubmitEvent = new CustomEvent<{
      verseReference: string;
    }>("submit", {
      detail: { verseReference },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(formSubmitEvent);
  }

  render() {
    return html`
      <label
        for="input-verse-reference"
        @click=${() => this.inputElementReference.value?.focus()}
      >
        <span>Enter a bible verse reference</span><br />
        <small>e.g. "John 1:1" or "John 3:16-21"</small>
      </label>
      <form @submit=${this.#handleFormSubmit}>
        <div class="input-container">
          <verse-reference-input
            .value=${this.#textInput}
            ?invalid=${!this.isValidVerseReference}
            bible-id=${ifDefined(this.bibleId)}
            @verse-input=${this.#handleVerseInput}
            @complete-verse-reference=${this.#handleCompleteVerseReference}
            ${ref(this.inputElementReference)}
          ></verse-reference-input>
          <div
            class=${classMap({
              "invalid-feedback": true,
              hidden: this.isValidVerseReference,
            })}
          >
            Please enter a valid verse reference. ${this.validationErrorMessage}
          </div>
        </div>
        <button type="submit" class="primary" ${ref(this.#submitButtonRef)}>
          Search
        </button>
      </form>
    `;
  }

  firstUpdated() {
    if (this.#textInput) {
      this.#handleFormSubmit(new Event("submit"));
    }
  }
}
