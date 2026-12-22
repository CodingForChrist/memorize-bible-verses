import {
  findMatchedBook,
  findMatchedChapterId,
  parseReferenceInput,
} from "./reference-parser";
import type { Book } from "../../../schemas/book-list-schema";
import type { ChapterVerse } from "../../../schemas/chapter-verse-list-schema";

export function isMatchingChapterVerses(
  input: string,
  books: Book[],
  chapterVerses: ChapterVerse[],
) {
  if (chapterVerses.length === 0) {
    return false;
  }

  const matchedChapterId = findMatchedChapterId(input, books);
  if (!matchedChapterId) {
    return false;
  }

  // ChapterVerse.id follows the API.Bible format "{bookId}.{chapter}.{verse}" (e.g., "GEN.1.1")
  const firstVerseId = chapterVerses[0]?.id ?? "";
  return firstVerseId.startsWith(`${matchedChapterId}.`);
}

export function buildChapterVerseSuggestions({
  input,
  books,
  chapterVerses,
  rangeOffsets,
}: {
  input: string;
  books: Book[];
  chapterVerses: ChapterVerse[];
  rangeOffsets: readonly number[];
}) {
  const bookName = findMatchedBook(input, books)?.name;
  const parsed = parseReferenceInput(input);
  const normalizedReferences = normalizeChapterReferences(
    chapterVerses,
    bookName,
  );

  // 1. Trailing hyphen or partial range entered (e.g., "John 1:1-" or "John 1:1-1")
  if (bookName && parsed?.chapter && parsed.verse && parsed.hasRangeHyphen) {
    return buildRangeCompletionSuggestions({
      bookName,
      chapter: parsed.chapter,
      startVerse: Number(parsed.verse),
      endVersePrefix: parsed.endVerse ?? "",
      verseNumbers: parseVerseNumbers(chapterVerses),
    });
  }

  // 2. Book + chapter + single verse entered (e.g., "John 1:1")
  if (bookName && parsed?.chapter && parsed.verse && !parsed.hasRangeHyphen) {
    const expanded = buildExpandedVerseSuggestions({
      bookName,
      chapter: parsed.chapter,
      verse: Number(parsed.verse),
      chapterVerses,
      normalizedReferences,
      rangeOffsets,
    });

    if (expanded.length > 0) {
      return expanded;
    }
  }

  // 3. Chapter entered with optional colon (e.g., "John 1" or "John 1:")
  const chapterAndColon = parsed?.chapter
    ? `${parsed.chapter}${parsed.hasVerseColon ? ":" : ""}${parsed.verse ?? ""}`
    : "";
  const normalizedInput = bookName
    ? `${bookName} ${chapterAndColon}`.trim()
    : input;
  const lowerInput = normalizedInput.toLowerCase();

  return normalizedReferences.filter((reference) =>
    reference.toLowerCase().startsWith(lowerInput),
  );
}

function normalizeChapterReferences(
  chapterVerses: ChapterVerse[],
  bookName: string | undefined,
) {
  return chapterVerses.map((verse) => {
    const chapterAndVerse = verse.reference.match(/\d+:\d+.*$/)?.[0];
    return bookName && chapterAndVerse
      ? `${bookName} ${chapterAndVerse}`
      : verse.reference;
  });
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

function buildExpandedVerseSuggestions({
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
  rangeOffsets: readonly number[];
}) {
  const verseNumbers = parseVerseNumbers(chapterVerses);
  const maxVerse = verseNumbers.at(-1) ?? verse;
  const addUnique = createUniqueCollector();

  // 1. Exact verse first (if present in chapterVerses)
  const exactReference = `${bookName} ${chapter}:${verse}`;
  if (normalizedReferences.includes(exactReference)) {
    addUnique.add(exactReference);
  }

  // 2. Preset ranges starting at the entered verse (e.g., John 1:1-2, John 1:1-3)
  for (const offset of rangeOffsets) {
    const endVerse = verse + offset;
    if (endVerse > verse && endVerse <= maxVerse) {
      addUnique.add(`${bookName} ${chapter}:${verse}-${endVerse}`);
    }
  }

  // 3. Other verses in the same chapter starting with the typed verse digits (e.g., John 1:10-19)
  const versePrefix = String(verse);
  for (const candidate of normalizedReferences) {
    const match = /:(\d+)$/.exec(candidate);
    if (match?.[1].startsWith(versePrefix)) {
      addUnique.add(candidate);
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
      addUnique.add(`${bookName} ${chapter}:${start}-${next}`);
    }
  }

  return addUnique.items;
}

function createUniqueCollector() {
  const items: string[] = [];
  const seen = new Set<string>();

  return {
    items,
    add(value: string) {
      if (seen.has(value)) {
        return;
      }

      seen.add(value);
      items.push(value);
    },
  };
}
