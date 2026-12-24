import { LitElement, css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";

import { getVerseCountForReference } from "../../services/memorized-verses-points";

import "../../components/alert-message";

function normalizeText(text: string) {
  return text
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function getEncouragementHeadline(scorePercentage: number) {
  if (scorePercentage > 85) {
    return "So close!";
  }
  if (scorePercentage >= 70) {
    return "Nice try!";
  }
  if (scorePercentage >= 50) {
    return "Good effort!";
  }
  return "Keep going!";
}

export function getScoreTips({
  verseReference,
  recitedBibleVerse,
}: {
  verseReference?: string;
  recitedBibleVerse?: string;
}): string[] {
  if (!verseReference || !recitedBibleVerse) {
    return [];
  }

  const normalizedReference = normalizeText(verseReference);
  const normalizedRecited = normalizeText(recitedBibleVerse);

  if (!normalizedReference || !normalizedRecited) {
    return [];
  }

  const startsWithReference =
    normalizedRecited === normalizedReference ||
    normalizedRecited.startsWith(`${normalizedReference} `);

  const endsWithReference =
    normalizedRecited.length > normalizedReference.length &&
    normalizedRecited.endsWith(` ${normalizedReference}`);

  if (!startsWithReference && !endsWithReference) {
    return [
      `Say ${verseReference} at both the beginning and the end of the verse.`,
    ];
  }

  if (!startsWithReference) {
    return [`Say ${verseReference} at the beginning of the verse.`];
  }

  if (!endsWithReference) {
    return [`Say ${verseReference} at the end of the verse.`];
  }

  return [];
}

@customElement("score-banner")
export class ScoreBanner extends LitElement {
  static styles = css`
    :host {
      display: block;
      margin-bottom: 1.5rem;
    }
    p {
      margin: 0 0 0.5rem;
    }
    p:last-of-type {
      margin-bottom: 0;
    }
    .tips {
      margin-top: 0.5rem;
    }
    .tips p {
      margin: 0;
    }
    .tips ul {
      margin: 0.25rem 0 0;
      padding-left: 1.25rem;
    }
    .try-again-button {
      background: none;
      border: none;
      padding: 0;
      font: inherit;
      color: currentColor;
      text-decoration: underline;
      cursor: pointer;
      border-radius: 0.25rem;
    }
    .try-again-button:hover {
      opacity: 0.75;
    }
    .try-again-button:focus-visible {
      outline: none;
      box-shadow: 0 0 0 0.2rem rgba(var(--color-secondary-cerulean-rgb), 0.4);
    }
    .points-banner-celebrate {
      animation: pop-in 450ms ease-out both;
    }
    @keyframes pop-in {
      0% {
        opacity: 0;
        transform: scale(0.95);
      }
      70% {
        transform: scale(1.02);
      }
      100% {
        opacity: 1;
        transform: scale(1);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .points-banner-celebrate {
        animation: none;
      }
    }
  `;

  @property({ attribute: "verse-reference", reflect: true })
  verseReference: string = "";

  @property({ attribute: "recited-bible-verse", reflect: true })
  recitedBibleVerse: string = "";

  @property({ type: Number, attribute: "total-points" })
  totalPoints: number = 0;

  @property({ type: Number, attribute: "points-earned" })
  pointsEarned: number = 0;

  @property({ type: Number, attribute: "score-percentage" })
  scorePercentage: number = 0;

  @property({ type: Boolean, attribute: "is-perfect-score" })
  isPerfectScore: boolean = false;

  @property({ type: Boolean, attribute: "is-newly-memorized" })
  isNewlyMemorized: boolean = false;

  #handleTryAgainClick() {
    this.dispatchEvent(
      new CustomEvent("try-again-click", {
        bubbles: true,
        composed: true,
      }),
    );
  }

  #renderTips() {
    const tips = getScoreTips({
      verseReference: this.verseReference,
      recitedBibleVerse: this.recitedBibleVerse,
    });

    if (tips.length === 0) {
      return nothing;
    }

    if (tips.length === 1) {
      return html`
        <div class="tips">
          <p><strong>Tip:</strong> ${tips[0]}</p>
        </div>
      `;
    }

    return html`
      <div class="tips">
        <p><strong>Tips:</strong></p>
        <ul>
          ${tips.map((tip) => html`<li>${tip}</li>`)}
        </ul>
      </div>
    `;
  }

  render() {
    const totalLabel = `${this.totalPoints} ${this.totalPoints === 1 ? "point" : "points"}`;

    if (this.isPerfectScore && this.isNewlyMemorized) {
      const earnedLabel = `${this.pointsEarned} ${this.pointsEarned === 1 ? "point" : "points"}`;
      return html`
        <alert-message type="success" class="points-banner-celebrate">
          <p>
            <strong
              >+${earnedLabel}! You memorized ${this.verseReference}!</strong
            >
          </p>
          <p>
            Awesome job! Total score: ${totalLabel}. Ready to learn your next
            verse?
          </p>
        </alert-message>
      `;
    }

    const passagePointCount = getVerseCountForReference(this.verseReference);

    if (this.isPerfectScore) {
      const alreadyEarnedLabel = passagePointCount === 1 ? "a point" : "points";
      return html`
        <alert-message type="success">
          <p><strong>Perfect score on ${this.verseReference}!</strong></p>
          <p>
            You already earned ${alreadyEarnedLabel} for this verse! Total
            score: ${totalLabel}. Try a new verse to earn more points!
          </p>
        </alert-message>
      `;
    }

    const passagePointLabel = `${passagePointCount} ${passagePointCount === 1 ? "point" : "points"}`;
    const headline = getEncouragementHeadline(this.scorePercentage);
    const noPointsMessage =
      passagePointCount === 1
        ? "You didn't get a point this time."
        : "You didn't get any points this time.";

    return html`
      <alert-message type="info">
        <p><strong>${headline} ${noPointsMessage}</strong></p>
        <p>
          Get 100% on ${this.verseReference} to earn ${passagePointLabel}! Total
          score: ${totalLabel}.
          <button
            type="button"
            class="try-again-button"
            @click=${this.#handleTryAgainClick}
          >
            Try again
          </button>
        </p>
        ${this.#renderTips()}
      </alert-message>
    `;
  }
}
