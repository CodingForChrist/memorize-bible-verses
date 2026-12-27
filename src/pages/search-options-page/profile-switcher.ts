import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { CUSTOM_EVENT } from "../../constants";
import {
  getActiveSession,
  getSessions,
  setActiveSession,
  type SessionProfile,
} from "../../services/sessions";
import { formControlStyles } from "../../components/shared-styles";

import "./profile-manage-panel";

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
      .manage-toggle:hover {
        opacity: 0.75;
      }
      .manage-toggle:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      }
    `,
  ];

  @state()
  sessions: SessionProfile[] = getSessions();

  @state()
  activeSession: SessionProfile = getActiveSession();

  @state()
  isManaging: boolean = false;

  get #userIcon() {
    // user (solid) from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"
          clip-rule="evenodd"
        />
      </svg>
    `;
  }

  #syncFromStorage() {
    this.sessions = getSessions();
    this.activeSession = getActiveSession();
  }

  #handleSelectChange(event: Event) {
    const nextId = (event.target as HTMLSelectElement).value;
    if (!setActiveSession(nextId)) {
      return;
    }
    this.#syncFromStorage();
    this.dispatchEvent(
      new CustomEvent<{ session: SessionProfile }>(
        CUSTOM_EVENT.UPDATE_SESSION,
        {
          detail: { session: this.activeSession },
          bubbles: true,
          composed: true,
        },
      ),
    );
  }

  #handleToggleManage() {
    this.isManaging = !this.isManaging;
  }

  render() {
    return html`
      <div class="switcher-row">
        <div class="profile-select-wrap">
          ${this.#userIcon}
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
