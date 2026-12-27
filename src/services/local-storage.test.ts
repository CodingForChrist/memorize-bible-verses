import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearLocalStorageFallback,
  getLocalStorageItem,
  logLocalStorageSupport,
  setLocalStorageItem,
} from "./local-storage";
import { logger } from "./logger";

describe("local-storage", () => {
  beforeEach(() => {
    localStorage.clear();
    clearLocalStorageFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    clearLocalStorageFallback();
  });

  test("round-trips JSON values", () => {
    setLocalStorageItem("testKey", { name: "Micah", points: 3 });
    expect(getLocalStorageItem("testKey")).toEqual({
      name: "Micah",
      points: 3,
    });
  });

  test("returns undefined when key is missing or JSON is malformed", () => {
    expect(getLocalStorageItem("missingKey")).toBeUndefined();

    localStorage.setItem("badKey", "{invalid");
    expect(getLocalStorageItem("badKey")).toBeUndefined();
  });

  test("falls back to in-memory storage when localStorage throws", () => {
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("Quota exceeded");
      });
    const getItemSpy = vi
      .spyOn(localStorage, "getItem")
      .mockImplementation(() => {
        throw new Error("Storage disabled");
      });

    try {
      setLocalStorageItem("sessions", { activeSessionId: "a", sessions: [] });
      expect(getLocalStorageItem("sessions")).toEqual({
        activeSessionId: "a",
        sessions: [],
      });
      expect(getItemSpy).toHaveBeenCalledWith("sessions");
    } finally {
      setItemSpy.mockRestore();
      getItemSpy.mockRestore();
    }
  });

  test("uses in-memory fallback when setItem throws and getItem returns nothing", () => {
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new Error("Quota exceeded");
      });

    try {
      setLocalStorageItem("sessions", { version: 2 });
      expect(getLocalStorageItem("sessions")).toEqual({ version: 2 });
    } finally {
      setItemSpy.mockRestore();
    }

    setLocalStorageItem("sessions", { version: 3 });
    expect(getLocalStorageItem("sessions")).toEqual({ version: 3 });
    expect(JSON.parse(localStorage.getItem("sessions")!)).toEqual({
      version: 3,
    });
  });

  test("logs whether local storage is supported", () => {
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

    expect(logLocalStorageSupport()).toBe(true);
    expect(infoSpy).toHaveBeenCalledWith({
      message: "Local storage is supported",
    });
    expect(warnSpy).not.toHaveBeenCalled();

    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });

    try {
      expect(logLocalStorageSupport()).toBe(false);
      expect(warnSpy).toHaveBeenCalledWith({
        message: "Local storage is not supported; using in-memory fallback",
        payload: { errorMessage: "Storage disabled" },
      });
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
