import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { when } from "lit/directives/when.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import { buttonStyles } from "../../components/shared-styles";
import {
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionState,
} from "./speech-recognition";

import "./perfect-score-info-button";
import { ReciteBibleVerse } from "./recite-bible-verse";
import "../verse-text-page-template";
import "../../components/alert-message";

const {
  INITIAL,
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
  RESOLVED,
} = SPEECH_RECOGNITION_STATE;

const RECORDING_IN_PROGRESS_STATES = new Set<SpeechRecognitionState>([
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
]);

@customElement("speak-verse-from-memory-page")
export class SpeakVerseFromMemoryPage extends BasePage(LitElement) {
  static styles = [
    buttonStyles,
    css`
      h2 {
        margin-top: 0;
        margin-bottom: 2rem;
        font-size: 1.5rem;
        font-weight: 400;
        text-align: center;
      }
    `,
  ];

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({ attribute: "verse-text-content", reflect: true })
  verseTextContent?: string;

  @property({ attribute: "recited-bible-verse", reflect: true })
  recitedBibleVerse?: string;

  @state()
  speechRecognitionState: SpeechRecognitionState = INITIAL;

  @state()
  hasTranscript: boolean = false;

  @state()
  isForwardButtonHighlighted: boolean = false;

  @state()
  forwardButtonHighlightTrigger: number = 0;

  pageTitle = "Speak";

  #handleBackButtonClick() {
    this.navigateToPage({
      nextPage: this.previousPage ?? PAGE_NAME.ADVANCED_SEARCH_PAGE,
    });
  }

  #handleForwardButtonClick() {
    const reciteElement = this.shadowRoot?.querySelector("recite-bible-verse");
    if (reciteElement instanceof ReciteBibleVerse) {
      reciteElement.flushTranscript();
    }
    this.navigateToPage({
      nextPage: PAGE_NAME.SCORE_PAGE,
    });
  }

  #handleSpeechRecognitionStateChange(
    event: CustomEventInit<{ state: SpeechRecognitionState }>,
  ) {
    const speechRecognitionState = event.detail?.state;
    if (!speechRecognitionState) {
      return;
    }

    this.speechRecognitionState = speechRecognitionState;

    if (speechRecognitionState === RESOLVED) {
      this.hasTranscript = true;
      this.isForwardButtonHighlighted = true;
      this.forwardButtonHighlightTrigger += 1;
      return;
    }

    this.isForwardButtonHighlighted = false;

    if (RECORDING_IN_PROGRESS_STATES.has(speechRecognitionState)) {
      this.hasTranscript = false;
    }
  }

  #handleTranscriptInput(event: CustomEventInit<{ hasTranscript: boolean }>) {
    if (typeof event.detail?.hasTranscript !== "boolean") {
      return;
    }

    this.hasTranscript = event.detail.hasTranscript;
    if (!this.hasTranscript) {
      this.isForwardButtonHighlighted = false;
    }
  }

  #handleRecitedBibleVerseUpdated(
    event: CustomEventInit<{ recitedBibleVerse: string }>,
  ) {
    this.hasTranscript = Boolean(event.detail?.recitedBibleVerse?.trim());
    if (!this.hasTranscript) {
      this.isForwardButtonHighlighted = false;
    }
  }

  render() {
    return html`
      <verse-text-page-template
        ?highlight-forward-button=${this.isForwardButtonHighlighted}
        .highlightForwardButtonTrigger=${this.forwardButtonHighlightTrigger}
        ?disable-forward-button=${!this.hasTranscript}
        ?should-hide-page-navigation=${
          this.speechRecognitionState === LISTENING ||
          this.speechRecognitionState === STOPPING
        }
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Speak</span>

        <p slot="page-description">
          Press Record and speak the full verse clearly and slowly—then press
          Stop. You can also type or edit the text directly.
        </p>
        <p slot="page-description">
          When you're ready, go to Step 3 to get your score.
        </p>
        <p slot="page-description">
          <perfect-score-info-button></perfect-score-info-button>
        </p>

        <div slot="page-content">
          ${when(
            this.verseReference && this.verseTextContent,
            () => html`
              <h2>${this.verseReference}</h2>
              <recite-bible-verse
                verse-reference="${ifDefined(this.verseReference)}"
                verse-text-content="${ifDefined(this.verseTextContent)}"
                transcript="${ifDefined(this.recitedBibleVerse)}"
                @state-change=${this.#handleSpeechRecognitionStateChange}
                @transcript-input=${this.#handleTranscriptInput}
                @update-recited-bible-verse=${
                  this.#handleRecitedBibleVerseUpdated
                }
              ></recite-bible-verse>
            `,
            () => html`
              <alert-message type="danger">
                Go back to Step 1 and select a Bible verse.
              </alert-message>
            `,
          )}
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">Step 3 &gt;</span>
      </verse-text-page-template>
    `;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has("verseReference")) {
      this.pageTitle = `Speak ${this.verseReference ?? ""}`;
    }

    if (!changedProperties.has("recitedBibleVerse")) {
      return;
    }

    const hasRecitedVerse = Boolean(this.recitedBibleVerse?.trim());
    this.hasTranscript = hasRecitedVerse;
    if (!hasRecitedVerse) {
      this.isForwardButtonHighlighted = false;
    }
  }
}
