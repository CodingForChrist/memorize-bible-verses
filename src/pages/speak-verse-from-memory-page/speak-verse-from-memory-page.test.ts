import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./speak-verse-from-memory-page";
import type { SpeakVerseFromMemoryPage } from "./speak-verse-from-memory-page";
import { SPEECH_RECOGNITION_STATE } from "./speech-recognition";
import type { VerseTextPageTemplate } from "../verse-text-page-template";

describe("<speak-verse-from-memory-page>", () => {
  let element: SpeakVerseFromMemoryPage;

  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );

    element = document.createElement(
      "speak-verse-from-memory-page",
    ) as SpeakVerseFromMemoryPage;
    element.verseReference = "John 3:16";
    element.verseTextContent = "For God so loved the world.";
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    vi.unstubAllGlobals();
  });

  test("highlights and increments replay trigger every time recording resolves", async () => {
    await element.updateComplete;

    const template = element.shadowRoot!.querySelector(
      "verse-text-page-template",
    ) as VerseTextPageTemplate;
    const recite = element.shadowRoot!.querySelector("recite-bible-verse")!;

    const emitState = (state: string) => {
      recite.dispatchEvent(
        new CustomEvent("state-change", {
          detail: { state },
          bubbles: true,
          composed: true,
        }),
      );
    };

    emitState(SPEECH_RECOGNITION_STATE.RESOLVED);
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(true);
    expect(template.disableForwardButton).toBe(false);
    expect(template.highlightForwardButtonTrigger).toBe(1);

    emitState(SPEECH_RECOGNITION_STATE.RESOLVED);
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(true);
    expect(template.highlightForwardButtonTrigger).toBe(2);

    emitState(SPEECH_RECOGNITION_STATE.STOPPING);
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(false);

    emitState(SPEECH_RECOGNITION_STATE.RESOLVED);
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(true);
    expect(template.highlightForwardButtonTrigger).toBe(3);

    emitState(SPEECH_RECOGNITION_STATE.REJECTED);
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(false);
  });

  test("clears highlight when transcript is cleared via prop or input", async () => {
    await element.updateComplete;

    const template = element.shadowRoot!.querySelector(
      "verse-text-page-template",
    ) as VerseTextPageTemplate;
    const recite = element.shadowRoot!.querySelector("recite-bible-verse")!;

    recite.dispatchEvent(
      new CustomEvent("state-change", {
        detail: { state: SPEECH_RECOGNITION_STATE.RESOLVED },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(true);

    recite.dispatchEvent(
      new CustomEvent("transcript-input", {
        detail: { hasTranscript: false },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(false);
    expect(template.disableForwardButton).toBe(true);

    recite.dispatchEvent(
      new CustomEvent("transcript-input", {
        detail: { hasTranscript: true },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(false);
    expect(template.disableForwardButton).toBe(false);

    recite.dispatchEvent(
      new CustomEvent("state-change", {
        detail: { state: SPEECH_RECOGNITION_STATE.RESOLVED },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(true);

    element.recitedBibleVerse = "";
    await element.updateComplete;
    expect(template.highlightForwardButton).toBe(false);
    expect(template.disableForwardButton).toBe(true);
  });
});
