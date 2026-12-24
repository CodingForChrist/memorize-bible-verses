import { VerseReferenceSchema } from "../schemas/verse-reference-schema";
import {
  getMemorizedVersesFromLocalStorage,
  setMemorizedVersesInLocalStorage,
  type MemorizedVerse,
} from "./local-storage";

export function getIndividualVerseKeys(reference: string): string[] {
  const parsed = VerseReferenceSchema.safeParse(reference);
  if (!parsed.success) {
    return [reference.trim().toLowerCase()];
  }

  const { fullBookName, chapter, verseNumberStart, verseNumberEnd } =
    parsed.data;
  const bookKey = fullBookName.toLowerCase();
  const keys: string[] = [];
  for (
    let verseNumber = verseNumberStart;
    verseNumber <= verseNumberEnd;
    verseNumber++
  ) {
    keys.push(`${bookKey} ${chapter}:${verseNumber}`);
  }
  return keys;
}

export function getVerseCountForReference(reference: string) {
  return getIndividualVerseKeys(reference).length;
}

export function getTotalMemorizedPoints(
  verses: MemorizedVerse[] = getMemorizedVersesFromLocalStorage(),
) {
  const uniqueVerseKeys = new Set<string>();
  for (const entry of verses) {
    for (const key of getIndividualVerseKeys(entry.reference)) {
      uniqueVerseKeys.add(key);
    }
  }
  return uniqueVerseKeys.size;
}

export function saveMemorizedVerse({
  reference,
  bibleAbbreviation,
}: {
  reference: string;
  bibleAbbreviation: string;
}) {
  const trimmedReference = reference.trim();
  const existingVerses = getMemorizedVersesFromLocalStorage();
  const existingVerseKeys = new Set<string>();
  for (const entry of existingVerses) {
    for (const key of getIndividualVerseKeys(entry.reference)) {
      existingVerseKeys.add(key);
    }
  }

  const newVerseKeys = getIndividualVerseKeys(trimmedReference).filter(
    (key) => !existingVerseKeys.has(key),
  );
  if (newVerseKeys.length === 0) {
    return {
      verses: existingVerses,
      totalPoints: existingVerseKeys.size,
      pointsEarned: 0,
      isNew: false,
    };
  }

  const updatedVerses: MemorizedVerse[] = [
    ...existingVerses,
    {
      reference: trimmedReference,
      bibleAbbreviation,
      memorizedAt: new Date().toISOString(),
    },
  ];
  setMemorizedVersesInLocalStorage(updatedVerses);
  return {
    verses: updatedVerses,
    totalPoints: existingVerseKeys.size + newVerseKeys.length,
    pointsEarned: newVerseKeys.length,
    isNew: true,
  };
}
