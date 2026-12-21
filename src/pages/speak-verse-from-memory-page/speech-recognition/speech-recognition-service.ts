import { logger } from "../../../services/logger";
import {
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionState,
} from "./speech-recognition-constants";
import { SpeechRecognitionDeferred } from "./speech-recognition-deferred";
import { SpeechRecognitionDiagnostics } from "./speech-recognition-diagnostics";
import { SpeechRecognitionError } from "./speech-recognition-error";
import { isAndroid, isIOSOrIPadOS } from "./speech-recognition-platform";
import { SpeechRecognitionSession } from "./speech-recognition-session";
import {
  formatTranscriptFromResults,
  resolveFinalTranscript,
} from "./speech-recognition-transcript";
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

const ACTIVE_STATES = new Set<SpeechRecognitionState>([
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
]);

export class SpeechRecognitionService extends EventTarget {
  #state: SpeechRecognitionState = INITIAL;
  #interimTranscript = "";
  #transcriptHistory: string[] = [];
  #lastResult?: SpeechRecognitionResultList;
  #hasStartedBefore = false;
  #listenAttemptId = 0;
  #visibilityAbortController = new AbortController();

  #deferred = new SpeechRecognitionDeferred();
  #session = new SpeechRecognitionSession();
  #diagnostics = new SpeechRecognitionDiagnostics();
  #watchdog: SpeechRecognitionWatchdog;

  finalTranscript?: string;

  constructor() {
    super();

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
    return ACTIVE_STATES.has(this.state);
  }

