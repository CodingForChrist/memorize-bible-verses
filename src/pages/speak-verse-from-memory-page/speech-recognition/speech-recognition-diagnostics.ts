export type RecordedRecognitionEvent = {
  eventName: string;
  value?: unknown;
};

export class SpeechRecognitionDiagnostics {
  #events: RecordedRecognitionEvent[] = [];

  record(eventName: string, value?: unknown) {
    this.#events.push(
      value === undefined ? { eventName } : { eventName, value },
    );
  }

  recordResult(results: SpeechRecognitionResultList) {
    const serialized = [...results].map((result) =>
      [...result].map(({ confidence, transcript }) => ({
        confidence,
        transcript,
      })),
    );
    this.record("result", serialized);
  }

  clear() {
    this.#events = [];
  }

  toReportJSON() {
    return JSON.stringify({
      userAgent: navigator.userAgent,
      events: this.#events,
    });
  }
}
