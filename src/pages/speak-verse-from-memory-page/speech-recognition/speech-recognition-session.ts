import { logger } from "../../../services/logger";
import { getSpeechRecognitionConstructor } from "./speech-recognition-platform";

const TEARDOWN_COOLDOWN_MS = 500;
const TEARDOWN_FALLBACK_TIMEOUT_MS = 1500;

export type SessionHandlers = {
  onStart: () => void;
  onActivity?: () => void;
  onResult: (event: SpeechRecognitionEvent) => void;
  onError: (event: SpeechRecognitionErrorEvent) => void;
  onEnd: () => void;
};

export class SpeechRecognitionSession {
  #recognition?: SpeechRecognition;
  #abortController?: AbortController;
  #teardownPromise?: Promise<void>;
  #isAborting = false;

  get isAborting(): boolean {
    return this.#isAborting;
  }

  get isTeardownInProgress(): boolean {
    return Boolean(this.#teardownPromise);
  }

  get hasInstance(): boolean {
    return Boolean(this.#recognition);
  }

  waitForTeardown(): Promise<void> {
    return this.#teardownPromise ?? Promise.resolve();
  }

  start(handlers: SessionHandlers) {
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    const recognition = new SpeechRecognitionCtor();

    recognition.continuous = true;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    recognition.addEventListener(
      "start",
      () => {
        if (this.#recognition === recognition) handlers.onStart();
      },
      { signal },
    );

    if (handlers.onActivity) {
      const handleActivity = () => {
        if (this.#recognition === recognition) handlers.onActivity?.();
      };

      recognition.addEventListener("audiostart", handleActivity, { signal });
      recognition.addEventListener("soundstart", handleActivity, { signal });
      recognition.addEventListener("speechstart", handleActivity, { signal });
    }

    recognition.addEventListener(
      "result",
      (event) => {
        if (this.#recognition === recognition) {
          handlers.onResult(event as SpeechRecognitionEvent);
        }
      },
      { signal },
    );

    recognition.addEventListener(
      "error",
      (event) => {
        if (this.#recognition === recognition) {
          handlers.onError(event as SpeechRecognitionErrorEvent);
        }
      },
      { signal },
    );

    recognition.addEventListener(
      "end",
      () => {
        if (this.#recognition === recognition) handlers.onEnd();
      },
      { signal },
    );

    this.#recognition = recognition;
    recognition.start();
  }

  restart() {
    this.#recognition?.start();
  }

  async resetAudioSession() {
    const getUserMedia = navigator.mediaDevices?.getUserMedia?.bind(
      navigator.mediaDevices,
    );
    if (!getUserMedia) {
      return;
    }

    logger.info({
      message: "Resetting audio session via getUserMedia before retry",
    });

    let stream: MediaStream | undefined;
    try {
      stream = await getUserMedia({ audio: true });
    } catch (error) {
      logger.warn({
        message: "Failed to reset audio session via getUserMedia",
        payload: {
          errorName: error instanceof Error ? error.name : undefined,
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      });
    } finally {
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        logger.info({
          message: "Stopped getUserMedia tracks after audio session reset",
        });
      }
    }
  }

  cleanup() {
    logger.debug({
      message: "speech-recognition-service cleanup",
      payload: {
        isRecognitionInstanceDefined: Boolean(this.#recognition),
        isRecognitionAbortControllerDefined: Boolean(this.#abortController),
      },
    });

    this.#abortController?.abort();
    this.#abortController = undefined;
    this.#recognition = undefined;
  }

  teardown(action: "stop" | "abort") {
    if (this.#teardownPromise) {
      return this.#teardownPromise;
    }

    const current = this.#recognition;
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

        this.cleanup();

        setTimeout(() => {
          this.#isAborting = false;
          this.#teardownPromise = undefined;
          resolve();
        }, TEARDOWN_COOLDOWN_MS);
      };

      const fallbackTimer = setTimeout(finish, TEARDOWN_FALLBACK_TIMEOUT_MS);
      current.addEventListener("end", finish, { once: true });

      try {
        if (action === "abort") {
          current.abort();
        } else {
          current.stop();
        }
      } catch {
        finish();
      }
    });

    return this.#teardownPromise;
  }
}
