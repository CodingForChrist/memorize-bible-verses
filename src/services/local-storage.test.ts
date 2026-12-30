import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearLocalStorageFallback,
  getLocalStorageItem,
  isLocalStorageAvailable,
  isLocalStorageSupported,
  logLocalStorageSupport,
  readFromLocalStorage,
  readFromMemory,
  setLocalStorageItem,
  writeToLocalStorage,
  writeToMemory,
} from "./local-storage";
import { CUSTOM_EVENT } from "../constants";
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

  test("round-trips JSON values with dedicated localStorage and memory helpers", () => {
    writeToLocalStorage("lsKey", { name: "Micah", points: 3 });
    expect(readFromLocalStorage("lsKey")).toEqual({ name: "Micah", points: 3 });

    writeToMemory("memKey", { name: "Delilah", points: 1 });
    expect(readFromMemory("memKey")).toEqual({ name: "Delilah", points: 1 });

    setLocalStorageItem("testKey", { name: "Hannah", points: 2 });
    expect(getLocalStorageItem("testKey")).toEqual({
      name: "Hannah",
      points: 2,
    });
  });

  test("readFromLocalStorage and writeToLocalStorage throw when localStorage fails", () => {
    const getItemSpy = vi
      .spyOn(localStorage, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });

    try {
      expect(() => readFromLocalStorage("sessions")).toThrow(
        "Storage disabled",
      );
      expect(() => writeToLocalStorage("sessions", { ok: true })).toThrow(
        "Quota exceeded",
      );
    } finally {
      getItemSpy.mockRestore();
      setItemSpy.mockRestore();
    }
  });

  test("returns undefined when key is missing or JSON is malformed", () => {
    expect(getLocalStorageItem("missingKey")).toBeUndefined();

    localStorage.setItem("badKey", "{invalid");
    expect(getLocalStorageItem("badKey")).toBeUndefined();
  });

  test("remembers when localStorage is unsupported and routes reads/writes to memory", () => {
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });
    const getItemSpy = vi
      .spyOn(localStorage, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });

    try {
      expect(isLocalStorageSupported()).toBe(false);
      setLocalStorageItem("sessions", { activeSessionId: "a", sessions: [] });
      expect(getLocalStorageItem("sessions")).toEqual({
        activeSessionId: "a",
        sessions: [],
      });

      // Only the initial support probe touched localStorage
      expect(setItemSpy).toHaveBeenCalledTimes(1);
      expect(getItemSpy).not.toHaveBeenCalled();
    } finally {
      setItemSpy.mockRestore();
      getItemSpy.mockRestore();
    }
  });

  test("returns newer in-memory value instead of stale localStorage when storage is full", () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const statusEvents: boolean[] = [];
    const handleStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ isAvailable: boolean }>).detail;
      statusEvents.push(detail.isAvailable);
    };
    addEventListener(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, handleStatus);

    setLocalStorageItem("sessions", { version: 1 });
    expect(getLocalStorageItem("sessions")).toEqual({ version: 1 });
    expect(isLocalStorageAvailable()).toBe(true);

    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      });

    try {
      setLocalStorageItem("sessions", { version: 2 });
      setLocalStorageItem("sessions", { version: 3 });
      // Must return the newer in-memory value, not the stale version 1 in localStorage
      expect(getLocalStorageItem("sessions")).toEqual({ version: 3 });
      expect(isLocalStorageAvailable()).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith({
        message: "Failed to write to local storage; using in-memory fallback",
        payload: {
          key: "sessions",
          errorMessage: "Quota exceeded",
        },
      });
      expect(statusEvents).toEqual([false]);
    } finally {
      setItemSpy.mockRestore();
    }

    // Recovers and persists once space is available again
    setLocalStorageItem("sessions", { version: 4 });
    expect(getLocalStorageItem("sessions")).toEqual({ version: 4 });
    expect(JSON.parse(localStorage.getItem("sessions")!)).toEqual({
      version: 4,
    });
    expect(isLocalStorageAvailable()).toBe(true);
    expect(statusEvents).toEqual([false, true]);

    removeEventListener(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, handleStatus);
  });

  test("ignores non-serializable values without marking localStorage unavailable", () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const statusEvents: boolean[] = [];
    const handleStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ isAvailable: boolean }>).detail;
      statusEvents.push(detail.isAvailable);
    };
    addEventListener(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, handleStatus);

    try {
      const circular: Record<string, unknown> = {};
      circular.self = circular;
      setLocalStorageItem("bad", circular);

      expect(isLocalStorageAvailable()).toBe(true);
      expect(warnSpy).not.toHaveBeenCalled();
      expect(statusEvents).toEqual([]);
    } finally {
      removeEventListener(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, handleStatus);
    }
  });

  test("logs cached localStorage support status", () => {
    const infoSpy = vi.spyOn(logger, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

    expect(logLocalStorageSupport()).toBe(true);
    expect(infoSpy).toHaveBeenCalledWith({
      message: "Local storage is supported",
    });
    expect(warnSpy).not.toHaveBeenCalled();

    clearLocalStorageFallback();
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
