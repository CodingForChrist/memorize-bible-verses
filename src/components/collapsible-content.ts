import { LitElement, html, css } from "lit";
import { customElement, property } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";

@customElement("collapsible-content")
export class CollapsibleContent extends LitElement {
  static styles = css`
    :host {
      --active-color: var(--color-primary-prussian-blue);
      --active-background-color: rgba(var(--color-primary-sky-blue-rgb), 0.28);
      --border-color: var(--color-light-gray);
      --border-top-right-radius: 1.5rem;
      --border-top-left-radius: 1.5rem;
      --border-bottom-right-radius: 1.5rem;
      --border-bottom-left-radius: 1.5rem;

      display: block;
      border: 1px solid var(--border-color);
      border-top-right-radius: var(--border-top-right-radius);
      border-top-left-radius: var(--border-top-left-radius);
      border-bottom-right-radius: var(--border-bottom-right-radius);
      border-bottom-left-radius: var(--border-bottom-left-radius);
    }
    .heading {
      font: inherit;
      color: var(--color-gray);
      margin: 0;
    }
    .heading button {
      font-size: 1rem;
      line-height: 1.5;
      color: inherit;
      border: none;
      background-color: transparent;
      cursor: pointer;
      width: 100%;
      text-align: left;
      padding: 1rem 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top-right-radius: var(--border-top-right-radius);
      border-top-left-radius: var(--border-top-left-radius);
      border-bottom-right-radius: var(--border-bottom-right-radius);
      border-bottom-left-radius: var(--border-bottom-left-radius);
    }
    .heading button[aria-expanded="true"] {
      color: var(--active-color);
      background-color: var(--active-background-color);
      border-bottom-right-radius: 0;
      border-bottom-left-radius: 0;
      border-bottom: 1px solid var(--border-color);
    }
    .heading button:focus-visible {
      outline: 0;
      box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
      position: relative;
    }
    .heading svg {
      width: 1.25rem;
      height: 1.25rem;
      transition: transform 200ms ease;
    }
    .heading button[aria-expanded="true"] svg {
      transform: rotate(180deg);
    }
    @keyframes content-reveal {
      from {
        opacity: 0;
        transform: translateY(-6px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    .content-wrapper {
      display: none;
    }
    .content-wrapper.expanded {
      display: block;
    }
    .content {
      padding: 1rem 1.25rem;
    }
    .content-wrapper.expanded .content {
      animation: content-reveal 200ms ease-out;
    }
    @media (prefers-reduced-motion: reduce) {
      .content-wrapper.expanded .content {
        animation: none;
      }
      .heading svg {
        transition: none;
      }
    }
  `;

  #contentId = `content-${crypto.randomUUID()}`;

  @property({ reflect: true, type: Boolean })
  expanded: boolean = false;

  @property({ reflect: true })
  heading = "Default heading";

  get #chevronDownIcon() {
    // chevron-down from https://heroicons.com/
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
          d="m19.5 8.25-7.5 7.5-7.5-7.5"
        />
      </svg>
    `;
  }

  #toggle() {
    this.expanded = !this.expanded;
    this.dispatchEvent(
      new CustomEvent<{ expanded: boolean }>("expanded-change", {
        detail: { expanded: this.expanded },
      }),
    );
  }

  render() {
    return html`
      <h2 class="heading">
        <button
          type="button"
          aria-expanded="${this.expanded}"
          aria-controls=${this.#contentId}
          @click="${this.#toggle}"
        >
          ${this.heading} ${this.#chevronDownIcon}
        </button>
      </h2>
      <div
        id=${this.#contentId}
        class=${classMap({
          "content-wrapper": true,
          expanded: this.expanded,
        })}
        ?inert=${!this.expanded}
      >
        <div class="content">
          <slot></slot>
        </div>
      </div>
    `;
  }
}
