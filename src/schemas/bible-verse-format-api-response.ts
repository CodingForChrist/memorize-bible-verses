import { getNormalizedBookName } from "../data/book-model";

import type { BibleVerse, BibleVerseContentItem } from "./bible-verse-schema";

export function standardizeVerseReference(verseReference: string): string {
  const trimmed = verseReference.trim();

  // Capture the book name and the trailing chapter (plus optional :verse or :verse-range)
  const match = /^(.*?)\s+(\d+(?::\d+(?:-\d+)?)?)$/.exec(trimmed);

  if (!match) {
    throw new Error(`Invalid verse reference format: "${verseReference}"`);
  }

  const [, rawBookName, chapterAndVerse] = match;
  let normalizedBook = getNormalizedBookName(rawBookName);

  if (!normalizedBook) {
    throw new Error(`Failed to find a book for "${rawBookName}"`);
  }

  // Use singular "Psalm" when displaying references (e.g., "Psalms 23" => "Psalm 23")
  if (normalizedBook === "Psalms") {
    normalizedBook = "Psalm";
  }

  return `${normalizedBook} ${chapterAndVerse}`;
}

export function convertBibleVerseContentToText(content: BibleVerse["content"]) {
  let textParts: string[] = [];

  for (const topLevelItem of content) {
    if (topLevelItem.type === "tag" && Array.isArray(topLevelItem.items)) {
      textParts = [
        ...textParts,
        ...getTextFromBibleVerseContentItemsArray(topLevelItem.items),
      ];
    }
  }

  return textParts.join(" ").trim();
}

function getTextFromBibleVerseContentItemsArray(
  items: BibleVerseContentItem[],
): string[] {
  let textArray: string[] = [];
  for (const item of items) {
    if (item.type === "tag" && item.name === "verse") {
      // ignore verse numbers
      continue;
    }

    if (item.type === "tag" && Array.isArray(item.items)) {
      textArray = [
        ...textArray,
        ...getTextFromBibleVerseContentItemsArray(item.items),
      ];
    }

    if (!(item.type === "text" && item.text)) {
      continue;
    }

    const isWhitespaceOnly = item.text.trim() === "";
    const isHeadingText = item.attrs?.verseId === undefined;

    // ignore spaces and heading text not related to a verse
    if (isWhitespaceOnly || isHeadingText) {
      continue;
    }

    textArray.push(item.text.trim());
  }

  return textArray;
}
