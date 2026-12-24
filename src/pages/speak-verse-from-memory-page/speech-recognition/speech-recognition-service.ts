import {
  SpeechRecognitionDiagnostics,
  logAndroidRestartError,
  logFinalTranscriptError,
  logServiceLifecycle,
  logSpeechRecognitionError,
  logWatchdogTimeout,
} from "./speech-recognition-diagnostics";
import { SpeechRecognitionDeferred } from "./speech-recognition-deferred";
import {
  getSpeechPlatformPolicy,
  type SpeechPlatformPolicy,
} from "./speech-recognition-platform";
import { SpeechRecognitionSession } from "./speech-recognition-session";
import { SpeechRecognitionStateMachine } from "./speech-recognition-state-machine";
import { SpeechRecognitionTranscriptBuffer } from "./speech-recognition-transcript";
import {
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  SPEECH_RECOGNITION_STATE,
  SpeechRecognitionError,
} from "./speech-recognition-types";
import { SpeechRecognitionWatchdog } from "./speech-recognition-watchdog";

const {
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

const MAX_ANDROID_RESTARTS = 5;

const createError = (code: SpeechRecognitionError["code"], message: string) =>
  new SpeechRecognitionError({ code, message });

export type SpeechRecognitionServiceOptions = {
  platformPolicy?: SpeechPlatformPolicy;
};

export class SpeechRecognitionService extends EventTarget {
  #completedSessionCount = 0;
  #androidRestartCount = 0;
  #visibilityAbortController = new AbortController();

  #platformPolicy: SpeechPlatformPolicy;
  #stateMachine: SpeechRecognitionStateMachine;
  #transcript: SpeechRecognitionTranscriptBuffer;
  #deferred = new SpeechRecognitionDeferred();
  #session: SpeechRecognitionSession;
  #diagnostics = new SpeechRecognitionDiagnostics();
  #watchdog: SpeechRecognitionWatchdog;

  constructor(options: SpeechRecognitionServiceOptions = {}) {
    super();

    this.#platformPolicy = options.platformPolicy ?? getSpeechPlatformPolicy();
    this.#stateMachine = new SpeechRecognitionStateMachine((state) =>
      this.#dispatch(SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE, { state }),
    );
    this.#transcript = new SpeechRecognitionTranscriptBuffer({
      deduplicateChunks: this.#platformPolicy.deduplicateChunks,
      onInterimChange: (interimTranscript) =>
        this.#dispatch(
          SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_INTERIM_TRANSCRIPT,
          { interimTranscript },
        ),
    });
    this.#session = new SpeechRecognitionSession({
      teardownCooldownMs: this.#platformPolicy.teardownCooldownMs,
    });
    this.#watchdog = new SpeechRecognitionWatchdog((errorMessage) =>
      this.#handleWatchdogTimeout(errorMessage),
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden && this.#stateMachine.isActive) {
          this.abort();
        }
      },
      { signal: this.#visibilityAbortController.signal },
    );
  }

  #dispatch<T>(eventName: string, detail: T) {
    this.dispatchEvent(new CustomEvent<T>(eventName, { detail }));
  }

  #assertNotDestroyed() {
    if (this.#stateMachine.isDestroyed) {
      throw createError(
        "destroyed",
        "Cannot call listen() on a destroyed SpeechRecognitionService",
      );
    }
  }

  #resetSessionData() {
    this.#watchdog.clear();
    this.#deferred.clear();
    this.#diagnostics.clear();
    this.#androidRestartCount = 0;
    this.#transcript.reset();
  }

  #rejectAndCleanup(error: Error) {
    this.#diagnostics.clear();
    this.#stateMachine.transitionTo(REJECTED);
    this.#deferred.reject(error);
    this.#session.cleanup();
  }

  #resolveSession(transcript: string) {
    this.#completedSessionCount += 1;
    this.#diagnostics.clear();
    this.#stateMachine.transitionTo(RESOLVED);
    this.#deferred.resolve(transcript);
    this.#session.cleanup();
  }

  #tryResolveCapturedTranscript() {
    if (this.#stateMachine.state !== LISTENING) {
      return false;
    }

    const transcript = this.#transcript.resolveNonEmpty(LISTENING);
    if (!transcript) {
      return false;
    }

    this.#resolveSession(transcript);
    return true;
  }

  async #teardownAndReject(error: SpeechRecognitionError) {
    this.#watchdog.clear();
    this.#stateMachine.transitionTo(STOPPING);
    await this.#session.teardown("abort");

    if (this.#stateMachine.isDestroyed) {
      return;
    }

    this.#diagnostics.clear();
    this.#stateMachine.transitionTo(REJECTED);
    this.#deferred.reject(error);
  }

  #isIOSRetryBug() {
    return (
      this.#platformPolicy.shouldSuggestReloadOnFirstSpeechTimeout &&
      this.#stateMachine.state === WAITING_FOR_FIRST_SPEECH_INPUT &&
      this.#completedSessionCount > 0
    );
  }

  async #handleWatchdogTimeout(errorMessage: string) {
    if (!this.#stateMachine.isActive || this.#stateMachine.state === STOPPING) {
      return;
    }

    this.#diagnostics.record("error", "watchdog-timeout");
    const isIOSRetryBug = this.#isIOSRetryBug();

    logWatchdogTimeout({
      errorMessage,
      state: this.#stateMachine.state,
      completedSessionCount: this.#completedSessionCount,
      shouldSuggestReloadOnFirstSpeechTimeout:
        this.#platformPolicy.shouldSuggestReloadOnFirstSpeechTimeout,
      shouldSuggestReload: isIOSRetryBug,
    });

    const code = isIOSRetryBug ? "ios-retry-bug" : "timeout";
    await this.#teardownAndReject(createError(code, errorMessage));
  }

  #handleStart() {
    this.#diagnostics.record("start");
    if (this.#stateMachine.state !== WAITING_FOR_MICROPHONE_ACCESS) {
      return;
    }

    this.#stateMachine.transitionTo(WAITING_FOR_FIRST_SPEECH_INPUT);
    this.#watchdog.recordActivity();
  }

  #handleActivity(eventName?: string) {
    if (eventName) {
      this.#diagnostics.record(eventName);
    }

    if (
      this.#stateMachine.state === WAITING_FOR_FIRST_SPEECH_INPUT ||
      this.#stateMachine.state === LISTENING
    ) {
      this.#watchdog.recordActivity();
    }
  }

  #handleNoMatch() {
    this.#diagnostics.record("nomatch");
  }

  #handleResult(event: SpeechRecognitionEvent) {
    if (
      this.#stateMachine.state === WAITING_FOR_MICROPHONE_ACCESS ||
      this.#stateMachine.state === WAITING_FOR_FIRST_SPEECH_INPUT
    ) {
      this.#stateMachine.transitionTo(LISTENING);
    }

    this.#androidRestartCount = 0;
    this.#handleActivity();
    this.#diagnostics.recordResult(event.results);
    this.#transcript.recordResult(event.results, this.#stateMachine.state);
  }

  #handleError({ error: code, message }: SpeechRecognitionErrorEvent) {
    this.#watchdog.clear();
    this.#diagnostics.record("error", code);

    if (code === "aborted" && this.#session.isAborting) {
      return;
    }

    // Browsers can emit "no-speech" after silence even when speech was already captured.
    if (code === "no-speech" && this.#tryResolveCapturedTranscript()) {
      return;
    }

    const error = new SpeechRecognitionError({
      code,
      message,
      details: message?.trim() || undefined,
    });
    logSpeechRecognitionError(code, message);

    // If stop() is already tearing down, defer the REJECTED transition and promise
    // settlement until stop() finishes awaiting teardown().
    if (this.#stateMachine.state === STOPPING) {
      const recovered =
        code === "no-speech" && this.#transcript.resolveNonEmpty(STOPPING);
      if (recovered) {
        this.#deferred.deferResolve(recovered);
      } else {
        this.#deferred.deferReject(error);
      }
      this.#session.cleanup();
      return;
    }

    this.#rejectAndCleanup(error);
  }

  #handleAndroidAutoRestart() {
    if (this.#androidRestartCount >= MAX_ANDROID_RESTARTS) {
      logAndroidRestartError(undefined, this.#androidRestartCount);
      this.#rejectAndCleanup(
        createError("aborted", "Speech recognition stopped unexpectedly"),
      );
      return;
    }

    this.#transcript.saveHistoryForRestart();
    this.#androidRestartCount += 1;
    this.#watchdog.recordActivity();

    try {
      this.#session.restart();
    } catch (error) {
      this.#watchdog.clear();
      logAndroidRestartError(error);
      this.#rejectAndCleanup(
        createError("aborted", "Failed to restart speech recognition"),
      );
    }
  }

  #handleEnd() {
    this.#watchdog.clear();
    this.#diagnostics.record("end");

    if (this.#session.isAborting || this.#stateMachine.isDestroyed) {
      return;
    }

    if (
      this.#platformPolicy.autoRestartOnEnd &&
      (this.#stateMachine.state === WAITING_FOR_FIRST_SPEECH_INPUT ||
        this.#stateMachine.state === LISTENING)
    ) {
      this.#handleAndroidAutoRestart();
      return;
    }

    if (this.#stateMachine.state === STOPPING) {
      const outcome = this.#transcript.resolveFinal(this.#stateMachine.state);

      if (outcome.ok) {
        this.#deferred.deferResolve(outcome.transcript);
      } else {
        logFinalTranscriptError(outcome.error);
        this.#deferred.deferReject(outcome.error);
      }

      this.#diagnostics.clear();
      this.#session.cleanup();
      return;
    }

    if (this.#tryResolveCapturedTranscript()) {
      return;
    }

    // Natural/unexpected end while still active (not triggered by stop())
    this.#rejectAndCleanup(
      createError("no-speech", "Failed to get final transcript"),
    );
  }

  get state() {
    return this.#stateMachine.state;
  }

  get hasActiveSession() {
    return this.#session.hasInstance;
  }

  get interimTranscript() {
    return this.#transcript.interim;
  }

  set interimTranscript(value: string) {
    this.#transcript.interim = value;
  }

  get finalTranscript() {
    return this.#transcript.final;
  }

  async listen() {
    logServiceLifecycle("listen", {
      state: this.#stateMachine.state,
      hasSpeechRecognitionInstance: this.#session.hasInstance,
    });

    this.#assertNotDestroyed();

    if (this.#session.isTeardownInProgress) {
      await this.#session.waitForTeardown();
    }

    this.#assertNotDestroyed();

    if (this.#stateMachine.isActive) {
      throw createError(
        "in-use",
        `SpeechRecognition API is actively being used (state: ${this.#stateMachine.state})`,
      );
    }

    this.#session.cleanup();
    this.#resetSessionData();

    const promise = this.#deferred.createPromise();

    try {
      this.#stateMachine.transitionTo(WAITING_FOR_MICROPHONE_ACCESS);
      this.#watchdog.armStartup();
      this.#session.start({
        onStart: () => this.#handleStart(),
        onActivity: (eventName) => this.#handleActivity(eventName),
        onDiagnosticEvent: (eventName) => this.#diagnostics.record(eventName),
        onNoMatch: () => this.#handleNoMatch(),
        onResult: (event) => this.#handleResult(event),
        onError: (event) => this.#handleError(event),
        onEnd: () => this.#handleEnd(),
      });
    } catch (error) {
      this.#watchdog.clear();
      this.#rejectAndCleanup(
        error instanceof Error ? error : new Error(String(error)),
      );
    }

    return promise;
  }

  async stop() {
    if (!this.#stateMachine.isActive || this.#stateMachine.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    if (this.#stateMachine.state === WAITING_FOR_MICROPHONE_ACCESS) {
      return this.abort(
        createError("not-allowed", "Refused permission to use the microphone"),
      );
    }

    if (
      this.#stateMachine.state === WAITING_FOR_FIRST_SPEECH_INPUT &&
      !this.#transcript.resolveNonEmpty(LISTENING)
    ) {
      return this.abort(
        createError(
          this.#isIOSRetryBug() ? "ios-retry-bug" : "no-speech",
          "Stopped before any speech was received",
        ),
      );
    }

    this.#watchdog.clear();
    this.#stateMachine.transitionTo(STOPPING);
    await this.#session.teardown("stop");

    if (this.#stateMachine.isDestroyed) {
      return;
    }

    // Teardown (including any iOS audio cooldown) is now 100% done.
    // Now transition out of STOPPING and settle listen().
    const outcome = this.#deferred.consumePending();
    this.#diagnostics.clear();

    if (outcome.status === "resolved") {
      this.#resolveSession(outcome.transcript);
      return;
    }

    const recovered =
      outcome.error instanceof SpeechRecognitionError &&
      outcome.error.code === "no-speech"
        ? this.#transcript.resolveNonEmpty(STOPPING)
        : undefined;

    if (recovered) {
      this.#resolveSession(recovered);
      return;
    }

    this.#stateMachine.transitionTo(REJECTED);
    this.#deferred.reject(outcome.error);
  }

  async abort(customError?: SpeechRecognitionError) {
    if (!this.#stateMachine.isActive || this.#stateMachine.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    await this.#teardownAndReject(
      customError ?? createError("aborted", "Speech recognition aborted"),
    );
  }

  async destroy() {
    logServiceLifecycle("destroy", { state: this.#stateMachine.state });

    if (this.#stateMachine.isDestroyed) {
      return;
    }

    this.#watchdog.clear();
    this.#visibilityAbortController.abort();

    if (this.#stateMachine.isActive) {
      this.#stateMachine.transitionTo(DESTROYED);
      this.#deferred.reject(
        createError("aborted", "Speech recognition service destroyed"),
      );
      await this.#session.teardown("abort");
      return;
    }

    this.#stateMachine.transitionTo(DESTROYED);
    await this.#session.waitForTeardown();
    this.#session.cleanup();
  }

  getEventsReport() {
    return this.#diagnostics.toReportJSON();
  }
}
