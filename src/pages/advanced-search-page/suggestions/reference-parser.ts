import { getNormalizedBookName } from "../../../data/book-model";
import type { Book } from "../../../schemas/book-list-schema";

export type ParsedReference = {
  rawBookPart: string;
  chapter?: string;
  hasVerseColon: boolean;
  verse?: string;
  endVerse?: string;
  hasRangeHyphen: boolean;
};

// Matches leading book name (e.g., "1 John", "III John", "Song of Songs")
// plus optional chapter, ":verse", and "-endVerse"
const REFERENCE_INPUT_REGEX =
  /^((?:[1-3]|i{1,3})?\s*[a-zA-Z\s]+?)(?:\s+(\d+)(?:(:)(\d*)(?:(-)(\d*))?)?)?$/i;

export function parseReferenceInput(rawInput: string) {
  const input = rawInput.trim();
  if (!input) {
    return;
  }

  const match = REFERENCE_INPUT_REGEX.exec(input);
  if (!match) {
    return;
  }

  const [, rawBookPart, chapter, colon, verse, hyphen, endVerse] = match;
  return {
    rawBookPart: rawBookPart.trim(),
    chapter,
    hasVerseColon: Boolean(colon),
    verse: verse || undefined,
    endVerse: endVerse || undefined,
    hasRangeHyphen: Boolean(hyphen),
  };
}

export function findMatchedBook(rawInput: string, books: Book[]) {
  const parsed = parseReferenceInput(rawInput);
  if (!parsed) {
    return;
  }

  const normalizedBookName = getNormalizedBookName(parsed.rawBookPart);
  if (!normalizedBookName) {
    return;
  }

  const targetName = normalizedBookName.toLowerCase();
  return books.find((book) => book.name.toLowerCase() === targetName);
}

export function findMatchedChapterId(rawInput: string, books: Book[]) {
  const parsed = parseReferenceInput(rawInput);
  if (!parsed?.chapter) {
    return;
  }

  const matchedBook = findMatchedBook(rawInput, books);
  const matchedChapter = matchedBook?.chapters?.find(
    (chapter) => String(chapter.number) === parsed.chapter,
  );

  return matchedChapter?.id;
}
