import {
  SPEECH_RECOGNITION_STATE,
  type SpeechRecognitionState,
} from "./speech-recognition-constants";
import { isAndroid } from "./speech-recognition-platform";

type FormatTranscriptFromResultsOptions = {
  results: SpeechRecognitionResultList;
  state: SpeechRecognitionState;
  transcriptHistory: readonly string[];
};

export function formatTranscriptFromResults({
  results,
  state,
  transcriptHistory,
}: FormatTranscriptFromResultsOptions) {
  let transcriptArray: string[] = [];

  for (const result of results) {
    const { confidence, transcript } = result[0];

    // Attempt to avoid duplicate phrases on Android Chrome
    if (confidence === 0 && isAndroid()) {
      continue;
    }

    transcriptArray.push(transcript.trim());
  }

  if (isAndroid()) {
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
