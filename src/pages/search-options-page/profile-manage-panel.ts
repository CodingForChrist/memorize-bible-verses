import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { createRef, ref, type Ref } from "lit/directives/ref.js";

import { CUSTOM_EVENT } from "../../constants";
import {
  createSession,
  deleteSession,
  getActiveSession,
  isSessionNameTaken,
  renameSession,
  type SessionProfile,
} from "../../services/sessions";
import { buttonStyles } from "../../components/shared-styles";

import "./profile-name-form";
import type { ProfileNameForm } from "./profile-name-form";

@customElement("profile-manage-panel")
export class ProfileManagePanel extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
        margin-top: 0.75rem;
        padding-top: 0.75rem;
        border-top: 1px solid var(--color-lighter-gray);
        text-align: left;
      }
      .delete-row {
        padding-top: 0.5rem;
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
      @media (hover: hover) {
        .delete-button:hover {
          background-color: var(--status-danger-background-color);
        }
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

  #renameFormRef: Ref<ProfileNameForm> = createRef();
  #newProfileFormRef: Ref<ProfileNameForm> = createRef();
  #checkAddDuplicate = (name: string) => isSessionNameTaken(name);
  #checkRenameDuplicate = (name: string) =>
    isSessionNameTaken(name, this.activeSession.id);

  @property({ type: Object })
  activeSession: SessionProfile = getActiveSession();

  @property({ type: Boolean, attribute: "can-delete" })
  canDelete: boolean = false;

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

  #handleAddSubmit(event: CustomEvent<{ name: string }>) {
    const created = createSession(event.detail.name);
    if (!created) {
      return;
    }
    this.#newProfileFormRef.value?.clear();
    this.isConfirmingDelete = false;
    this.#dispatchSessionUpdate(created);
  }

  #handleRenameSubmit(event: CustomEvent<{ name: string }>) {
    const renamed = renameSession(this.activeSession.id, event.detail.name);
    if (!renamed) {
      return;
    }
    this.#dispatchSessionUpdate(renamed);
  }

  async #handleConfirmDelete() {
    if (!deleteSession(this.activeSession.id)) {
      return;
    }
    this.isConfirmingDelete = false;
    this.#dispatchSessionUpdate(getActiveSession());
    await this.updateComplete;
    this.#renameFormRef.value?.focusInput();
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
    return html`
      <profile-name-form
        ${ref(this.#renameFormRef)}
        input-id="rename-profile-name"
        label="Rename active profile"
        submit-label="Save"
        button-variant="secondary"
        .initialValue=${this.activeSession.name}
        .checkDuplicate=${this.#checkRenameDuplicate}
        @submit-profile-name=${this.#handleRenameSubmit}
      ></profile-name-form>

      ${this.#renderDeleteControls()}

      <div class="add-profile-section">
        <h3 class="add-profile-heading">
          Have more than one user using this device?
        </h3>
        <p class="add-profile-description">
          Add a profile so everyone can track their own scores and verses.
        </p>
        <profile-name-form
          ${ref(this.#newProfileFormRef)}
          input-id="new-profile-name"
          label="Add a new profile"
          placeholder="Name"
          submit-label="Add"
          button-variant="primary"
          .checkDuplicate=${this.#checkAddDuplicate}
          @submit-profile-name=${this.#handleAddSubmit}
        ></profile-name-form>
      </div>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("activeSession")) {
      return;
    }
    this.isConfirmingDelete = false;
  }
}
