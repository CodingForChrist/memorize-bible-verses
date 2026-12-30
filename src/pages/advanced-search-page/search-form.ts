import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { classMap } from "lit/directives/class-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { VerseReferenceSchema } from "../../schemas/verse-reference-schema";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";

import "./verse-reference-input";
import type { VerseReferenceInput } from "./verse-reference-input";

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
        display: inline-block;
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

  #hasInitializedFromProps = false;
  #submitButtonRef: Ref<HTMLButtonElement> = createRef();
  inputElementReference: Ref<VerseReferenceInput> = createRef();

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ attribute: false })
  initialValue = "";

  @property({ attribute: false })
  initialErrorMessage = "";

  @state()
  textInput = "";

  @state()
  validationErrorMessage = "";

  #handleVerseInput(event: CustomEvent<{ value: string }>) {
    const nextValue = event.detail.value;
    if (nextValue === this.textInput) {
      return;
    }

    this.textInput = nextValue;

    if (!this.validationErrorMessage) {
      return;
    }

    this.validationErrorMessage = "";
  }

  #handleCompleteVerseReference() {
    if (!VerseReferenceSchema.safeParse(this.textInput).success) {
      return;
    }

    this.#submitButtonRef.value?.focus();
    this.#handleFormSubmit(new Event("submit"));
  }

  #handleFormSubmit(event: Event) {
    event.preventDefault();

    const trimmedInput = this.textInput.trim();
    this.textInput = trimmedInput;

    const results = VerseReferenceSchema.safeParse(trimmedInput);
    if (results.success) {
      this.validationErrorMessage = "";
      this.#sendFormSubmitEvent(trimmedInput);
      return;
    }

    this.validationErrorMessage = results.error.issues[0].message;
    this.inputElementReference.value?.focus();
    this.#sendFormSubmitEvent("");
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
    const isValid = !this.validationErrorMessage;
    const errorText = isValid
      ? ""
      : `Please enter a valid verse reference. ${this.validationErrorMessage}`;

    return html`
      <label @click=${() => this.inputElementReference.value?.focus()}>
        <span>Enter a Bible verse reference</span><br />
        <small>e.g. "John 1:1" or "John 3:16-21"</small>
      </label>
      <form @submit=${this.#handleFormSubmit}>
        <div class="input-container">
          <verse-reference-input
            .value=${this.textInput}
            ?invalid=${!isValid}
            error-message=${errorText}
            bible-id=${ifDefined(this.bibleId)}
            @verse-input=${this.#handleVerseInput}
            @complete-verse-reference=${this.#handleCompleteVerseReference}
            ${ref(this.inputElementReference)}
          ></verse-reference-input>
          <div
            role="alert"
            class=${classMap({
              "invalid-feedback": true,
              hidden: isValid,
            })}
          >
            ${errorText}
          </div>
        </div>
        <button type="submit" class="primary" ${ref(this.#submitButtonRef)}>
          Search
        </button>
      </form>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (this.#hasInitializedFromProps) {
      return;
    }

    if (
      !changedProperties.has("initialValue") &&
      !changedProperties.has("initialErrorMessage")
    ) {
      return;
    }

    this.#hasInitializedFromProps = true;
    this.textInput = this.initialValue;
    this.validationErrorMessage = this.initialErrorMessage;
  }

  firstUpdated() {
    if (this.validationErrorMessage) {
      this.inputElementReference.value?.focus();
    }
  }
}
