export const CUSTOM_EVENT = {
  LOG_ENTRY: "log-entry",
  UPDATE_BIBLE_TRANSLATION: "update-bible-translation",
  UPDATE_BIBLE_VERSE: "update-bible-verse",
  UPDATE_RECITED_BIBLE_VERSE: "update-recited-bible-verse",
  UPDATE_SESSION: "update-session",
  NAVIGATE_TO_PAGE: "navigate-to-page",
  LOCAL_STORAGE_STATUS: "local-storage-status",
} as const;

export type CustomEvent = (typeof CUSTOM_EVENT)[keyof typeof CUSTOM_EVENT];

export const PAGE_NAME = {
  INSTRUCTIONS_PAGE: "instructions",
  SEARCH_OPTIONS_PAGE: "search-options",
  VERSE_OF_THE_DAY_PAGE: "verse-of-the-day",
  SHARE_THE_GOSPEL_PAGE: "share-the-gospel",
  PSALM_23_PAGE: "psalm-23",
  VERSES_FOR_AWANA_PAGE: "verses-for-awana",
  ADVANCED_SEARCH_PAGE: "advanced-search",
  FAVORITE_VERSES_PAGE: "favorite-verses",
  SPEAK_VERSE_FROM_MEMORY_PAGE: "speak-verse-from-memory",
  SCORE_PAGE: "score",
} as const;

export type PageName = (typeof PAGE_NAME)[keyof typeof PAGE_NAME];
