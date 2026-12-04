import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import { SpeechRecognition as SpeechRecognitionMock } from "corti";

import { SpeechRecognitionService } from "./speech-recognition-service";
import { SPEECH_RECOGNITION_STATE } from "./speech-recognition-constants";

const {
  WAITING_FOR_MICROPHONE_ACCESS,
  LISTENING,
  RESOLVED,
  REJECTED,
  DESTROYED,
} = SPEECH_RECOGNITION_STATE;

describe("SpeechRecognitionService", () => {
  let speechRecognitionService: SpeechRecognitionService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("SpeechRecognition", SpeechRecognitionMock);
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
      listenPromise = speechRecognitionService.listen();
      recognitionInstance =
        speechRecognitionService.recognition as SpeechRecognitionMock;
      say = recognitionInstance.say.bind(recognitionInstance);
    });

    test("should successfully resolve the promise, return the transcript, and release recognition", async () => {
      const stopSpy = vi.spyOn(recognitionInstance, "stop");

      expect(speechRecognitionService.state).toBe(LISTENING);
      say("Romans 3:23 for all have sinned");
      expect(speechRecognitionService.interimTranscript).toBe(
        "Romans 3:23 for all have sinned",
      );

      say(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );

      const stopPromise = speechRecognitionService.stop();
      const finalTranscript = await listenPromise;

      expect(finalTranscript).toBe(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
      expect(stopSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await stopPromise;

      expect(speechRecognitionService.recognition).toBeUndefined();
    });

    test("should reject the promise and release recognition if no results are received", async () => {
      const stopSpy = vi.spyOn(recognitionInstance, "stop");

      expect(speechRecognitionService.state).toBe(LISTENING);
      const stopPromise = speechRecognitionService.stop();

      await expect(listenPromise).rejects.toMatchObject({
        code: "no-speech",
        message: "Failed to get final transcript",
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(stopSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await stopPromise;

      expect(speechRecognitionService.recognition).toBeUndefined();
    });

    test("should create a fresh SpeechRecognition instance on subsequent listen() calls", async () => {
      const firstInstance = speechRecognitionService.recognition;
      say("Hello world");

      const stopPromise = speechRecognitionService.stop();
      await vi.runAllTimersAsync();
      await stopPromise;
      await listenPromise;

      const secondPromise = speechRecognitionService.listen();
      await Promise.resolve();
      const secondInstance = speechRecognitionService.recognition;

      expect(secondInstance).toBeDefined();
      expect(secondInstance).not.toBe(firstInstance);

      const abortPromise = speechRecognitionService.abort();
      await expect(secondPromise).rejects.toThrow("Speech recognition aborted");

      await vi.runAllTimersAsync();
      await abortPromise;
    });
  });

  describe("microphone release and cancellation edge cases", () => {
    test("should immediately abort and reject when abort() is called while listening", async () => {
      const listenPromise = speechRecognitionService.listen();
      await Promise.resolve();

      const recognitionInstance =
        speechRecognitionService.recognition as SpeechRecognitionMock;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      const abortPromise = speechRecognitionService.abort();

      await expect(listenPromise).rejects.toThrow("Speech recognition aborted");
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await abortPromise;

      expect(speechRecognitionService.recognition).toBeUndefined();
    });

    test("should abort instead of stop when stop() is called while waiting for microphone access", async () => {
      // Prevent corti from synchronously transitioning to LISTENING
      vi.spyOn(SpeechRecognitionMock.prototype, "start").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      await Promise.resolve();

      const recognitionInstance =
        speechRecognitionService.recognition as SpeechRecognitionMock;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");
      const stopSpy = vi.spyOn(recognitionInstance, "stop");

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_MICROPHONE_ACCESS,
      );

      const stopPromise = speechRecognitionService.stop();

      await expect(listenPromise).rejects.toThrow("Speech recognition aborted");
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(abortSpy).toHaveBeenCalledTimes(1);
      expect(stopSpy).not.toHaveBeenCalled();

      await vi.runAllTimersAsync();
      await stopPromise;

      expect(speechRecognitionService.recognition).toBeUndefined();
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
      await Promise.resolve();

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
      expect(speechRecognitionService.recognition).toBeUndefined();
    });

    test("should abort and release microphone when page becomes hidden (visibilitychange)", async () => {
      const listenPromise = speechRecognitionService.listen();
      await Promise.resolve();

      const recognitionInstance =
        speechRecognitionService.recognition as SpeechRecognitionMock;
      const abortSpy = vi.spyOn(recognitionInstance, "abort");

      vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));

      await expect(listenPromise).rejects.toThrow("Speech recognition aborted");
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();

      expect(speechRecognitionService.recognition).toBeUndefined();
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
});
