import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import logoURL from "../images/logo.svg";
import { informationCircleIcon } from "./icons";
import {
  hyperlinkStyles,
  buttonStyles,
  visuallyHiddenStyles,
} from "./shared-styles";

import "./modal-dialog";
import "./console-logger";
import "./collapsible-content";

@customElement("app-footer")
export class AppFooter extends LitElement {
  static styles = [
    hyperlinkStyles,
    buttonStyles,
    visuallyHiddenStyles,
    css`
      :host {
        display: block;
        margin-top: auto;
      }
      footer {
        padding-top: clamp(4rem, 12vh, 10rem);
      }
      button.svg-icon-container {
        --svg-icon-container-focus-box-shadow: 0 0 0 0.2rem
          rgba(var(--color-primary-mint-cream-rgb), 0.5);
        color: var(--color-primary-mint-cream);
        border-radius: 50%;
        padding: 0.5rem;
        margin: 0 auto;
        transition:
          color 150ms ease,
          background-color 150ms ease;
      }
      @media (hover: hover) {
        button.svg-icon-container:hover {
          color: var(--color-primary-bright-pink);
          background-color: rgba(var(--color-primary-bright-pink-rgb), 0.14);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        button.svg-icon-container {
          transition: none;
        }
      }
      .dialog-content {
        text-align: center;
      }
      .dialog-content img {
        width: 10rem;
        height: auto;
        margin-bottom: 2rem;
      }
      .dialog-content p {
        margin: 0 0 2rem 0;
        text-wrap: balance;
      }
      .dialog-content p:last-child {
        margin-bottom: 0;
      }
      .app-version {
        font-size: 0.875rem;
        color: var(--color-gray);
      }
      figure {
        margin: 0 0 1rem;
      }
      .blockquote {
        margin: 0 0 0.5rem 0;
        font-size: 1.25rem;
      }
      .blockquote p {
        margin: 0;
      }
      .blockquote-footer::before {
        content: "— ";
      }
      .blockquote-footer {
        margin-bottom: 2rem;
        font-size: 0.875rem;
        color: var(--color-gray);
      }
    `,
  ];

  @state()
  isDialogOpen: boolean = false;

  @state()
  isDebugLoggingExpanded: boolean = false;

  version = import.meta.env.PACKAGE_VERSION;

  #handleButtonClickToShowDialog() {
    this.isDialogOpen = true;
  }

  #handleCloseDialog() {
    this.isDialogOpen = false;
  }

  #handleDebugLoggingToggle(event: CustomEvent<{ expanded: boolean }>) {
    this.isDebugLoggingExpanded = event.detail.expanded;
  }

  #renderModalContent() {
    if (!this.isDialogOpen) {
      return;
    }

    return html`
      <span slot="heading">About the app</span>
      <div slot="body" class="dialog-content">
        <img
          src=${logoURL}
          alt="Memorize Bible Verses"
          width="223"
          height="163"
        />

        <figure>
          <blockquote class="blockquote">
            <p>
              Your word I have hidden in my heart, that I might not sin against
              You.
            </p>
          </blockquote>
          <figcaption class="blockquote-footer">Psalm 119:11 NKJV</figcaption>
        </figure>

        <p>
          This Bible memorization app is a free tool to help you memorize
          Scripture and grow in your faith.
        </p>
        <p>
          <a
            href="https://github.com/CodingForChrist/memorize-bible-verses"
            target="_blank"
            rel="noopener noreferrer"
            >View the source code on GitHub<span class="sr-only">
              (opens in a new tab)</span
            ></a
          >
        </p>
        <p class="app-version">Version ${this.version}</p>
        <collapsible-content
          heading="Debug Logging"
          ?expanded=${this.isDebugLoggingExpanded}
          @expanded-change=${this.#handleDebugLoggingToggle}
        >
          ${when(
            this.isDebugLoggingExpanded,
            () => html`<console-logger></console-logger>`,
          )}
        </collapsible-content>
      </div>
    `;
  }

  render() {
    return html`
      <modal-dialog
        ?open=${this.isDialogOpen}
        @close=${this.#handleCloseDialog}
      >
        ${this.#renderModalContent()}
      </modal-dialog>
      <footer>
        <button
          type="button"
          aria-label="About the app"
          class="svg-icon-container"
          @click=${this.#handleButtonClickToShowDialog}
        >
          ${informationCircleIcon}
        </button>
      </footer>
    `;
  }
}
