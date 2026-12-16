import { getNormalizedBookName } from "../../data/book-model";

import type { Book } from "../../schemas/book-list-schema";
import type { ChapterVerse } from "../../schemas/chapter-verse-list-schema";

export const POPULAR_VERSES: string[] = [
  "John 3:16",
  "Jeremiah 29:11",
  "Philippians 4:13",
  "Psalm 23:1",
  "Romans 8:28",
  "Proverbs 3:5",
  "Isaiah 41:10",
  "Genesis 1:1",
  "Matthew 28:19",
  "1 Corinthians 13:4",
];

export function findMatchedBook(rawInput: string, books: Book[]) {
  const input = rawInput.trim();
  if (!input) return;

  // Extract the leading book name before any chapter/verse numbers (e.g., "III John 2:1" -> "III John")
  const match =
    /^((?:[1-3]|i{1,3})?\s*[a-zA-Z\s]+?)(?:\s+\d+(?::\d*)?)?$/i.exec(input);
  if (!match) return;

  const rawBookPart = match[1].trim();
  const normalizedBookName = getNormalizedBookName(rawBookPart);
  return normalizedBookName
    ? books.find(
        (book) => book.name.toLowerCase() === normalizedBookName.toLowerCase(),
      )
    : undefined;
}

export function findMatchedChapterId(rawInput: string, books: Book[]) {
  const input = rawInput.trim();
  if (!input) return;

  // Match leading book name (e.g., "1 John", "III John", "Song of Songs")
  // followed by whitespace and chapter digits (ignoring optional ":verse")
  const match = /^((?:[1-3]|i{1,3})?\s*[a-zA-Z\s]+?)\s+(\d+)(?::\d*)?$/i.exec(
    input,
  );
  if (!match) return;

  const [, rawBookPart, chapterNumber] = match;
  const normalizedBookName = getNormalizedBookName(rawBookPart);
  if (!normalizedBookName) return;

  const matchedBook = books.find(
    (book) => book.name.toLowerCase() === normalizedBookName.toLowerCase(),
  );
  if (!matchedBook) return;

  const matchedChapter = matchedBook.chapters?.find(
    (chapter) => String(chapter.number) === chapterNumber,
  );

  return matchedChapter?.id;
}
const MAX_SUGGESTIONS = 150;

export type GetVerseSuggestionsOptions = {
  rawInput: string;
  books?: Book[];
  chapterVerses?: ChapterVerse[];
};

export function getVerseSuggestions(parameters: GetVerseSuggestionsOptions) {
  return buildSuggestions(parameters).slice(0, MAX_SUGGESTIONS);
}

function buildSuggestions({
  rawInput,
  books,
  chapterVerses,
}: GetVerseSuggestionsOptions) {
  const input = rawInput.trim();

  // 1. Missing input or books
  if (!input || !books) {
    return POPULAR_VERSES;
  }

  // 2. Known chapter state: filter chapterVerses references matching rawInput
  if (chapterVerses?.length) {
    const matchedBook = findMatchedBook(input, books);
    const inputChapterAndVerse = input.match(/\d+(?::\d*)?$/)?.[0] ?? "";
    const normalizedInput = matchedBook
      ? `${matchedBook.name} ${inputChapterAndVerse}`.trim()
      : input;

    const lowerInput = normalizedInput.toLowerCase();

    return chapterVerses
      .map((verse) => {
        const chapterAndVerse = verse.reference.match(/\d+:\d+.*$/)?.[0];
        return matchedBook && chapterAndVerse
          ? `${matchedBook.name} ${chapterAndVerse}`
          : verse.reference;
      })
      .filter((reference) => reference.toLowerCase().startsWith(lowerInput));
  }

  const matchedBook = findMatchedBook(input, books);
  const lowerInput = input.toLowerCase();
  const matchingBookNames = books
    .filter((book) => book.name.toLowerCase().includes(lowerInput))
    .map((book) => book.name);

  // 3. Book not yet matched: return matching book names
  if (!matchedBook) {
    return matchingBookNames;
  }

  const chapterNumbers = (matchedBook.chapters ?? []).map((ch) =>
    String(ch.number),
  );
  const chapterMatch = input.match(/\s+(\d+(?::\d*)?)$/);
  const remainder = chapterMatch ? chapterMatch[1] : "";

  // 4. Book matched with no chapter digits yet (e.g., "Jo", "John", "Genesis")
  if (!remainder) {
    const chapters = chapterNumbers.map(
      (number_) => `${matchedBook.name} ${number_}`,
    );

    // If the user hasn't typed a trailing space and multiple books still match
    // (e.g., "Jo" -> Joshua, Job, Joel, Jonah, John...), show all matching books first
    const hasTrailingSpace = /\s$/.test(rawInput);
    return !hasTrailingSpace && matchingBookNames.length > 1
      ? [...matchingBookNames, ...chapters]
      : chapters;
  }

  // 5. Partial chapter digits entered without verses yet (e.g., "Genesis 1")
  return /^\d+$/.test(remainder)
    ? chapterNumbers
        .filter((number_) => number_.startsWith(remainder))
        .map((number_) => `${matchedBook.name} ${number_}`)
    : [];
}
