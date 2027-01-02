import { describe, expect, test } from "vitest";
import {
  getFavoriteVerseKey,
  type FavoriteVerse,
} from "../../services/sessions";
import {
  filterFavorites,
  formatSavedDate,
  getTranslationScopedMemorizedKeySet,
  getUniqueTranslations,
  isFavoriteMemorized,
  sortFavoritesNewestFirst,
} from "./favorite-verses-helpers";

function makeFavorite(
  reference: string,
  bibleAbbreviation: string,
  favoritedAt: string,
): FavoriteVerse {
  return { reference, bibleAbbreviation, favoritedAt };
}

describe("favorite-verses-helpers", () => {
  test("getFavoriteVerseKey normalizes translation case and reference casing/whitespace", () => {
    expect(
      getFavoriteVerseKey(
        makeFavorite("  John 3:16 ", " nkjv ", "2027-01-01T00:00:00.000Z"),
      ),
    ).toBe("NKJV::john 3:16");
  });

  test("matches memorized favorites strictly within the same translation", () => {
    const memorizedKeys = getTranslationScopedMemorizedKeySet([
      {
        reference: "John 3:16-17",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2027-01-01T00:00:00.000Z",
      },
      {
        reference: "Romans 8:28",
        bibleAbbreviation: "ESV",
        memorizedAt: "2027-01-01T00:00:00.000Z",
      },
    ]);

    expect(
      isFavoriteMemorized(
        makeFavorite("John 3:16", "NKJV", "2027-01-01T00:00:00.000Z"),
        memorizedKeys,
      ),
    ).toBe(true);
    expect(
      isFavoriteMemorized(
        makeFavorite("John 3:16", "ESV", "2027-01-01T00:00:00.000Z"),
        memorizedKeys,
      ),
    ).toBe(false);
    expect(
      isFavoriteMemorized(
        makeFavorite("John 3:16-18", "NKJV", "2027-01-01T00:00:00.000Z"),
        memorizedKeys,
      ),
    ).toBe(false);
    expect(
      isFavoriteMemorized(
        makeFavorite("Romans 8:28", "BSB", "2027-01-01T00:00:00.000Z"),
        memorizedKeys,
      ),
    ).toBe(false);
  });

  test("sorts by newest favorited date with deterministic tie-breaking", () => {
    const favorites = [
      makeFavorite("John 3:16", "NKJV", "2027-01-01T00:00:00.000Z"),
      makeFavorite("Revelation 4:11", "NKJV", "2027-01-05T00:00:00.000Z"),
      makeFavorite("Acts 1:8", "BSB", "2027-01-03T00:00:00.000Z"),
      makeFavorite("Genesis 1:1", "NKJV", "2027-01-03T00:00:00.000Z"),
    ];

    const sorted = sortFavoritesNewestFirst(favorites);

    expect(sorted.map((verse) => verse.reference)).toEqual([
      "Revelation 4:11",
      "Genesis 1:1",
      "Acts 1:8",
      "John 3:16",
    ]);
  });

  test("filters by search query, translation, and translation-specific memorization status", () => {
    const favorites = [
      makeFavorite("Romans 8:28", "BSB", "2027-01-03T00:00:00.000Z"),
      makeFavorite("John 3:16", "NKJV", "2027-01-02T00:00:00.000Z"),
      makeFavorite("John 3:16", "BSB", "2027-01-01T00:00:00.000Z"),
    ];
    const memorizedKeys = getTranslationScopedMemorizedKeySet([
      {
        reference: "John 3:16",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2027-01-02T00:00:00.000Z",
      },
    ]);

    expect(getUniqueTranslations(favorites)).toEqual(["BSB", "NKJV"]);

    expect(
      filterFavorites(favorites, {
        searchQuery: "john bsb",
        translationFilter: "",
        statusFilter: "all",
        memorizedVerseKeys: memorizedKeys,
      }),
    ).toEqual([favorites[2]]);

    expect(
      filterFavorites(favorites, {
        searchQuery: "",
        translationFilter: "BSB",
        statusFilter: "to-practice",
        memorizedVerseKeys: memorizedKeys,
      }).map((verse) => verse.reference),
    ).toEqual(["Romans 8:28", "John 3:16"]);

    expect(
      filterFavorites(favorites, {
        searchQuery: "",
        translationFilter: "",
        statusFilter: "memorized",
        memorizedVerseKeys: memorizedKeys,
      }).map((verse) => `${verse.reference} (${verse.bibleAbbreviation})`),
    ).toEqual(["John 3:16 (NKJV)"]);
  });

  test("formats saved date concisely and omits invalid timestamps", () => {
    const now = new Date("2027-06-15T12:00:00.000Z");
    expect(formatSavedDate("2027-01-02T12:00:00.000Z", now)).toContain("Jan");
    expect(formatSavedDate("2026-01-02T12:00:00.000Z", now)).toContain("2026");
    expect(formatSavedDate("not-a-date", now)).toBe("");
  });
});
