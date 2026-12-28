import { LitElement, css, html } from "lit";
import { customElement } from "lit/decorators.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";
import logoURL from "../../images/logo.svg";

import "../../components/video-player";

@customElement("instructions-page")
export class InstructionsPage extends BasePage(LitElement) {
  static styles = [
    buttonStyles,
    css`
      :host {
        margin: 1rem auto;
        text-align: center;
        padding: 0 1rem;
        display: block;

        @media (min-width: ${breakpointsREM.large}rem) {
          max-width: none;
        }
      }
      header {
        text-align: center;
      }

      header img {
        margin-bottom: 2rem;
        width: 10rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin: 1rem 0 2rem;
          width: 14rem;
        }
      }
      h2 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: 1.3rem;
        font-weight: 400;
        margin: 0;

        @media (min-width: ${breakpointsREM.large}rem) {
          font-size: 1.6rem;
          margin-bottom: 1rem;
        }
      }
      p {
        margin: 0;
        text-wrap: balance;
      }
      button {
        margin-top: 3rem;
        min-width: 12rem;
      }
      video-player {
        margin-top: 3rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin-top: 5rem;
        }
      }
      .grid-container {
        display: grid;
        gap: 2rem;

        @media (min-width: ${breakpointsREM.medium}rem) {
          margin: 0 2rem;
        }

        @media (min-width: ${breakpointsREM.large}rem) {
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
          margin: 2.5rem 0;
        }
      }
    `,
  ];

  pageTitle = "Instructions";

  render() {
    return html`
      <header>
        <img src=${logoURL} alt="Memorize Bible Verses" />
      </header>
      <div class="grid-container">
        <div>
          <h2>Search</h2>
          <p>
            Choose from a collection of verses or enter verses you want to learn
          </p>
        </div>
        <div>
          <h2>Speak</h2>
          <p>
            Record yourself reciting the verse or typing in the verse from
            memory
          </p>
        </div>
        <div>
          <h2>Score</h2>
          <p>
            Can you get a perfect score? Find out how well you know each verse
          </p>
        </div>
      </div>
      <button
        type="button"
        class="primary"
        @click=${() =>
          this.navigateToPage({
            nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
          })}
      >
        Get Started
      </button>
      <video-player
        video-id="oVg6cT8aDH8"
        video-title="How-to video for bible verse memorization app"
      ></video-player>
    `;
  }
}
