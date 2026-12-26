import { LitElement, css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";

import { visuallyHiddenStyles } from "./shared-styles";

@customElement("loading-spinner")
export class LoadingSpinner extends LitElement {
  static styles = [
    visuallyHiddenStyles,
    css`
      :host {
        --spinner-width: 1.75rem;
        --spinner-height: 1.75rem;
        --spinner-border-width: 3px;
        display: block;
        margin: 2rem 0;
      }
      .loading-spinner-container {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 0.75rem;
        opacity: 0;
        animation: fade-in 150ms ease-out 180ms forwards;
      }
      :host([decorative]) .loading-spinner-container {
        opacity: 1;
        animation: none;
      }
      .loading-spinner {
        box-sizing: border-box;
        flex-shrink: 0;
        height: var(--spinner-height);
        width: var(--spinner-width);
        border: var(--spinner-border-width) solid
          color-mix(in srgb, currentColor 20%, transparent);
        border-top-color: currentColor;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      .loading-label {
        font-size: 1rem;
        text-align: center;
      }
      @keyframes fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      @keyframes spin {
        100% {
          transform: rotate(360deg);
        }
      }
      @keyframes pulse {
        0%,
        100% {
          opacity: 1;
        }
        50% {
          opacity: 0.4;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .loading-spinner-container {
          opacity: 1;
          animation: none;
        }
        .loading-spinner {
          border-color: color-mix(in srgb, currentColor 55%, transparent);
          animation: pulse 2s ease-in-out infinite;
        }
      }
    `,
  ];

  @property()
  label?: string;

  @property({ type: Boolean, reflect: true })
  decorative = false;

  #renderLabel() {
    if (this.decorative) {
      return nothing;
    }

    return this.label
      ? html`<span class="loading-label">${this.label}</span>`
      : html`<span class="sr-only">Loading…</span>`;
  }

  render() {
    return html`
      <div
        class="loading-spinner-container"
        role=${this.decorative ? nothing : "status"}
        aria-hidden=${this.decorative ? "true" : nothing}
      >
        <div class="loading-spinner" aria-hidden="true"></div>
        ${this.#renderLabel()}
      </div>
    `;
  }
}
