import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearMemorizedVersesFromLocalStorage,
  createSession,
  deleteSession,
  getActiveSession,
  getActiveSessionDisplayName,
  getAwanaBookFromLocalStorage,
  getBibleTranslationFromLocalStorage,
  getFavoriteVersesFromLocalStorage,
  getMemorizedVersesFromLocalStorage,
  getSessions,
  isFavoriteVerse,
  renameSession,
  setActiveSession,
  setAwanaBookInLocalStorage,
  setBibleTranslationInLocalStorage,
  setMemorizedVersesInLocalStorage,
  toggleFavoriteVerse,
} from "./sessions";
import { clearLocalStorageFallback } from "./local-storage";

describe("sessions", () => {
  beforeEach(() => {
    localStorage.clear();
    clearLocalStorageFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    clearLocalStorageFallback();
  });

  test("round-trips bible translation and awana book on the active session", () => {
    setBibleTranslationInLocalStorage({ id: "bible-1", abbreviation: "BSB" });
    setAwanaBookInLocalStorage({ awanaBookId: "book-1" });

    expect(getBibleTranslationFromLocalStorage()).toEqual({
      id: "bible-1",
      abbreviation: "BSB",
    });
    expect(getAwanaBookFromLocalStorage()).toEqual({ awanaBookId: "book-1" });
  });

  test("returns default state when stored value is missing, null JSON, or invalid", () => {
    expect(getSessions()).toHaveLength(1);
    expect(getActiveSessionDisplayName()).toBeUndefined();
    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(getAwanaBookFromLocalStorage()).toBeUndefined();
    expect(getMemorizedVersesFromLocalStorage()).toEqual([]);

    localStorage.setItem("sessions", "null");
    expect(getSessions()).toHaveLength(1);

    localStorage.setItem(
      "sessions",
      JSON.stringify({ activeSessionId: "a", sessions: [] }),
    );
    expect(getSessions()).toHaveLength(1);
  });

  test("filters invalid memorized verse entries and clears only active session", () => {
    localStorage.setItem(
      "sessions",
      '{"activeSessionId":"default","sessions":[{"id":"default","name":"Micah","memorizedVerses":[null,{"reference":"   ","bibleAbbreviation":"NKJV","memorizedAt":"2026-01-01"},{"reference":"Psalm 23:1-6","bibleAbbreviation":"NKJV","memorizedAt":"2026-01-01T00:00:00.000Z"}]}]}',
    );

    expect(getMemorizedVersesFromLocalStorage()).toEqual([
      {
        reference: "Psalm 23:1-6",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    setMemorizedVersesInLocalStorage([
      {
        reference: "John 3:16",
        bibleAbbreviation: "BSB",
        memorizedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
    expect(getMemorizedVersesFromLocalStorage()).toHaveLength(1);

    clearMemorizedVersesFromLocalStorage();
    expect(getMemorizedVersesFromLocalStorage()).toEqual([]);
  });

  test("preserves valid profiles when another profile entry is corrupted", () => {
    localStorage.setItem(
      "sessions",
      JSON.stringify({
        activeSessionId: "corrupt",
        sessions: [
          { id: "corrupt", name: "" },
          {
            id: "micah",
            name: "Micah",
            bibleTranslation: { id: "" },
            awanaBook: "invalid",
            memorizedVerses: [
              {
                reference: "John 3:16",
                bibleAbbreviation: "NKJV",
                memorizedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          },
          {
            id: "delilah",
            name: "Delilah",
            memorizedVerses: "not-an-array",
          },
        ],
      }),
    );

    expect(getSessions()).toEqual([
      {
        id: "micah",
        name: "Micah",
        bibleTranslation: undefined,
        awanaBook: undefined,
        memorizedVerses: [
          {
            reference: "John 3:16",
            bibleAbbreviation: "NKJV",
            memorizedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        favoriteVerses: [],
      },
      {
        id: "delilah",
        name: "Delilah",
        bibleTranslation: undefined,
        awanaBook: undefined,
        memorizedVerses: [],
        favoriteVerses: [],
      },
    ]);
    // Falls back to first valid profile when activeSessionId pointed to the corrupted entry
    expect(getActiveSession().id).toBe("micah");
  });

  test("keeps scores, translation, and awana book isolated per profile", () => {
    const first = getActiveSession();
    expect(renameSession(first.id, "  Micah  ")?.name).toBe("Micah");
    expect(getActiveSessionDisplayName()).toBe("Micah");

    setBibleTranslationInLocalStorage({ id: "nkjv-id", abbreviation: "NKJV" });
    setAwanaBookInLocalStorage({ awanaBookId: "sparks" });
    setMemorizedVersesInLocalStorage([
      {
        reference: "John 3:16",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const delilah = createSession("Delilah")!;
    expect(getActiveSession().id).toBe(delilah.id);
    expect(getActiveSessionDisplayName()).toBe("Delilah");
    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(getAwanaBookFromLocalStorage()).toBeUndefined();
    expect(getMemorizedVersesFromLocalStorage()).toEqual([]);

    setBibleTranslationInLocalStorage({ id: "bsb-id", abbreviation: "BSB" });
    setAwanaBookInLocalStorage({ awanaBookId: "tnt" });
    setMemorizedVersesInLocalStorage([
      {
        reference: "Romans 3:23",
        bibleAbbreviation: "BSB",
        memorizedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);

    const hannah = createSession("Hannah")!;
    expect(getSessions().map((session) => session.name)).toEqual([
      "Micah",
      "Delilah",
      "Hannah",
    ]);

    // Switch back to Micah
    setActiveSession(first.id);
    expect(getBibleTranslationFromLocalStorage()).toEqual({
      id: "nkjv-id",
      abbreviation: "NKJV",
    });
    expect(getAwanaBookFromLocalStorage()).toEqual({ awanaBookId: "sparks" });
    expect(getMemorizedVersesFromLocalStorage()).toHaveLength(1);
    expect(getMemorizedVersesFromLocalStorage()[0].reference).toBe("John 3:16");

    // Clear Micah's points -> Delilah keeps hers
    clearMemorizedVersesFromLocalStorage();
    setActiveSession(delilah.id);
    expect(getMemorizedVersesFromLocalStorage()).toHaveLength(1);
    expect(getMemorizedVersesFromLocalStorage()[0].reference).toBe(
      "Romans 3:23",
    );

    // Delete active profile falls back to first remaining session
    expect(deleteSession(delilah.id)).toBe(true);
    expect(getActiveSession().id).toBe(first.id);
    expect(deleteSession(hannah.id)).toBe(true);
    // Cannot delete the last remaining session
    expect(deleteSession(first.id)).toBe(false);
    expect(getSessions()).toHaveLength(1);
  });

  test("toggles, removes, and isolates favorite verses per profile and filters invalid entries", () => {
    localStorage.setItem(
      "sessions",
      `{"activeSessionId":"default","sessions":[{"id":"default","name":"Micah","favoriteVerses":[null,{"reference":"${" ".repeat(3)}","bibleAbbreviation":"NKJV","favoritedAt":"x"},{"reference":"Romans 8:28","bibleAbbreviation":"NKJV","favoritedAt":"2026-01-01T00:00:00.000Z"}]}]}`,
    );

    expect(getFavoriteVersesFromLocalStorage()).toEqual([
      {
        reference: "Romans 8:28",
        bibleAbbreviation: "NKJV",
        favoritedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(isFavoriteVerse("romans 8:28", "nkjv")).toBe(true);
    expect(isFavoriteVerse("Romans 8:28", "BSB")).toBe(false);

    // Toggle adds a new favorite and removes an existing one
    expect(
      toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "BSB" }),
    ).toBe(true);
    expect(getFavoriteVersesFromLocalStorage()).toHaveLength(2);
    expect(
      toggleFavoriteVerse({
        reference: "romans 8:28",
        bibleAbbreviation: "nkjv",
      }),
    ).toBe(false);
    expect(getFavoriteVersesFromLocalStorage()).toHaveLength(1);

    // Isolated across profiles
    const delilah = createSession("Delilah")!;
    expect(getFavoriteVersesFromLocalStorage()).toEqual([]);
    toggleFavoriteVerse({ reference: "Psalm 23:1", bibleAbbreviation: "NKJV" });
    expect(
      toggleFavoriteVerse({
        reference: "psalm 23:1",
        bibleAbbreviation: "nkjv",
      }),
    ).toBe(false);
    expect(getFavoriteVersesFromLocalStorage()).toEqual([]);

    setActiveSession(getSessions()[0].id);
    expect(getFavoriteVersesFromLocalStorage()[0].reference).toBe("John 3:16");
    setActiveSession(delilah.id);
    expect(getFavoriteVersesFromLocalStorage()).toEqual([]);
  });

  test("ignores short or blank names and unknown session ids", () => {
    const initial = getActiveSession();
    expect(createSession(" ".repeat(3))).toBeUndefined();
    expect(createSession(" A ")).toBeUndefined();
    expect(renameSession(initial.id, "  ")).toBeUndefined();
    expect(renameSession(initial.id, "B")).toBeUndefined();
    expect(renameSession("missing", "Valid")).toBeUndefined();
    expect(setActiveSession("missing")).toBeUndefined();
    expect(deleteSession("missing")).toBe(false);
  });

  test("prevents duplicate names case-insensitively while allowing case changes on the same profile", () => {
    const micah = getActiveSession();
    expect(renameSession(micah.id, "Micah")?.name).toBe("Micah");
    expect(renameSession(micah.id, "micah")?.name).toBe("micah");

    expect(createSession("MICAH")).toBeUndefined();
    const delilah = createSession("Delilah")!;
    expect(renameSession(delilah.id, "  micah  ")).toBeUndefined();
    expect(getSessions().map((session) => session.name)).toEqual([
      "micah",
      "Delilah",
    ]);
  });

  test("continues tracking profiles and scores in memory when localStorage is disabled", () => {
    const getItemSpy = vi
      .spyOn(localStorage, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });

    try {
      const micah = getActiveSession();
      renameSession(micah.id, "Micah");
      setMemorizedVersesInLocalStorage([
        {
          reference: "John 3:16",
          bibleAbbreviation: "NKJV",
          memorizedAt: "2026-01-01T00:00:00.000Z",
        },
      ]);

      const delilah = createSession("Delilah")!;
      expect(getActiveSession().name).toBe("Delilah");
      expect(getMemorizedVersesFromLocalStorage()).toEqual([]);

      setActiveSession(micah.id);
      expect(getActiveSession().name).toBe("Micah");
      expect(getMemorizedVersesFromLocalStorage()).toHaveLength(1);

      setActiveSession(delilah.id);
      expect(getSessions().map((session) => session.name)).toEqual([
        "Micah",
        "Delilah",
      ]);
    } finally {
      getItemSpy.mockRestore();
      setItemSpy.mockRestore();
    }
  });
});
