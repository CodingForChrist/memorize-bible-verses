import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { SpeechRecognitionWatchdog } from "./speech-recognition-watchdog";

describe("SpeechRecognitionWatchdog", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("fires startup timeout after configured delay", () => {
    const onTimeout = vi.fn();
    const watchdog = new SpeechRecognitionWatchdog(onTimeout, {
      startTimeoutMs: 5000,
    });

    watchdog.armStartup();
    vi.advanceTimersByTime(4999);
    expect(onTimeout).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledWith(
      "Speech recognition timed out waiting to start",
    );
  });

  test("resets inactivity timeout on recordActivity()", () => {
    const onTimeout = vi.fn();
    const watchdog = new SpeechRecognitionWatchdog(onTimeout, {
      inactivityTimeoutMs: 3000,
    });

    watchdog.recordActivity();
    vi.advanceTimersByTime(2000);
    watchdog.recordActivity();
    vi.advanceTimersByTime(2000);
    expect(onTimeout).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(onTimeout).toHaveBeenCalledWith(
      "Speech recognition stalled due to inactivity",
    );
  });

  test("does not fire after clear()", () => {
    const onTimeout = vi.fn();
    const watchdog = new SpeechRecognitionWatchdog(onTimeout, {
      startTimeoutMs: 1000,
      inactivityTimeoutMs: 1000,
    });

    watchdog.armStartup();
    watchdog.clear();
    vi.advanceTimersByTime(5000);
    expect(onTimeout).not.toHaveBeenCalled();
  });
});
