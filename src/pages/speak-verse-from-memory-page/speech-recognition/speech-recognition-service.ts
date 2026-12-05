import { SpeechRecognitionError } from "./speech-recognition-error";
import {
  SPEECH_RECOGNITION_STATE,
  SPEECH_RECOGNITION_CUSTOM_EVENT,
  type SpeechRecognitionState,
} from "./speech-recognition-constants";
import { logger } from "../../../services/logger";

const {
  INITIAL,
  WAITING_FOR_MICROPHONE_ACCESS,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

const SPEECH_RECOGNITION_ACTIVE_STATES = new Set<SpeechRecognitionState>([
  WAITING_FOR_MICROPHONE_ACCESS,
  LISTENING,
  STOPPING,
]);

export class SpeechRecognitionService extends EventTarget {
  #interimTranscript: string;
  #transcriptHistory: string[];
  #state: SpeechRecognitionState;
  #lastResult?: SpeechRecognitionResultList;
  #allEvents: {
    eventName: string;
    value?: unknown;
  }[];
  #resolveListener?: (value: string) => void;
  #rejectListener?: (error: Error) => void;
  #recognitionAbortController?: AbortController;
  #visibilityAbortController?: AbortController;

  #teardownPromise?: Promise<void>;
  #isAborting = false;

  finalTranscript?: string;
  recognition?: SpeechRecognition;

  constructor() {
    super();

    this.#state = INITIAL;
    this.#interimTranscript = "";
    this.#transcriptHistory = [];
    this.#allEvents = [];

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
    return SPEECH_RECOGNITION_ACTIVE_STATES.has(this.state);
  }

  #createRecognitionInstance() {
    const SpeechRecognitionWithFallback =
      globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

    if (!SpeechRecognitionWithFallback) {
      throw new SpeechRecognitionError({
        code: "not-supported",
        message: "SpeechRecognition API is not supported in this browser.",
      });
    }

    const recognition = new SpeechRecognitionWithFallback();
    recognition.continuous = true;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    this.#recognitionAbortController = new AbortController();
    const { signal } = this.#recognitionAbortController;

    recognition.addEventListener(
      "start",
      () => {
        if (this.recognition !== recognition) return;
        this.#onStart();
      },
      { signal },
    );

    recognition.addEventListener(
      "result",
      (event) => {
        if (this.recognition !== recognition) return;
        this.#onResult(event as SpeechRecognitionEvent);
      },
      { signal },
    );

    recognition.addEventListener(
      "error",
      (event) => {
        if (this.recognition !== recognition) return;
        this.#onError(event as SpeechRecognitionErrorEvent);
      },
      { signal },
    );

    recognition.addEventListener(
      "end",
      () => {
        if (this.recognition !== recognition) return;
        this.#onEnd();
      },
      { signal },
    );

    return recognition;
  }

  #cleanupRecognitionInstance() {
    logger.info({
      message: "speech-recognition-service cleanupRecognitionInstance",
      payload: {
        state: this.state,
        isRecognitionInstanceDefined: Boolean(this.recognition),
        isRecognitionAbortControllerDefined: Boolean(
          this.#recognitionAbortController,
        ),
      },
    });

    this.#recognitionAbortController?.abort();
    this.#recognitionAbortController = undefined;
    this.recognition = undefined;
  }

  #resetState() {
    this.#transcriptHistory = [];
    this.interimTranscript = "";
    this.finalTranscript = "";
    this.#lastResult = undefined;
    this.state = INITIAL;
  }

  #settleResolve(value: string): void {
    const resolve = this.#resolveListener;
    this.#resolveListener = undefined;
    this.#rejectListener = undefined;
    resolve?.(value);
  }

  #settleReject(error: Error): void {
    const reject = this.#rejectListener;
    this.#resolveListener = undefined;
    this.#rejectListener = undefined;
    reject?.(error);
  }

  #getTranscriptAsText(results: SpeechRecognitionResultList) {
    let transcriptArray: string[] = [];

    for (const result of results) {
      const { confidence, transcript } = result[0];
      // attempt to avoid duplicate phrases for android chrome
      if (confidence === 0 && isAndroid()) {
        continue;
      }

      transcriptArray.push(transcript.trim());
    }

    if (isAndroid()) {
      transcriptArray =
        this.state === STOPPING &&
        this.#transcriptHistory[0]?.endsWith(transcriptArray[0])
          ? [...this.#transcriptHistory]
          : [...this.#transcriptHistory, ...transcriptArray];
    }

    return transcriptArray.join(" ");
  }

  #beginTeardown(action: "stop" | "abort") {
    if (this.#teardownPromise) {
      return this.#teardownPromise;
    }

    const current = this.recognition;
    if (!current) {
      return Promise.resolve();
    }

    this.#isAborting = action === "abort";

    this.#teardownPromise = new Promise<void>((resolve) => {
      let isSettled = false;

      const finish = () => {
        if (isSettled) return;
        isSettled = true;
        clearTimeout(fallbackTimer);

        this.#cleanupRecognitionInstance();

        // Enforce a 400ms OS cooldown before allowing a new session
        setTimeout(() => {
          this.#isAborting = false;
          this.#teardownPromise = undefined;
          resolve();
        }, 400);
      };

      // Safety fallback in case WebKit drops 'end' on a silent hang
      const fallbackTimer = setTimeout(finish, 1500);

      current.addEventListener("end", finish, { once: true });

      try {
        if (action === "abort") {
          current.abort();
        } else {
          current.stop();
        }
      } catch {
        // Ignore if recognition never started or already ended
        finish();
      }
    });

    return this.#teardownPromise;
  }

  #onStart() {
    this.#allEvents.push({
      eventName: "start",
    });
    this.state = LISTENING;
  }

  #onResult(event: SpeechRecognitionEvent) {
    this.#allEvents.push({
      eventName: "result",
      value: [...event.results].map((result) => {
        return [...result].map(({ confidence, transcript }) => {
          return {
            confidence,
            transcript,
          };
        });
      }),
    });
    this.interimTranscript = this.#getTranscriptAsText(event.results);
    this.#lastResult = event.results;
  }

  #onError({ error: code, message }: SpeechRecognitionErrorEvent) {
    this.#allEvents.push({ eventName: "error", value: code });

    // Intentional abort() fires 'error' ("aborted") right before 'end'.
    // Let #onEnd and #beginTeardown finish cleaning up once 'end' fires.
    if (code === "aborted" && this.#isAborting) {
      return;
    }

    logger.error({
      message: "Speech recognition error",
      payload: { code, message },
    });
    this.state = REJECTED;
    this.#settleReject(new SpeechRecognitionError({ code, message }));
    this.#cleanupRecognitionInstance();
  }

  #onEnd() {
    this.#allEvents.push({
      eventName: "end",
    });

    if (this.#isAborting) {
      return;
    }

    // restart for android chrome which can abruptly end early
    if (isAndroid() && this.state === LISTENING) {
      if (this.interimTranscript) {
        this.#transcriptHistory = [this.interimTranscript];
      }

      this.recognition?.start();
      return;
    }

    if (this.state === STOPPING && this.#lastResult) {
      try {
        const transcript = this.#getTranscriptAsText(this.#lastResult);
        this.interimTranscript = transcript;
        this.finalTranscript = transcript;

        this.state = RESOLVED;
        this.#settleResolve(this.finalTranscript);
      } catch (error) {
        logger.error({
          message: "Failed to get final transcript",
          payload: { errorMessage: error },
        });
        this.state = REJECTED;
        this.#settleReject(
          error instanceof Error ? error : new Error(String(error)),
        );
      }
      console.log(this.getEventsReport());
      this.#allEvents = [];
    } else {
      this.state = REJECTED;
      this.#settleReject(
        new SpeechRecognitionError({
          code: "no-speech",
          message: "Failed to get final transcript",
        }),
      );
    }

    this.#cleanupRecognitionInstance();
  }

  get state() {
    return this.#state;
  }

  set state(value: SpeechRecognitionState) {
    this.#state = value;

    const eventUpdateState = new CustomEvent<{
      state: SpeechRecognitionState;
    }>(SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_STATE, {
      detail: { state: value },
    });
    this.dispatchEvent(eventUpdateState);
  }

  get interimTranscript() {
    return this.#interimTranscript;
  }

  set interimTranscript(value: string) {
    this.#interimTranscript = value;

    const eventUpdateState = new CustomEvent<{ interimTranscript: string }>(
      SPEECH_RECOGNITION_CUSTOM_EVENT.UPDATE_INTERIM_TRANSCRIPT,
      {
        detail: { interimTranscript: value },
      },
    );
    this.dispatchEvent(eventUpdateState);
  }

  async listen() {
    logger.info({
      message: "speech-recognition-service listen",
      payload: {
        state: this.state,
        hasSpeechRecognitionInstance: Boolean(this.recognition),
      },
    });

    if (this.state === DESTROYED) {
      throw new SpeechRecognitionError({
        code: "destroyed",
        message: "Cannot call listen() on a destroyed SpeechRecognitionService",
      });
    }

    if (this.#teardownPromise) {
      await this.#teardownPromise;
    }

    if (this.#isActive()) {
      throw new SpeechRecognitionError({
        code: "in-use",
        message: `SpeechRecognition API is actively being used (state: ${this.state})`,
      });
    }

    this.#cleanupRecognitionInstance();
    this.#resetState();

    return new Promise<string>((resolve, reject) => {
      // resolve or reject get invoked in the "end" event
      this.#resolveListener = resolve;
      this.#rejectListener = reject;

      try {
        this.recognition = this.#createRecognitionInstance();
        this.state = WAITING_FOR_MICROPHONE_ACCESS;
        this.recognition.start();
      } catch (error) {
        this.state = REJECTED;
        this.#resolveListener = undefined;
        this.#rejectListener = undefined;
        this.#cleanupRecognitionInstance();
        reject(error);
      }
    });
  }

  async stop() {
    if (!this.#isActive() || this.state === STOPPING) {
      return this.#teardownPromise ?? Promise.resolve();
    }

    // If recognition hasn't actually started listening yet, cancel immediately
    if (this.state === WAITING_FOR_MICROPHONE_ACCESS) {
      return this.abort();
    }

    this.state = STOPPING;
    return this.#beginTeardown("stop");
  }

  async abort() {
    if (!this.#isActive()) {
      return this.#teardownPromise ?? Promise.resolve();
    }

    this.state = REJECTED;
    this.#settleReject(
      new SpeechRecognitionError({
        code: "aborted",
        message: "Speech recognition aborted",
      }),
    );

    return this.#beginTeardown("abort");
  }

  async destroy() {
    logger.info({
      message: "speech-recognition-service destroy",
      payload: {
        state: this.state,
      },
    });

    if (this.state === DESTROYED) {
      return;
    }

    this.#visibilityAbortController?.abort();
    this.#visibilityAbortController = undefined;

    if (this.#isActive()) {
      this.#settleReject(
        new SpeechRecognitionError({
          code: "aborted",
          message: "Speech recognition service destroyed",
        }),
      );
      this.state = DESTROYED;
      await this.#beginTeardown("abort");
      return;
    }

    this.state = DESTROYED;
    await (this.#teardownPromise ?? Promise.resolve());
    this.#cleanupRecognitionInstance();
  }

  getEventsReport() {
    const report = {
      userAgent: navigator.userAgent,
      events: this.#allEvents,
    };

    return JSON.stringify(report);
  }
}

function isAndroid() {
  return /(android)/i.test(navigator.userAgent);
}
