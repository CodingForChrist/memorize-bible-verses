import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./verses-for-awana-page";
import type { VersesForAwanaPage } from "./verses-for-awana-page";
import { CUSTOM_EVENT } from "../../constants";

vi.mock("../../services/api", async () => {
  const { mockApiModule } = await import("../../services/api-mock");
  return mockApiModule;
});

describe("<verses-for-awana-page>", () => {
  let element: VersesForAwanaPage;

  beforeEach(() => {
    vi.stubGlobal("innerHeight", 700);
    element = document.createElement(
      "verses-for-awana-page",
    ) as VersesForAwanaPage;
    element.setAttribute("bible-id", "bba9f40183526463-01");
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    vi.unstubAllGlobals();
  });

  test("scrolls verse contents into view after selecting a verse, and cancels pending scroll on book change", async () => {
    await element.updateComplete;

    const bookDropdown = element.shadowRoot!.querySelector(
      "awana-book-drop-down-list",
    )!;
    const verseDropdown = element.shadowRoot!.querySelector(
      "awana-verse-drop-down-list",
    )!;
    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    const scrollSpy = vi.fn();
    fetchResult.scrollIntoView = scrollSpy;
    vi.spyOn(fetchResult, "getBoundingClientRect").mockReturnValue({
      top: 500,
      bottom: 750,
      height: 250,
    } as DOMRect);

    verseDropdown.dispatchEvent(
      new CustomEvent("change", {
        detail: { verseReference: "John 3:16" },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(scrollSpy).not.toHaveBeenCalled();

    // Switching books before verse loads cancels pending scroll
    bookDropdown.dispatchEvent(
      new CustomEvent("change", {
        detail: { awanaBookId: "spark" },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    fetchResult.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(scrollSpy).not.toHaveBeenCalled();

    // Selecting a verse and loading it scrolls into view
    verseDropdown.dispatchEvent(
      new CustomEvent("change", {
        detail: { verseReference: "Romans 3:23" },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    fetchResult.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
        bubbles: true,
        composed: true,
      }),
    );

    await vi.waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledTimes(1);
    });
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "end",
    });
  });
});
