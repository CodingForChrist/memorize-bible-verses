import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { createRef, ref, type Ref } from "lit/directives/ref.js";

import { CUSTOM_EVENT } from "../../constants";
import { ProfileNameSchema } from "../../schemas/session-schema";
import {
  createSession,
  deleteSession,
  getActiveSession,
  isSessionNameTaken,
  renameSession,
  type SessionProfile,
} from "../../services/sessions";
import {
  buttonStyles,
  formControlStyles,
} from "../../components/shared-styles";

@customElement("profile-manage-panel")
export class ProfileManagePanel extends LitElement {
  static styles = [
    buttonStyles,
    formControlStyles,
    css`
      :host {
        --form-invalid-color: #dc3545;
        --form-invalid-border-color: #dc3545;
        --form-invalid-color-focus-ring: rgba(220, 53, 69, 0.25);

        display: block;
        margin-top: 0.75rem;
        padding-top: 0.75rem;
        border-top: 1px solid var(--color-lighter-gray);
        text-align: left;
      }
      .field-group {
        margin-bottom: 0.75rem;
      }
      .field-group:last-child {
        margin-bottom: 0;
      }
      label {
        display: block;
        font-size: 0.85rem;
        font-weight: 700;
        margin-bottom: 0.25rem;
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
        margin-top: 0.5rem;
        font-size: 0.875rem;
      }
      .hidden {
        display: none;
      }
      .delete-row {
        padding-top: 0.25rem;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-size: 0.875rem;
      }
      .delete-button {
        background: none;
        border: none;
        padding: 0.25rem 0.5rem;
        font: inherit;
        font-size: 0.875rem;
        color: var(--status-danger-color);
        text-decoration: underline;
        cursor: pointer;
        border-radius: 0.25rem;
      }
      .delete-button:hover {
        background-color: var(--status-danger-background-color);
      }
      .delete-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      }
      .delete-row button.primary,
      .delete-row button.secondary {
        font-size: 0.875rem;
        padding: 0.2rem 0.75rem;
      }
      .delete-row button.primary {
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .delete-row button.secondary {
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .add-profile-section {
        margin-top: 1.25rem;
        padding-top: 1rem;
        border-top: 1px solid var(--color-light-gray);
      }
      .add-profile-heading {
        margin: 0 0 0.25rem;
        font-size: 0.95rem;
        font-weight: 700;
        color: var(--color-primary-prussian-blue);
      }
      .add-profile-description {
        margin: 0 0 0.75rem;
        font-size: 0.85rem;
        color: var(--color-gray);
      }
    `,
  ];

  #renameInputRef: Ref<HTMLInputElement> = createRef();
  #newProfileInputRef: Ref<HTMLInputElement> = createRef();

  @property({ type: Object })
  activeSession: SessionProfile = getActiveSession();

  @property({ type: Boolean, attribute: "can-delete" })
  canDelete: boolean = false;

  @state()
  newProfileName: string = "";

  @state()
  newProfileErrorMessage: string = "";

  @state()
  renameValue: string = this.activeSession.name;

  @state()
  renameErrorMessage: string = "";

  @state()
  isConfirmingDelete: boolean = false;

