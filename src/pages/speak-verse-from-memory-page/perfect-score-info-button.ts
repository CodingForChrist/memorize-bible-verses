import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";

import {
  checkCircleIcon,
  informationCircleIcon,
  starIcon,
} from "../../components/icons";
import "../../components/modal-dialog";

@customElement("perfect-score-info-button")
export class PerfectScoreInfoButton extends LitElement {
  static styles = css`
    :host {
      display: inline-block;
    }
    .scoring-info-button {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      background: none;
      border: 0;
      padding: 0.25rem 0.65rem;
      border-radius: 999px;
      font-family: var(--font-body);
      font-size: 0.95rem;
      color: var(--color-primary-prussian-blue);
      text-decoration: underline;
      text-underline-offset: 0.2em;
      cursor: pointer;
      transition: background-color 150ms ease;
    }
    .scoring-info-button svg {
      width: 1.25rem;
      height: 1.25rem;
      flex-shrink: 0;
    }
    @media (hover: hover) {
      .scoring-info-button:hover {
        background-color: rgba(var(--color-primary-prussian-blue-rgb), 0.08);
      }
    }
    .scoring-info-button:focus-visible {
      outline: 0;
      box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.45);
    }
    @media (prefers-reduced-motion: reduce) {
      .scoring-info-button {
        transition: none;
      }
    }
    .scoring-info-content {
      text-align: left;
      line-height: 1.5;
    }
    .scoring-info-content ul {
      list-style: none;
      margin: 0 0 1.25rem;
      padding-left: 0;
    }
    .scoring-info-content li {
      display: flex;
      align-items: flex-start;
      gap: 0.55rem;
      margin-bottom: 0.65rem;
    }
    .scoring-info-content li svg {
      width: 1.25rem;
      height: 1.25rem;
      flex-shrink: 0;
      margin-top: 0.1rem;
      color: var(--color-secondary-jade);
    }
    .scoring-info-content li.score-goal svg {
      color: var(--color-primary-sunglow-darker-two);
    }
    .scoring-info-content h3 {
      margin: 0 0 0.5rem;
      font-size: 1rem;
      color: var(--color-primary-prussian-blue);
    }
    .scoring-example {
      margin: 0;
      padding: 0.9rem 1rem;
      border-left: 3px solid var(--color-secondary-blue-green);
      background-color: rgba(var(--color-primary-sky-blue-rgb), 0.16);
      border-radius: 0.5rem;
      font-family: "Noto Serif", ui-serif, Georgia, serif;
    }
    .scoring-example p {
      margin: 0;
    }
    .scoring-example-note {
      margin: 0.5rem 0 0;
      font-size: 0.85rem;
      color: var(--color-gray);
    }
  `;

  @state()
  isDialogOpen: boolean = false;

  #renderDialogContent() {
    if (!this.isDialogOpen) {
      return;
    }

    return html`
      <span slot="heading">How to get a perfect score</span>
      <div slot="body" class="scoring-info-content">
        <ul>
          <li>
            ${checkCircleIcon}
            <span>
              Say the
              <strong>verse reference at the beginning and the end</strong>.
            </span>
          </li>
          <li>
            ${checkCircleIcon}
            <span>
              Speak slowly and clearly, then press <strong>Stop</strong>.
            </span>
          </li>
          <li>
            ${checkCircleIcon}
            <span>Capitalization and punctuation don't affect your score.</span>
          </li>
          <li>
            ${checkCircleIcon}
            <span>
              You can <strong>edit the text</strong> or
              <strong>type directly</strong> before going to Step 3.
            </span>
          </li>
          <li class="score-goal">
            ${starIcon}
            <span>
              Score <strong>100%</strong> to earn points for the verse.
            </span>
          </li>
        </ul>
        <h3>Example</h3>
        <blockquote class="scoring-example">
          <p>
            “John 15:12. This is My commandment, that you love one another as I
            have loved you. John 15:12.”
          </p>
        </blockquote>
        <p class="scoring-example-note">Example shown in NKJV.</p>
      </div>
    `;
  }

  render() {
    return html`
      <button
        type="button"
        class="scoring-info-button"
        aria-haspopup="dialog"
        @click=${() => {
          this.isDialogOpen = true;
        }}
      >
        ${informationCircleIcon}
        <span>How to get a perfect score</span>
      </button>

      <modal-dialog
        ?open=${this.isDialogOpen}
        @close=${() => {
          this.isDialogOpen = false;
        }}
      >
        ${this.#renderDialogContent()}
      </modal-dialog>
    `;
  }
}
