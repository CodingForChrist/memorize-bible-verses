import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";

type AlertType = "success" | "info" | "warning" | "danger";

@customElement("alert-message")
export class AlertMessage extends LitElement {
  static styles = css`
    :host {
      --success-color: #084a22;
      --success-background-color: #d0f1dd;
      --success-border-color: #a1e3bb;

      --info-color: #003e58;
      --info-background-color: #ccebf8;
      --info-border-color: #99d7f1;

      --warning-color: #60410c;
      --warning-background-color: #fcedd2;
      --warning-border-color: #f9daa5;

      --danger-color: #651717;
      --danger-background-color: #fed7d7;
      --danger-border-color: #feb0b0;

      display: block;
    }
    .alert-container {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      text-align: left;
      line-height: 1.5;
      border-radius: 1.5rem;
      padding: 1rem 1.25rem;
      border: 1px solid var(--info-border-color);
    }
    .alert-container svg {
      width: 1.5rem;
      height: 1.5rem;
      flex-shrink: 0;
    }
    .alert-content {
      flex: 1;
      min-width: 0;
      overflow-wrap: break-word;
    }
    ::slotted(p) {
      margin: 0 0 0.5rem;
    }
    ::slotted(p:last-child) {
      margin-bottom: 0;
    }
    ::slotted(loading-spinner) {
      display: inline-block;
      vertical-align: top;
      transform: translateY(calc((1.5em - var(--spinner-height, 1rem)) / 2));
    }
    .alert-success {
      color: var(--success-color);
      background-color: var(--success-background-color);
      border-color: var(--success-border-color);
    }
    .alert-info {
      color: var(--info-color);
      background-color: var(--info-background-color);
      border-color: var(--info-border-color);
    }
    .alert-warning {
      color: var(--warning-color);
      background-color: var(--warning-background-color);
      border-color: var(--warning-border-color);
    }
    .alert-danger {
      color: var(--danger-color);
      background-color: var(--danger-background-color);
      border-color: var(--danger-border-color);
    }
  `;

  @property({ reflect: true })
  type: AlertType = "info";

  get #icon() {
    // source: https://heroicons.com/

    switch (this.type) {
      case "success": {
        // check-circle
        return html`
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
          </svg>
        `;
      }
      case "info": {
        // information-circle
        return html`
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
            />
          </svg>
        `;
      }
      case "warning":
      case "danger": {
        // exclamation-circle
        return html`
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.5"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
            />
          </svg>
        `;
      }

      default: {
        throw new Error("Invalid alert type");
      }
    }
  }

  render() {
    const role = this.type === "danger" ? "alert" : "status";
    return html`
      <div role=${role} class="alert-container alert-${this.type}">
        ${this.#icon}
        <div class="alert-content">
          <slot>ALERT MESSAGE MISSING</slot>
        </div>
      </div>
    `;
  }
}
