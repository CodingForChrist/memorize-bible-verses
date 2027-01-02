import { afterEach, describe, expect, test, vi } from "vitest";
import "./favorite-verses-picker";
import type { FavoriteVersesPicker } from "./favorite-verses-picker";
import { getTranslationScopedMemorizedKeySet } from "../favorite-verses-helpers";
import type { FavoriteVerse } from "../../../services/sessions";

function makeFavorites(count: number): FavoriteVerse[] {
  const favorites: FavoriteVerse[] = [];
  for (let index = count; index >= 1; index -= 1) {
    favorites.push({
      reference: index === count ? "Genesis 1:1" : `Psalm 119:${index}`,
      bibleAbbreviation: index % 2 === 0 ? "NKJV" : "BSB",
      favoritedAt: new Date(2027, 0, index).toISOString(),
    });
  }
  return favorites;
}

describe("<favorite-verses-picker>", () => {
  let element: FavoriteVersesPicker;

  afterEach(() => {
    element?.remove();
    vi.restoreAllMocks();
  });

  async function mountPicker({
    favorites,
    memorizedVerseKeys = new Set<string>(),
    selectedVerse,
  }: {
    favorites: FavoriteVerse[];
    memorizedVerseKeys?: Set<string>;
    selectedVerse?: FavoriteVerse;
  }) {
    element = document.createElement(
      "favorite-verses-picker",
    ) as FavoriteVersesPicker;
    element.favorites = favorites;
    element.memorizedVerseKeys = memorizedVerseKeys;
    element.selectedVerse = selectedVerse;
    document.body.append(element);
    await element.updateComplete;
    return element;
  }

  function getRowButtons() {
    return [
      ...element.shadowRoot!.querySelectorAll<HTMLButtonElement>(
        "button.verse-select-button",
      ),
    ];
  }

  test("renders compact list without search controls for small lists", async () => {
    await mountPicker({ favorites: makeFavorites(2) });

    expect(
      element.shadowRoot!.querySelector(".picker-heading")?.textContent?.trim(),
    ).toBe("Saved verses");
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("2 saved");
    expect(element.shadowRoot!.querySelector("#favorite-search")).toBeNull();
    expect(element.shadowRoot!.querySelector("#favorite-sort")).toBeNull();
    expect(
      element.shadowRoot!.querySelector("button.remove-button"),
    ).toBeNull();
    expect(getRowButtons()).toHaveLength(2);
  });

  test("reveals search, filters, memorized badges, and collapse bar for large lists", async () => {
    const favorites = makeFavorites(29);
    const memorizedVerseKeys = getTranslationScopedMemorizedKeySet([
      {
        reference: "Genesis 1:1",
        bibleAbbreviation: "BSB",
        memorizedAt: "2027-01-01T00:00:00.000Z",
      },
    ]);

    await mountPicker({ favorites, memorizedVerseKeys });

    const searchInput = element.shadowRoot!.querySelector(
      "#favorite-search",
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();
    expect(element.shadowRoot!.querySelector("#favorite-sort")).toBeNull();
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("29 saved");
    expect(getRowButtons()).toHaveLength(29);
    expect(
      element.shadowRoot!.querySelector(".memorized-badge"),
    ).not.toBeNull();
    expect(element.shadowRoot!.querySelector(".show-more-row")).toBeNull();

    // Filtering updates count pill and Clear search restores focus
    searchInput.value = "Genesis";
    searchInput.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("1 of 29 saved");
    expect(getRowButtons()).toHaveLength(1);

    const clearSearchButton = element.shadowRoot!.querySelector(
      "button.clear-search",
    ) as HTMLButtonElement;
    clearSearchButton.click();
    await element.updateComplete;
    expect(searchInput.value).toBe("");
    expect(element.shadowRoot!.activeElement).toBe(searchInput);

    // Empty filter state supports Clear filters reset
    searchInput.value = "nonexistent verse";
    searchInput.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".empty-filter-state")?.textContent,
    ).toContain("No saved verses match your filters.");

    (
      element.shadowRoot!.querySelector(
        ".empty-filter-state button",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("29 saved");

    // Selecting dispatches select-favorite and collapses into the selected bar
    const selectHandler = vi.fn();
    element.addEventListener("select-favorite", selectHandler);
    getRowButtons()[0].click();
    await element.updateComplete;

    expect(selectHandler).toHaveBeenCalledTimes(1);
    expect((selectHandler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      verse: favorites[0],
    });
    element.selectedVerse = favorites[0];
    await element.updateComplete;

    expect(element.shadowRoot!.querySelector(".selected-bar")).not.toBeNull();
    expect(
      element.shadowRoot!.querySelector(".selected-reference")?.textContent,
    ).toBe("Genesis 1:1");

    // Clicking Change verse re-expands and moves focus to Hide list
    (
      element.shadowRoot!.querySelector(
        ".selected-bar button",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector(".selected-bar")).toBeNull();
    expect(getRowButtons().length).toBeGreaterThan(0);
    expect(element.shadowRoot!.activeElement?.textContent?.trim()).toBe(
      "Hide list",
    );
    expect(
      element.shadowRoot!.querySelector("button.remove-button"),
    ).toBeNull();
  });

  test("filters by translation and status and clears hidden filters when data shrinks", async () => {
    const favorites = makeFavorites(12);
    const memorizedVerseKeys = getTranslationScopedMemorizedKeySet([
      {
        reference: "Genesis 1:1",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2027-01-01T00:00:00.000Z",
      },
    ]);

    await mountPicker({
      favorites,
      memorizedVerseKeys,
      selectedVerse: favorites[0],
    });

    // Starts collapsed when mounted with a selected verse and >6 favorites
    expect(element.shadowRoot!.querySelector(".selected-bar")).not.toBeNull();
    (
      element.shadowRoot!.querySelector(
        ".selected-bar button",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;

    const statusSelect = element.shadowRoot!.querySelector(
      "#favorite-status-filter",
    ) as HTMLSelectElement;
    statusSelect.value = "memorized";
    statusSelect.dispatchEvent(new Event("change"));
    await element.updateComplete;
    expect(getRowButtons()).toHaveLength(1);
    expect(getRowButtons()[0].textContent).toContain("Genesis 1:1");

    // Removing the only memorized favorite clears statusFilter instead of trapping the list
    element.memorizedVerseKeys = new Set();
    await element.updateComplete;
    expect(element.statusFilter).toBe("all");
    expect(
      element.shadowRoot!.querySelector("#favorite-status-filter"),
    ).toBeNull();
    expect(getRowButtons()).toHaveLength(12);

    const translationSelect = element.shadowRoot!.querySelector(
      "#favorite-translation-filter",
    ) as HTMLSelectElement;
    translationSelect.value = "NKJV";
    translationSelect.dispatchEvent(new Event("change"));
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("6 of 12 saved");

    // Removing all NKJV favorites clears translationFilter automatically
    element.favorites = favorites.filter(
      (entry) => entry.bibleAbbreviation === "BSB",
    );
    await element.updateComplete;
    expect(element.translationFilter).toBe("");
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("6 saved");
  });

  test("Pick random uses all favorites when collapsed even if a search filter is active", async () => {
    const favorites = makeFavorites(12);
    await mountPicker({
      favorites,
      selectedVerse: favorites[0],
    });

    // Expand, filter down to 1 verse, then collapse again
    (
      element.shadowRoot!.querySelector(
        ".selected-bar button",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;

    const searchInput = element.shadowRoot!.querySelector(
      "#favorite-search",
    ) as HTMLInputElement;
    searchInput.value = "Genesis";
    searchInput.dispatchEvent(new Event("input"));
    await element.updateComplete;

    (
      element.shadowRoot!.querySelector(
        'button[aria-expanded="true"]',
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;

    const selectHandler = vi.fn();
    element.addEventListener("select-favorite", selectHandler);
    vi.spyOn(Math, "random").mockReturnValue(0);
    const pickRandomButton = [
      ...element.shadowRoot!.querySelectorAll("button"),
    ].find((button) => button.textContent?.trim() === "Pick random");
    expect(pickRandomButton).toBeDefined();
    pickRandomButton?.click();
    await element.updateComplete;

    expect(selectHandler).toHaveBeenCalledTimes(1);
    const pickedVerse = (selectHandler.mock.calls[0][0] as CustomEvent).detail
      .verse as FavoriteVerse;
    expect(pickedVerse.reference).not.toBe(favorites[0].reference);
  });

  test("hides memorized badge on collapsed bar when selected verse is removed", async () => {
    const favorites = makeFavorites(8);
    const memorizedVerseKeys = getTranslationScopedMemorizedKeySet([
      {
        reference: "Genesis 1:1",
        bibleAbbreviation: "NKJV",
        memorizedAt: "2027-01-01T00:00:00.000Z",
      },
    ]);

    await mountPicker({
      favorites,
      memorizedVerseKeys,
      selectedVerse: favorites[0],
    });
    expect(
      element.shadowRoot!.querySelector(".memorized-badge"),
    ).not.toBeNull();

    element.isSelectedRemoved = true;
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector(".memorized-badge")).toBeNull();
  });
});
