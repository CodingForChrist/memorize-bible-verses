import { html, nothing } from "lit";
import {
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionError,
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

type AlertType = "warning" | "info" | "success" | "danger";

type AlertContent = {
  type: AlertType;
  message: string;
  description?: string;
  details?: string;
  showSpinner?: boolean;
};

type StateViewConfig = {
  alert?: (error?: SpeechRecognitionError) => AlertContent;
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

function getRejectedAlertContent(error?: SpeechRecognitionError): AlertContent {
  const content = getBaseRejectedAlertContent(error);
  return error?.details ? { ...content, details: error.details } : content;
}

function getBaseRejectedAlertContent(
  error?: SpeechRecognitionError,
): AlertContent {
  switch (error?.code) {
    case "not-allowed":
    case "service-not-allowed": {
      return {
        type: "danger",
        message: "Microphone access denied",
        description:
          "Allow microphone access for this site in your browser settings, then try again.",
      };
    }
    case "audio-capture": {
      return {
        type: "danger",
        message: "No microphone found",
        description:
          "Check that a microphone is connected and not in use by another app, then try again.",
      };
    }
    case "no-speech": {
      return {
        type: "warning",
        message: "No speech detected",
        description:
          "Make sure you're speaking clearly into your microphone, then try again.",
      };
    }
    case "network": {
      return {
        type: "danger",
        message: "Network error during recording",
        description:
          "Speech recognition needs an internet connection. Check your connection and try again.",
      };
    }
    case "timeout": {
      return {
        type: "danger",
        message: "Speech recognition timed out",
        description:
          "No speech input was received in time. Please try again or type in the verse below.",
      };
    }
    case "ios-retry-bug": {
      return {
        type: "danger",
        message: "Speech recognition stopped responding",
        description:
          "Due to a known bug in iOS/iPadOS, the microphone stops working after the first recording. Please type in the verse below instead.",
      };
    }
    case "aborted": {
      return {
        type: "danger",
        message: "Speech recognition was interrupted",
        description:
          "Your device stopped speech recognition unexpectedly. Please try again or type in the verse below.",
      };
    }
    case "not-supported": {
      return {
        type: "warning",
        message: "Speech recognition isn't supported",
        description:
          "Your browser does not support voice input. Type in the verse instead.",
      };
    }
    default: {
      return {
        type: "danger",
        message: "Unable to record your voice",
        description: `Something went wrong while listening. Please try again.${error ? ` (Error code: ${error.code})` : ""}`,
      };
    }
  }
}

const STATE_VIEW_CONFIG: Record<SpeechRecognitionState, StateViewConfig> = {
  [INITIAL]: {
    button: { action: "record", label: "Record", aboveTranscript: true },
  },
  [WAITING_FOR_MICROPHONE_ACCESS]: {
    alert: () => ({
      type: "warning",
      message: "Waiting for microphone access",
      showSpinner: true,
    }),
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [WAITING_FOR_FIRST_SPEECH_INPUT]: {
    alert: () => ({
      type: "warning",
      message: "Ready — start speaking",
      showSpinner: true,
    }),
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [LISTENING]: {
    alert: () => ({
      type: "info",
      message: "Recording in progress",
      showSpinner: true,
    }),
    disableTranscript: true,
    button: { action: "stop", label: "Stop" },
  },
  [STOPPING]: {
    alert: () => ({
      type: "info",
      message: "Finishing up…",
      showSpinner: true,
    }),
    disableTranscript: true,
  },
  [RESOLVED]: {
    alert: () => ({
      type: "success",
      message: "Recording complete! Review the text below, or go to Step 3.",
    }),
    button: { action: "record", label: "Record Again" },
  },
  [REJECTED]: {
    alert: (error) => getRejectedAlertContent(error),
    button: { action: "record", label: "Record Again" },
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
  const isButtonAbove = Boolean(config.button?.aboveTranscript);
  const button = actionButtonTemplate(
    config.button,
    properties.onRecord,
    properties.onStop,
  );

  return html` ${alertTemplate(config.alert, properties.speechRecognitionError)}
    ${isButtonAbove ? button : nothing}

    <transcript-text
      verse-reference=${properties.verseReference}
      transcript=${properties.transcript}
      ?disabled=${Boolean(config.disableTranscript)}
    ></transcript-text>

    ${isButtonAbove ? nothing : button}`;
}

function unsupportedBrowserTemplate(
  verseReference: string,
  transcript: string,
) {
  return html`
    <alert-message type="warning">
      <p><strong>Speech recognition isn't supported</strong></p>
      <p>
        Your browser does not support voice input. Type in the verse instead.
      </p>
    </alert-message>
    <transcript-text
      verse-reference=${verseReference}
      transcript=${transcript}
      ?no-speech-recognition-support=${true}
    ></transcript-text>
  `;
}

function alertTemplate(
  getAlertContent: StateViewConfig["alert"],
  speechRecognitionError?: SpeechRecognitionError,
) {
  if (!getAlertContent) {
    return html``;
  }

  const content = getAlertContent(speechRecognitionError);

  if (content.description) {
    return html` <alert-message type=${content.type}>
      <p><strong>${content.message}</strong></p>
      <p>${content.description}</p>
      ${
        content.details
          ? html`<details>
              <summary>Error details</summary>
              <p>${content.details}</p>
            </details>`
          : nothing
      }
    </alert-message>`;
  }

  return html` <alert-message type=${content.type}>
    ${content.message}
    ${
      content.showSpinner
        ? html`<loading-spinner decorative></loading-spinner>`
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
    <div class="button-container">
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
