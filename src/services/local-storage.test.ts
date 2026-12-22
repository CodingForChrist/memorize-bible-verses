import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  getAwanaBookFromLocalStorage,
  getBibleTranslationFromLocalStorage,
  setAwanaBookInLocalStorage,
  setBibleTranslationInLocalStorage,
} from "./local-storage";

describe("local-storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  test("round-trips bible translation", () => {
    setBibleTranslationInLocalStorage({ id: "bible-1", abbreviation: "BSB" });
    expect(getBibleTranslationFromLocalStorage()).toEqual({
      id: "bible-1",
      abbreviation: "BSB",
    });
  });

  test("round-trips awana book", () => {
    setAwanaBookInLocalStorage({ awanaBookId: "book-1" });
    expect(getAwanaBookFromLocalStorage()).toEqual({ awanaBookId: "book-1" });
  });

  test("returns undefined when stored value is missing or null JSON", () => {
    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(getAwanaBookFromLocalStorage()).toBeUndefined();

    localStorage.setItem("bibleTranslation", "null");
    localStorage.setItem("awanaBook", "null");

    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(getAwanaBookFromLocalStorage()).toBeUndefined();
  });

  test("returns undefined when stored object is missing required fields", () => {
    localStorage.setItem("bibleTranslation", JSON.stringify({ id: "bible-1" }));
    localStorage.setItem("awanaBook", JSON.stringify({}));

    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(getAwanaBookFromLocalStorage()).toBeUndefined();
  });

  test("logs error and returns undefined for malformed JSON", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    localStorage.setItem("bibleTranslation", "{invalid");

    expect(getBibleTranslationFromLocalStorage()).toBeUndefined();
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  test("logs error when localStorage.setItem throws", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("Quota exceeded");
      });

    try {
      setAwanaBookInLocalStorage({ awanaBookId: "book-1" });
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
