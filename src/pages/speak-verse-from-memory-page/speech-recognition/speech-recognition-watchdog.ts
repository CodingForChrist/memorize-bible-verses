export type SpeechWatchdogOptions = {
  startTimeoutMs?: number;
  inactivityTimeoutMs?: number;
};

// wait for microphone access
const DEFAULT_START_TIMEOUT_MS = 15_000;

// wait for speech input
const DEFAULT_INACTIVITY_TIMEOUT_MS = 10_000;

export class SpeechRecognitionWatchdog {
  #timer?: ReturnType<typeof setTimeout>;
  #startTimeoutMs: number;
  #inactivityTimeoutMs: number;
  #onTimeout: (errorMessage: string) => void;

  constructor(
    onTimeout: (errorMessage: string) => void,
    options: SpeechWatchdogOptions = {},
  ) {
    this.#onTimeout = onTimeout;
    this.#startTimeoutMs = options.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS;
    this.#inactivityTimeoutMs =
      options.inactivityTimeoutMs ?? DEFAULT_INACTIVITY_TIMEOUT_MS;
  }

  #arm(timeoutMs: number, errorMessage: string) {
    this.clear();
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      this.#onTimeout(errorMessage);
    }, timeoutMs);
  }

  armStartup() {
    this.#arm(
      this.#startTimeoutMs,
      "Speech recognition timed out waiting to start",
    );
  }

  recordActivity() {
    this.#arm(
      this.#inactivityTimeoutMs,
      "Speech recognition stalled due to inactivity",
    );
  }

  clear() {
    if (this.#timer === undefined) {
      return;
    }

    clearTimeout(this.#timer);
    this.#timer = undefined;
  }
}
