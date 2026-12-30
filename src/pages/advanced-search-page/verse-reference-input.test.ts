import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./verse-reference-input";
import type { VerseReferenceInput } from "./verse-reference-input";
import {
  fetchBookListWithCache,
  fetchChapterVerseListWithCache,
} from "../../services/api";
import { createChapterVerses, SAMPLE_BOOKS } from "./suggestions/test-fixtures";

vi.mock("../../services/api", () => ({
  fetchBookListWithCache: vi.fn(),
  fetchChapterVerseListWithCache: vi.fn(),
}));

const mockedFetchBooks = vi.mocked(fetchBookListWithCache);
const mockedFetchVerses = vi.mocked(fetchChapterVerseListWithCache);

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("<verse-reference-input>", () => {
  let element: VerseReferenceInput;
  let setFormValue: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    setFormValue = vi.fn();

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
            setFormValue,
            setValidity: vi.fn(),
          }) as unknown as ElementInternals,
      );
    }

    element = document.createElement(
      "verse-reference-input",
    ) as VerseReferenceInput;
  });

  afterEach(() => {
    element.remove();
  });

  test("shows loading and error status messages when book fetch is pending or fails", async () => {
    const booksDeferred = createDeferred<typeof SAMPLE_BOOKS>();
    mockedFetchBooks.mockReturnValue(booksDeferred.promise);

    element.bibleId = "bible-1";
    document.body.append(element);
    await element.updateComplete;

    const input = element.shadowRoot!.querySelector("input")!;
    input.dispatchEvent(new FocusEvent("focus"));
    await element.updateComplete;

    expect(input.getAttribute("aria-expanded")).toBe("true");
    expect(input.getAttribute("aria-controls")).toBe(
      "verse-suggestions-listbox",
    );
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    expect(
      element.shadowRoot!.querySelector(".suggestion-status")?.textContent,
    ).toContain("Loading books...");

    booksDeferred.reject(new Error("Network failure"));
    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(
        element.shadowRoot!.querySelector(".suggestion-status")?.textContent,
      ).toContain("Unable to load books.");
    });
  });

  test("omits aria-controls and aria-activedescendant when collapsed", async () => {
    mockedFetchBooks.mockResolvedValue(SAMPLE_BOOKS);

    element.bibleId = "bible-1";
    document.body.append(element);
    await element.updateComplete;

    const input = element.shadowRoot!.querySelector("input")!;
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.hasAttribute("aria-controls")).toBe(false);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  test("shows error status when chapter verses fetch fails", async () => {
    mockedFetchBooks.mockResolvedValue(SAMPLE_BOOKS);
    mockedFetchVerses.mockRejectedValue(new Error("Chapter fetch failed"));

    element.bibleId = "bible-1";
    element.value = "Genesis 1:";
    document.body.append(element);

    await vi.waitFor(() => {
      expect(mockedFetchVerses).toHaveBeenCalledWith({
        bibleId: "bible-1",
        chapterId: "GEN.1",
      });
    });

    const input = element.shadowRoot!.querySelector("input")!;
    input.dispatchEvent(new FocusEvent("focus"));

    await vi.waitFor(async () => {
      await element.updateComplete;
      expect(
        element.shadowRoot!.querySelector(".suggestion-status")?.textContent,
      ).toContain("Unable to load verses.");
    });
  });

  test("selects an option on click while mousedown preserves input focus", async () => {
    mockedFetchBooks.mockResolvedValue(SAMPLE_BOOKS);
    mockedFetchVerses.mockResolvedValue(
      createChapterVerses({
        bookId: "GEN",
        bookName: "Genesis",
        chapter: 1,
        verseCount: 3,
      }),
    );

    const completeListener = vi.fn();
    element.addEventListener("complete-verse-reference", completeListener);

    element.bibleId = "bible-1";
    element.value = "Genesis 1:";
    document.body.append(element);

    await vi.waitFor(() => {
      expect(mockedFetchVerses).toHaveBeenCalled();
    });

    const input = element.shadowRoot!.querySelector("input")!;
    input.dispatchEvent(new FocusEvent("focus"));
    await element.updateComplete;

    const firstOption =
      element.shadowRoot!.querySelector<HTMLLIElement>("#verse-option-0")!;
    const mousedownEvent = new MouseEvent("mousedown", { cancelable: true });
    firstOption.dispatchEvent(mousedownEvent);
    expect(mousedownEvent.defaultPrevented).toBe(true);
    expect(completeListener).not.toHaveBeenCalled();

    firstOption.dispatchEvent(new MouseEvent("click"));
    await element.updateComplete;
    expect(element.value).toBe("Genesis 1:1");
    expect(completeListener).toHaveBeenCalledTimes(1);
  });

  test("clears stale matchedChapterId while books reload for a new bibleId", async () => {
    const newBooksDeferred = createDeferred<typeof SAMPLE_BOOKS>();
    mockedFetchBooks
      .mockResolvedValueOnce(SAMPLE_BOOKS)
      .mockReturnValueOnce(newBooksDeferred.promise);
    mockedFetchVerses.mockResolvedValue(
      createChapterVerses({
        bookId: "GEN",
        bookName: "Genesis",
        chapter: 1,
        verseCount: 2,
      }),
    );

    element.bibleId = "bible-1";
    element.value = "Genesis 1:";
    document.body.append(element);

    await vi.waitFor(() => {
      expect(mockedFetchVerses).toHaveBeenCalledTimes(1);
    });

    element.bibleId = "bible-2";
    await element.updateComplete;

    expect(element.matchedChapterId).toBeUndefined();
    expect(mockedFetchVerses).toHaveBeenCalledTimes(1);

    newBooksDeferred.resolve(SAMPLE_BOOKS);
    await vi.waitFor(() => {
      expect(mockedFetchVerses).toHaveBeenCalledWith({
        bibleId: "bible-2",
        chapterId: "GEN.1",
      });
    });
  });

  test("renders clear button, mobile hints, and links error description via aria-describedby", async () => {
    mockedFetchBooks.mockResolvedValue(SAMPLE_BOOKS);

    const inputListener = vi.fn();
    element.addEventListener("verse-input", inputListener);

    element.bibleId = "bible-1";
    element.value = "John 3:16";
    element.invalid = true;
    element.errorMessage = "Please enter a valid verse reference.";
    document.body.append(element);
    await element.updateComplete;

    const input = element.shadowRoot!.querySelector("input")!;
    expect(input.getAttribute("enterkeyhint")).toBe("search");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("aria-describedby")).toBe(
      "input-error-description",
    );
    expect(
      element.shadowRoot!.querySelector("#input-error-description")
        ?.textContent,
    ).toBe("Please enter a valid verse reference.");

    const clearButton =
      element.shadowRoot!.querySelector<HTMLButtonElement>(".clear-button")!;
    expect(clearButton).toBeTruthy();

    clearButton.click();
    await element.updateComplete;

    expect(element.value).toBe("");
    expect(element.shadowRoot!.querySelector(".clear-button")).toBeNull();
    expect(inputListener).toHaveBeenCalledTimes(1);
    expect((inputListener.mock.calls[0][0] as CustomEvent).detail).toEqual({
      value: "",
    });
  });
});
