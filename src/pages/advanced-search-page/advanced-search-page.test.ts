import { beforeEach, afterEach, describe, expect, test, vi } from "vitest";
import "./advanced-search-page";
import type { AdvancedSearchPage } from "./advanced-search-page";
import { fetchBibleVerseWithCache } from "../../services/api";

vi.mock("../../services/api", async () => {
  const { mockApiModule } = await import("../../services/api-mock");
  return mockApiModule;
});

describe("<advanced-search-page>", () => {
  let advancedSearchPageElement: AdvancedSearchPage;

  beforeEach(() => {
    advancedSearchPageElement = document.createElement(
      "advanced-search-page",
    ) as AdvancedSearchPage;

    vi.unstubAllGlobals();

    if (!HTMLElement.prototype.attachInternals) {
      HTMLElement.prototype.attachInternals = vi.fn(
        () =>
          ({
            form: undefined,
            shadowRoot: undefined,
            states: new Set(),
            labels: [],
            validationMessage: "",
            validity: { valid: true },
            willValidate: true,
            checkValidity: vi.fn(() => true),
            reportValidity: vi.fn(() => true),
            setFormValue: vi.fn(),
            setValidity: vi.fn(),
          }) as unknown as ElementInternals,
      );
    }
  });

  afterEach(() => {
    advancedSearchPageElement.remove();
  });

  test("should render search form when bible-id attribute is provided", async () => {
    advancedSearchPageElement.setAttribute("bible-id", "bba9f40183526463-01");
    document.body.append(advancedSearchPageElement);
    await advancedSearchPageElement.updateComplete;

    expect(
      advancedSearchPageElement.shadowRoot!.querySelector("search-form"),
    ).toBeTruthy();
  });

  test("should not render search form when bible-id attribute is missing", async () => {
    document.body.append(advancedSearchPageElement);
    await advancedSearchPageElement.updateComplete;

    expect(
      advancedSearchPageElement.shadowRoot!.querySelector("search-form"),
    ).toBeNull();
  });

  test("should render verse from url", async () => {
    vi.stubGlobal("location", {
      ...location,
      origin: "http://localhost:3000",
      pathname: "/memorize-bible-verses/",
      href: "http://localhost:3000/memorize-bible-verses/#/advanced-search?translation=BSB&verse=John+3%3A16",
      hash: "#/advanced-search?translation=BSB&verse=John+3%3A16",
    });

    advancedSearchPageElement.setAttribute("bible-id", "bba9f40183526463-01");
    document.body.append(advancedSearchPageElement);
    await advancedSearchPageElement.updateComplete;

    expect(
      advancedSearchPageElement.shadowRoot!.querySelector("search-form"),
    ).toBeTruthy();

    // wait for verse to get set from url hash
    await vi.waitFor(() => {
      expect(advancedSearchPageElement.verseReference).toBeTruthy();
    });

    await advancedSearchPageElement.updateComplete;

    expect(fetchBibleVerseWithCache).toBeCalled();

    const bibleVerseFetchResultElement =
      advancedSearchPageElement.shadowRoot!.querySelector(
        "bible-verse-fetch-result",
      ) as HTMLElement;

    expect(bibleVerseFetchResultElement.getAttribute("verse-reference")).toBe(
      "John 3:16",
    );
  });

  test("should keep Step 2 button enabled when re-submitting the same verse reference", async () => {
    advancedSearchPageElement.setAttribute("bible-id", "bba9f40183526463-01");
    document.body.append(advancedSearchPageElement);
    await advancedSearchPageElement.updateComplete;

    const searchForm =
      advancedSearchPageElement.shadowRoot!.querySelector("search-form")!;
    const fetchResult = advancedSearchPageElement.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    const pageTemplate = advancedSearchPageElement.shadowRoot!.querySelector(
      "verse-text-page-template",
    )!;

    // Initial search loads the verse and enables Step 2
    searchForm.dispatchEvent(
      new CustomEvent("submit", { detail: { verseReference: "John 3:16" } }),
    );
    await advancedSearchPageElement.updateComplete;
    fetchResult.dispatchEvent(
      new CustomEvent("update-bible-verse", {
        bubbles: true,
        composed: true,
      }),
    );
    await advancedSearchPageElement.updateComplete;

    expect(pageTemplate.hasAttribute("disable-forward-button")).toBe(false);

    // Re-submitting the same verse should NOT disable Step 2
    searchForm.dispatchEvent(
      new CustomEvent("submit", { detail: { verseReference: "John 3:16" } }),
    );
    await advancedSearchPageElement.updateComplete;

    expect(pageTemplate.hasAttribute("disable-forward-button")).toBe(false);
  });

  test("scrolls verse contents into view when search results load", async () => {
    advancedSearchPageElement.setAttribute("bible-id", "bba9f40183526463-01");
    document.body.append(advancedSearchPageElement);
    await advancedSearchPageElement.updateComplete;

    const searchForm =
      advancedSearchPageElement.shadowRoot!.querySelector("search-form")!;
    const fetchResult = advancedSearchPageElement.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    const scrollSpy = vi.fn();
    fetchResult.scrollIntoView = scrollSpy;
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(fetchResult, "getBoundingClientRect").mockReturnValue({
      top: 500,
      bottom: 750,
      height: 250,
    } as DOMRect);

    searchForm.dispatchEvent(
      new CustomEvent("submit", { detail: { verseReference: "John 3:16" } }),
    );
    await advancedSearchPageElement.updateComplete;
    fetchResult.dispatchEvent(
      new CustomEvent("update-bible-verse", {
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
