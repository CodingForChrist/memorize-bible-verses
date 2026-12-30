import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { classMap } from "lit/directives/class-map.js";

import { breakpointsREM, buttonStyles } from "../components/shared-styles";
import "../components/storage-warning-banner";

@customElement("verse-text-page-template")
export class VerseTextPageTemplate extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
      }
      h1 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: 2rem;
        font-weight: 400;
        margin: 2rem 0 1rem;
        text-align: center;

        @media (min-width: ${breakpointsREM.large}rem) {
          font-size: 2.5rem;
          margin: 2rem 0;
        }
      }
      .page-description {
        margin: 0 1.5rem;
        text-align: center;
        text-wrap: balance;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin: 0 2.5rem;
        }
      }
      .page-description ::slotted(p) {
        margin: 0 0 1rem;
        text-wrap: balance;
      }
      .main-content-container {
        margin: 0;
        border-radius: 1.5rem;

        @media (min-width: ${breakpointsREM.small}rem) {
          margin-left: 1rem;
          margin-right: 1rem;
        }
      }
      .main-content-container.sticky {
        background-color: var(--color-primary-mint-cream);
      }
      .page-content {
        background-color: var(--color-primary-mint-cream);
        border-radius: 1.5rem;
        color: var(--color-gray);
        text-align: left;
        min-height: 16rem;
        margin: 2rem 0;
        padding: 1.5rem 1rem;

        @media (min-width: ${breakpointsREM.small}rem) {
          padding: 1.5rem;
        }
      }
      storage-warning-banner {
        --storage-warning-margin: 0 0 1rem;
      }
      .page-navigation {
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-sizing: border-box;
        min-height: 2.5rem;
        position: sticky;
        bottom: 0;
        z-index: 10;
      }
      .page-navigation button {
        --base-padding: 0.55rem 1.4rem;
        min-width: 7.5rem;
      }
      @keyframes forward-button-pulse {
        0%,
        100% {
          box-shadow: 0 0 0 0 rgba(var(--primary-box-shadow-color-rgb), 0.7);
        }
        50% {
          box-shadow: 0 0 0 0.45rem rgba(var(--primary-box-shadow-color-rgb), 0);
        }
      }
      #button-forward.highlight {
        animation: forward-button-pulse 2.2s ease-in-out 3;
      }
      #button-forward.highlight:hover,
      #button-forward.highlight:disabled {
        animation: none;
      }
      @media (prefers-reduced-motion: reduce) {
        #button-forward.highlight {
          animation: none;
        }
      }
      .page-navigation.sticky {
        background-color: var(--color-primary-mint-cream);
        border-top: 2px solid rgba(0, 0, 0, 0.2);
        box-shadow: 0 -5px 10px rgba(0, 0, 0, 0.2);
        padding: 0.5rem;
        padding-bottom: calc(0.5rem + env(safe-area-inset-bottom));
        margin-inline: 0;
      }
      .page-navigation.sticky button {
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .page-navigation.hide {
        visibility: hidden;
      }
    `,
  ];

  #navigationStickyElementReference: Ref<HTMLDivElement> = createRef();
  #forwardButtonReference: Ref<HTMLButtonElement> = createRef();
  #observer?: IntersectionObserver;

  @property({
    type: Boolean,
    attribute: "should-hide-page-navigation",
    reflect: true,
  })
  shouldHidePageNavigation: boolean = false;

  @property({
    type: Boolean,
    attribute: "highlight-forward-button",
    reflect: true,
  })
  highlightForwardButton: boolean = false;

  @property({ type: Number, attribute: false })
  highlightForwardButtonTrigger: number = 0;

  @property({
    type: Boolean,
    attribute: "disable-forward-button",
    reflect: true,
  })
  disableForwardButton: boolean = false;

  @state()
  isPageNavigationSticky: boolean = false;

  #setupIntersectionObserver() {
    if (this.#observer || !this.#navigationStickyElementReference.value) {
      return;
    }

    this.#observer = new IntersectionObserver(
      this.#handleIntersection.bind(this),
    );
    this.#observer.observe(this.#navigationStickyElementReference.value);
  }

  #disconnectIntersectionObserver() {
    if (!this.#observer) {
      return;
    }

    this.#observer.disconnect();
    this.#observer = undefined;
  }

  #handleIntersection(entries: IntersectionObserverEntry[]) {
    const latestEntry = entries.at(-1);
    if (!latestEntry) {
      return;
    }

    this.isPageNavigationSticky = !latestEntry.isIntersecting;
  }

  #handleBackClick() {
    this.dispatchEvent(new Event("page-navigation-back-button-click"));
  }

  #handleForwardClick() {
    this.dispatchEvent(new Event("page-navigation-forward-button-click"));
  }

  #restartForwardButtonAnimation() {
    const button = this.#forwardButtonReference.value;
    if (!button) {
      return;
    }

    button.style.animation = "none";
    // Force reflow so the CSS keyframe animation restarts cleanly
    button.getBoundingClientRect();
    button.style.animation = "";
  }

  render() {
    return html`
      <header>
        <h1><slot name="page-heading">PAGE HEADING MISSING</slot></h1>

        <div class="page-description">
          <slot name="page-description">PAGE DESCRIPTION MISSING</slot>
        </div>
      </header>

      <main
        class=${classMap({
          sticky: this.isPageNavigationSticky,
          "main-content-container": true,
        })}
      >
        <div class="page-content">
          <storage-warning-banner></storage-warning-banner>
          <slot name="page-content">PAGE CONTENT MISSING</slot>
        </div>

        <nav
          aria-label="Step navigation"
          class=${classMap({
            sticky: this.isPageNavigationSticky,
            hide: this.shouldHidePageNavigation,
            "page-navigation": true,
          })}
        >
          <button
            id="button-back"
            type="button"
            class="secondary"
            @click=${this.#handleBackClick}
          >
            <slot name="page-navigation-back-button">
              PAGE NAVIGATION BACK BUTTON MISSING
            </slot>
          </button>
          <button
            ${ref(this.#forwardButtonReference)}
            id="button-forward"
            type="button"
            ?disabled=${this.disableForwardButton}
            class=${classMap({
              primary: true,
              highlight:
                this.highlightForwardButton && !this.disableForwardButton,
            })}
            @click=${this.#handleForwardClick}
          >
            <slot name="page-navigation-forward-button">
              PAGE NAVIGATION FORWARD BUTTON MISSING
            </slot>
          </button>
        </nav>

        <!-- used to track when page-navigation element becomes sticky -->
        <div ${ref(this.#navigationStickyElementReference)}></div>
      </main>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#setupIntersectionObserver();
  }

  firstUpdated() {
    this.#setupIntersectionObserver();
  }

  updated(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has("highlightForwardButtonTrigger") &&
      this.highlightForwardButton &&
      !this.disableForwardButton
    ) {
      this.#restartForwardButtonAnimation();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#disconnectIntersectionObserver();
  }
}
