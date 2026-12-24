import {
  SPEECH_RECOGNITION_STATE,
  SpeechRecognitionError,
  type SpeechRecognitionState,
} from "./speech-recognition-types";

type FormatTranscriptFromResultsOptions = {
  results: SpeechRecognitionResultList;
  state: SpeechRecognitionState;
  transcriptHistory: readonly string[];
  deduplicateChunks?: boolean;
};

type ResolveFinalTranscriptOptions = {
  lastResult?: SpeechRecognitionResultList;
  state: SpeechRecognitionState;
  transcriptHistory: readonly string[];
  deduplicateChunks?: boolean;
};

type ResolveFinalTranscriptOutcome =
  { ok: true; transcript: string } | { ok: false; error: Error };

export function formatTranscriptFromResults({
  results,
  state,
  transcriptHistory,
  deduplicateChunks = false,
}: FormatTranscriptFromResultsOptions) {
  let transcriptArray: string[] = [];

  for (const result of results) {
    const { confidence, transcript } = result[0];

    // Attempt to avoid duplicate phrases on Android Chrome
    if (confidence === 0 && deduplicateChunks) {
      continue;
    }

    transcriptArray.push(transcript.trim());
  }

  if (deduplicateChunks) {
    const isDuplicateStoppingChunk =
      state === SPEECH_RECOGNITION_STATE.STOPPING &&
      Boolean(transcriptArray[0]) &&
      transcriptHistory[0]?.endsWith(transcriptArray[0]);

    transcriptArray = isDuplicateStoppingChunk
      ? [...transcriptHistory]
      : [...transcriptHistory, ...transcriptArray];
  }

  return transcriptArray.join(" ");
}

type TranscriptBufferOptions = {
  deduplicateChunks?: boolean;
  onInterimChange: (value: string) => void;
};

export class SpeechRecognitionTranscriptBuffer {
  #interim = "";
  #final?: string;
  #history: string[] = [];
  #lastResult?: SpeechRecognitionResultList;
  #deduplicateChunks: boolean;
  #onInterimChange: (value: string) => void;

  constructor({
    deduplicateChunks = false,
    onInterimChange,
  }: TranscriptBufferOptions) {
    this.#deduplicateChunks = deduplicateChunks;
    this.#onInterimChange = onInterimChange;
  }

  get interim() {
    return this.#interim;
  }

  set interim(value: string) {
    this.#interim = value;
    this.#onInterimChange(value);
  }

  get final() {
    return this.#final;
  }

  reset() {
    this.#history = [];
    this.#lastResult = undefined;
    this.#final = undefined;
    this.interim = "";
  }

  recordResult(
    results: SpeechRecognitionResultList,
    state: SpeechRecognitionState,
  ) {
    this.interim = formatTranscriptFromResults({
      results,
      state,
      transcriptHistory: this.#history,
      deduplicateChunks: this.#deduplicateChunks,
    });
    this.#lastResult = results;
  }

  saveHistoryForRestart() {
    if (this.#interim) {
      this.#history = [this.#interim];
    }
    this.#lastResult = undefined;
  }

  resolveFinal(state: SpeechRecognitionState): ResolveFinalTranscriptOutcome {
    const outcome = resolveFinalTranscript({
      lastResult: this.#lastResult,
      state,
      transcriptHistory: this.#history,
      deduplicateChunks: this.#deduplicateChunks,
    });

    if (outcome.ok) {
      this.interim = outcome.transcript;
      this.#final = outcome.transcript;
    }

    return outcome;
  }

  resolveNonEmpty(state: SpeechRecognitionState) {
    const outcome = this.resolveFinal(state);
    if (!outcome.ok || outcome.transcript.trim().length === 0) {
      return;
    }

    return outcome.transcript;
  }
}

export function resolveFinalTranscript({
  lastResult,
  state,
  transcriptHistory,
  deduplicateChunks = false,
}: ResolveFinalTranscriptOptions): ResolveFinalTranscriptOutcome {
  if (!lastResult) {
    if (transcriptHistory.length > 0) {
      return { ok: true, transcript: transcriptHistory.join(" ") };
    }

    return {
      ok: false,
      error: new SpeechRecognitionError({
        code: "no-speech",
        message: "Failed to get final transcript",
      }),
    };
  }

  try {
    const transcript = formatTranscriptFromResults({
      results: lastResult,
      state,
      transcriptHistory,
      deduplicateChunks,
    });
    return { ok: true, transcript };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}
