import { describe, expect, test } from "vitest";
import type { Book } from "../../schemas/book-list-schema";
import type { ChapterVerse } from "../../schemas/chapter-verse-list-schema";
import { getVerseSuggestions, POPULAR_VERSES } from "./verse-suggestions";

function createBook({
  id = "GEN",
  name = "Genesis",
  chapterCount = 3,
}: {
  id?: string;
  name?: string;
  chapterCount?: number;
} = {}): Book {
  return {
    id,
    name,
    chapters: Array.from({ length: chapterCount }, (_, index) => {
      const number_ = String(index + 1);
      return {
        id: `${id}.${number_}`,
        number: number_,
      };
    }),
  };
}

function createChapterVerse({
  bookId = "GEN",
  bookName = "Genesis",
  chapter = 1,
  verse = 1,
}: {
  bookId?: string;
  bookName?: string;
  chapter?: number;
  verse?: number;
} = {}): ChapterVerse {
  return {
    id: `${bookId}.${chapter}.${verse}`,
    reference: `${bookName} ${chapter}:${verse}`,
  };
}

function createChapterVerses({
  bookId = "GEN",
  bookName = "Genesis",
  chapter = 1,
  verseCount = 15,
}: {
  bookId?: string;
  bookName?: string;
  chapter?: number;
  verseCount?: number;
} = {}): ChapterVerse[] {
  return Array.from({ length: verseCount }, (_, index) =>
    createChapterVerse({
      bookId,
      bookName,
      chapter,
      verse: index + 1,
    }),
  );
}

const SAMPLE_BOOKS: Book[] = [
  createBook({ id: "GEN", name: "Genesis", chapterCount: 15 }),
  createBook({ id: "1PE", name: "1 Peter", chapterCount: 5 }),
  createBook({ id: "2PE", name: "2 Peter", chapterCount: 3 }),
  createBook({ id: "1JN", name: "1 John", chapterCount: 5 }),
  createBook({ id: "2JN", name: "2 John", chapterCount: 1 }),
  createBook({ id: "3JN", name: "3 John", chapterCount: 1 }),
  createBook({ id: "JHN", name: "John", chapterCount: 21 }),
];

describe("getVerseSuggestions", () => {
  describe("empty or missing inputs", () => {
    test("returns POPULAR_VERSES when rawInput is empty or whitespace", () => {
      expect(
        getVerseSuggestions({ rawInput: "", books: SAMPLE_BOOKS }),
      ).toEqual(POPULAR_VERSES);
      expect(
        getVerseSuggestions({ rawInput: " ".repeat(3), books: SAMPLE_BOOKS }),
      ).toEqual(POPULAR_VERSES);
    });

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

    test("filters chapterVerses by case-insensitive prefix match", () => {
      expect(
        getVerseSuggestions({
          rawInput: "genesis 1:1",
          books: SAMPLE_BOOKS,
          chapterVerses: genesis1Verses,
        }),
      ).toEqual([
        "Genesis 1:1",
        "Genesis 1:10",
        "Genesis 1:11",
        "Genesis 1:12",
        "Genesis 1:13",
        "Genesis 1:14",
        "Genesis 1:15",
      ]);
    });

    test("caps matching chapterVerses at 10 results", () => {
      const results = getVerseSuggestions({
        rawInput: "Genesis 1:",
        books: SAMPLE_BOOKS,
        chapterVerses: genesis1Verses,
      });

      expect(results).toHaveLength(10);
      expect(results[0]).toBe("Genesis 1:1");
      expect(results[9]).toBe("Genesis 1:10");
    });

    test("returns an empty array when no chapterVerses match rawInput", () => {
      expect(
        getVerseSuggestions({
          rawInput: "Genesis 1:99",
          books: SAMPLE_BOOKS,
          chapterVerses: genesis1Verses,
        }),
      ).toEqual([]);
    });
  });

  describe("book name matching", () => {
    test("matches partial book names anywhere in the title (case-insensitive)", () => {
      expect(
        getVerseSuggestions({ rawInput: "pet", books: SAMPLE_BOOKS }),
      ).toEqual(["1 Peter", "2 Peter"]);

      expect(
        getVerseSuggestions({ rawInput: "ETER", books: SAMPLE_BOOKS }),
      ).toEqual(["1 Peter", "2 Peter"]);
    });

    test("caps matching book names at 10 results", () => {
      const manyBooks = Array.from({ length: 15 }, (_, index) =>
        createBook({
          id: `B${String(index).padStart(2, "0")}`,
          name: `Book ${index + 1}`,
        }),
      );

      const results = getVerseSuggestions({
        rawInput: "Book",
        books: manyBooks,
      });

      expect(results).toHaveLength(10);
    });

    test("returns an empty array when no book matches", () => {
      expect(
        getVerseSuggestions({ rawInput: "Hezekiah", books: SAMPLE_BOOKS }),
      ).toEqual([]);
    });
  });

  describe("book matched without chapter digits", () => {
    test("returns chapters for the matched book capped at 10", () => {
      const results = getVerseSuggestions({
        rawInput: "Genesis",
        books: SAMPLE_BOOKS,
      });

      expect(results).toHaveLength(10);
      expect(results).toEqual([
        "Genesis 1",
        "Genesis 2",
        "Genesis 3",
        "Genesis 4",
        "Genesis 5",
        "Genesis 6",
        "Genesis 7",
        "Genesis 8",
        "Genesis 9",
        "Genesis 10",
      ]);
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
});
