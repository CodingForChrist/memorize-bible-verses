export const SPEECH_RECOGNITION_STATE = {
  INITIAL: "initial",
  WAITING_FOR_MICROPHONE_ACCESS: "waiting-for-microphone-access",
  WAITING_FOR_FIRST_SPEECH_INPUT: "waiting-for-first-speech-input",
  LISTENING: "listening",
  STOPPING: "stopping",
  RESOLVED: "resolved",
  REJECTED: "rejected",
  DESTROYED: "destroyed",
} as const;

export type SpeechRecognitionState =
  (typeof SPEECH_RECOGNITION_STATE)[keyof typeof SPEECH_RECOGNITION_STATE];

export const SPEECH_RECOGNITION_CUSTOM_EVENT = {
  UPDATE_STATE: "update-state",
  UPDATE_INTERIM_TRANSCRIPT: "update-interim-transcript",
} as const;

type CustomErrorCode =
  "not-supported" | "in-use" | "destroyed" | "timeout" | "ios-retry-bug";

type SpeechRecognitionErrorOptions = {
  code: SpeechRecognitionErrorCode | CustomErrorCode;
  message?: string;
  details?: string;
};

export class SpeechRecognitionError extends Error {
  public readonly code: SpeechRecognitionErrorOptions["code"];
  public readonly details?: string;

  constructor({ code, message, details }: SpeechRecognitionErrorOptions) {
    super(message || `Speech recognition failed with error: ${code}`);
    this.name = "SpeechRecognitionError";
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, SpeechRecognitionError.prototype);
  }
}
