import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { CUSTOM_EVENT } from "../../constants";
import {
  getActiveSession,
  getActiveSessionDisplayName,
  getSessions,
  renameSession,
  setActiveSession,
  type SessionProfile,
} from "../../services/sessions";
import { userIcon } from "../../components/icons";
import { formControlStyles } from "../../components/shared-styles";

import "./profile-manage-panel";
import "./profile-name-form";

@customElement("profile-switcher")
export class ProfileSwitcher extends LitElement {
  static styles = [
    formControlStyles,
    css`
      :host {
        display: block;
        margin-bottom: 0.75rem;
      }
      .switcher-row {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .profile-select-wrap {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.15rem 0.25rem 0.15rem 0.65rem;
        border-radius: 999px;
        background-color: var(--color-primary-mint-cream);
        border: 1px solid var(--color-light-gray);
      }
      .profile-select-wrap:focus-within {
        border-color: var(--color-focus-border);
        box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      }
      .profile-select-wrap svg {
        width: 1rem;
        height: 1rem;
        flex-shrink: 0;
        color: var(--color-secondary-cerulean);
      }
      .profile-select-wrap select {
        width: auto;
        min-width: 6rem;
        max-width: 12rem;
        border: none;
        background-color: transparent;
        padding: 0.2rem 2rem 0.2rem 0.25rem;
        font-size: 0.9rem;
        font-weight: 700;
        color: var(--color-primary-prussian-blue);
      }
      .profile-select-wrap select:focus {
        box-shadow: none;
      }
      .manage-toggle {
        background: none;
        border: none;
        padding: 0.25rem 0.5rem;
        font: inherit;
        font-size: 0.875rem;
        color: var(--color-secondary-cerulean);
        text-decoration: underline;
        cursor: pointer;
        border-radius: 0.25rem;
      }
      @media (hover: hover) {
        .manage-toggle:hover {
          opacity: 0.75;
        }
      }
      .manage-toggle:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      }
      .setup-footer {
        margin-top: 0.45rem;
        text-align: right;
      }
    `,
  ];

  @state()
  sessions: SessionProfile[] = getSessions();

  @state()
  activeSession: SessionProfile = getActiveSession();

  @state()
  isManaging: boolean = false;

  get #isDefaultUnnamedProfile() {
    return getActiveSessionDisplayName() === undefined;
  }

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

  #syncFromStorage() {
    this.sessions = getSessions();
    this.activeSession = getActiveSession();
  }

  #handleSelectChange(event: Event) {
    if (!(event.target instanceof HTMLSelectElement)) {
      return;
    }
    const nextId = event.target.value;
    if (!setActiveSession(nextId)) {
      return;
    }
    this.#syncFromStorage();
    this.#dispatchSessionUpdate(this.activeSession);
  }

  #handleToggleManage() {
    this.isManaging = !this.isManaging;
  }

  #handleSetupSubmit(event: CustomEvent<{ name: string }>) {
    const renamed = renameSession(this.activeSession.id, event.detail.name);
    if (!renamed) {
      return;
    }
    this.#syncFromStorage();
    this.#dispatchSessionUpdate(renamed);
  }

  #renderDefaultSetup() {
    return html`
      <profile-name-form
        input-id="setup-profile-name"
        label="Personalize your profile"
        description="Add your name to keep track of your scores and favorites."
        placeholder="Your name"
        submit-label="Save"
        button-variant="primary"
        @submit-profile-name=${this.#handleSetupSubmit}
      ></profile-name-form>
      <div class="setup-footer">
        <button
          type="button"
          class="manage-toggle"
          aria-expanded=${this.isManaging}
          @click=${this.#handleToggleManage}
        >
          Manage profiles
        </button>
      </div>
    `;
  }

  render() {
    if (this.#isDefaultUnnamedProfile && !this.isManaging) {
      return this.#renderDefaultSetup();
    }

    return html`
      <div class="switcher-row">
        <div class="profile-select-wrap">
          ${userIcon}
          <select
            aria-label="Active profile"
            .value=${this.activeSession.id}
            @change=${this.#handleSelectChange}
          >
            ${this.sessions.map(
              (session) => html`
                <option
                  .value=${session.id}
                  ?selected=${session.id === this.activeSession.id}
                >
                  ${session.name}
                </option>
              `,
            )}
          </select>
        </div>
        <button
          type="button"
          class="manage-toggle"
          aria-expanded=${this.isManaging}
          @click=${this.#handleToggleManage}
        >
          ${this.isManaging ? "Done" : "Manage"}
        </button>
      </div>
      ${when(
        this.isManaging,
        () => html`
          <profile-manage-panel
            .activeSession=${this.activeSession}
            ?can-delete=${this.sessions.length > 1}
            @update-session=${this.#syncFromStorage}
          ></profile-manage-panel>
        `,
      )}
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#syncFromStorage();
    this.isManaging = false;
  }
}
