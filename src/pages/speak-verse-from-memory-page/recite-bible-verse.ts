import { LitElement, css, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { CUSTOM_EVENT } from "../../constants";

import {
  SpeechRecognitionService,
  SpeechRecognitionError,
  SPEECH_RECOGNITION_STATE,
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  type SpeechRecognitionState,
} from "./speech-recognition";
import { autoCorrectSpeechRecognitionInput } from "./auto-correct-spoken-bible-verse";
import { buttonStyles } from "../../components/shared-styles";
import { scrollElementIntoView } from "../../services/scroll";
import { reciteBibleVerseTemplate } from "./recite-bible-verse.templates";

import { TranscriptText } from "./transcript-text";
import "../../components/alert-message";
import "../../components/loading-spinner";

@customElement("recite-bible-verse")
export class ReciteBibleVerse extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 100%;
      }
      .button-container {
        text-align: center;
      }
      alert-message details {
        margin-top: 0.5rem;
        font-size: 0.875rem;
      }
      alert-message summary {
        cursor: pointer;
        font-weight: 600;
        opacity: 0.9;
      }
      alert-message details p {
        margin: 0.375rem 0 0;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 0.8125rem;
        opacity: 0.85;
      }
      loading-spinner {
        margin: 0;
        margin-left: 0.75rem;
        --spinner-border-width: 2px;
        --spinner-width: 1rem;
        --spinner-height: 1rem;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;
        min-width: 7rem;
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      button .circle-icon {
        background-color: currentColor;
        border-radius: 50%;
        width: 0.85rem;
        height: 0.85rem;
      }
      button .square-icon {
        background-color: currentColor;
        width: 0.75rem;
        height: 0.75rem;
      }
    `,
  ];

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({ attribute: "verse-text-content", reflect: true })
  verseTextContent?: string;

  @property({ reflect: true })
  transcript: string = "";

  @state()
  speechRecognitionState: SpeechRecognitionState =
    SPEECH_RECOGNITION_STATE.INITIAL;

  @state()
  speechRecognitionError?: SpeechRecognitionError;

  speechRecognitionService?: SpeechRecognitionService;

  constructor() {
    super();

    this.speechRecognitionService = new SpeechRecognitionService();

    this.handleSpeechRecognitionStateEvent =
      this.handleSpeechRecognitionStateEvent.bind(this);
    this.handleSpeechRecognitionInterimTranscriptEvent =
      this.handleSpeechRecognitionInterimTranscriptEvent.bind(this);
  }

  get #hasSupportForSpeechRecognition() {
    return (
      "SpeechRecognition" in globalThis ||
      "webkitSpeechRecognition" in globalThis
    );
  }

  #handleStopButtonClick() {
    this.speechRecognitionService?.stop();
  }

  #sendEventForRecitedBibleVerse(recitedBibleVerse: string) {
    const eventUpdateRecitedBibleVerse = new CustomEvent<{
      recitedBibleVerse: string;
    }>(CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE, {
      detail: { recitedBibleVerse },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(eventUpdateRecitedBibleVerse);
  }

  async #handleRecordButtonClick() {
    // Save existing text so a denied/failed recording doesn't wipe it out
    const previousTranscript = this.transcript;
    this.speechRecognitionError = undefined;
    this.speechRecognitionState = SPEECH_RECOGNITION_STATE.INITIAL;

    if (window.scrollY < 200) {
      scrollElementIntoView(this);
    }

    if (
      !this.speechRecognitionService ||
      !this.verseReference ||
      !this.verseTextContent
    ) {
      return;
    }

    try {
      const finalTranscript = await this.speechRecognitionService.listen();

      this.transcript = autoCorrectSpeechRecognitionInput({
        transcript: finalTranscript,
        verseReference: this.verseReference,
        verseText: this.verseTextContent,
      });

      this.#sendEventForRecitedBibleVerse(this.transcript);
    } catch (error) {
      this.transcript = previousTranscript;
      const hasTranscript = Boolean(previousTranscript.trim());
      this.dispatchEvent(
        new CustomEvent<{ hasTranscript: boolean }>("transcript-input", {
          detail: { hasTranscript },
          bubbles: true,
          composed: true,
        }),
      );
      if (error instanceof SpeechRecognitionError) {
        this.speechRecognitionError = error;
      } else {
        console.error("Unexpected speech recognition error", error);
      }
    }
  }

  flushTranscript() {
    const transcriptElement = this.shadowRoot?.querySelector("transcript-text");
    if (transcriptElement instanceof TranscriptText) {
      transcriptElement.flushTranscript();
    }
  }

  render() {
    if (!this.verseReference || !this.verseTextContent) {
      return nothing;
    }

    return reciteBibleVerseTemplate({
      verseReference: this.verseReference,
      transcript: this.transcript,
      hasSpeechSupport: this.#hasSupportForSpeechRecognition,
      speechRecognitionState: this.speechRecognitionState,
      speechRecognitionError: this.speechRecognitionError,
      onRecord: this.#handleRecordButtonClick,
      onStop: this.#handleStopButtonClick,
    });
  }

  handleSpeechRecognitionStateEvent(
    event: CustomEventInit<{ state: SpeechRecognitionState }>,
  ) {
    const speechRecognitionState = event.detail?.state;
    if (!speechRecognitionState) {
      return;
    }

    this.speechRecognitionState = speechRecognitionState;

    const eventUpdateState = new CustomEvent<{
      state: SpeechRecognitionState;
    }>("state-change", {
      detail: { state: speechRecognitionState },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(eventUpdateState);
  }

  handleSpeechRecognitionInterimTranscriptEvent(
    event: CustomEventInit<{ interimTranscript: string }>,
  ) {
    const interimTranscript = event.detail?.interimTranscript;
    if (interimTranscript && this.verseReference && this.verseTextContent) {
      this.transcript = autoCorrectSpeechRecognitionInput({
        transcript: interimTranscript,
        verseReference: this.verseReference,
        verseText: this.verseTextContent,
      });
    }
  }

  connectedCallback() {
    super.connectedCallback();

    this.speechRecognitionService?.addEventListener(
      SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE,
      this.handleSpeechRecognitionStateEvent,
    );
    this.speechRecognitionService?.addEventListener(
      SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_INTERIM_TRANSCRIPT,
      this.handleSpeechRecognitionInterimTranscriptEvent,
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();

    this.speechRecognitionService?.removeEventListener(
      SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE,
      this.handleSpeechRecognitionStateEvent,
    );
    this.speechRecognitionService?.removeEventListener(
      SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_INTERIM_TRANSCRIPT,
      this.handleSpeechRecognitionInterimTranscriptEvent,
    );

    this.speechRecognitionService?.destroy();
  }
}
