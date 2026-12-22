import { describe, expect, test } from "vitest";
import { createChapterVerses, SAMPLE_BOOKS } from "./test-fixtures";
import { getVerseSuggestions, POPULAR_VERSES } from "./verse-suggestions";

import type { Book } from "../../../schemas/book-list-schema";

describe("getVerseSuggestions", () => {
  describe("empty or missing inputs", () => {
    test.each(["", " ".repeat(3), "\t\n"])(
      "returns POPULAR_VERSES when rawInput is %j",
      (rawInput) => {
        expect(getVerseSuggestions({ rawInput, books: SAMPLE_BOOKS })).toEqual(
          POPULAR_VERSES,
        );
      },
    );

    test("returns POPULAR_VERSES when books is undefined", () => {
      expect(getVerseSuggestions({ rawInput: "Genesis" })).toEqual(
        POPULAR_VERSES,
      );
    });
  });

  describe("when chapterVerses are provided", () => {
    const genesis1Verses = createChapterVerses({
      bookId: "GEN",
      bookName: "Genesis",
      chapter: 1,
      verseCount: 15,
    });

    describe("single-verse expansion", () => {
      test("expands a single verse into exact match, preset ranges, prefix verses, and consecutive 2-verse ranges", () => {
        expect(
          getVerseSuggestions({
            rawInput: "genesis 1:1",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          }),
        ).toEqual([
          "Genesis 1:1",
          "Genesis 1:1-2",
          "Genesis 1:1-3",
          "Genesis 1:1-4",
          "Genesis 1:1-5",
          "Genesis 1:1-6",
          "Genesis 1:1-8",
          "Genesis 1:1-10",
          "Genesis 1:10",
          "Genesis 1:11",
          "Genesis 1:12",
          "Genesis 1:13",
          "Genesis 1:14",
          "Genesis 1:15",
          "Genesis 1:10-11",
          "Genesis 1:11-12",
          "Genesis 1:12-13",
          "Genesis 1:13-14",
          "Genesis 1:14-15",
        ]);
      });

      test("filters out preset offsets exceeding maxVerse", () => {
        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:13",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          }),
        ).toEqual(["Genesis 1:13", "Genesis 1:13-14", "Genesis 1:13-15"]);
      });

      test("supports custom rangeOffsets including empty array to disable presets", () => {
        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:2",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
            rangeOffsets: [2, 5],
          }),
        ).toEqual(["Genesis 1:2", "Genesis 1:2-4", "Genesis 1:2-7"]);

        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:2",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
            rangeOffsets: [],
          }),
        ).toEqual(["Genesis 1:2"]);
      });

      test("normalizes Roman numeral input against chapterVerses", () => {
        const thirdJohnVerses = createChapterVerses({
          bookId: "3JN",
          bookName: "3 John",
          chapter: 1,
          verseCount: 3,
        });

        expect(
          getVerseSuggestions({
            rawInput: "III John 1:1",
            books: SAMPLE_BOOKS,
            chapterVerses: thirdJohnVerses,
          }),
        ).toEqual(["3 John 1:1", "3 John 1:1-2", "3 John 1:1-3"]);
      });
    });

    describe("verse range completions", () => {
      test("suggests all subsequent verses when input ends with a hyphen", () => {
        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:12-",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          }),
        ).toEqual(["Genesis 1:12-13", "Genesis 1:12-14", "Genesis 1:12-15"]);
      });

      test("filters end verses matching endVersePrefix", () => {
        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:1-1",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          }),
        ).toEqual([
          "Genesis 1:1-10",
          "Genesis 1:1-11",
          "Genesis 1:1-12",
          "Genesis 1:1-13",
          "Genesis 1:1-14",
          "Genesis 1:1-15",
        ]);
      });

      test.each(["Genesis 1:15-", "Genesis 1:10-5", "Genesis 1:1-99"])(
        "returns an empty array for invalid or out-of-range input %j",
        (rawInput) => {
          expect(
            getVerseSuggestions({
              rawInput,
              books: SAMPLE_BOOKS,
              chapterVerses: genesis1Verses,
            }),
          ).toEqual([]);
        },
      );
    });

    describe("chapter-level and stale chapterVerses handling", () => {
      test.each(["Genesis 1", "Genesis 1:"])(
        "falls back to prefix filtering for chapter-level input %j",
        (rawInput) => {
          const results = getVerseSuggestions({
            rawInput,
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          });

          expect(results).toHaveLength(15);
          expect(results[0]).toBe("Genesis 1:1");
          expect(results[14]).toBe("Genesis 1:15");
        },
      );

      test("returns an empty array when no chapterVerses match rawInput", () => {
        expect(
          getVerseSuggestions({
            rawInput: "Genesis 1:99",
            books: SAMPLE_BOOKS,
            chapterVerses: genesis1Verses,
          }),
        ).toEqual([]);
      });

      test.each(["Genesis 2:1", "Genesis 2:1-", "John 1:1"])(
        "ignores stale chapterVerses when rawInput (%j) targets a different chapter or book",
        (rawInput) => {
          expect(
            getVerseSuggestions({
              rawInput,
              books: SAMPLE_BOOKS,
              chapterVerses: genesis1Verses,
            }),
          ).toEqual([]);
        },
      );

      test("falls back to chapter suggestions when stale chapterVerses are present without a chapter number", () => {
        const results = getVerseSuggestions({
          rawInput: "Genesis",
          books: SAMPLE_BOOKS,
          chapterVerses: genesis1Verses,
        });

        expect(results).toHaveLength(50);
        expect(results[0]).toBe("Genesis 1");
      });
    });
  });

  describe("book name matching", () => {
    test.each(["pet", "ETER"])(
      "matches partial book names anywhere in the title for %j",
      (rawInput) => {
        expect(getVerseSuggestions({ rawInput, books: SAMPLE_BOOKS })).toEqual([
          "1 Peter",
          "2 Peter",
        ]);
      },
    );

    test("returns an empty array when no book matches", () => {
      expect(
        getVerseSuggestions({ rawInput: "Hezekiah", books: SAMPLE_BOOKS }),
      ).toEqual([]);
    });
  });

  describe("book matched without chapter digits", () => {
    test("returns all chapters for an unambiguous matched book", () => {
      const results = getVerseSuggestions({
        rawInput: "Genesis",
        books: SAMPLE_BOOKS,
      });

      expect(results).toHaveLength(50);
      expect(results[0]).toBe("Genesis 1");
      expect(results[49]).toBe("Genesis 50");
    });

    test("prepends matching book names when input lacks a trailing space and matches multiple books", () => {
      const results = getVerseSuggestions({
        rawInput: "John",
        books: SAMPLE_BOOKS,
      });

      expect(results.slice(0, 5)).toEqual([
        "1 John",
        "2 John",
        "3 John",
        "John",
        "John 1",
      ]);
      expect(results).toHaveLength(25);
    });

    test("returns only chapters of the matched book when input has a trailing space", () => {
      const results = getVerseSuggestions({
        rawInput: "John ",
        books: SAMPLE_BOOKS,
      });

      expect(results).toHaveLength(21);
      expect(results[0]).toBe("John 1");
      expect(results[20]).toBe("John 21");
    });

    test("matches Roman numeral book names", () => {
      expect(
        getVerseSuggestions({ rawInput: "III John", books: SAMPLE_BOOKS }),
      ).toEqual(["3 John 1"]);
    });

    test("returns an empty array if the matched book has no chapters defined", () => {
      const bookWithoutChapters: Book = {
        id: "OBA",
        name: "Obadiah",
      };

      expect(
        getVerseSuggestions({
          rawInput: "Obadiah",
          books: [bookWithoutChapters],
        }),
      ).toEqual([]);
    });
  });

  describe("partial chapter matching", () => {
    test("returns all chapters starting with the entered digits", () => {
      expect(
        getVerseSuggestions({
          rawInput: "Genesis 1",
          books: SAMPLE_BOOKS,
        }),
      ).toEqual([
        "Genesis 1",
        "Genesis 10",
        "Genesis 11",
        "Genesis 12",
        "Genesis 13",
        "Genesis 14",
        "Genesis 15",
        "Genesis 16",
        "Genesis 17",
        "Genesis 18",
        "Genesis 19",
      ]);
    });

    test("returns an empty array when chapter digits do not match any chapter", () => {
      expect(
        getVerseSuggestions({
          rawInput: "Genesis 99",
          books: SAMPLE_BOOKS,
        }),
      ).toEqual([]);
    });

    test("returns an empty array when remainder is non-numeric and chapterVerses are absent", () => {
      expect(
        getVerseSuggestions({
          rawInput: "Genesis 1:1",
          books: SAMPLE_BOOKS,
        }),
      ).toEqual([]);
    });
  });

  describe("suggestion cap", () => {
    test("returns all 176 verses of Psalm 119 without truncation", () => {
      const psalm119Verses = createChapterVerses({
        bookId: "PSA",
        bookName: "Psalm",
        chapter: 119,
        verseCount: 176,
      });

      const results = getVerseSuggestions({
        rawInput: "Psalm 119:",
        books: SAMPLE_BOOKS,
        chapterVerses: psalm119Verses,
      });

      expect(results).toHaveLength(176);
      expect(results[0]).toBe("Psalm 119:1");
      expect(results[175]).toBe("Psalm 119:176");
    });

    test("truncates suggestions at 200 items", () => {
      const longChapterVerses = createChapterVerses({
        bookId: "PSA",
        bookName: "Psalm",
        chapter: 119,
        verseCount: 220,
      });

      const results = getVerseSuggestions({
        rawInput: "Psalm 119:",
        books: SAMPLE_BOOKS,
        chapterVerses: longChapterVerses,
      });

      expect(results).toHaveLength(200);
      expect(results[0]).toBe("Psalm 119:1");
      expect(results[199]).toBe("Psalm 119:200");
    });
  });
});
