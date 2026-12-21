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
