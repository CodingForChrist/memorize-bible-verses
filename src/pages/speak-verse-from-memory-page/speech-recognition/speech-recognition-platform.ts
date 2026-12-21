import { SpeechRecognitionError } from "./speech-recognition-error";

export function isAndroid() {
  return /(android)/i.test(navigator.userAgent);
}

export function isIOSOrIPadOS() {
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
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
