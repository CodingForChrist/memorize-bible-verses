import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import {
  SpeechRecognition as SpeechRecognitionMock,
  SpeechRecognitionAlternative,
  SpeechRecognitionEvent,
  SpeechRecognitionResult,
  SpeechRecognitionResultList,
} from "corti";

import { logger } from "../../../services/logger";
import { SpeechRecognitionService } from "./speech-recognition-service";
import { SPEECH_RECOGNITION_STATE } from "./speech-recognition-types";
import type { SpeechPlatformPolicy } from "./speech-recognition-platform";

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
  #listeners = new Map<string, Set<EventListener>>();

  constructor() {
    super();
    TrackedSpeechRecognitionMock.latestInstance = this;
  }

  override addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions,
  ) {
    super.addEventListener(type, listener, options);

    if (typeof listener !== "function") {
      return;
    }

    const listeners = this.#listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.#listeners.set(type, listeners);

    if (options && typeof options === "object" && options.signal) {
      options.signal.addEventListener(
        "abort",
        () => {
          listeners.delete(listener);
        },
        { once: true },
      );
    }
  }

  override removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | EventListenerOptions,
  ) {
    super.removeEventListener(type, listener, options);

    if (typeof listener === "function") {
      this.#listeners.get(type)?.delete(listener);
    }
  }

  dispatchEvent(event: Event) {
    const listeners = this.#listeners.get(event.type);
    if (!listeners) {
      return true;
    }

    for (const listener of listeners) {
      listener.call(this, event);
    }
    return true;
  }
}

function createServiceWithReloadHintPolicy(
  shouldSuggestReloadOnFirstSpeechTimeout: boolean,
): SpeechRecognitionService {
  const platformPolicy: SpeechPlatformPolicy = {
    autoRestartOnEnd: false,
    deduplicateChunks: false,
    shouldSuggestReloadOnFirstSpeechTimeout,
    teardownCooldownMs: 500,
  };
  return new SpeechRecognitionService({ platformPolicy });
}

