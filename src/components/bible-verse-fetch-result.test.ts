import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./bible-verse-fetch-result";
import type { BibleVerseFetchResult } from "./bible-verse-fetch-result";
import { fetchBibleVerseWithCache } from "../services/api";
import { CUSTOM_EVENT } from "../constants";
import type { BibleVerse } from "../schemas/bible-verse-schema";

vi.mock("../services/api", () => ({
  fetchBibleVerseWithCache: vi.fn(),
}));

const mockedFetchVerse = vi.mocked(fetchBibleVerseWithCache);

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

describe("<bible-verse-fetch-result>", () => {
  let element: BibleVerseFetchResult;

  beforeEach(() => {
    vi.clearAllMocks();
    element = document.createElement(
      "bible-verse-fetch-result",
    ) as BibleVerseFetchResult;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("shows loading spinner with verse reference while fetching, sets aria-busy, and keeps previous verse dimmed", async () => {
    const first = createDeferred<BibleVerse>();
    const second = createDeferred<BibleVerse>();
    mockedFetchVerse
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    element.bibleId = "bba9f40183526463-01"; // BSB
    element.verseReference = "John 3:16";
    await element.updateComplete;

    await vi.waitFor(() => {
      const spinner = element.shadowRoot!.querySelector("loading-spinner");
      expect(spinner?.getAttribute("label")).toBe("Loading John 3:16…");
      expect(element.getAttribute("aria-busy")).toBe("true");
      expect(element.shadowRoot!.querySelector(".stale-verse")).toBeNull();
    });

    first.resolve(createVerse("John 3:16"));
    await vi.waitFor(() => {
      expect(element.hasAttribute("aria-busy")).toBe(false);
      expect(
        element.shadowRoot!.querySelector("bible-verse-blockquote"),
      ).not.toBeNull();
    });

    // Switch verse -> stale verse stays dimmed and inert behind overlay spinner
    element.verseReference = "Romans 8:28";
    await element.updateComplete;

    await vi.waitFor(() => {
      const staleVerse = element.shadowRoot!.querySelector(".stale-verse");
      const spinner = element.shadowRoot!.querySelector("loading-spinner");
      expect(staleVerse?.getAttribute("aria-hidden")).toBe("true");
      expect(staleVerse?.hasAttribute("inert")).toBe(true);
      expect(spinner?.getAttribute("label")).toBe("Loading Romans 8:28…");
      expect(element.getAttribute("aria-busy")).toBe("true");
    });

    second.resolve(createVerse("Romans 8:28"));
    await vi.waitFor(() => {
      expect(element.hasAttribute("aria-busy")).toBe(false);
      expect(element.shadowRoot!.querySelector(".stale-verse")).toBeNull();
    });
  });

  test("ignores stale response and does not dispatch update-bible-verse", async () => {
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

    mockedFetchVerse
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    element.bibleId = "bible-1";
    element.verseReference = "John 3:16";
    await element.updateComplete;

    element.verseReference = "Romans 8:28";
    await element.updateComplete;

    first.resolve(createVerse("John 3:16"));
    await Promise.resolve();
    await element.updateComplete;
    expect(receivedReferences).toEqual([]);

    second.resolve(createVerse("Romans 8:28"));
    await vi.waitFor(() => {
      expect(receivedReferences).toEqual(["Romans 8:28"]);
    });
  });

  test("re-runs fetch when includeTitles changes", async () => {
    mockedFetchVerse.mockResolvedValue(createVerse("Psalm 23:1-6"));

    element.bibleId = "bible-1";
    element.verseReference = "Psalm 23:1-6";
    element.includeTitles = false;
    await element.updateComplete;

    await vi.waitFor(() => {
      expect(mockedFetchVerse).toHaveBeenCalledTimes(1);
    });

    element.includeTitles = true;
    await element.updateComplete;

    await vi.waitFor(() => {
      expect(mockedFetchVerse).toHaveBeenCalledTimes(2);
      expect(mockedFetchVerse).toHaveBeenLastCalledWith({
        bibleId: "bible-1",
        verseReference: "Psalm 23:1-6",
        includeTitles: true,
      });
    });
  });

  test("renders structured danger alert with retry button on fetch error", async () => {
    mockedFetchVerse
      .mockRejectedValueOnce(new Error("Verse not found"))
      .mockResolvedValueOnce(createVerse("Fake 1:1"));

    element.bibleId = "bible-1";
    element.verseReference = "Fake 1:1";
    await element.updateComplete;

    await vi.waitFor(async () => {
      await element.updateComplete;
      const alert = element.shadowRoot!.querySelector("alert-message");
      expect(alert?.getAttribute("type")).toBe("danger");
      expect(alert?.querySelector("strong")?.textContent).toBe(
        "Failed to load bible verse reference",
      );
      expect(alert?.textContent).toContain("Verse not found");
    });

    const retryButton = element.shadowRoot!.querySelector(
      ".retry-button",
    ) as HTMLButtonElement;
    retryButton.click();

    await vi.waitFor(() => {
      expect(mockedFetchVerse).toHaveBeenCalledTimes(2);
      expect(
        element.shadowRoot!.querySelector("bible-verse-blockquote"),
      ).not.toBeNull();
    });
  });

  test("hides read-full-chapter when hideLinkForReadFullChapter is true", async () => {
    mockedFetchVerse.mockResolvedValue(createVerse("Psalm 23:1-6"));

    element.bibleId = "bible-1";
    element.verseReference = "Psalm 23:1-6";
    element.hideLinkForReadFullChapter = true;
    await element.updateComplete;

    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(
        element.shadowRoot!.querySelector("bible-verse-blockquote"),
      ).not.toBeNull();
      expect(element.shadowRoot!.querySelector("read-full-chapter")).toBeNull();
    });
  });
});