  #dispatchSessionUpdate(session: SessionProfile) {
    this.dispatchEvent(
      new CustomEvent<{ session: SessionProfile }>(
        CUSTOM_EVENT.UPDATE_SESSION,
        {
          detail: { session },
          bubbles: true,
          composed: true,
        },
      ),
    );
  }

  #handleAddInput(event: Event) {
    this.newProfileName = (event.target as HTMLInputElement).value;
    if (this.newProfileErrorMessage) {
      this.newProfileErrorMessage = "";
    }
  }

  #handleRenameInput(event: Event) {
    this.renameValue = (event.target as HTMLInputElement).value;
    if (this.renameErrorMessage) {
      this.renameErrorMessage = "";
    }
  }

  #handleAddSubmit(event: Event) {
    event.preventDefault();
    const validationResult = ProfileNameSchema.safeParse(this.newProfileName);
    if (!validationResult.success) {
      this.newProfileErrorMessage = validationResult.error.issues[0].message;
      this.#newProfileInputRef.value?.focus();
      return;
    }

    if (isSessionNameTaken(validationResult.data)) {
      this.newProfileErrorMessage = "A profile with that name already exists.";
      this.#newProfileInputRef.value?.focus();
      return;
    }

    const created = createSession(validationResult.data);
    if (!created) {
      return;
    }
    this.newProfileName = "";
    this.newProfileErrorMessage = "";
    this.isConfirmingDelete = false;
    this.#dispatchSessionUpdate(created);
  }

  #handleRenameSubmit(event: Event) {
    event.preventDefault();
    const validationResult = ProfileNameSchema.safeParse(this.renameValue);
    if (!validationResult.success) {
      this.renameErrorMessage = validationResult.error.issues[0].message;
      this.#renameInputRef.value?.focus();
      return;
    }

    if (isSessionNameTaken(validationResult.data, this.activeSession.id)) {
      this.renameErrorMessage = "A profile with that name already exists.";
      this.#renameInputRef.value?.focus();
      return;
    }

    const renamed = renameSession(this.activeSession.id, validationResult.data);
    if (!renamed) {
      return;
    }
    this.renameErrorMessage = "";
    this.#dispatchSessionUpdate(renamed);
  }

  async #handleConfirmDelete() {
    if (!deleteSession(this.activeSession.id)) {
      return;
    }
    this.isConfirmingDelete = false;
    this.#dispatchSessionUpdate(getActiveSession());
    await this.updateComplete;
    this.#renameInputRef.value?.focus();
  }

  #renderDeleteControls() {
    if (!this.canDelete) {
      return nothing;
    }

    if (!this.isConfirmingDelete) {
      return html`
        <div class="delete-row">
          <button
            type="button"
            class="delete-button"
            @click=${() => {
              this.isConfirmingDelete = true;
            }}
          >
            Delete ${this.activeSession.name}
          </button>
        </div>
      `;
    }

    return html`
      <div class="delete-row">
        <span>Delete ${this.activeSession.name} and their points?</span>
        <button
          type="button"
          class="primary"
          @click=${this.#handleConfirmDelete}
        >
          Yes, delete
        </button>
        <button
          type="button"
          class="secondary"
          @click=${() => {
            this.isConfirmingDelete = false;
          }}
        >
          Cancel
        </button>
      </div>
    `;
  }

  render() {
    const isRenameInvalid = Boolean(this.renameErrorMessage);
    const isNewProfileInvalid = Boolean(this.newProfileErrorMessage);

    return html`
      <form class="field-group" @submit=${this.#handleRenameSubmit}>
        <label for="rename-profile-name">Rename active profile</label>
        <div class="input-row">
          <input
            ${ref(this.#renameInputRef)}
            id="rename-profile-name"
            type="text"
            class=${classMap({ invalid: isRenameInvalid })}
            aria-invalid=${isRenameInvalid ? "true" : "false"}
            aria-describedby=${isRenameInvalid ? "rename-profile-error" : nothing}
            .value=${this.renameValue}
            @input=${this.#handleRenameInput}
          />
          <button type="submit" class="secondary">Save</button>
        </div>
        <div
          id="rename-profile-error"
          role="alert"
          class=${classMap({
            "invalid-feedback": true,
            hidden: !isRenameInvalid,
          })}
        >
          ${this.renameErrorMessage}
        </div>
      </form>

      ${this.#renderDeleteControls()}

      <div class="add-profile-section">
        <h3 class="add-profile-heading">
          Have more than one user using this device?
        </h3>
        <p class="add-profile-description">
          Add a profile so everyone can track their own scores and verses.
        </p>
        <form class="field-group" @submit=${this.#handleAddSubmit}>
          <label for="new-profile-name">Add a new profile</label>
          <div class="input-row">
            <input
              ${ref(this.#newProfileInputRef)}
              id="new-profile-name"
              type="text"
              placeholder="Name"
              class=${classMap({ invalid: isNewProfileInvalid })}
              aria-invalid=${isNewProfileInvalid ? "true" : "false"}
              aria-describedby=${
                isNewProfileInvalid ? "new-profile-error" : nothing
              }
              .value=${this.newProfileName}
              @input=${this.#handleAddInput}
            />
            <button type="submit" class="primary">Add</button>
          </div>
          <div
            id="new-profile-error"
            role="alert"
            class=${classMap({
              "invalid-feedback": true,
              hidden: !isNewProfileInvalid,
            })}
          >
            ${this.newProfileErrorMessage}
          </div>
        </form>
      </div>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("activeSession")) {
      return;
    }
    this.renameValue = this.activeSession.name;
    this.renameErrorMessage = "";
    this.isConfirmingDelete = false;
  }
}
