import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";

import { CUSTOM_EVENT } from "../constants";
import { isLocalStorageAvailable } from "../services/local-storage";

import "./alert-message";

const warningState = { isDismissed: false };

export function resetStorageWarningDismissed() {
  warningState.isDismissed = false;
}

@customElement("storage-warning-banner")
export class StorageWarningBanner extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    alert-message {
      --alert-border-radius: 0.75rem;
      --alert-padding: 0.65rem 1rem;
      margin: var(--storage-warning-margin, 0 0 0.75rem);
    }
    .storage-warning-content {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .storage-warning-content p {
      flex: 1;
      margin: 0;
      font-size: 0.9rem;
    }
    .storage-warning-dismiss {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      min-height: 2.25rem;
      padding: 0.25rem 0.5rem;
      border: none;
      border-radius: 0.25rem;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 0.85rem;
      text-decoration: underline;
      cursor: pointer;
    }
    @media (hover: hover) {
      .storage-warning-dismiss:hover {
        background-color: rgba(var(--color-primary-prussian-blue-rgb), 0.08);
      }
    }
    .storage-warning-dismiss:focus-visible {
      outline: 0;
      box-shadow: 0 0 0 0.2rem var(--color-focus-ring);
    }
  `;

  #listenersAbortController?: AbortController;

  #handleLocalStorageStatus = (
    event: CustomEventInit<{ isAvailable: boolean }>,
  ) => {
    const isAvailable = event.detail?.isAvailable;
    if (typeof isAvailable !== "boolean") {
      return;
    }

    if (!isAvailable && this.isLocalStorageAvailable) {
      warningState.isDismissed = false;
      this.isDismissed = false;
    }
    this.isLocalStorageAvailable = isAvailable;
  };

  #handleDismiss = () => {
    warningState.isDismissed = true;
    this.isDismissed = true;
  };

  @state()
  isLocalStorageAvailable: boolean = true;

  @state()
  isDismissed: boolean = warningState.isDismissed;

  render() {
    if (this.isLocalStorageAvailable || this.isDismissed) {
      return;
    }

    return html`
      <alert-message type="warning">
        <div class="storage-warning-content">
          <p>
            <strong>Changes won't be saved after you close this tab.</strong>
            Browser storage is full or unavailable, so your favorites, points,
            and profile changes are only kept for this session.
          </p>
          <button
            type="button"
            class="storage-warning-dismiss"
            aria-label="Dismiss storage warning"
            @click=${this.#handleDismiss}
          >
            Dismiss
          </button>
        </div>
      </alert-message>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.isLocalStorageAvailable = isLocalStorageAvailable();
    this.isDismissed = warningState.isDismissed;

    this.#listenersAbortController?.abort();
    this.#listenersAbortController = new AbortController();
    addEventListener(
      CUSTOM_EVENT.LOCAL_STORAGE_STATUS,
      this.#handleLocalStorageStatus,
      { signal: this.#listenersAbortController.signal },
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#listenersAbortController?.abort();
    this.#listenersAbortController = undefined;
  }
}
