import { z } from "zod";

const bibleTranslationLocalStorageKey = "bibleTranslation";
const awanaBookLocalStorageKey = "awanaBook";
const memorizedVersesLocalStorageKey = "memorizedVerses";

const BibleTranslationStorageSchema = z.object({
  id: z.string().min(1),
  abbreviation: z.string().min(1),
});

const AwanaBookStorageSchema = z.object({
  awanaBookId: z.string().min(1),
});

const MemorizedVerseSchema = z.object({
  reference: z.string().trim().min(1),
  bibleAbbreviation: z.string().min(1),
  memorizedAt: z.string().min(1),
});

type BibleTranslationForLocalStorage = z.infer<
  typeof BibleTranslationStorageSchema
>;
type AwanaBookForLocalStorage = z.infer<typeof AwanaBookStorageSchema>;
export type MemorizedVerse = z.infer<typeof MemorizedVerseSchema>;

function getItem(key: string): unknown {
  try {
    const data = localStorage.getItem(key);
    if (!data) {
      return;
    }
    return JSON.parse(data);
  } catch (error) {
    console.error(`Failed to read "${key}" from local storage`, error);
  }
}

function setItem(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Failed to write "${key}" to local storage`, error);
  }
}

export function getBibleTranslationFromLocalStorage() {
  const result = BibleTranslationStorageSchema.safeParse(
    getItem(bibleTranslationLocalStorageKey),
  );
  return result.success ? result.data : undefined;
}

export function setBibleTranslationInLocalStorage({
  id,
  abbreviation,
}: BibleTranslationForLocalStorage) {
  setItem(bibleTranslationLocalStorageKey, { id, abbreviation });
}

export function getAwanaBookFromLocalStorage() {
  const result = AwanaBookStorageSchema.safeParse(
    getItem(awanaBookLocalStorageKey),
  );
  return result.success ? result.data : undefined;
}

export function setAwanaBookInLocalStorage({
  awanaBookId,
}: AwanaBookForLocalStorage) {
  setItem(awanaBookLocalStorageKey, { awanaBookId });
}

export function getMemorizedVersesFromLocalStorage(): MemorizedVerse[] {
  const data = getItem(memorizedVersesLocalStorageKey);
  if (!Array.isArray(data)) {
    return [];
  }

  return data.flatMap((entry) => {
    const result = MemorizedVerseSchema.safeParse(entry);
    return result.success ? [result.data] : [];
  });
}

export function setMemorizedVersesInLocalStorage(verses: MemorizedVerse[]) {
  setItem(memorizedVersesLocalStorageKey, verses);
}

export function clearMemorizedVersesFromLocalStorage() {
  try {
    localStorage.removeItem(memorizedVersesLocalStorageKey);
  } catch (error) {
    console.error(
      `Failed to remove "${memorizedVersesLocalStorageKey}" from local storage`,
      error,
    );
  }
}
