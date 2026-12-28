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
        margin-bottom: 1rem;
        width: 10rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin: 1rem 0 1.25rem;
          width: 14rem;
        }
      }
      .tagline {
        margin: 0 auto 1.75rem;
        max-width: 24rem;
        font-size: 1.05rem;
        color: var(--color-primary-prussian-blue);
        text-wrap: balance;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin-bottom: 2.5rem;
          max-width: none;
        }
      }
      h2 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: 1.35rem;
        font-weight: 400;
        margin: 0 0 0.25rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          font-size: 1.6rem;
          margin-bottom: 0.5rem;
        }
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
        margin-top: 2rem;
        min-width: 12rem;
        font-family: var(--font-heading);
        font-size: 1.375rem;
        letter-spacing: 0.025em;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin-top: 2.5rem;
        }
      }
      .video-section {
        margin-top: 2.5rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          margin-top: 4rem;
        }
      }
      .video-heading {
        margin-bottom: 1rem;
      }
      .grid-container {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 1.25rem;

        @media (min-width: ${breakpointsREM.large}rem) {
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
          gap: 2rem;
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
