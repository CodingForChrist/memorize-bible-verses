export const SPEECH_RECOGNITION_STATE = {
  INITIAL: "initial",
  WAITING_FOR_MICROPHONE_ACCESS: "waiting-for-microphone-access",
  LISTENING: "listening",
  AUDIOEND: "audioend",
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
