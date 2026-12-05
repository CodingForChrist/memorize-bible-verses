import { logger } from "../../../services/logger";
import {
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionState,
} from "./speech-recognition-constants";
import { SpeechRecognitionDiagnostics } from "./speech-recognition-diagnostics";
import { SpeechRecognitionError } from "./speech-recognition-error";
import { isAndroid } from "./speech-recognition-platform";
import { SpeechRecognitionSession } from "./speech-recognition-session";
import { formatTranscriptFromResults } from "./speech-recognition-transcript";

const {
  INITIAL,
  WAITING_FOR_MICROPHONE_ACCESS,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

const ACTIVE_STATES = new Set<SpeechRecognitionState>([
  WAITING_FOR_MICROPHONE_ACCESS,
  LISTENING,
  STOPPING,
]);

export class SpeechRecognitionService extends EventTarget {
  #state: SpeechRecognitionState = INITIAL;
  #interimTranscript = "";
  #transcriptHistory: string[] = [];
  #lastResult?: SpeechRecognitionResultList;

  #resolveListener?: (value: string) => void;
  #rejectListener?: (error: Error) => void;
  #visibilityAbortController?: AbortController;
  #pendingOutcome?:
    | { status: "resolved"; transcript: string }
    | { status: "rejected"; error: Error };

  #session = new SpeechRecognitionSession();
  #diagnostics = new SpeechRecognitionDiagnostics();

  finalTranscript?: string;

  constructor() {
    super();

    this.#visibilityAbortController = new AbortController();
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
    this.#transcriptHistory = [];
    this.interimTranscript = "";
    this.finalTranscript = "";
    this.#lastResult = undefined;
    this.state = INITIAL;
    this.#pendingOutcome = undefined;
  }

  #clearSettlementHandlers() {
    this.#resolveListener = undefined;
    this.#rejectListener = undefined;
  }

  #settleResolve(value: string) {
    const resolve = this.#resolveListener;
    this.#clearSettlementHandlers();
    resolve?.(value);
  }

  #settleReject(error: Error) {
    const reject = this.#rejectListener;
    this.#clearSettlementHandlers();
    reject?.(error);
  }

  #handleStart() {
    this.#diagnostics.record("start");
    if (this.state === WAITING_FOR_MICROPHONE_ACCESS) {
      this.state = LISTENING;
    }
  }

  #handleResult(event: SpeechRecognitionEvent) {
    this.#diagnostics.recordResult(event.results);
    this.interimTranscript = formatTranscriptFromResults({
      results: event.results,
      state: this.state,
      transcriptHistory: this.#transcriptHistory,
    });
    this.#lastResult = event.results;
  }

  #handleError({ error: code, message }: SpeechRecognitionErrorEvent) {
    this.#diagnostics.record("error", code);

    if (code === "aborted" && this.#session.isAborting) {
      return;
    }

    const error = new SpeechRecognitionError({ code, message });
    logger.error({
      message: "Speech recognition error",
      payload: { code, message },
    });

    // If stop() is already tearing down, defer the REJECTED transition and promise
    // settlement until stop() finishes awaiting teardown().
    if (this.state === STOPPING) {
      this.#pendingOutcome = { status: "rejected", error };
      this.#session.cleanup();
      return;
    }

    if (!this.#isDestroyed()) {
      this.state = REJECTED;
    }

    this.#settleReject(error);
    this.#session.cleanup();
  }

  #handleEnd() {
    this.#diagnostics.record("end");

    if (this.#session.isAborting) {
      return;
    }

    // Auto-restart on Android Chrome when recognition stops prematurely
    if (isAndroid() && this.state === LISTENING) {
      if (this.interimTranscript) {
        this.#transcriptHistory = [this.interimTranscript];
      }
      this.#session.restart();
      return;
    }

    if (this.state === STOPPING) {
      if (this.#lastResult) {
        try {
          const transcript = formatTranscriptFromResults({
            results: this.#lastResult,
            state: this.state,
            transcriptHistory: this.#transcriptHistory,
          });
          this.interimTranscript = transcript;
          this.finalTranscript = transcript;
          this.#pendingOutcome = { status: "resolved", transcript };
        } catch (error) {
          logger.error({
            message: "Failed to get final transcript",
            payload: { errorMessage: error },
          });
          this.#pendingOutcome = {
            status: "rejected",
            error: error instanceof Error ? error : new Error(String(error)),
          };
        }
      } else {
        this.#pendingOutcome = {
          status: "rejected",
          error: new SpeechRecognitionError({
            code: "no-speech",
            message: "Failed to get final transcript",
          }),
        };
      }

      // console.log(this.getEventsReport());
      this.#diagnostics.clear();
      this.#session.cleanup();
      return;
    }

    // Natural/unexpected end while still LISTENING (not triggered by stop())
    this.state = REJECTED;
    this.#settleReject(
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

    return new Promise<string>((resolve, reject) => {
      this.#resolveListener = resolve;
      this.#rejectListener = reject;

      try {
        this.state = WAITING_FOR_MICROPHONE_ACCESS;
        this.#session.start({
          onStart: () => this.#handleStart(),
          onResult: (event) => this.#handleResult(event),
          onError: (event) => this.#handleError(event),
          onEnd: () => this.#handleEnd(),
        });
      } catch (error) {
        this.state = REJECTED;
        this.#clearSettlementHandlers();
        this.#session.cleanup();
        reject(error);
      }
    });
  }

  async stop() {
    if (!this.#isActive() || this.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    if (this.state === WAITING_FOR_MICROPHONE_ACCESS) {
      return this.abort();
    }

    this.state = STOPPING;
    await this.#session.teardown("stop");

    // Teardown (including any iOS audio cooldown) is now 100% done.
    // Now transition out of STOPPING and settle listen().
    const outcome = this.#pendingOutcome;
    this.#pendingOutcome = undefined;

    if (this.#isDestroyed()) {
      return;
    }

    if (outcome?.status === "resolved") {
      this.state = RESOLVED;
      this.#settleResolve(outcome.transcript);
    } else {
      this.state = REJECTED;
      this.#settleReject(
        outcome?.error ??
          new SpeechRecognitionError({
            code: "no-speech",
            message: "Failed to get final transcript",
          }),
      );
    }
  }

  async abort() {
    if (!this.#isActive() || this.state === STOPPING) {
      return this.#session.waitForTeardown();
    }

    this.state = STOPPING;
    await this.#session.teardown("abort");

    if (this.#isDestroyed()) {
      return;
    }

    this.state = REJECTED;
    this.#settleReject(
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

    if (this.#isDestroyed()) {
      return;
    }

    this.#visibilityAbortController?.abort();
    this.#visibilityAbortController = undefined;

    if (this.#isActive()) {
      this.state = DESTROYED;
      this.#settleReject(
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
