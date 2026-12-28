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
      }
      header {
        text-align: center;
      }
      header h1 {
        margin: 0;
        line-height: 0;
      }
      header img {
        margin: clamp(0rem, -1.5rem + 7vw, 2rem) 0
          clamp(1rem, 0.25rem + 3.5vw, 2rem);
        width: clamp(10rem, 6rem + 18.75vw, 14rem);
      }
      .tagline {
        margin: 0 auto clamp(1.75rem, 0.25rem + 7vw, 3.5rem);
        max-width: 24rem;
        font-size: 1.05rem;
        color: var(--color-primary-prussian-blue);
        text-wrap: balance;
      }
      h2 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: clamp(1.35rem, 1.1rem + 1.2vw, 1.6rem);
        font-weight: 400;
        margin: 0 0 clamp(0.25rem, -0.5rem + 3.5vw, 0.85rem);
      }
      p {
        margin: 0;
        text-wrap: balance;
      }
      li p {
        max-width: 22rem;
        margin: 0 auto;
      }
      button {
        --base-padding: 0.65rem 1.75rem;
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        margin-top: clamp(2rem, 0.5rem + 7vw, 3.5rem);
        min-width: 12rem;
        font-family: var(--font-heading);
        font-size: 1.375rem;
        letter-spacing: 0.025em;
      }
      .video-section {
        margin-top: clamp(2.5rem, 0rem + 11.7vw, 5.5rem);
      }
      .video-heading {
        margin-bottom: clamp(1rem, 0.5rem + 2.35vw, 1.5rem);
      }
      .grid-container {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 1.25rem;
      }
      @media (min-width: ${breakpointsREM.extraLarge}rem) {
        .grid-container {
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
          gap: 3rem;
        }
      }
    `,
  ];

  pageTitle = "Instructions";

  render() {
    return html`
      <header>
        <h1>
          <img src=${logoURL} alt="Memorize Bible Verses" />
        </h1>
        <p class="tagline">
          Learn and memorize Bible verses in three easy steps.
        </p>
      </header>
      <main>
        <ol class="grid-container">
          <li>
            <h2><span aria-hidden="true">1. </span>Search</h2>
            <p>
              Choose from a collection of verses or enter verses you want to
              learn.
            </p>
          </li>
          <li>
            <h2><span aria-hidden="true">2. </span>Speak</h2>
            <p>Record yourself reciting the verse, or type it from memory.</p>
          </li>
          <li>
            <h2><span aria-hidden="true">3. </span>Score</h2>
            <p>
              Can you get a perfect score? Find out how well you know each
              verse!
            </p>
          </li>
        </ol>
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
        <section class="video-section" aria-labelledby="demo-video-heading">
          <h2 id="demo-video-heading" class="video-heading">
            See how it works
          </h2>
          <video-player
            video-id="oVg6cT8aDH8"
            video-title="How-to video for bible verse memorization app"
          ></video-player>
        </section>
      </main>
    `;
  }
}
