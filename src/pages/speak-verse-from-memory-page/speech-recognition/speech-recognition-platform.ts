import { SpeechRecognitionError } from "./speech-recognition-types";

export const DEFAULT_TEARDOWN_COOLDOWN_MS = 500;

export type SpeechPlatformPolicy = {
  autoRestartOnEnd: boolean;
  deduplicateChunks: boolean;
  shouldSuggestReloadOnFirstSpeechTimeout: boolean;
  teardownCooldownMs: number;
};

export function isAndroid() {
  return /(android)/i.test(navigator.userAgent);
}

export function isIOSOrIPadOS() {
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

export function getSpeechPlatformPolicy(): SpeechPlatformPolicy {
  const isAndroidDevice = isAndroid();
  const isAppleMobile = isIOSOrIPadOS();

  return {
    // Android Chrome ends continuous recognition prematurely between phrases.
    autoRestartOnEnd: isAndroidDevice,
    // Android Chrome emits duplicate phrases with confidence === 0 and on stop.
    deduplicateChunks: isAndroidDevice,
    // On iOS/iPadOS 27, WebKit can stop delivering results after the first
    // recording until the page reloads or the device sleeps/wakes.
    // See: https://bugs.webkit.org/show_bug.cgi?id=321436
    shouldSuggestReloadOnFirstSpeechTimeout: isAppleMobile,
    // Allow iOS/iPadOS audio hardware to settle after "end" before restarting.
    teardownCooldownMs: DEFAULT_TEARDOWN_COOLDOWN_MS,
  };
}

export function getSpeechRecognitionConstructor() {
  const Constructor =
    globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

  if (!Constructor) {
    throw new SpeechRecognitionError({
      code: "not-supported",
      message: "SpeechRecognition API is not supported in this browser.",
    });
  }

  return Constructor;
}
