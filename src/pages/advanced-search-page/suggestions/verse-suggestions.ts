import {
  buildChapterVerseSuggestions,
  isMatchingChapterVerses,
} from "./chapter-verse-suggestions";
import { findMatchedBook, parseReferenceInput } from "./reference-parser";

import type { Book } from "../../../schemas/book-list-schema";
import type { ChapterVerse } from "../../../schemas/chapter-verse-list-schema";

export const POPULAR_VERSES = [
  "John 3:16",
  "Galatians 5:22-23",
  "2 Corinthians 5:17",
  "Micah 6:8",
  "Jeremiah 29:11",
  "Philippians 4:12-13",
  "Psalm 34:1-6",
  "Romans 8:28",
  "Proverbs 3:5",
  "Genesis 1:1",
  "Matthew 28:19",
  "1 Corinthians 13:4",
];

const DEFAULT_RANGE_OFFSETS = [1, 2, 3, 4, 5, 7, 9];
const MAX_SUGGESTIONS = 200;

export type GetVerseSuggestionsOptions = {
  rawInput: string;
  books?: Book[];
  chapterVerses?: ChapterVerse[];
  rangeOffsets?: number[];
};

export function getVerseSuggestions(parameters: GetVerseSuggestionsOptions) {
  return buildSuggestions(parameters).slice(0, MAX_SUGGESTIONS);
}

function buildSuggestions({
  rawInput,
  books,
  chapterVerses = [],
  rangeOffsets = DEFAULT_RANGE_OFFSETS,
}: GetVerseSuggestionsOptions) {
  const input = rawInput.trim();

  // 1. Missing input or books -> default popular verses
  if (!input || !books) {
    return [...POPULAR_VERSES];
  }

  // 2. Loaded chapter verses match the typed book + chapter
  if (isMatchingChapterVerses(input, books, chapterVerses)) {
    return buildChapterVerseSuggestions({
      input,
      books,
      chapterVerses,
      rangeOffsets,
    });
  }

  // 3. Book and chapter-level matching
  return buildBookAndChapterSuggestions({ rawInput, input, books });
}

function buildBookAndChapterSuggestions({
  rawInput,
  input,
  books,
}: {
  rawInput: string;
  input: string;
  books: Book[];
}) {
  const matchedBook = findMatchedBook(input, books);
  const lowerInput = input.toLowerCase();
  const matchingBookNames = books
    .filter((book) => book.name.toLowerCase().includes(lowerInput))
    .map((book) => book.name);

  if (!matchedBook) {
    return matchingBookNames;
  }

  const chapterNumbers = (matchedBook.chapters ?? []).map((chapter) =>
    String(chapter.number),
  );
  const parsed = parseReferenceInput(input);

  // Book matched with no chapter digits yet (e.g., "John" or "Jo")
  if (!parsed?.chapter) {
    const chapters = chapterNumbers.map(
      (number_) => `${matchedBook.name} ${number_}`,
    );
    const hasTrailingSpace = /\s$/.test(rawInput);

    return !hasTrailingSpace && matchingBookNames.length > 1
      ? [...matchingBookNames, ...chapters]
      : chapters;
  }

  // Partial chapter digits entered without verses yet (e.g., "Genesis 1")
  const chapterPrefix = parsed.chapter;
  return !chapterPrefix || parsed.hasVerseColon
    ? []
    : chapterNumbers
        .filter((number_) => number_.startsWith(chapterPrefix))
        .map((number_) => `${matchedBook.name} ${number_}`);
}