  #isDestroyed() {
    return this.state === DESTROYED;
  }

  #resetState() {
    this.#watchdog.clear();
    this.#deferred.clear();
    this.#transcriptHistory = [];
    this.interimTranscript = "";
    this.finalTranscript = "";
    this.#lastResult = undefined;
    this.state = INITIAL;
  }

  async #handleWatchdogTimeout(errorMessage: string) {
    if (!this.#isActive() || this.state === STOPPING) {
      return;
    }

    this.#diagnostics.record("error", "watchdog-timeout");
    logger.error({
      message: "Speech recognition watchdog timeout",
      payload: { errorMessage, state: this.state },
    });

    this.state = STOPPING;
    await this.#session.teardown("abort");

    if (this.#isDestroyed()) return;

    this.state = REJECTED;
    this.#deferred.reject(
      new SpeechRecognitionError({ code: "aborted", message: errorMessage }),
    );
  }

  #handleStart() {
    this.#diagnostics.record("start");
    if (this.state !== WAITING_FOR_MICROPHONE_ACCESS) {
      return;
    }

    this.state = WAITING_FOR_FIRST_SPEECH_INPUT;
    this.#watchdog.recordActivity();
  }

  #handleActivity() {
    if (
      this.state === WAITING_FOR_FIRST_SPEECH_INPUT ||
      this.state === LISTENING
    ) {
      this.#watchdog.recordActivity();
    }
  }

  #handleResult(event: SpeechRecognitionEvent) {
    if (this.state === WAITING_FOR_FIRST_SPEECH_INPUT) {
      this.state = LISTENING;
    }

    this.#handleActivity();
    this.#diagnostics.recordResult(event.results);
    this.interimTranscript = formatTranscriptFromResults({
      results: event.results,
      state: this.state,
      transcriptHistory: this.#transcriptHistory,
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
    if (this.state === STOPPING) {
      this.#deferred.deferReject(error);
      this.#session.cleanup();
      return;
    }

    if (!this.#isDestroyed()) {
      this.state = REJECTED;
    }

    this.#deferred.reject(error);
    this.#session.cleanup();
  }

  #handleEnd() {
    this.#watchdog.clear();
    this.#diagnostics.record("end");

    if (this.#session.isAborting) return;

    // Auto-restart on Android Chrome when recognition stops prematurely
    if (
      isAndroid() &&
      (this.state === WAITING_FOR_FIRST_SPEECH_INPUT ||
        this.state === LISTENING)
    ) {
      if (this.interimTranscript) {
        this.#transcriptHistory = [this.interimTranscript];
      }
      this.#watchdog.recordActivity();
      this.#session.restart();
      return;
    }

    if (this.state === STOPPING) {
      const outcome = resolveFinalTranscript({
        lastResult: this.#lastResult,
        state: this.state,
        transcriptHistory: this.#transcriptHistory,
      });

      if (outcome.ok) {
        this.interimTranscript = outcome.transcript;
        this.finalTranscript = outcome.transcript;
        this.#deferred.deferResolve(outcome.transcript);
      } else {
        logger.error({
          message: "Failed to get final transcript",
          payload: { errorMessage: outcome.error },
        });
        this.#deferred.deferReject(outcome.error);
      }

      this.#diagnostics.clear();
      this.#session.cleanup();
      return;
    }

    // Natural/unexpected end while still LISTENING (not triggered by stop())
    this.state = REJECTED;
    this.#deferred.reject(
      new SpeechRecognitionError({
        code: "no-speech",
        message: "Failed to get final transcript",
      }),
    );
    this.#diagnostics.clear();
    this.#session.cleanup();
  }

  get state() {
    return this.#state;
  }

  set state(value: SpeechRecognitionState) {
    this.#state = value;
    this.dispatchEvent(
      new CustomEvent<{ state: SpeechRecognitionState }>(
        SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE,
        { detail: { state: value } },
      ),
    );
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
        state: this.state,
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
        message: `SpeechRecognition API is actively being used (state: ${this.state})`,
      });
    }

    this.#session.cleanup();
    this.#resetState();

    const promise = this.#deferred.createPromise();
    const attemptId = ++this.#listenAttemptId;

    try {
      this.state = WAITING_FOR_MICROPHONE_ACCESS;

      if (
        this.#hasStartedBefore &&
        isIOSOrIPadOS() &&
        Boolean(navigator.mediaDevices?.getUserMedia)
      ) {
        await this.#session.resetAudioSession();
        if (
          attemptId !== this.#listenAttemptId ||
          this.#isDestroyed() ||
          this.state !== WAITING_FOR_MICROPHONE_ACCESS
        ) {
          return promise;
        }
      }

      this.#hasStartedBefore = true;
      this.#watchdog.armStartup();
      this.#session.start({
        onStart: () => this.#handleStart(),
        onActivity: () => this.#handleActivity(),
        onResult: (event) => this.#handleResult(event),
        onError: (event) => this.#handleError(event),
        onEnd: () => this.#handleEnd(),
      });
    } catch (error) {
      this.#watchdog.clear();
      this.state = REJECTED;
      this.#deferred.reject(
        error instanceof Error ? error : new Error(String(error)),
      );
      this.#session.cleanup();
    }

    return promise;
  }

  async stop() {
    if (!this.#isActive() || this.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    if (this.state === WAITING_FOR_MICROPHONE_ACCESS) {
      return this.abort(
        new SpeechRecognitionError({
          code: "not-allowed",
          message: "Refused permission to use the microphone",
        }),
      );
    }

    if (this.state === WAITING_FOR_FIRST_SPEECH_INPUT) {
      return this.abort(
        new SpeechRecognitionError({
          code: "no-speech",
          message: "Stopped before any speech was received",
        }),
      );
    }

    this.#watchdog.clear();
    this.state = STOPPING;
    await this.#session.teardown("stop");

    if (this.#isDestroyed()) {
      return;
    }

    // Teardown (including any iOS audio cooldown) is now 100% done.
    // Now transition out of STOPPING and settle listen().
    const outcome = this.#deferred.consumePending();

    if (outcome.status === "resolved") {
      this.state = RESOLVED;
      this.#deferred.resolve(outcome.transcript);
    } else {
      this.state = REJECTED;
      this.#deferred.reject(outcome.error);
    }
  }

  async abort(customError?: SpeechRecognitionError) {
    if (!this.#isActive() || this.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    this.#watchdog.clear();
    this.state = STOPPING;
    await this.#session.teardown("abort");

    if (this.#isDestroyed()) return;

    this.state = REJECTED;
    this.#deferred.reject(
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
      payload: { state: this.state },
    });

    if (this.#isDestroyed()) return;

    this.#watchdog.clear();
    this.#visibilityAbortController.abort();

    if (this.#isActive()) {
      this.state = DESTROYED;
      this.#deferred.reject(
        new SpeechRecognitionError({
          code: "aborted",
          message: "Speech recognition service destroyed",
        }),
      );
      await this.#session.teardown("abort");
      return;
    }

    this.state = DESTROYED;
    await this.#session.waitForTeardown();
    this.#session.cleanup();
  }

  getEventsReport() {
    return this.#diagnostics.toReportJSON();
  }
}
