import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { map } from "lit/directives/map.js";
import { diffWords } from "diff";

import { visuallyHiddenStyles } from "../../components/shared-styles";

@customElement("score-recited-bible-verse")
export class ScoreRecitedBibleVerse extends LitElement {
  static styles = [
    visuallyHiddenStyles,
    css`
      :host {
        --text-added-color: #aceebb;
        --text-removed-color: #ffcecb;
      }
      .added {
        background-color: var(--text-added-color);
        text-decoration: underline;
      }
      .removed {
        background-color: var(--text-removed-color);
        text-decoration: line-through;
      }
      .legend-container {
        margin-top: 1.5rem;
        font-size: 85%;
      }
      .legend-container > div {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        margin-bottom: 0.5rem;
      }
      .legend-container .added,
      .legend-container .removed {
        width: 1.25rem;
        height: 1.25rem;
        border-radius: 0.25rem;
      }
    `,
  ];

  @property({ attribute: "original-bible-verse-text", reflect: true })
  originalBibleVerseText?: string;

  @property({ attribute: "recited-bible-verse-text", reflect: true })
  recitedBibleVerseText?: string;

  @property({ attribute: false })
  comparison?: VerseComparisonResult;

  @property({ reflect: true })
  type: "grade" | "diff" = "diff";

  wordCount: number = 0;
  errorCount: number = 0;

  get grade(): { letter: string; percentage: number } {
    return computeGrade({
      wordCount: this.wordCount,
      errorCount: this.errorCount,
    });
  }

  render() {
    if (
      !this.comparison &&
      (!this.originalBibleVerseText || !this.recitedBibleVerseText)
    ) {
      return;
    }

    const { wordCount, errorCount, differenceParts } =
      this.comparison ??
      compareVerses({
        originalBibleVerseText: this.originalBibleVerseText ?? "",
        recitedBibleVerseText: this.recitedBibleVerseText ?? "",
      });

    this.wordCount = wordCount;
    this.errorCount = errorCount;

    if (this.type === "grade") {
      return html`${this.grade.letter} (${this.grade.percentage}%)`;
    }

    if (errorCount === 0) {
      return html`<span>Exact match!</span>`;
    }

    return html`
      <div class="text-difference-container">
        ${map(differenceParts, ({ text, added, removed }) => {
          if (added) {
            return html`<ins class="added"
              ><span class="sr-only">Missed: </span>${text}</ins
            >`;
          }
          if (removed) {
            return html`<del class="removed"
              ><span class="sr-only">Extra: </span>${text}</del
            >`;
          }
          return html`<span>${text}</span>`;
        })}
      </div>
      <div class="legend-container">
        <div>
          <span class="added" aria-hidden="true"></span>
          <span>Missed words in the verse (underlined)</span>
        </div>
        <div>
          <span class="removed" aria-hidden="true"></span>
          <span>Extra words not in the verse (strikethrough)</span>
        </div>
      </div>
    `;
  }
}

export type TextDifferencePart = {
  text: string;
  added: boolean;
  removed: boolean;
};

export type VerseComparisonResult = {
  wordCount: number;
  errorCount: number;
  differenceParts: TextDifferencePart[];
};

export function computeGrade({
  wordCount,
  errorCount,
}: {
  wordCount: number;
  errorCount: number;
}) {
  if (wordCount === 0) {
    return { percentage: 0, letter: "F" };
  }

  let percentageInDecimal = (wordCount - errorCount) / wordCount;

  if (percentageInDecimal < 0) {
    percentageInDecimal = 0;
  }

  let letter: string;

  if (percentageInDecimal === 1) {
    letter = "A+";
  } else if (percentageInDecimal >= 0.9) {
    letter = "A";
  } else if (percentageInDecimal >= 0.8) {
    letter = "B";
  } else if (percentageInDecimal >= 0.7) {
    letter = "C";
  } else if (percentageInDecimal >= 0.6) {
    letter = "D";
  } else {
    letter = "F";
  }

  return {
    percentage: Math.floor(percentageInDecimal * 100),
    letter,
  };
}

export function calculateVerseScore({
  originalBibleVerseText,
  recitedBibleVerseText,
}: {
  originalBibleVerseText: string;
  recitedBibleVerseText: string;
}) {
  const { wordCount, errorCount } = compareVerses({
    originalBibleVerseText,
    recitedBibleVerseText,
  });

  if (wordCount === 0) {
    return { wordCount, errorCount, percentage: 0, letter: "F" };
  }

  return {
    wordCount,
    errorCount,
    ...computeGrade({ wordCount, errorCount }),
  };
}

export function compareVerses({
  originalBibleVerseText,
  recitedBibleVerseText,
}: {
  originalBibleVerseText: string;
  recitedBibleVerseText: string;
}): VerseComparisonResult {
  const result: VerseComparisonResult = {
    wordCount: 0,
    errorCount: 0,
    differenceParts: [],
  };

  if (!originalBibleVerseText || !recitedBibleVerseText) {
    return result;
  }

  const difference = diffWords(recitedBibleVerseText, originalBibleVerseText, {
    ignoreCase: true,
  });

  for (const [index, part] of difference.entries()) {
    const textWithoutPunctuation = removePunctuationFromText(part.value.trim());

    if (textWithoutPunctuation === "") {
      continue;
    }

    const partCount = textWithoutPunctuation.split(" ").length;
    const finalText =
      index === difference.length - 1
        ? textWithoutPunctuation
        : `${textWithoutPunctuation} `;

    // do not count words that are not in the actual verse
    if (part.removed === false) {
      result.wordCount += partCount;
    }

    if (part.added || part.removed) {
      result.errorCount += partCount;
    }

    result.differenceParts.push({
      text: finalText,
      added: part.added,
      removed: part.removed,
    });
  }
  return result;
}

function removePunctuationFromText(text: string) {
  const punctuationCharacters = [".", ";", ",", "!", "¶", "“"];
  const lettersOrNumbersRegex = /[a-zA-Z0-9]/;

  // return empty string when text is only punctuation
  if (!lettersOrNumbersRegex.test(text)) {
    return "";
  }

  let updatedText = text;
  for (const punctuationCharacter of punctuationCharacters) {
    if (updatedText.includes(punctuationCharacter)) {
      updatedText = updatedText.replaceAll(punctuationCharacter, "");
    }
  }
  return updatedText;
}
