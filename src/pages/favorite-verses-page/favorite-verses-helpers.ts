import { getIndividualVerseKeys } from "../../services/memorized-verses-points";
import type { FavoriteVerse, MemorizedVerse } from "../../services/sessions";

export type FavoriteStatusFilter = "all" | "to-practice" | "memorized";

const FAVORITE_STATUS_FILTERS = new Set<string>([
  "all",
  "to-practice",
  "memorized",
]);

const SAME_YEAR_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

const OTHER_YEAR_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function isFavoriteStatusFilter(
  value: string,
): value is FavoriteStatusFilter {
  return FAVORITE_STATUS_FILTERS.has(value);
}

export type FavoriteFilterOptions = {
  searchQuery: string;
  translationFilter: string;
  statusFilter: FavoriteStatusFilter;
  memorizedVerseKeys: Set<string>;
};

function getTranslationScopedVerseKey(
  bibleAbbreviation: string,
  verseKey: string,
) {
  return `${bibleAbbreviation.trim().toUpperCase()}::${verseKey}`;
}

export function getTranslationScopedMemorizedKeySet(
  memorizedVerses: MemorizedVerse[],
) {
  const keys = new Set<string>();
  for (const entry of memorizedVerses) {
    for (const verseKey of getIndividualVerseKeys(entry.reference)) {
      keys.add(getTranslationScopedVerseKey(entry.bibleAbbreviation, verseKey));
    }
  }
  return keys;
}

export function isFavoriteMemorized(
  verse: FavoriteVerse,
  memorizedVerseKeys: Set<string>,
) {
  const verseKeys = getIndividualVerseKeys(verse.reference);
  return (
    verseKeys.length > 0 &&
    verseKeys.every((verseKey) =>
      memorizedVerseKeys.has(
        getTranslationScopedVerseKey(verse.bibleAbbreviation, verseKey),
      ),
    )
  );
}

export function getUniqueTranslations(favorites: FavoriteVerse[]) {
  const unique = new Set<string>();
  for (const verse of favorites) {
    const abbreviation = verse.bibleAbbreviation.trim().toUpperCase();
    if (abbreviation) {
      unique.add(abbreviation);
    }
  }
  return [...unique].sort((a, b) => a.localeCompare(b));
}

function getParsedTimestamp(isoString: string) {
  const parsed = Date.parse(isoString);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function sortFavoritesNewestFirst(favorites: FavoriteVerse[]) {
  const indexed = favorites.map((verse, storageIndex) => ({
    verse,
    storageIndex,
  }));

  indexed.sort((a, b) => {
    const timeA = getParsedTimestamp(a.verse.favoritedAt);
    const timeB = getParsedTimestamp(b.verse.favoritedAt);
    // Deterministic tie-breaker when favorites share the same millisecond timestamp
    return timeA === timeB ? b.storageIndex - a.storageIndex : timeB - timeA;
  });

  return indexed.map((entry) => entry.verse);
}

function matchesSearchQuery(verse: FavoriteVerse, normalizedQuery: string) {
  if (!normalizedQuery) {
    return true;
  }

  const haystack =
    `${verse.reference} ${verse.bibleAbbreviation}`.toLowerCase();
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  return terms.every((term) => haystack.includes(term));
}

function matchesStatusFilter(
  verse: FavoriteVerse,
  statusFilter: FavoriteStatusFilter,
  memorizedVerseKeys: Set<string>,
) {
  if (statusFilter === "all") {
    return true;
  }

  const memorized = isFavoriteMemorized(verse, memorizedVerseKeys);
  return statusFilter === "memorized" ? memorized : !memorized;
}

export function filterFavorites(
  favorites: FavoriteVerse[],
  options: FavoriteFilterOptions,
) {
  const normalizedQuery = options.searchQuery.trim().toLowerCase();
  const normalizedTranslation = options.translationFilter.trim().toUpperCase();

  return favorites.filter((verse) => {
    const doesMatchTranslation =
      !normalizedTranslation ||
      verse.bibleAbbreviation.trim().toUpperCase() === normalizedTranslation;

    return (
      doesMatchTranslation &&
      matchesSearchQuery(verse, normalizedQuery) &&
      matchesStatusFilter(
        verse,
        options.statusFilter,
        options.memorizedVerseKeys,
      )
    );
  });
}

export function formatSavedDate(isoString: string, now = new Date()) {
  const timestamp = Date.parse(isoString);
  if (Number.isNaN(timestamp)) {
    return "";
  }

  const date = new Date(timestamp);
  const formatter =
    date.getFullYear() === now.getFullYear()
      ? SAME_YEAR_DATE_FORMATTER
      : OTHER_YEAR_DATE_FORMATTER;

  return formatter.format(date);
}
