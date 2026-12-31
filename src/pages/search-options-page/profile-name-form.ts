import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { createRef, ref, type Ref } from "lit/directives/ref.js";
import { when } from "lit/directives/when.js";

import { ProfileNameSchema } from "../../schemas/session-schema";
import {
  buttonStyles,
  formControlStyles,
} from "../../components/shared-styles";

@customElement("profile-name-form")
export class ProfileNameForm extends LitElement {
  static styles = [
    buttonStyles,
    formControlStyles,
    css`
      :host {
        display: block;
        text-align: left;
      }
      label {
        display: block;
        font-size: 0.9rem;
        font-weight: 700;
        color: var(--color-primary-prussian-blue);
        margin-bottom: 0.25rem;
      }
      .description {
        margin: 0 0 0.65rem;
        font-size: 0.85rem;
        color: var(--color-gray);
      }
      .input-row {
        display: flex;
        gap: 0.5rem;
      }
      .input-row input {
        flex: 1;
        min-width: 0;
        font-size: 0.9rem;
        padding: 0.35rem 0.75rem;
      }
      .input-row input.invalid {
        color: var(--form-invalid-color);
        border-color: var(--form-invalid-border-color);
        --color-focus-ring: var(--form-invalid-color-focus-ring);
      }
      .input-row button {
        font-size: 0.875rem;
        padding: 0.35rem 0.9rem;
        flex-shrink: 0;
        align-self: flex-start;
      }
      .input-row button.primary {
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .input-row button.secondary {
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .invalid-feedback {
        color: var(--form-invalid-color);
        width: 100%;
        margin-top: 0.4rem;
        font-size: 0.875rem;
      }
      .hidden {
        display: none;
      }
    `,
  ];

  #inputRef: Ref<HTMLInputElement> = createRef();

  @property({ attribute: "input-id" })
  inputId: string = "profile-name";

  @property()
  label: string = "";

  @property()
  description: string = "";

  @property()
  placeholder: string = "";

  @property({ attribute: "initial-value" })
  initialValue: string = "";

  @property({ attribute: "submit-label" })
  submitLabel: string = "Save";

  @property({ attribute: "button-variant" })
  buttonVariant: "primary" | "secondary" = "primary";

  @property({ attribute: false })
  checkDuplicate?: (name: string) => boolean;

  @state()
  value: string = "";

  @state()
  errorMessage: string = "";

  #handleInput(event: Event) {
    if (!(event.target instanceof HTMLInputElement)) {
      return;
    }
    this.value = event.target.value;
    if (this.errorMessage) {
      this.errorMessage = "";
    }
  }

  #handleSubmit(event: Event) {
    event.preventDefault();
    const validationResult = ProfileNameSchema.safeParse(this.value);
    if (!validationResult.success) {
      this.errorMessage = validationResult.error.issues[0].message;
      this.#inputRef.value?.focus();
      return;
    }

    if (this.checkDuplicate?.(validationResult.data)) {
      this.errorMessage = "A profile with that name already exists.";
      this.#inputRef.value?.focus();
      return;
    }

    this.errorMessage = "";
    this.dispatchEvent(
      new CustomEvent<{ name: string }>("submit-profile-name", {
        detail: { name: validationResult.data },
      }),
    );
  }

  clear() {
    this.value = "";
    this.errorMessage = "";
  }

  focusInput() {
    this.#inputRef.value?.focus();
  }

  render() {
    const isInvalid = Boolean(this.errorMessage);
    const errorId = `${this.inputId}-error`;

    return html`
      <form @submit=${this.#handleSubmit}>
        <label for=${this.inputId}>${this.label}</label>
        ${when(
          this.description,
          () => html`<p class="description">${this.description}</p>`,
        )}
        <div class="input-row">
          <input
            ${ref(this.#inputRef)}
            id=${this.inputId}
            type="text"
            placeholder=${this.placeholder || nothing}
            class=${classMap({ invalid: isInvalid })}
            aria-invalid=${isInvalid ? "true" : "false"}
            aria-describedby=${isInvalid ? errorId : nothing}
            .value=${this.value}
            @input=${this.#handleInput}
          />
          <button type="submit" class=${this.buttonVariant}>
            ${this.submitLabel}
          </button>
        </div>
        <div
          id=${errorId}
          role="alert"
          class=${classMap({
            "invalid-feedback": true,
            hidden: !isInvalid,
          })}
        >
          ${this.errorMessage}
        </div>
      </form>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("initialValue")) {
      return;
    }
    this.value = this.initialValue;
    this.errorMessage = "";
  }
}
