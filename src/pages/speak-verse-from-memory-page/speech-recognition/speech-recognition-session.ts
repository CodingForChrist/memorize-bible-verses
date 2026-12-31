import { logger } from "../../../services/logger";
import {
  DEFAULT_TEARDOWN_COOLDOWN_MS,
  getSpeechRecognitionConstructor,
} from "./speech-recognition-platform";

const TEARDOWN_FALLBACK_TIMEOUT_MS = 1500;

export type SpeechRecognitionSessionOptions = {
  teardownCooldownMs?: number;
};

export type SessionHandlers = {
  onStart: () => void;
  onActivity?: (eventName: string) => void;
  onDiagnosticEvent?: (eventName: string) => void;
  onNoMatch?: () => void;
  onResult: (event: SpeechRecognitionEvent) => void;
  onError: (event: SpeechRecognitionErrorEvent) => void;
  onEnd: () => void;
};

export class SpeechRecognitionSession {
  #recognition?: SpeechRecognition;
  #abortController?: AbortController;
  #teardownPromise?: Promise<void>;
  #finishTeardown?: () => void;
  #teardownCooldownMs: number;
  #isAborting = false;

  constructor(options: SpeechRecognitionSessionOptions = {}) {
    this.#teardownCooldownMs =
      options.teardownCooldownMs ?? DEFAULT_TEARDOWN_COOLDOWN_MS;
  }

  #abortInFlightTeardown() {
    this.#isAborting = true;
    const current = this.#recognition;
    if (!current) {
      return;
    }
    try {
      current.abort();
    } catch {
      this.#finishTeardown?.();
    }
  }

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
        if (this.#recognition === recognition) {
          handlers.onStart();
        }
      },
      { signal },
    );

    if (handlers.onActivity) {
      for (const eventName of ["audiostart", "soundstart", "speechstart"]) {
        recognition.addEventListener(
          eventName,
          () => {
            if (this.#recognition === recognition) {
              handlers.onActivity?.(eventName);
            }
          },
          { signal },
        );
      }
    }

    if (handlers.onDiagnosticEvent) {
      for (const eventName of ["speechend", "soundend", "audioend"]) {
        recognition.addEventListener(
          eventName,
          () => {
            if (this.#recognition === recognition) {
              handlers.onDiagnosticEvent?.(eventName);
            }
          },
          { signal },
        );
      }
    }

    if (handlers.onNoMatch) {
      recognition.addEventListener(
        "nomatch",
        () => {
          if (this.#recognition === recognition) {
            handlers.onNoMatch?.();
          }
        },
        { signal },
      );
    }

    recognition.addEventListener(
      "result",
      (event) => {
        if (this.#recognition === recognition) {
          // @types/dom-speech-recognition types addEventListener("result") as plain Event
          // eslint-disable-next-line tseslint/consistent-type-assertions
          handlers.onResult(event as SpeechRecognitionEvent);
        }
      },
      { signal },
    );

    recognition.addEventListener(
      "error",
      (event) => {
        if (this.#recognition === recognition) {
          // @types/dom-speech-recognition types addEventListener("error") as plain Event
          // eslint-disable-next-line tseslint/consistent-type-assertions
          handlers.onError(event as SpeechRecognitionErrorEvent);
        }
      },
      { signal },
    );

    recognition.addEventListener(
      "end",
      () => {
        if (this.#recognition === recognition) {
          handlers.onEnd();
        }
      },
      { signal },
    );

    this.#recognition = recognition;
    recognition.start();
  }

  restart() {
    this.#recognition?.start();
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
      if (action === "abort" && !this.#isAborting) {
        this.#abortInFlightTeardown();
      }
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
        if (isSettled) {
          return;
        }
        isSettled = true;
        this.#finishTeardown = undefined;
        clearTimeout(fallbackTimer);
        current.removeEventListener("end", finish);

        this.cleanup();

        setTimeout(() => {
          this.#isAborting = false;
          this.#teardownPromise = undefined;
          resolve();
        }, this.#teardownCooldownMs);
      };

      this.#finishTeardown = finish;
      const fallbackTimer = setTimeout(() => {
        logger.warn({
          message:
            "Speech recognition teardown timed out waiting for end event",
          payload: { action, timeoutMs: TEARDOWN_FALLBACK_TIMEOUT_MS },
        });
        finish();
      }, TEARDOWN_FALLBACK_TIMEOUT_MS);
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
