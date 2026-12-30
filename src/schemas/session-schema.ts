import { z } from "zod";

export const BibleTranslationStorageSchema = z.object({
  id: z.string().min(1),
  abbreviation: z.string().min(1),
});

export const AwanaBookStorageSchema = z.object({
  awanaBookId: z.string().min(1),
});

export const MemorizedVerseSchema = z.object({
  reference: z.string().trim().min(1),
  bibleAbbreviation: z.string().min(1),
  memorizedAt: z.string().min(1),
});

export const FavoriteVerseSchema = z.object({
  reference: z.string().trim().min(1),
  bibleAbbreviation: z.string().min(1),
  favoritedAt: z.string().min(1),
});

export const ProfileNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters long.");

export const SessionProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  bibleTranslation: z.unknown().optional(),
  awanaBook: z.unknown().optional(),
  memorizedVerses: z.unknown().optional(),
  favoriteVerses: z.unknown().optional(),
});

export const SessionsStorageSchema = z.object({
  activeSessionId: z.unknown().optional(),
  sessions: z.array(z.unknown()),
});

export type BibleTranslationForLocalStorage = z.infer<
  typeof BibleTranslationStorageSchema
>;
export type AwanaBookForLocalStorage = z.infer<typeof AwanaBookStorageSchema>;
export type MemorizedVerse = z.infer<typeof MemorizedVerseSchema>;
export type FavoriteVerse = z.infer<typeof FavoriteVerseSchema>;
export type SessionProfile = {
  id: string;
  name: string;
  bibleTranslation?: BibleTranslationForLocalStorage;
  awanaBook?: AwanaBookForLocalStorage;
  memorizedVerses: MemorizedVerse[];
  favoriteVerses: FavoriteVerse[];
};
