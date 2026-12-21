import { html, nothing } from "lit";
import {
  SPEECH_RECOGNITION_STATE,
  SpeechRecognitionError,
  type SpeechRecognitionState,
} from "./speech-recognition";

import "./transcript-text";
import "../../components/alert-message";
import "../../components/loading-spinner";

type ReciteBibleVerseTemplateProperties = {
  verseReference: string;
  transcript: string;
  hasSpeechSupport: boolean;
  speechRecognitionState: SpeechRecognitionState;
  speechRecognitionError?: SpeechRecognitionError;
  onRecord: () => void;
  onStop: () => void;
};

type StateViewConfig = {
  alert?: {
    type: "warning" | "info" | "success" | "danger";
    message: (error?: SpeechRecognitionError) => string;
    showSpinner?: boolean;
  };
  disableTranscript?: boolean;
  button?: {
    action: "record" | "stop";
    label: string;
    aboveTranscript?: boolean;
  };
};

const {
  INITIAL,
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

const STATE_VIEW_CONFIG: Record<SpeechRecognitionState, StateViewConfig> = {
  [INITIAL]: {
    button: { action: "record", label: "Record", aboveTranscript: true },
  },
  [WAITING_FOR_MICROPHONE_ACCESS]: {
    alert: {
      type: "warning",
      message: () => "Waiting for microphone access",
      showSpinner: true,
    },
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [WAITING_FOR_FIRST_SPEECH_INPUT]: {
    alert: {
      type: "warning",
      message: () => "Waiting for first speech input",
      showSpinner: true,
    },
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [LISTENING]: {
    alert: {
      type: "info",
      message: () => "Recording in progress",
      showSpinner: true,
    },
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [STOPPING]: {
    alert: {
      type: "info",
      message: () => "Finalizing recording",
      showSpinner: true,
    },
    disableTranscript: true,
  },
  [RESOLVED]: {
    alert: {
      type: "success",
      message: () => "Recording complete!",
    },
    button: { action: "record", label: "Try Recording Again" },
  },
  [REJECTED]: {
    alert: {
      type: "danger",
      message: (error) => {
        const baseMessage = `Failed to use microphone input.${error ? ` (Error code: ${error.code})` : ""}`;
        return error?.hint ? `${baseMessage} ${error.hint}` : baseMessage;
      },
    },
    button: { action: "record", label: "Try Recording Again" },
  },
  [DESTROYED]: {
    disableTranscript: true,
  },
};

export function reciteBibleVerseTemplate(
  properties: ReciteBibleVerseTemplateProperties,
) {
  if (!properties.hasSpeechSupport) {
    return unsupportedBrowserTemplate(
      properties.verseReference,
      properties.transcript,
    );
  }

  const config = STATE_VIEW_CONFIG[properties.speechRecognitionState];

  return html` ${alertTemplate(config.alert, properties.speechRecognitionError)}

    <transcript-text
      verse-reference=${properties.verseReference}
      transcript=${properties.transcript}
      ?disabled=${Boolean(config.disableTranscript)}
    ></transcript-text>

    ${actionButtonTemplate(config.button, properties.onRecord, properties.onStop)}`;
}

function unsupportedBrowserTemplate(
  verseReference: string,
  transcript: string,
) {
  return html`
    <alert-message type="warning">
      Your browser does not support the Web Speech API. Type in the verse
      instead.
    </alert-message>
    <transcript-text
      verse-reference=${verseReference}
      transcript=${transcript}
      ?no-speech-recognition-support=${true}
    ></transcript-text>
  `;
}

function alertTemplate(
  alertConfig: StateViewConfig["alert"],
  speechRecognitionError?: SpeechRecognitionError,
) {
  if (!alertConfig) {
    return html``;
  }

  return html` <alert-message type=${alertConfig.type}>
    ${alertConfig.message(speechRecognitionError)}
    ${
      alertConfig.showSpinner
        ? html`<loading-spinner></loading-spinner>`
        : nothing
    }
  </alert-message>`;
}

function actionButtonTemplate(
  button: StateViewConfig["button"],
  onRecord: () => void,
  onStop: () => void,
) {
  if (!button) {
    return html``;
  }

  const isRecord = button.action === "record";
  return html`
    <div
      class="button-container ${
        button.aboveTranscript ? "above-transcript" : ""
      }"
    >
      <button
        type="button"
        class="secondary"
        @click=${isRecord ? onRecord : onStop}
      >
        <span class=${isRecord ? "circle-icon" : "square-icon"}></span>
        <span>${button.label}</span>
      </button>
    </div>
  `;
}
