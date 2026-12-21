import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import { SpeechRecognition as SpeechRecognitionMock } from "corti";

import { SpeechRecognitionService } from "./speech-recognition-service";
import { SPEECH_RECOGNITION_STATE } from "./speech-recognition-constants";

const {
  WAITING_FOR_MICROPHONE_ACCESS,
  WAITING_FOR_FIRST_SPEECH_INPUT,
  LISTENING,
  STOPPING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

class TrackedSpeechRecognitionMock extends SpeechRecognitionMock {
  static latestInstance?: TrackedSpeechRecognitionMock;

  constructor() {
    super();
    TrackedSpeechRecognitionMock.latestInstance = this;
  }
}

describe("SpeechRecognitionService", () => {
  let speechRecognitionService: SpeechRecognitionService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("SpeechRecognition", TrackedSpeechRecognitionMock);
    speechRecognitionService = new SpeechRecognitionService();
  });

  afterEach(async () => {
    const destroyPromise = speechRecognitionService.destroy();
    await vi.runAllTimersAsync();
    await destroyPromise;

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe("browser support", () => {
    test('should reject with "not-supported" SpeechRecognitionError when API is unavailable', async () => {
      vi.stubGlobal("SpeechRecognition", undefined);
      vi.stubGlobal("webkitSpeechRecognition", undefined);

      const service = new SpeechRecognitionService();
      await expect(service.listen()).rejects.toMatchObject({
        name: "SpeechRecognitionError",
        code: "not-supported",
        message: "SpeechRecognition API is not supported in this browser.",
      });
    });
  });

  describe("listen() and stop()", () => {
    let listenPromise: Promise<string>;
    let recognitionInstance: SpeechRecognitionMock;
    let say: SpeechRecognitionMock["say"];

    beforeEach(() => {
      TrackedSpeechRecognitionMock.latestInstance = undefined;
      listenPromise = speechRecognitionService.listen();
      recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      say = recognitionInstance.say.bind(recognitionInstance);
    });

    test("should successfully resolve the promise, return the transcript, and release recognition", async () => {
      const stopSpy = vi.spyOn(recognitionInstance, "stop");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_FIRST_SPEECH_INPUT,
      );
      say("Romans 3:23 for all have sinned");
      expect(speechRecognitionService.state).toBe(LISTENING);
      expect(speechRecognitionService.interimTranscript).toBe(
        "Romans 3:23 for all have sinned",
      );

      say(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(stopSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await stopPromise;

      const finalTranscript = await listenPromise;

      expect(finalTranscript).toBe(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should reject the promise and release recognition if no results are received", async () => {
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_FIRST_SPEECH_INPUT,
      );

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      const rejectionAssertion = expect(listenPromise).rejects.toMatchObject({
        code: "no-speech",
        message: "Stopped before any speech was received",
      });

      await vi.runAllTimersAsync();
      await stopPromise;
      await rejectionAssertion;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should create a fresh SpeechRecognition instance on subsequent listen() calls", async () => {
      const firstInstance = TrackedSpeechRecognitionMock.latestInstance;
      say("Hello world");

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);
      await vi.runAllTimersAsync();
      await stopPromise;
      await listenPromise;

      const secondPromise = speechRecognitionService.listen();
      const secondInstance = TrackedSpeechRecognitionMock.latestInstance;

      expect(secondInstance).toBeDefined();
      expect(secondInstance).not.toBe(firstInstance);

      const abortPromise = speechRecognitionService.abort();
      expect(speechRecognitionService.state).toBe(STOPPING);

      const secondRejection = expect(secondPromise).rejects.toThrow(
        "Speech recognition aborted",
      );

      await vi.runAllTimersAsync();
      await abortPromise;
      await secondRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });
  });

  describe("microphone release and cancellation edge cases", () => {
    test("should abort and reject when abort() is called while listening", async () => {
      const listenPromise = speechRecognitionService.listen();

      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      const abortPromise = speechRecognitionService.abort();
      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      const listenRejection = expect(listenPromise).rejects.toThrow(
        "Speech recognition aborted",
      );

      await vi.runAllTimersAsync();
      await abortPromise;
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should abort instead of stop when stop() is called while waiting for microphone access", async () => {
      // Prevent corti from synchronously transitioning to LISTENING
      vi.spyOn(SpeechRecognitionMock.prototype, "start").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();

      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");
      const stopSpy = vi.spyOn(recognitionInstance, "stop");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_MICROPHONE_ACCESS,
      );

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);
      expect(stopSpy).not.toHaveBeenCalled();

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "not-allowed",
        message: "Refused permission to use the microphone",
      });

      await vi.runAllTimersAsync();
      await stopPromise;
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should clean up and reject when a speech recognition error event occurs", async () => {
      const originalAddEventListener =
        SpeechRecognitionMock.prototype.addEventListener;
      let capturedErrorHandler:
        ((event: SpeechRecognitionErrorEvent) => void) | undefined;

      vi.spyOn(
        SpeechRecognitionMock.prototype,
        "addEventListener",
      ).mockImplementation(function (
        this: SpeechRecognitionMock,
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions,
      ) {
        if (type === "error" && typeof listener === "function") {
          capturedErrorHandler = listener as (
            event: SpeechRecognitionErrorEvent,
          ) => void;
        }
        return originalAddEventListener.call(this, type, listener, options);
      });

      const listenPromise = speechRecognitionService.listen();

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "not-allowed" },
        message: { value: "Permission denied" },
      });

      capturedErrorHandler?.(errorEvent);

      await expect(listenPromise).rejects.toMatchObject({
        code: "not-allowed",
        message: "Permission denied",
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should abort and release microphone when page becomes hidden (visibilitychange)", async () => {
      const listenPromise = speechRecognitionService.listen();

      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));

      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      const listenRejection = expect(listenPromise).rejects.toThrow(
        "Speech recognition aborted",
      );

      await vi.runAllTimersAsync();
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should stop listening to visibilitychange after destroy() is called", async () => {
      const abortSpy = vi.spyOn(speechRecognitionService, "abort");
      const destroyPromise = speechRecognitionService.destroy();
      await vi.runAllTimersAsync();
      await destroyPromise;

      vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));

      expect(abortSpy).not.toHaveBeenCalled();
      expect(speechRecognitionService.state).toBe(DESTROYED);
    });
  });

  describe("watchdog timeouts", () => {
    test("should abort and reject when startup times out waiting for microphone access", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "start").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_MICROPHONE_ACCESS,
      );

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Speech recognition timed out waiting to start",
      });

      await vi.advanceTimersByTimeAsync(15_000);

      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should abort and reject when waiting for first speech input stalls", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_FIRST_SPEECH_INPUT,
      );

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(10_000);

      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should reset inactivity timeout on speech results and abort if listening stalls", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      await vi.advanceTimersByTimeAsync(9000);
      recognitionInstance.say("Romans 3:23");
      expect(speechRecognitionService.state).toBe(LISTENING);

      await vi.advanceTimersByTimeAsync(9000);
      expect(speechRecognitionService.state).toBe(LISTENING);
      expect(abortSpy).not.toHaveBeenCalled();

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(1000);

      expect(speechRecognitionService.state).toBe(STOPPING);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await listenRejection;

      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });
  });
});