function createAndroidService(): SpeechRecognitionService {
  const platformPolicy: SpeechPlatformPolicy = {
    autoRestartOnEnd: true,
    deduplicateChunks: true,
    shouldSuggestReloadOnFirstSpeechTimeout: false,
    teardownCooldownMs: 500,
  };
  return new SpeechRecognitionService({ platformPolicy });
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

    test("should clean up and reject when the browser/device emits an unexpected aborted error", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "aborted" },
        message: {
          value:
            "The operation couldn't be completed. (kAFAssistantErrorDomain error 1107.)",
        },
      });

      recognitionInstance.dispatchEvent(errorEvent);

      await expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message:
          "The operation couldn't be completed. (kAFAssistantErrorDomain error 1107.)",
        details:
          "The operation couldn't be completed. (kAFAssistantErrorDomain error 1107.)",
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should leave details undefined when the error event message is empty", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "aborted" },
        message: { value: " ".repeat(3) },
      });

      recognitionInstance.dispatchEvent(errorEvent);

      await expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        details: undefined,
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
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
        code: "timeout",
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
        code: "timeout",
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
        code: "timeout",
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

  describe("iOS/iPadOS first-speech retry bug error code", () => {
    test("should reject with ios-retry-bug when a retry times out waiting for first speech input on iOS/iPadOS", async () => {
      const service = createServiceWithReloadHintPolicy(true);

      // Complete attempt 1 normally
      const firstListen = service.listen();
      TrackedSpeechRecognitionMock.latestInstance!.say("Romans 3:23");
      const firstStop = service.stop();
      await vi.runAllTimersAsync();
      await firstStop;
      await firstListen;

      // Attempt 2 stalls in WAITING_FOR_FIRST_SPEECH_INPUT
      const secondListen = service.listen();
      expect(service.state).toBe(WAITING_FOR_FIRST_SPEECH_INPUT);

      const secondRejection = expect(secondListen).rejects.toMatchObject({
        code: "ios-retry-bug",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(10_000);
      await vi.runAllTimersAsync();
      await secondRejection;

      expect(service.state).toBe(REJECTED);
      await service.destroy();
    });

    test("should reject with timeout on the first attempt timeout", async () => {
      const service = createServiceWithReloadHintPolicy(true);

      const listenPromise = service.listen();
      expect(service.state).toBe(WAITING_FOR_FIRST_SPEECH_INPUT);

      const rejection = expect(listenPromise).rejects.toMatchObject({
        code: "timeout",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(10_000);
      await vi.runAllTimersAsync();
      await rejection;

      await service.destroy();
    });

    test("should reject with timeout when the policy flag is disabled", async () => {
      const service = createServiceWithReloadHintPolicy(false);

      const firstListen = service.listen();
      TrackedSpeechRecognitionMock.latestInstance!.say("Romans 3:23");
      const firstStop = service.stop();
      await vi.runAllTimersAsync();
      await firstStop;
      await firstListen;

      const secondListen = service.listen();
      const secondRejection = expect(secondListen).rejects.toMatchObject({
        code: "timeout",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(10_000);
      await vi.runAllTimersAsync();
      await secondRejection;

      await service.destroy();
    });

    test("should reject with ios-retry-bug when stop() is called before any speech on a retry", async () => {
      const service = createServiceWithReloadHintPolicy(true);

      const firstListen = service.listen();
      TrackedSpeechRecognitionMock.latestInstance!.say("Romans 3:23");
      const firstStop = service.stop();
      await vi.runAllTimersAsync();
      await firstStop;
      await firstListen;

      const secondListen = service.listen();
      expect(service.state).toBe(WAITING_FOR_FIRST_SPEECH_INPUT);

      const secondStop = service.stop();
      const secondRejection = expect(secondListen).rejects.toMatchObject({
        code: "ios-retry-bug",
        message: "Stopped before any speech was received",
      });

      await vi.runAllTimersAsync();
      await Promise.all([secondStop, secondRejection]);

      expect(service.state).toBe(REJECTED);
      await service.destroy();
    });
  });

  describe("state guards and lifecycle edge cases", () => {
    test("should reject with in-use when listen() is called while already active", async () => {
      const firstListen = speechRecognitionService.listen();

      await expect(speechRecognitionService.listen()).rejects.toMatchObject({
        code: "in-use",
      });

      const abortPromise = speechRecognitionService.abort();
      const firstRejection = expect(firstListen).rejects.toThrow(
        "Speech recognition aborted",
      );
      await vi.runAllTimersAsync();
      await Promise.all([abortPromise, firstRejection]);
    });

    test("should reject with destroyed when listen() is called after destroy()", async () => {
      await speechRecognitionService.destroy();

      await expect(speechRecognitionService.listen()).rejects.toMatchObject({
        code: "destroyed",
      });
    });

    test("should defer rejection when an error event arrives during STOPPING", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "stop").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      recognitionInstance.say("Romans 3:23");

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "network" },
        message: { value: "Network error" },
      });
      recognitionInstance.dispatchEvent(errorEvent);

      // Should stay in STOPPING until teardown finishes
      expect(speechRecognitionService.state).toBe(STOPPING);

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "network",
        message: "Network error",
      });

      await vi.runAllTimersAsync();
      await Promise.all([stopPromise, listenRejection]);

      expect(speechRecognitionService.state).toBe(REJECTED);
    });

    test("should escalate stop() teardown to abort() when destroy() is called while STOPPING", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "stop").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      recognitionInstance.say("Romans 3:23");

      const abortSpy = vi.spyOn(recognitionInstance, "abort");
      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Speech recognition service destroyed",
      });

      const destroyPromise = speechRecognitionService.destroy();
      expect(speechRecognitionService.state).toBe(DESTROYED);
      expect(abortSpy).toHaveBeenCalledTimes(1);

      await vi.runAllTimersAsync();
      await Promise.all([stopPromise, destroyPromise, listenRejection]);

      expect(speechRecognitionService.state).toBe(DESTROYED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should clear diagnostics across failed sessions and record activity/nomatch events", async () => {
      const firstListen = speechRecognitionService.listen();
      const firstInstance = TrackedSpeechRecognitionMock.latestInstance!;
      firstInstance.dispatchEvent(new Event("audiostart"));
      firstInstance.dispatchEvent(new Event("nomatch"));

      const reportDuringFirst = JSON.parse(
        speechRecognitionService.getEventsReport(),
      ) as { events: { eventName: string }[] };
      expect(reportDuringFirst.events.map((event) => event.eventName)).toEqual([
        "start",
        "soundstart",
        "audiostart",
        "nomatch",
      ]);

      const abortPromise = speechRecognitionService.abort();
      const firstRejection = expect(firstListen).rejects.toThrow(
        "Speech recognition aborted",
      );
      await vi.runAllTimersAsync();
      await Promise.all([abortPromise, firstRejection]);

      const reportAfterAbort = JSON.parse(
        speechRecognitionService.getEventsReport(),
      ) as { events: { eventName: string }[] };
      expect(reportAfterAbort.events).toEqual([]);
    });

    test("should reset finalTranscript to undefined when starting a new listen()", async () => {
      const firstListen = speechRecognitionService.listen();
      TrackedSpeechRecognitionMock.latestInstance!.say("Romans 3:23");
      const firstStop = speechRecognitionService.stop();
      await vi.runAllTimersAsync();
      await firstStop;
      await firstListen;
      expect(speechRecognitionService.finalTranscript).toBe("Romans 3:23");

      const secondListen = speechRecognitionService.listen();
      expect(speechRecognitionService.finalTranscript).toBeUndefined();

      const abortPromise = speechRecognitionService.abort();
      const secondRejection = expect(secondListen).rejects.toThrow(
        "Speech recognition aborted",
      );
      await vi.runAllTimersAsync();
      await Promise.all([abortPromise, secondRejection]);
    });
  });

  describe("Android auto-restart safety", () => {
    test("should restart on premature end and preserve transcript without duplicating stale results", async () => {
      const service = createAndroidService();
      const listenPromise = service.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const startSpy = vi
        .spyOn(recognitionInstance, "start")
        .mockImplementation(() => {});

      recognitionInstance.say("Romans 3:23 for all have sinned");
      recognitionInstance.dispatchEvent(new Event("end"));

      expect(startSpy).toHaveBeenCalledTimes(1);
      expect(service.state).toBe(LISTENING);

      // Stop immediately with no new results after restart
      const stopPromise = service.stop();
      await vi.runAllTimersAsync();
      await stopPromise;

      await expect(listenPromise).resolves.toBe(
        "Romans 3:23 for all have sinned",
      );
      await service.destroy();
    });

    test("should reject cleanly if restart() throws synchronously", async () => {
      const service = createAndroidService();
      const listenPromise = service.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      vi.spyOn(recognitionInstance, "start").mockImplementation(() => {
        throw new Error("InvalidStateError");
      });

      recognitionInstance.dispatchEvent(new Event("end"));

      await expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Failed to restart speech recognition",
      });
      expect(service.state).toBe(REJECTED);
      expect(service.hasActiveSession).toBe(false);
      await service.destroy();
    });

    test("should reject after exceeding max Android auto-restarts", async () => {
      const service = createAndroidService();
      const listenPromise = service.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      const startSpy = vi
        .spyOn(recognitionInstance, "start")
        .mockImplementation(() => {});

      for (let index = 0; index < 5; index += 1) {
        recognitionInstance.dispatchEvent(new Event("end"));
      }
      expect(startSpy).toHaveBeenCalledTimes(5);
      expect(service.state).toBe(WAITING_FOR_FIRST_SPEECH_INPUT);

      recognitionInstance.dispatchEvent(new Event("end"));

      await expect(listenPromise).rejects.toMatchObject({
        code: "aborted",
        message: "Speech recognition stopped unexpectedly",
      });
      expect(startSpy).toHaveBeenCalledTimes(5);
      expect(service.state).toBe(REJECTED);
      await service.destroy();
    });
  });

  describe("preserving captured transcript on no-speech or natural end", () => {
    test("should resolve with captured transcript when recognition ends naturally after speech", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      recognitionInstance.say(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );
      expect(speechRecognitionService.state).toBe(LISTENING);

      recognitionInstance.dispatchEvent(new Event("end"));

      await expect(listenPromise).resolves.toBe(
        "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:23",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should resolve with captured transcript when a no-speech error fires after speech", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      recognitionInstance.say("John 3:16 For God so loved the world");
      expect(speechRecognitionService.state).toBe(LISTENING);

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "no-speech" },
        message: { value: "" },
      });
      recognitionInstance.dispatchEvent(errorEvent);
      recognitionInstance.dispatchEvent(new Event("end"));

      await expect(listenPromise).resolves.toBe(
        "John 3:16 For God so loved the world",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should defer resolving captured transcript when no-speech error fires during STOPPING", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "stop").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      recognitionInstance.say("John 3:16 For God so loved the world");

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "no-speech" },
        message: { value: "" },
      });
      recognitionInstance.dispatchEvent(errorEvent);

      expect(speechRecognitionService.state).toBe(STOPPING);

      await vi.runAllTimersAsync();
      await stopPromise;

      await expect(listenPromise).resolves.toBe(
        "John 3:16 For God so loved the world",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
    });

    test("should still reject with no-speech when ending naturally before any speech", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_FIRST_SPEECH_INPUT,
      );
      recognitionInstance.dispatchEvent(new Event("end"));

      await expect(listenPromise).rejects.toMatchObject({
        code: "no-speech",
        message: "Failed to get final transcript",
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
    });

    test("should still reject with no-speech error before any speech is captured", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "no-speech" },
        message: { value: "" },
      });
      recognitionInstance.dispatchEvent(errorEvent);

      await expect(listenPromise).rejects.toMatchObject({
        code: "no-speech",
      });
      expect(speechRecognitionService.state).toBe(REJECTED);
    });

    test("should resolve with captured transcript when stop() teardown times out before end fires", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "stop").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      recognitionInstance.say("Romans 3:23 for all have sinned");
      expect(speechRecognitionService.state).toBe(LISTENING);

      const stopPromise = speechRecognitionService.stop();
      expect(speechRecognitionService.state).toBe(STOPPING);

      await vi.runAllTimersAsync();
      await stopPromise;

      await expect(listenPromise).resolves.toBe(
        "Romans 3:23 for all have sinned",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
      expect(speechRecognitionService.hasActiveSession).toBe(false);
    });

    test("should transition to LISTENING and resolve on stop() when result arrives before start", async () => {
      vi.spyOn(SpeechRecognitionMock.prototype, "start").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;
      expect(speechRecognitionService.state).toBe(
        WAITING_FOR_MICROPHONE_ACCESS,
      );

      const alternative = new SpeechRecognitionAlternative(
        "John 3:16 For God so loved the world",
        0.99,
      );
      const resultEvent = new SpeechRecognitionEvent("result", {
        results: new SpeechRecognitionResultList([
          new SpeechRecognitionResult([alternative]),
        ]),
      });
      recognitionInstance.dispatchEvent(resultEvent);
      recognitionInstance.dispatchEvent(new Event("start"));
      expect(speechRecognitionService.state).toBe(LISTENING);

      const stopPromise = speechRecognitionService.stop();
      await vi.runAllTimersAsync();
      await stopPromise;

      await expect(listenPromise).resolves.toBe(
        "John 3:16 For God so loved the world",
      );
      expect(speechRecognitionService.state).toBe(RESOLVED);
    });
  });

  describe("speech recognition event logging", () => {
    test("should log and record every speech recognition event including end events", async () => {
      const debugSpy = vi.spyOn(logger, "debug").mockImplementation(() => {});

      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      for (const eventName of [
        "audiostart",
        "speechstart",
        "speechend",
        "soundend",
        "audioend",
        "nomatch",
      ]) {
        recognitionInstance.dispatchEvent(new Event(eventName));
      }

      recognitionInstance.say("John 3:16");
      const errorEvent = new Event("error") as SpeechRecognitionErrorEvent;
      Object.defineProperties(errorEvent, {
        error: { value: "network" },
        message: { value: "Network lost" },
      });
      recognitionInstance.dispatchEvent(errorEvent);

      await expect(listenPromise).rejects.toMatchObject({ code: "network" });

      const loggedMessages = debugSpy.mock.calls.map(
        ([entry]) => entry.message,
      );
      for (const eventName of [
        "start",
        "audiostart",
        "soundstart",
        "speechstart",
        "speechend",
        "soundend",
        "audioend",
        "nomatch",
        "result",
        "error",
      ]) {
        expect(loggedMessages).toContain(
          `Speech recognition event: ${eventName}`,
        );
      }

      const resultCall = debugSpy.mock.calls.find(
        ([entry]) => entry.message === "Speech recognition event: result",
      );
      expect(resultCall?.[0].payload).toEqual({
        value: [[{ confidence: 0.95, transcript: "John 3:16" }]],
      });

      const secondListen = speechRecognitionService.listen();
      TrackedSpeechRecognitionMock.latestInstance!.dispatchEvent(
        new Event("end"),
      );
      await expect(secondListen).rejects.toMatchObject({ code: "no-speech" });
      expect(debugSpy.mock.calls.map(([entry]) => entry.message)).toContain(
        "Speech recognition event: end",
      );
    });

    test("should not reset inactivity watchdog on speechend, soundend, or audioend", async () => {
      const listenPromise = speechRecognitionService.listen();
      const recognitionInstance = TrackedSpeechRecognitionMock.latestInstance!;

      await vi.advanceTimersByTimeAsync(9000);
      recognitionInstance.dispatchEvent(new Event("speechend"));
      recognitionInstance.dispatchEvent(new Event("soundend"));
      recognitionInstance.dispatchEvent(new Event("audioend"));

      const listenRejection = expect(listenPromise).rejects.toMatchObject({
        code: "timeout",
        message: "Speech recognition stalled due to inactivity",
      });

      await vi.advanceTimersByTimeAsync(1000);
      await vi.runAllTimersAsync();
      await listenRejection;
    });

    test("should warn when teardown times out waiting for the end event", async () => {
      const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
      vi.spyOn(SpeechRecognitionMock.prototype, "stop").mockImplementation(
        () => {},
      );

      const listenPromise = speechRecognitionService.listen();
      TrackedSpeechRecognitionMock.latestInstance!.say("John 3:16");

      const stopPromise = speechRecognitionService.stop();
      await vi.runAllTimersAsync();
      await stopPromise;
      await listenPromise;

      expect(warnSpy).toHaveBeenCalledWith({
        message: "Speech recognition teardown timed out waiting for end event",
        payload: { action: "stop", timeoutMs: 1500 },
      });
    });
  });
});
