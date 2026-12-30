import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./favorite-verse-button";
import type { FavoriteVerseButton } from "./favorite-verse-button";
import { isFavoriteVerse } from "../services/sessions";

describe("<favorite-verse-button>", () => {
  let element: FavoriteVerseButton;

  beforeEach(() => {
    localStorage.clear();
    element = document.createElement(
      "favorite-verse-button",
    ) as FavoriteVerseButton;
    element.verseReference = "John 3:16";
    element.bibleAbbreviation = "NKJV";
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    localStorage.clear();
  });

  test("toggles favorite state, persists to storage, and dispatches favorite-change", async () => {
    await element.updateComplete;

    const handler = vi.fn();
    element.addEventListener("favorite-change", handler);

    const button = element.shadowRoot!.querySelector("button")!;
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("aria-label")).toBe(
      "Save John 3:16 (NKJV) to favorites",
    );
    expect(button.classList.contains("favorited")).toBe(false);

    button.click();
    await element.updateComplete;

    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-label")).toBe(
      "Remove John 3:16 (NKJV) from favorites",
    );
    expect(button.classList.contains("favorited")).toBe(true);
    expect(isFavoriteVerse("John 3:16", "NKJV")).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect((handler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      isFavorite: true,
      reference: "John 3:16",
      bibleAbbreviation: "NKJV",
    });

    button.click();
    await element.updateComplete;

    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(isFavoriteVerse("John 3:16", "NKJV")).toBe(false);
  });

  test("syncs pressed state when verse attributes change", async () => {
    await element.updateComplete;
    element.shadowRoot!.querySelector("button")!.click();
    await element.updateComplete;
    expect(element.isFavorite).toBe(true);

    element.verseReference = "Romans 3:23";
    await element.updateComplete;
    expect(element.isFavorite).toBe(false);
    expect(
      element.shadowRoot!.querySelector("button")!.getAttribute("aria-pressed"),
    ).toBe("false");
  });
});
