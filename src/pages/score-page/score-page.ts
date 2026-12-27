import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";

import { BasePage } from "../base-page-mixin";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import { breakpointsREM } from "../../components/shared-styles";
import {
  getTotalMemorizedPoints,
  saveMemorizedVerse,
} from "../../services/memorized-verses-points";
import { getActiveSessionDisplayName } from "../../services/sessions";
import {
  compareVerses,
  computeGrade,
  type VerseComparisonResult,
} from "./score-recited-bible-verse";

import "./score-banner";
import "../verse-text-page-template";
import "../../components/alert-message";

@customElement("score-page")
export class ScorePage extends BasePage(LitElement) {
  static styles = css`
    :host {
      display: block;
    }
    p {
      margin: 1rem 0;
    }
    table {
      table-layout: auto;
      text-indent: 0;
      border-color: inherit;
      border-collapse: collapse;
    }
    td {
      border-bottom: 1px solid var(--color-light-gray);
      padding: 1rem 0;
    }
    td:first-child {
      padding-right: 1rem;

      @media (min-width: ${breakpointsREM.medium}rem) {
        min-width: 8rem;
        padding-right: 2rem;
      }
    }
    .profile-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      margin: 0 auto 1rem;
      padding: 0.25rem 0.75rem;
      border-radius: 999px;
      background-color: var(--color-primary-mint-cream);
      border: 1px solid var(--color-light-gray);
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--color-primary-prussian-blue);
    }
    .profile-badge svg {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
      color: var(--color-secondary-cerulean);
    }
    .profile-badge-row {
      text-align: center;
    }
  `;

  #lastEvaluatedKey?: string;
  #comparison?: VerseComparisonResult;

  @property({ attribute: "bible-abbreviation", reflect: true })
  bibleAbbreviation?: string;

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({ attribute: "verse-text-content", reflect: true })
  verseTextContent?: string;

  @property({ attribute: "recited-bible-verse", reflect: true })
  recitedBibleVerse?: string;

  @state()
  totalPoints: number = getTotalMemorizedPoints();

  @state()
  pointsEarned: number = 0;

  @state()
  isNewlyMemorized: boolean = false;

  @state()
  isPerfectScore: boolean = false;

  @state()
  scorePercentage: number = 0;

  @state()
  profileDisplayName?: string = getActiveSessionDisplayName();

  pageTitle = "Score";

  get #userIcon() {
    // user (solid) from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fill-rule="evenodd"
          d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z"
          clip-rule="evenodd"
        />
      </svg>
    `;
  }

  #handleBackButtonClick() {
    this.dispatchEvent(
      new CustomEvent<{ recitedBibleVerse: string }>(
        CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE,
        {
          detail: { recitedBibleVerse: "" },
          bubbles: true,
          composed: true,
        },
      ),
    );
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
    });
  }

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
    });
  }

  #renderReport({
    bibleAbbreviation,
    verseReference,
    verseTextContent,
    recitedBibleVerse,
  }: {
    bibleAbbreviation: string;
    verseReference: string;
    verseTextContent: string;
    recitedBibleVerse: string;
  }) {
    // add reference
    const verseText = `${verseReference} ${verseTextContent} ${verseReference}`;

    return html`
      ${when(
        this.profileDisplayName,
        (name) => html`
          <div class="profile-badge-row">
            <span class="profile-badge">${this.#userIcon} ${name}</span>
          </div>
        `,
      )}
      <score-banner
        verse-reference=${verseReference}
        recited-bible-verse=${recitedBibleVerse}
        .totalPoints=${this.totalPoints}
        .pointsEarned=${this.pointsEarned}
        .scorePercentage=${this.scorePercentage}
        ?is-perfect-score=${this.isPerfectScore}
        ?is-newly-memorized=${this.isNewlyMemorized}
        @try-again-click=${this.#handleBackButtonClick}
      ></score-banner>
      <table>
        <tbody>
          <tr>
            <td>Grade</td>
            <td>
              <score-recited-bible-verse
                type="grade"
                .comparison=${this.#comparison}
                original-bible-verse-text=${verseText}
                recited-bible-verse-text=${recitedBibleVerse}
              ></score-recited-bible-verse>
            </td>
          </tr>
          <tr>
            <td>Compare</td>
            <td>
              <score-recited-bible-verse
                type="diff"
                .comparison=${this.#comparison}
                original-bible-verse-text=${verseText}
                recited-bible-verse-text=${recitedBibleVerse}
              ></score-recited-bible-verse>
            </td>
          </tr>
          <tr>
            <td>Bible</td>
            <td>${bibleAbbreviation}</td>
          </tr>
          <tr>
            <td>Verse Reference</td>
            <td>${verseReference}</td>
          </tr>
          <tr>
            <td>Actual Verse</td>
            <td>${verseTextContent}</td>
          </tr>
          <tr>
            <td>Recited Verse</td>
            <td>${recitedBibleVerse}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  render() {
    const {
      bibleAbbreviation,
      verseReference,
      verseTextContent,
      recitedBibleVerse,
    } = this;
    const report =
      bibleAbbreviation &&
      verseReference &&
      verseTextContent &&
      recitedBibleVerse?.trim()
        ? {
            bibleAbbreviation,
            verseReference,
            verseTextContent,
            recitedBibleVerse,
          }
        : undefined;

    return html`
      <verse-text-page-template
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Score</span>
        <p slot="page-description">Your results are below.</p>

        <div slot="page-content">
          ${when(
            report,
            (completeReport) => this.#renderReport(completeReport),
            () => html`
              <alert-message type="danger">
                Unable to display report. Complete Step 1 and Step 2 first.
              </alert-message>
            `,
          )}
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">New Verse</span>
      </verse-text-page-template>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    this.profileDisplayName = getActiveSessionDisplayName();

    if (changedProperties.has("verseReference")) {
      this.pageTitle = `Score ${this.verseReference ?? ""}`;
    }

    const {
      bibleAbbreviation,
      verseReference,
      verseTextContent,
      recitedBibleVerse,
    } = this;
    if (
      !bibleAbbreviation ||
      !verseReference ||
      !verseTextContent ||
      !recitedBibleVerse?.trim()
    ) {
      this.#lastEvaluatedKey = undefined;
      this.#comparison = undefined;
      this.scorePercentage = 0;
      this.isPerfectScore = false;
      this.isNewlyMemorized = false;
      return;
    }

    const evaluationKey = `${bibleAbbreviation}|${verseReference}|${verseTextContent}|${recitedBibleVerse}`;
    if (evaluationKey === this.#lastEvaluatedKey) {
      return;
    }
    this.#lastEvaluatedKey = evaluationKey;

    const verseText = `${verseReference} ${verseTextContent} ${verseReference}`;
    this.#comparison = compareVerses({
      originalBibleVerseText: verseText,
      recitedBibleVerseText: recitedBibleVerse,
    });
    const { letter, percentage } = computeGrade(this.#comparison);
    this.scorePercentage = percentage;
    this.isPerfectScore = letter === "A+";

    if (!this.isPerfectScore) {
      this.isNewlyMemorized = false;
      this.pointsEarned = 0;
      this.totalPoints = getTotalMemorizedPoints();
      return;
    }

    const { totalPoints, pointsEarned, isNew } = saveMemorizedVerse({
      reference: verseReference,
      bibleAbbreviation,
    });
    this.isNewlyMemorized = isNew;
    this.pointsEarned = pointsEarned;
    this.totalPoints = totalPoints;
  }
}
