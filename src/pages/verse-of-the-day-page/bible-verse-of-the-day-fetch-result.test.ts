import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./bible-verse-of-the-day-fetch-result";
import type { BibleVerseOfTheDayFetchResult } from "./bible-verse-of-the-day-fetch-result";
import { fetchBibleVerseOfTheDayWithCache } from "../../services/api";
import { CUSTOM_EVENT } from "../../constants";
import type { BibleVerse } from "../../schemas/bible-verse-schema";

vi.mock("../../services/api", () => ({
  fetchBibleVerseOfTheDayWithCache: vi.fn(),
}));

const mockedFetchVerseOfTheDay = vi.mocked(fetchBibleVerseOfTheDayWithCache);

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function createVerse(reference: string): BibleVerse {
  return {
    id: reference,
    bibleId: "bible-1",
    reference,
    verseCount: 1,
    textContent: `Text for ${reference}`,
    citationText: "BSB",
    citationLink: undefined,
    content: [
      {
        type: "tag",
        name: "para",
        attrs: { style: "p" },
        items: [{ type: "text", text: `Text for ${reference}` }],
      },
    ],
  };
}

describe("<bible-verse-of-the-day-fetch-result>", () => {
  let element: BibleVerseOfTheDayFetchResult;

  beforeEach(() => {
    vi.clearAllMocks();
    element = document.createElement(
      "bible-verse-of-the-day-fetch-result",
    ) as BibleVerseOfTheDayFetchResult;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("shows loading spinner with verse of the day label while fetching and sets aria-busy", async () => {
    const pending = createDeferred<BibleVerse>();
    mockedFetchVerseOfTheDay.mockReturnValueOnce(pending.promise);

    element.bibleId = "bba9f40183526463-01"; // BSB
    element.date = "2026-01-01";
    await element.updateComplete;

    await vi.waitFor(() => {
      const spinner = element.shadowRoot!.querySelector("loading-spinner");
      expect(spinner?.getAttribute("label")).toBe(
        "Loading the verse of the day…",
      );
      expect(element.getAttribute("aria-busy")).toBe("true");
    });

    pending.resolve(createVerse("Genesis 1:1"));
    await vi.waitFor(() => {
      expect(element.hasAttribute("aria-busy")).toBe(false);
    });
  });

  test("ignores stale response and renders latest verse heading and blockquote", async () => {
    const first = createDeferred<BibleVerse>();
    const second = createDeferred<BibleVerse>();
    const receivedReferences: string[] = [];

    element.addEventListener(
      CUSTOM_EVENT.UPDATE_BIBLE_VERSE,
      (event: CustomEventInit<{ bibleVerse: BibleVerse }>) => {
        if (event.detail?.bibleVerse) {
          receivedReferences.push(event.detail.bibleVerse.reference);
        }
      },
    );

    mockedFetchVerseOfTheDay
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    element.bibleId = "bible-1";
    element.date = "2026-01-01";
    await element.updateComplete;

    element.date = "2026-01-02";
    await element.updateComplete;

    first.resolve(createVerse("Genesis 1:1"));
    await Promise.resolve();
    await element.updateComplete;
    expect(receivedReferences).toEqual([]);

    second.resolve(createVerse("Psalm 23:1"));
    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(receivedReferences).toEqual(["Psalm 23:1"]);
      expect(element.shadowRoot!.querySelector("h2")?.textContent).toBe(
        "Psalm 23:1",
      );
      expect(
        element.shadowRoot!.querySelector("bible-verse-blockquote"),
      ).not.toBeNull();
    });
  });

  test("renders structured danger alert with retry button on fetch error", async () => {
    mockedFetchVerseOfTheDay
      .mockRejectedValueOnce(new Error("Service down"))
      .mockResolvedValueOnce(createVerse("Genesis 1:1"));

    element.bibleId = "bible-1";
    element.date = "2026-01-01";
    await element.updateComplete;

    await vi.waitFor(async () => {
      await element.updateComplete;
      const alert = element.shadowRoot!.querySelector("alert-message");
      expect(alert?.getAttribute("type")).toBe("danger");
      expect(alert?.querySelector("strong")?.textContent).toBe(
        "Failed to load verse of the day",
      );
      expect(alert?.textContent).toContain("Service down");
    });

    const retryButton = element.shadowRoot!.querySelector(
      ".retry-button",
    ) as HTMLButtonElement;
    retryButton.click();

    await vi.waitFor(() => {
      expect(mockedFetchVerseOfTheDay).toHaveBeenCalledTimes(2);
      expect(
        element.shadowRoot!.querySelector("bible-verse-blockquote"),
      ).not.toBeNull();
    });
  });
});
