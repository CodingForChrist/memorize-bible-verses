import { getNormalizedBookName } from "../../data/book-model";

import type { Book } from "../../schemas/book-list-schema";
import type { ChapterVerse } from "../../schemas/chapter-verse-list-schema";

export const POPULAR_VERSES: string[] = [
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
const MAX_SUGGESTIONS = 150;

export function findMatchedBook(rawInput: string, books: Book[]) {
  const input = rawInput.trim();
  if (!input) return;

  // Extract the leading book name before any chapter/verse numbers (e.g., "III John 2:1" -> "III John")
  const match =
    /^((?:[1-3]|i{1,3})?\s*[a-zA-Z\s]+?)(?:\s+\d+(?::\d*(?:-\d*)?)?)?$/i.exec(
      input,
    );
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
  // followed by whitespace and chapter digits (ignoring optional ":verse" or ":verse-end")
  const match =
    /^((?:[1-3]|i{1,3})?\s*[a-zA-Z\s]+?)\s+(\d+)(?::\d*(?:-\d*)?)?$/i.exec(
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

export type GetVerseSuggestionsOptions = {
  rawInput: string;
  books?: Book[];
  chapterVerses?: ChapterVerse[];
  rangeOffsets?: number[];
};

export function getVerseSuggestions(parameters: GetVerseSuggestionsOptions) {
  return buildSuggestions(parameters).slice(0, MAX_SUGGESTIONS);
}

function parseVerseNumbers(chapterVerses: ChapterVerse[]) {
  const numbers = new Set<number>();

  for (const verse of chapterVerses) {
    const match = /:\s*(\d+)/.exec(verse.reference);
    if (match) {
      numbers.add(Number(match[1]));
    }
  }

  return [...numbers].sort((a, b) => a - b);
}

function isMatchingChapterVerses(
  input: string,
  books: Book[],
  chapterVerses: ChapterVerse[],
) {
  const matchedChapterId = findMatchedChapterId(input, books);
  if (!matchedChapterId) {
    return false;
  }

  // ChapterVerse.id follows the API.Bible format "{bookId}.{chapter}.{verse}" (e.g., "GEN.1.1")
  const firstVerseId = chapterVerses[0]?.id ?? "";
  return firstVerseId.startsWith(`${matchedChapterId}.`);
}

function buildRangeCompletionSuggestions({
  bookName,
  chapter,
  startVerse,
  endVersePrefix,
  verseNumbers,
}: {
  bookName: string;
  chapter: string;
  startVerse: number;
  endVersePrefix: string;
  verseNumbers: number[];
}) {
  return verseNumbers
    .filter((endVerse) => {
      if (endVerse <= startVerse) {
        return false;
      }
      if (!endVersePrefix) {
        return true;
      }
      return String(endVerse).startsWith(endVersePrefix);
    })
    .map((endVerse) => `${bookName} ${chapter}:${startVerse}-${endVerse}`);
}

function buildVerseSuggestions({
  bookName,
  chapter,
  verse,
  chapterVerses,
  normalizedReferences,
  rangeOffsets,
}: {
  bookName: string;
  chapter: string;
  verse: number;
  chapterVerses: ChapterVerse[];
  normalizedReferences: string[];
  rangeOffsets: number[];
}) {
  const verseNumbers = parseVerseNumbers(chapterVerses);
  const maxVerse = verseNumbers.at(-1) ?? verse;

  const suggestions: string[] = [];
  const seen = new Set<string>();

  const add = (candidate: string) => {
    if (seen.has(candidate)) {
      return;
    }

    seen.add(candidate);
    suggestions.push(candidate);
  };

  // 1. Exact verse first (if present in chapterVerses)
  const exactReference = `${bookName} ${chapter}:${verse}`;
  if (normalizedReferences.includes(exactReference)) {
    add(exactReference);
  }

  // 2. Preset ranges starting at the entered verse (e.g., John 1:1-2, John 1:1-3, John 1:1-5, John 1:1-10)
  for (const offset of rangeOffsets) {
    const endVerse = verse + offset;
    if (endVerse > verse && endVerse <= maxVerse) {
      add(`${bookName} ${chapter}:${verse}-${endVerse}`);
    }
  }

  // 3. Other verses in the same chapter starting with the typed verse digits (e.g., John 1:10-19)
  const versePrefix = String(verse);
  for (const candidate of normalizedReferences) {
    const match = /:(\d+)$/.exec(candidate);
    if (match && match[1].startsWith(versePrefix)) {
      add(candidate);
    }
  }

  // 4. Consecutive 2-verse ranges for matching prefix verses (e.g., John 1:10-11)
  const matchingNumbers = verseNumbers.filter((n) =>
    String(n).startsWith(versePrefix),
  );
  for (let index = 0; index < matchingNumbers.length - 1; index++) {
    const start = matchingNumbers[index];
    const next = matchingNumbers[index + 1];
    if (next === start + 1) {
      add(`${bookName} ${chapter}:${start}-${next}`);
    }
  }

  return suggestions;
}

function buildSuggestions({
  rawInput,
  books,
  chapterVerses,
  rangeOffsets = DEFAULT_RANGE_OFFSETS,
}: GetVerseSuggestionsOptions) {
  const input = rawInput.trim();

  // 1. Missing input or books
  if (!input || !books) {
    return POPULAR_VERSES;
  }

  // 2. Known chapter state: filter and expand chapterVerses matching rawInput
  if (
    chapterVerses?.length &&
    isMatchingChapterVerses(input, books, chapterVerses)
  ) {
    const matchedBook = findMatchedBook(input, books);
    const bookName = matchedBook?.name;

    const normalizedReferences = chapterVerses.map((verse) => {
      const chapterAndVerse = verse.reference.match(/\d+:\d+.*$/)?.[0];
      return bookName && chapterAndVerse
        ? `${bookName} ${chapterAndVerse}`
        : verse.reference;
    });

    // 2a. Trailing hyphen or partial range entered (e.g., "John 1:1-" or "John 1:1-1")
    const rangeMatch = /(\d+):(\d+)-(\d*)$/.exec(input);
    if (bookName && rangeMatch) {
      const [, chapter, startDigits, endVersePrefix] = rangeMatch;
      const verseNumbers = parseVerseNumbers(chapterVerses);
      return buildRangeCompletionSuggestions({
        bookName,
        chapter,
        startVerse: Number(startDigits),
        endVersePrefix,
        verseNumbers,
      });
    }

    // 2b. Book + chapter + single verse entered (e.g., "John 1:1")
    const chapterVerseMatch = /(\d+):(\d+)$/.exec(input);
    if (bookName && chapterVerseMatch) {
      const [, chapter, verseDigits] = chapterVerseMatch;
      const enhanced = buildVerseSuggestions({
        bookName,
        chapter,
        verse: Number(verseDigits),
        chapterVerses,
        normalizedReferences,
        rangeOffsets,
      });

      if (enhanced.length > 0) {
        return enhanced;
      }
    }

    const inputChapterAndVerse = input.match(/\d+(?::\d*)?$/)?.[0] ?? "";
    const normalizedInput = bookName
      ? `${bookName} ${inputChapterAndVerse}`.trim()
      : input;
    const lowerInput = normalizedInput.toLowerCase();

    return normalizedReferences.filter((reference) =>
      reference.toLowerCase().startsWith(lowerInput),
    );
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
  const chapterMatch = input.match(/\s+(\d+(?::\d*(?:-\d*)?)?)$/);
  const remainder = chapterMatch ? chapterMatch[1] : "";

  // 4. Book matched with no chapter digits yet
  if (!remainder) {
    const chapters = chapterNumbers.map(
      (number_) => `${matchedBook.name} ${number_}`,
    );

    const hasTrailingSpace = /\s$/.test(rawInput);
    return !hasTrailingSpace && matchingBookNames.length > 1
      ? [...matchingBookNames, ...chapters]
      : chapters;
  }

  // 5. Partial chapter digits entered without verses yet
  return /^\d+$/.test(remainder)
    ? chapterNumbers
        .filter((number_) => number_.startsWith(remainder))
        .map((number_) => `${matchedBook.name} ${number_}`)
    : [];
}
