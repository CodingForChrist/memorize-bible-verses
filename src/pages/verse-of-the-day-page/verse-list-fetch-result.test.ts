import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./verse-list-fetch-result";
import type { VerseListFetchResult } from "./verse-list-fetch-result";
import { fetchVerseOfTheDayVerseListWithCache } from "../../services/api";

vi.mock("../../services/api", () => ({
  fetchVerseOfTheDayVerseListWithCache: vi.fn(),
}));

const mockedFetchVerseList = vi.mocked(fetchVerseOfTheDayVerseListWithCache);

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("<verse-list-fetch-result>", () => {
  let element: VerseListFetchResult;

  beforeEach(() => {
    vi.clearAllMocks();
    element = document.createElement(
      "verse-list-fetch-result",
    ) as VerseListFetchResult;
  });

  afterEach(() => {
    element.remove();
  });

  test("groups verses by month and emits change event with selected date", async () => {
    mockedFetchVerseList.mockResolvedValue([
      {
        date: "2026-01-01",
        formattedDate: "Thu, Jan 01, 2026",
        verse: "Genesis 1:1",
      },
      {
        date: "2026-02-14",
        formattedDate: "Sat, Feb 14, 2026",
        verse: "1 Corinthians 13:4",
      },
    ]);
    document.body.append(element);

    await vi.waitFor(async () => {
      await element.updateComplete;
      const headings = [...element.shadowRoot!.querySelectorAll("h2")].map(
        (heading) => heading.textContent,
      );
      expect(headings).toEqual(["January", "February"]);
    });

    const selectedDates: string[] = [];
    element.addEventListener(
      "change",
      (event: CustomEventInit<{ date: string }>) => {
        if (event.detail?.date) {
          selectedDates.push(event.detail.date);
        }
      },
    );

    const button = element.shadowRoot!.querySelector(
      'button[data-date="2026-02-14"]',
    ) as HTMLButtonElement;
    button.click();

    expect(selectedDates).toEqual(["2026-02-14"]);
  });

  test("highlights the selected date with aria-current and active class and scrolls it into view", async () => {
    const scrollIntoView = vi.fn();
    mockedFetchVerseList.mockResolvedValue([
      {
        date: "2026-01-01",
        formattedDate: "Thu, Jan 01, 2026",
        verse: "Genesis 1:1",
      },
      {
        date: "2026-02-14",
        formattedDate: "Sat, Feb 14, 2026",
        verse: "1 Corinthians 13:4",
      },
    ]);

    element.selectedDate = "2026-02-14";
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    document.body.append(element);

    await vi.waitFor(async () => {
      await element.updateComplete;
      const selectedButton = element.shadowRoot!.querySelector(
        'button[data-date="2026-02-14"]',
      )!;
      const otherButton = element.shadowRoot!.querySelector(
        'button[data-date="2026-01-01"]',
      )!;
      expect(selectedButton.getAttribute("aria-current")).toBe("date");
      expect(selectedButton.classList.contains("active")).toBe(true);
      expect(otherButton.hasAttribute("aria-current")).toBe(false);
      expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
    });
  });

  test("filters verses case-insensitively by verse or date and shows empty state", async () => {
    mockedFetchVerseList.mockResolvedValue([
      {
        date: "2026-01-01",
        formattedDate: "Thu, Jan 01, 2026",
        verse: "John 3:16",
      },
      {
        date: "2026-02-14",
        formattedDate: "Sat, Feb 14, 2026",
        verse: "1 Corinthians 13:4",
      },
      {
        date: "2026-03-05",
        formattedDate: "Thu, Mar 05, 2026",
        verse: "John 14:6",
      },
    ]);
    document.body.append(element);

    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(
        element.shadowRoot!.querySelector('input[type="search"]'),
      ).not.toBeNull();
    });

    const filterInput = element.shadowRoot!.querySelector(
      'input[type="search"]',
    ) as HTMLInputElement;
    filterInput.value = "john";
    filterInput.dispatchEvent(new Event("input"));
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelectorAll(".grid-container button"),
    ).toHaveLength(2);
    expect(
      element
        .shadowRoot!.querySelector(".filter-summary")
        ?.textContent?.replaceAll(/\s+/g, " ")
        .trim(),
    ).toBe("2 verses found");

    filterInput.value = "nonexistent";
    filterInput.dispatchEvent(new Event("input"));
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelectorAll(".grid-container button"),
    ).toHaveLength(0);
    expect(
      element.shadowRoot!.querySelector(".empty-state")?.textContent?.trim(),
    ).toBe('No verses match "nonexistent".');
  });

  test("ignores stale response when year changes", async () => {
    const first =
      createDeferred<
        { date: string; formattedDate: string; verse: string }[]
      >();
    const second =
      createDeferred<
        { date: string; formattedDate: string; verse: string }[]
      >();

    mockedFetchVerseList
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    element.year = "2025";
    document.body.append(element);
    await element.updateComplete;

    element.year = "2026";
    await element.updateComplete;

    first.resolve([
      {
        date: "2025-01-01",
        formattedDate: "Wed, Jan 01, 2025",
        verse: "Stale Verse",
      },
    ]);
    await Promise.resolve();
    await element.updateComplete;
    expect(element.shadowRoot!.textContent).not.toContain("Stale Verse");

    second.resolve([
      {
        date: "2026-01-01",
        formattedDate: "Thu, Jan 01, 2026",
        verse: "Fresh Verse",
      },
    ]);
    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(element.shadowRoot!.textContent).toContain("Fresh Verse");
    });
  });

  test("renders danger alert with retry button on fetch error", async () => {
    mockedFetchVerseList
      .mockRejectedValueOnce(new Error("Network failure"))
      .mockResolvedValueOnce([
        {
          date: "2026-01-01",
          formattedDate: "Thu, Jan 01, 2026",
          verse: "Genesis 1:1",
        },
      ]);
    document.body.append(element);

    await vi.waitFor(async () => {
      await element.updateComplete;
      const alert = element.shadowRoot!.querySelector("alert-message");
      expect(alert?.getAttribute("type")).toBe("danger");
      expect(alert?.textContent).toContain("Network failure");
    });

    const retryButton = element.shadowRoot!.querySelector(
      ".retry-button",
    ) as HTMLButtonElement;
    retryButton.click();

    await vi.waitFor(() => {
      expect(mockedFetchVerseList).toHaveBeenCalledTimes(2);
      expect(element.shadowRoot!.textContent).toContain("Genesis 1:1");
    });
  });
});
