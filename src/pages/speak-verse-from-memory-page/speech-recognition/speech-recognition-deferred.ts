import { SpeechRecognitionError } from "./speech-recognition-types";

type PendingOutcome =
  | { status: "resolved"; transcript: string }
  | { status: "rejected"; error: Error };

export class SpeechRecognitionDeferred {
  #resolve?: (value: string) => void;
  #reject?: (error: Error) => void;
  #pending?: PendingOutcome;

  createPromise(): Promise<string> {
    this.#pending = undefined;
    return new Promise<string>((resolve, reject) => {
      this.#resolve = resolve;
      this.#reject = reject;
    });
  }

  deferResolve(transcript: string) {
    if (this.#pending) {
      return;
    }
    this.#pending = { status: "resolved", transcript };
  }

  deferReject(error: Error) {
    if (this.#pending) {
      return;
    }
    this.#pending = { status: "rejected", error };
  }

  resolve(transcript: string) {
    const resolvePromise = this.#resolve;
    this.clear();
    resolvePromise?.(transcript);
  }

  reject(error: Error) {
    const rejectPromise = this.#reject;
    this.clear();
    rejectPromise?.(error);
  }

  consumePending() {
    const outcome = this.#pending;
    this.#pending = undefined;
    return (
      outcome ?? {
        status: "rejected",
        error: new SpeechRecognitionError({
          code: "no-speech",
          message: "Failed to get final transcript",
        }),
      }
    );
  }

  clear() {
    this.#resolve = undefined;
    this.#reject = undefined;
    this.#pending = undefined;
  }
}
