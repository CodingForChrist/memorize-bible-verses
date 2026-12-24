import { logger } from "../../../services/logger";
import {
  SpeechRecognitionError,
  type SpeechRecognitionState,
} from "./speech-recognition-types";

export type RecordedRecognitionEvent = {
  eventName: string;
  value?: unknown;
};

export function logWatchdogTimeout({
  errorMessage,
  state,
  completedSessionCount,
  shouldSuggestReloadOnFirstSpeechTimeout,
  shouldSuggestReload,
}: {
  errorMessage: string;
  state: SpeechRecognitionState;
  completedSessionCount: number;
  shouldSuggestReloadOnFirstSpeechTimeout: boolean;
  shouldSuggestReload: boolean;
}) {
  logger.error({
    message: "Speech recognition watchdog timeout",
    payload: {
      errorMessage,
      state,
      completedSessionCount,
      shouldSuggestReloadOnFirstSpeechTimeout,
      shouldSuggestReload,
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints,
    },
  });
}

export function logFinalTranscriptError(error: Error) {
  logger.error({
    message: "Failed to get final transcript",
    payload: {
      code: error instanceof SpeechRecognitionError ? error.code : undefined,
      errorMessage: error.message,
    },
  });
}

export function logSpeechRecognitionError(code: string, message: string) {
  logger.error({
    message: "Speech recognition error",
    payload: { code, message },
  });
}

export function logAndroidRestartError(error: unknown, restartCount?: number) {
  if (restartCount !== undefined) {
    logger.error({
      message: "Speech recognition exceeded max Android auto-restarts",
      payload: { restartCount },
    });
    return;
  }

  logger.error({
    message: "Failed to restart speech recognition on Android",
    payload: {
      errorMessage: error instanceof Error ? error.message : String(error),
    },
  });
}

export function logServiceLifecycle(
  action: "listen" | "destroy",
  payload: Record<string, unknown>,
) {
  logger.info({ message: `speech-recognition-service ${action}`, payload });
}

export class SpeechRecognitionDiagnostics {
  #events: RecordedRecognitionEvent[] = [];

  record(eventName: string, value?: unknown) {
    this.#events.push(
      value === undefined ? { eventName } : { eventName, value },
    );
    logger.debug({
      message: `Speech recognition event: ${eventName}`,
      ...(value !== undefined && { payload: { value } }),
    });
  }

  recordResult(results: SpeechRecognitionResultList) {
    const serialized = [...results].map((result) =>
      [...result].map(({ confidence, transcript }) => ({
        confidence,
        transcript,
      })),
    );
    this.record("result", serialized);
  }

  clear() {
    this.#events = [];
  }

  toReportJSON() {
    return JSON.stringify({
      userAgent: navigator.userAgent,
      events: this.#events,
    });
  }
}
