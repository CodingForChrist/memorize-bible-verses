import { describe, expect, test } from "vitest";
import {
  SpeechRecognitionAlternative,
  SpeechRecognitionResult,
  SpeechRecognitionResultList,
} from "corti";

import {
  formatTranscriptFromResults,
  resolveFinalTranscript,
} from "./speech-recognition-transcript";
import { SPEECH_RECOGNITION_STATE } from "./speech-recognition-types";

function createResults(
  chunks: { transcript: string; confidence: number }[],
): SpeechRecognitionResultList {
  return new SpeechRecognitionResultList(
    chunks.map(
      ({ transcript, confidence }) =>
        new SpeechRecognitionResult([
          new SpeechRecognitionAlternative(transcript, confidence),
        ]),
    ),
  );
}

describe("speech-recognition-transcript", () => {
  test("joins trimmed transcripts when deduplication is disabled", () => {
    const results = createResults([
      { transcript: " Romans 3:23 ", confidence: 0 },
      { transcript: "for all have sinned", confidence: 0.9 },
    ]);

    expect(
      formatTranscriptFromResults({
        results,
        state: SPEECH_RECOGNITION_STATE.LISTENING,
        transcriptHistory: [],
        deduplicateChunks: false,
      }),
    ).toBe("Romans 3:23 for all have sinned");
  });

  test("skips zero-confidence chunks and prepends history when deduplication is enabled", () => {
    const results = createResults([
      { transcript: "duplicate chunk", confidence: 0 },
      { transcript: "and fall short", confidence: 0.95 },
    ]);

    expect(
      formatTranscriptFromResults({
        results,
        state: SPEECH_RECOGNITION_STATE.LISTENING,
        transcriptHistory: ["for all have sinned"],
        deduplicateChunks: true,
      }),
    ).toBe("for all have sinned and fall short");
  });

  test("does not append duplicate trailing chunk while stopping", () => {
    const results = createResults([
      { transcript: "of the glory of God", confidence: 0.9 },
    ]);

    expect(
      formatTranscriptFromResults({
        results,
        state: SPEECH_RECOGNITION_STATE.STOPPING,
        transcriptHistory: ["and fall short of the glory of God"],
        deduplicateChunks: true,
      }),
    ).toBe("and fall short of the glory of God");
  });

  test("resolveFinalTranscript returns transcriptHistory when lastResult is missing after restart", () => {
    const outcome = resolveFinalTranscript({
      state: SPEECH_RECOGNITION_STATE.STOPPING,
      transcriptHistory: ["Romans 3:23 for all have sinned"],
    });

    expect(outcome).toEqual({
      ok: true,
      transcript: "Romans 3:23 for all have sinned",
    });
  });

  test("resolveFinalTranscript returns no-speech error when lastResult and transcriptHistory are empty", () => {
    const outcome = resolveFinalTranscript({
      state: SPEECH_RECOGNITION_STATE.STOPPING,
      transcriptHistory: [],
    });

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error).toMatchObject({
        code: "no-speech",
        message: "Failed to get final transcript",
      });
    }
  });
});
