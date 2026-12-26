import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  getChapterIdFromBibleVerse,
  type ReadFullChapter,
} from "./read-full-chapter";
import {
  fetchBibleVerseWithCache,
  fetchChapterVerseListWithCache,
} from "../services/api";
import type { BibleVerse } from "../schemas/bible-verse-schema";

vi.mock("../services/api", () => ({
  fetchBibleVerseWithCache: vi.fn(),
  fetchChapterVerseListWithCache: vi.fn(),
}));

const mockedFetchChapterVerseList = vi.mocked(fetchChapterVerseListWithCache);
const mockedFetchBibleVerse = vi.mocked(fetchBibleVerseWithCache);

function createBibleVerse(overrides: Partial<BibleVerse> = {}): BibleVerse {
  return {
    id: "JHN.3.16",
    bibleId: "63097d2a0a2f7db3-01",
    chapterIds: ["JHN.3"],
    reference: "John 3:16",
    verseCount: 1,
    textContent: "For God so loved the world.",
    citationText: "New King James Version",
    citationLink: undefined,
    content: [
      {
        type: "tag",
        name: "para",
        attrs: { style: "p" },
        items: [
          {
            type: "tag",
            name: "verse",
            attrs: { number: "16", style: "v", sid: "JHN 3:16" },
            items: [{ type: "text", text: "16" }],
          },
          {
            type: "text",
            text: "For God so loved the world.",
            attrs: { verseId: "JHN.3.16" },
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("getChapterIdFromBibleVerse", () => {
  test("prefers chapterIds[0] when present", () => {
    expect(
      getChapterIdFromBibleVerse(createBibleVerse({ chapterIds: ["JHN.3"] })),
    ).toBe("JHN.3");
  });

  test("falls back to single-verse and range ids", () => {
    expect(
      getChapterIdFromBibleVerse(
        createBibleVerse({ id: "2PE.3.7", chapterIds: undefined }),
      ),
    ).toBe("2PE.3");
    expect(
      getChapterIdFromBibleVerse(
        createBibleVerse({ id: "PSA.23.1-PSA.23.6", chapterIds: undefined }),
      ),
    ).toBe("PSA.23");
  });
});

describe("<read-full-chapter>", () => {
  let element: ReadFullChapter;

  beforeEach(() => {
    vi.clearAllMocks();
    element = document.createElement("read-full-chapter") as ReadFullChapter;
    element.bibleVerse = createBibleVerse();
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("fetches full chapter range and highlights selected verse when opened", async () => {
    mockedFetchChapterVerseList.mockResolvedValue(
      Array.from({ length: 36 }, (_value, index) => ({
        id: `JHN.3.${index + 1}`,
        reference: `John 3:${index + 1}`,
      })),
    );
    mockedFetchBibleVerse.mockResolvedValue(
      createBibleVerse({
        id: "JHN.3.1-JHN.3.36",
        reference: "John 3:1-36",
        verseCount: 36,
      }),
    );

    await element.updateComplete;
    const button = element.shadowRoot!.querySelector(
      ".read-full-chapter-button",
    ) as HTMLButtonElement;
    button.click();

    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(mockedFetchChapterVerseList).toHaveBeenCalledWith({
        bibleId: "63097d2a0a2f7db3-01",
        chapterId: "JHN.3",
      });
      expect(mockedFetchBibleVerse).toHaveBeenCalledWith({
        bibleId: "63097d2a0a2f7db3-01",
        verseReference: "John 3:1-36",
        includeTitles: true,
      });

      const blockquote = element.shadowRoot!.querySelector(
        "bible-chapter-blockquote",
      );
      expect(blockquote?.getAttribute("highlight-verse-start")).toBe("16");
      expect(blockquote?.getAttribute("highlight-verse-end")).toBe("16");
      expect(blockquote?.hasAttribute("display-verse-numbers")).toBe(true);
    });

    const modal = element.shadowRoot!.querySelector("modal-dialog")!;
    expect(modal.hasAttribute("open")).toBe(true);

    modal.dispatchEvent(new CustomEvent("close"));
    await element.updateComplete;
    expect(modal.hasAttribute("open")).toBe(false);
  });

  test("renders danger alert with retry button when chapter fetch fails", async () => {
    mockedFetchChapterVerseList
      .mockRejectedValueOnce(new Error("Chapter unavailable"))
      .mockResolvedValueOnce([
        {
          id: "JHN.3.16",
          reference: "John 3:16",
        },
      ]);
    mockedFetchBibleVerse.mockResolvedValueOnce(createBibleVerse());

    await element.updateComplete;
    const button = element.shadowRoot!.querySelector(
      ".read-full-chapter-button",
    ) as HTMLButtonElement;
    button.click();

    await vi.waitFor(async () => {
      await element.updateComplete;
      const alert = element.shadowRoot!.querySelector("alert-message");
      expect(alert?.getAttribute("type")).toBe("danger");
      expect(alert?.textContent).toContain("Failed to load chapter");
      expect(alert?.textContent).toContain("Chapter unavailable");
    });

    const retryButton = element.shadowRoot!.querySelector(
      ".retry-button",
    ) as HTMLButtonElement;
    retryButton.click();

    await vi.waitFor(() => {
      expect(mockedFetchChapterVerseList).toHaveBeenCalledTimes(2);
      expect(
        element.shadowRoot!.querySelector("bible-chapter-blockquote"),
      ).not.toBeNull();
    });
  });
});
