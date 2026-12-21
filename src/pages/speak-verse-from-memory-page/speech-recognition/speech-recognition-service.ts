import { logger } from "../../../services/logger";
import { SpeechRecognitionDeferred } from "./speech-recognition-deferred";
import { SpeechRecognitionDiagnostics } from "./speech-recognition-diagnostics";
import {
  getSpeechPlatformPolicy,
  type SpeechPlatformPolicy,
} from "./speech-recognition-platform";
import { SpeechRecognitionSession } from "./speech-recognition-session";
import {
  formatTranscriptFromResults,
  resolveFinalTranscript,
} from "./speech-recognition-transcript";
import {
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  SPEECH_RECOGNITION_STATE,
  SpeechRecognitionError,
  type SpeechRecognitionState,
} from "./speech-recognition-types";
import { SpeechRecognitionWatchdog } from "./speech-recognition-watchdog";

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

const ACTIVE_STATES: ReadonlySet<SpeechRecognitionState> = new Set([
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
]);

const VALID_TRANSITIONS: Record<
  SpeechRecognitionState,
  ReadonlySet<SpeechRecognitionState>
> = {
  [INITIAL]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [WAITING_FOR_MICROPHONE_ACCESS]: new Set([
    WAITING_FOR_FIRST_SPEECH_INPUT,
    STOPPING,
    REJECTED,
    DESTROYED,
  ]),
  [WAITING_FOR_FIRST_SPEECH_INPUT]: new Set([
    LISTENING,
    STOPPING,
    REJECTED,
    DESTROYED,
  ]),
  [LISTENING]: new Set([STOPPING, REJECTED, DESTROYED]),
  [STOPPING]: new Set([RESOLVED, REJECTED, DESTROYED]),
  [RESOLVED]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [REJECTED]: new Set([WAITING_FOR_MICROPHONE_ACCESS, DESTROYED]),
  [DESTROYED]: new Set(),
};

const MAX_ANDROID_RESTARTS = 5;
const IOS_RETRY_BUG_HINT =
  "Due to a known bug in iOS/iPadOS, the microphone stops working after the first recording. Please type in the verse below instead.";

export type SpeechRecognitionServiceOptions = {
  platformPolicy?: SpeechPlatformPolicy;
};

export class SpeechRecognitionService extends EventTarget {
  #state: SpeechRecognitionState = INITIAL;
  #interimTranscript = "";
  #transcriptHistory: string[] = [];
  #lastResult?: SpeechRecognitionResultList;
  #completedSessionCount = 0;
  #androidRestartCount = 0;
  #visibilityAbortController = new AbortController();

  #platformPolicy: SpeechPlatformPolicy;
  #deferred = new SpeechRecognitionDeferred();
  #session: SpeechRecognitionSession;
  #diagnostics = new SpeechRecognitionDiagnostics();
  #watchdog: SpeechRecognitionWatchdog;

  finalTranscript?: string;

