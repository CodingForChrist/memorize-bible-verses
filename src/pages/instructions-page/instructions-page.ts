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
      .hero {
        text-align: center;
      }
      .hero h1 {
        margin: 0;
        line-height: 0;
      }
      .hero img {
        margin: clamp(0rem, -1.25rem + 5.8vw, 1.5rem) 0
          clamp(1.25rem, 0.5rem + 3.5vw, 2.25rem);
        width: clamp(10rem, 6rem + 18.75vw, 14rem);
      }
      .tagline {
        margin: 0 auto clamp(2rem, 1rem + 4.7vw, 3rem);
        max-width: 28rem;
        font-size: clamp(1rem, 0.85rem + 0.7vw, 1.15rem);
        line-height: 1.45;
        color: var(--color-primary-prussian-blue);
        text-wrap: balance;
      }
      .hero-actions {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1rem;
      }
      .cta-button {
        --base-padding: 0.65rem 1.75rem;
        --primary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        min-width: 12rem;
        font-family: var(--font-heading);
        font-size: 1.375rem;
        letter-spacing: 0.025em;
      }
      .video-link {
        background: none;
        border: 0;
        padding: 0.25rem 0.5rem;
        color: var(--color-primary-prussian-blue);
        font-family: var(--font-body);
        font-size: 0.95rem;
        text-decoration: underline;
        text-underline-offset: 0.25em;
        cursor: pointer;
        border-radius: 0.35rem;
      }
      @media (hover: hover) {
        .video-link:hover {
          color: var(--color-secondary-cerulean);
        }
      }
      .video-link:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.2rem
          rgba(var(--color-primary-prussian-blue-rgb), 0.3);
      }
      .trust-note {
        margin-top: 1.25rem;
        font-size: 0.85rem;
        color: var(--color-primary-prussian-blue);
      }
      .steps-section,
      .video-section {
        margin: clamp(3rem, 1.25rem + 8.2vw, 5rem) auto 0;
        padding-top: clamp(2.5rem, 1.25rem + 5.8vw, 4rem);
        border-top: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.18);
      }
      .video-section {
        scroll-margin-top: 1.5rem;
      }
      .section-heading {
        font-family: var(--font-heading);
        letter-spacing: 0.025em;
        font-size: clamp(1.55rem, 1.2rem + 1.65vw, 1.95rem);
        font-weight: 400;
        margin: 0 0 clamp(1.5rem, 0.75rem + 3.5vw, 2.5rem);
      }
      .section-heading:focus {
        outline: none;
      }
      .grid-container h3 {
        font-family: var(--font-heading);
        letter-spacing: 0.015em;
        font-size: clamp(1.35rem, 1.1rem + 1.2vw, 1.6rem);
        font-weight: 400;
        margin: 0 0 clamp(0.25rem, -0.5rem + 3.5vw, 0.75rem);
      }
      p {
        margin: 0;
        text-wrap: balance;
      }
      li p {
        max-width: 22rem;
        margin: 0 auto;
        font-size: 0.95rem;
        line-height: 1.6;
      }
      .video-frame {
        border-radius: 0.75rem;
        overflow: hidden;
        box-shadow: 0 12px 32px
          rgba(var(--color-primary-prussian-blue-rgb), 0.18);
      }
      .video-frame video-player {
        border-radius: inherit;
      }
      .bottom-cta {
        margin-top: clamp(2.25rem, 1.25rem + 4.7vw, 3.25rem);
      }
      .bottom-cta .cta-button {
        --primary-box-shadow-color-rgb: var(--color-primary-mint-cream-rgb);
      }
      .grid-container {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 1rem;
      }
      .grid-container li {
        background-color: rgba(var(--color-primary-mint-cream-rgb), 0.78);
        border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.08);
        border-radius: 1rem;
        padding: clamp(1.25rem, 0.9rem + 1.6vw, 1.75rem) 1.25rem;
        box-shadow: 0 6px 18px
          rgba(var(--color-primary-prussian-blue-rgb), 0.06);
      }
      @media (min-width: ${breakpointsREM.extraLarge}rem) {
        .grid-container {
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
          gap: 1.5rem;
        }
      }
    `,
  ];

  pageTitle = "Instructions";

  #goToSearchOptions() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
    });
  }

  #scrollToVideo() {
    const prefersReducedMotion = matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const videoSection = this.shadowRoot?.getElementById("demo-video");
    const videoHeading = this.shadowRoot?.getElementById("demo-video-heading");
    videoSection?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
    videoHeading?.focus({ preventScroll: true });
  }

  render() {
    return html`
      <header class="hero">
        <h1>
          <img src=${logoURL} alt="Memorize Bible Verses" />
        </h1>
        <p class="tagline">
          Learn and memorize Bible verses in three easy steps.
        </p>
        <div class="hero-actions">
          <button
            type="button"
            class="primary cta-button"
            @click=${this.#goToSearchOptions}
          >
            Get Started
          </button>
          <button
            type="button"
            class="video-link"
            @click=${this.#scrollToVideo}
          >
            Watch the demo
          </button>
        </div>
        <p class="trust-note">Free &middot; No account needed</p>
      </header>
      <main>
        <section class="steps-section" aria-labelledby="how-it-works-heading">
          <h2 id="how-it-works-heading" class="section-heading">
            How it works
          </h2>
          <ol class="grid-container">
            <li>
              <h3><span aria-hidden="true">1. </span>Search</h3>
              <p>Pick from a collection or enter any verse to learn.</p>
            </li>
            <li>
              <h3><span aria-hidden="true">2. </span>Speak</h3>
              <p>Recite the verse aloud or type it from memory.</p>
            </li>
            <li>
              <h3><span aria-hidden="true">3. </span>Score</h3>
              <p>See how well you know it and aim for a perfect score.</p>
            </li>
          </ol>
        </section>
        <section
          id="demo-video"
          class="video-section"
          aria-labelledby="demo-video-heading"
        >
          <h2 id="demo-video-heading" class="section-heading" tabindex="-1">
            Watch a quick demo
          </h2>
          <div class="video-frame">
            <video-player
              video-id="oVg6cT8aDH8"
              video-title="How-to video for bible verse memorization app"
            ></video-player>
          </div>
          <div class="bottom-cta">
            <button
              type="button"
              class="primary cta-button"
              @click=${this.#goToSearchOptions}
            >
              Get Started
            </button>
          </div>
        </section>
      </main>
    `;
  }
}