  constructor(options: SpeechRecognitionServiceOptions = {}) {
    super();

    this.#platformPolicy = options.platformPolicy ?? getSpeechPlatformPolicy();
    this.#session = new SpeechRecognitionSession({
      teardownCooldownMs: this.#platformPolicy.teardownCooldownMs,
    });
    this.#watchdog = new SpeechRecognitionWatchdog((errorMessage) =>
      this.#handleWatchdogTimeout(errorMessage),
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden && this.#isActive()) {
          this.abort();
        }
      },
      { signal: this.#visibilityAbortController.signal },
    );
  }

  #isActive() {
    return ACTIVE_STATES.has(this.#state);
  }

  #isDestroyed() {
    return this.#state === DESTROYED;
  }

  #transitionTo(nextState: SpeechRecognitionState) {
    if (this.#state === nextState) {
      return false;
    }

    if (!VALID_TRANSITIONS[this.#state].has(nextState)) {
      logger.warn({
        message: "Ignored invalid speech recognition state transition",
        payload: { from: this.#state, to: nextState },
      });
      return false;
    }

    this.#state = nextState;
    this.dispatchEvent(
      new CustomEvent<{ state: SpeechRecognitionState }>(
        SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE,
        { detail: { state: nextState } },
      ),
    );
    return true;
  }

  #resetSessionData() {
    this.#watchdog.clear();
    this.#deferred.clear();
    this.#diagnostics.clear();
    this.#transcriptHistory = [];
    this.#androidRestartCount = 0;
    this.interimTranscript = "";
    this.finalTranscript = undefined;
    this.#lastResult = undefined;
  }

  async #teardownAndReject(error: SpeechRecognitionError) {
    this.#watchdog.clear();
    this.#transitionTo(STOPPING);
    await this.#session.teardown("abort");

    if (this.#isDestroyed()) return;

    this.#diagnostics.clear();
    this.#transitionTo(REJECTED);
    this.#deferred.reject(error);
  }

  #getIOSBugHint() {
    return this.#platformPolicy.shouldSuggestReloadOnFirstSpeechTimeout &&
      this.#state === WAITING_FOR_FIRST_SPEECH_INPUT &&
      this.#completedSessionCount > 0
      ? IOS_RETRY_BUG_HINT
      : undefined;
  }

  async #handleWatchdogTimeout(errorMessage: string) {
    if (!this.#isActive() || this.#state === STOPPING) {
      return;
    }

    this.#diagnostics.record("error", "watchdog-timeout");
    const hint = this.#getIOSBugHint();

    logger.error({
      message: "Speech recognition watchdog timeout",
      payload: {
        errorMessage,
        state: this.#state,
        completedSessionCount: this.#completedSessionCount,
        shouldSuggestReloadOnFirstSpeechTimeout:
          this.#platformPolicy.shouldSuggestReloadOnFirstSpeechTimeout,
        shouldSuggestReload: Boolean(hint),
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
      },
    });

    await this.#teardownAndReject(
      new SpeechRecognitionError({
        code: "timeout",
        message: errorMessage,
        hint,
      }),
    );
  }

  #handleStart() {
    this.#diagnostics.record("start");
    if (this.#state !== WAITING_FOR_MICROPHONE_ACCESS) {
      return;
    }

    this.#transitionTo(WAITING_FOR_FIRST_SPEECH_INPUT);
    this.#watchdog.recordActivity();
  }

  #handleActivity(eventName?: string) {
    if (eventName) {
      this.#diagnostics.record(eventName);
    }

    if (
      this.#state === WAITING_FOR_FIRST_SPEECH_INPUT ||
      this.#state === LISTENING
    ) {
      this.#watchdog.recordActivity();
    }
  }

  #handleNoMatch() {
    this.#diagnostics.record("nomatch");
  }

  #handleResult(event: SpeechRecognitionEvent) {
    if (this.#state === WAITING_FOR_FIRST_SPEECH_INPUT) {
      this.#transitionTo(LISTENING);
    }

    this.#androidRestartCount = 0;
    this.#handleActivity();
    this.#diagnostics.recordResult(event.results);
    this.interimTranscript = formatTranscriptFromResults({
      results: event.results,
      state: this.#state,
      transcriptHistory: this.#transcriptHistory,
      deduplicateChunks: this.#platformPolicy.deduplicateChunks,
    });
    this.#lastResult = event.results;
  }

  #handleError({ error: code, message }: SpeechRecognitionErrorEvent) {
    this.#watchdog.clear();
    this.#diagnostics.record("error", code);

    if (code === "aborted" && this.#session.isAborting) return;

    const error = new SpeechRecognitionError({ code, message });
    logger.error({
      message: "Speech recognition error",
      payload: { code, message },
    });

    // If stop() is already tearing down, defer the REJECTED transition and promise
    // settlement until stop() finishes awaiting teardown().
    if (this.#state === STOPPING) {
      this.#deferred.deferReject(error);
      this.#session.cleanup();
      return;
    }

    this.#diagnostics.clear();
    this.#transitionTo(REJECTED);
    this.#deferred.reject(error);
    this.#session.cleanup();
  }

  #handleEnd() {
    this.#watchdog.clear();
    this.#diagnostics.record("end");

    if (this.#session.isAborting || this.#isDestroyed()) return;

    if (
      this.#platformPolicy.autoRestartOnEnd &&
      (this.#state === WAITING_FOR_FIRST_SPEECH_INPUT ||
        this.#state === LISTENING)
    ) {
      if (this.#androidRestartCount >= MAX_ANDROID_RESTARTS) {
        logger.error({
          message: "Speech recognition exceeded max Android auto-restarts",
          payload: { restartCount: this.#androidRestartCount },
        });
        this.#diagnostics.clear();
        this.#transitionTo(REJECTED);
        this.#deferred.reject(
          new SpeechRecognitionError({
            code: "aborted",
            message: "Speech recognition stopped unexpectedly",
          }),
        );
        this.#session.cleanup();
        return;
      }

      if (this.interimTranscript) {
        this.#transcriptHistory = [this.interimTranscript];
      }
      this.#lastResult = undefined;
      this.#androidRestartCount += 1;
      this.#watchdog.recordActivity();

      try {
        this.#session.restart();
      } catch (error) {
        this.#watchdog.clear();
        logger.error({
          message: "Failed to restart speech recognition on Android",
          payload: {
            errorMessage:
              error instanceof Error ? error.message : String(error),
          },
        });
        this.#diagnostics.clear();
        this.#transitionTo(REJECTED);
        this.#deferred.reject(
          new SpeechRecognitionError({
            code: "aborted",
            message: "Failed to restart speech recognition",
          }),
        );
        this.#session.cleanup();
      }
      return;
    }

    if (this.#state === STOPPING) {
      const outcome = resolveFinalTranscript({
        lastResult: this.#lastResult,
        state: this.#state,
        transcriptHistory: this.#transcriptHistory,
        deduplicateChunks: this.#platformPolicy.deduplicateChunks,
      });

      if (outcome.ok) {
        this.interimTranscript = outcome.transcript;
        this.finalTranscript = outcome.transcript;
        this.#deferred.deferResolve(outcome.transcript);
      } else {
        logger.error({
          message: "Failed to get final transcript",
          payload: {
            code:
              outcome.error instanceof SpeechRecognitionError
                ? outcome.error.code
                : undefined,
            errorMessage: outcome.error.message,
          },
        });
        this.#deferred.deferReject(outcome.error);
      }

      this.#diagnostics.clear();
      this.#session.cleanup();
      return;
    }

    // Natural/unexpected end while still active (not triggered by stop())
    this.#diagnostics.clear();
    this.#transitionTo(REJECTED);
    this.#deferred.reject(
      new SpeechRecognitionError({
        code: "no-speech",
        message: "Failed to get final transcript",
      }),
    );
    this.#session.cleanup();
  }

  get state() {
    return this.#state;
  }

  get hasActiveSession() {
    return this.#session.hasInstance;
  }

  get interimTranscript() {
    return this.#interimTranscript;
  }

  set interimTranscript(value: string) {
    this.#interimTranscript = value;
    this.dispatchEvent(
      new CustomEvent<{ interimTranscript: string }>(
        SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_INTERIM_TRANSCRIPT,
        { detail: { interimTranscript: value } },
      ),
    );
  }

  async listen() {
    logger.info({
      message: "speech-recognition-service listen",
      payload: {
        state: this.#state,
        hasSpeechRecognitionInstance: this.#session.hasInstance,
      },
    });

    if (this.#isDestroyed()) {
      throw new SpeechRecognitionError({
        code: "destroyed",
        message: "Cannot call listen() on a destroyed SpeechRecognitionService",
      });
    }

    if (this.#session.isTeardownInProgress) {
      await this.#session.waitForTeardown();
    }

    if (this.#isDestroyed()) {
      throw new SpeechRecognitionError({
        code: "destroyed",
        message: "Cannot call listen() on a destroyed SpeechRecognitionService",
      });
    }

    if (this.#isActive()) {
      throw new SpeechRecognitionError({
        code: "in-use",
        message: `SpeechRecognition API is actively being used (state: ${this.#state})`,
      });
    }

    this.#session.cleanup();
    this.#resetSessionData();

    const promise = this.#deferred.createPromise();

    try {
      this.#transitionTo(WAITING_FOR_MICROPHONE_ACCESS);
      this.#watchdog.armStartup();
      this.#session.start({
        onStart: () => this.#handleStart(),
        onActivity: (eventName) => this.#handleActivity(eventName),
        onNoMatch: () => this.#handleNoMatch(),
        onResult: (event) => this.#handleResult(event),
        onError: (event) => this.#handleError(event),
        onEnd: () => this.#handleEnd(),
      });
    } catch (error) {
      this.#watchdog.clear();
      this.#diagnostics.clear();
      this.#transitionTo(REJECTED);
      this.#deferred.reject(
        error instanceof Error ? error : new Error(String(error)),
      );
      this.#session.cleanup();
    }

    return promise;
  }

  async stop() {
    if (!this.#isActive() || this.#state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    if (this.#state === WAITING_FOR_MICROPHONE_ACCESS) {
      return this.abort(
        new SpeechRecognitionError({
          code: "not-allowed",
          message: "Refused permission to use the microphone",
        }),
      );
    }

    if (this.#state === WAITING_FOR_FIRST_SPEECH_INPUT) {
      return this.abort(
        new SpeechRecognitionError({
          code: "no-speech",
          message: "Stopped before any speech was received",
          hint: this.#getIOSBugHint(),
        }),
      );
    }

    this.#watchdog.clear();
    this.#transitionTo(STOPPING);
    await this.#session.teardown("stop");

    if (this.#isDestroyed()) {
      return;
    }

    // Teardown (including any iOS audio cooldown) is now 100% done.
    // Now transition out of STOPPING and settle listen().
    const outcome = this.#deferred.consumePending();

    if (outcome.status === "resolved") {
      this.#completedSessionCount += 1;
      this.#transitionTo(RESOLVED);
      this.#deferred.resolve(outcome.transcript);
    } else {
      this.#transitionTo(REJECTED);
      this.#deferred.reject(outcome.error);
    }
  }

  async abort(customError?: SpeechRecognitionError) {
    if (!this.#isActive() || this.#state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    await this.#teardownAndReject(
      customError ??
        new SpeechRecognitionError({
          code: "aborted",
          message: "Speech recognition aborted",
        }),
    );
  }

  async destroy() {
    logger.info({
      message: "speech-recognition-service destroy",
      payload: { state: this.#state },
    });

    if (this.#isDestroyed()) return;

    this.#watchdog.clear();
    this.#visibilityAbortController.abort();

    if (this.#isActive()) {
      this.#transitionTo(DESTROYED);
      this.#deferred.reject(
        new SpeechRecognitionError({
          code: "aborted",
          message: "Speech recognition service destroyed",
        }),
      );
      await this.#session.teardown("abort");
      return;
    }

    this.#transitionTo(DESTROYED);
    await this.#session.waitForTeardown();
    this.#session.cleanup();
  }

  getEventsReport() {
    return this.#diagnostics.toReportJSON();
  }
}
