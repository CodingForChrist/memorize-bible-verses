import type { LitElement, ReactiveController } from "lit";
import { Task, TaskStatus } from "@lit/task";

import {
  fetchBookListWithCache,
  fetchChapterVerseListWithCache,
} from "../../services/api";
import type { Book } from "../../schemas/book-list-schema";

import { getVerseSuggestions } from "./suggestions/verse-suggestions";
import {
  findMatchedBook,
  findMatchedChapterId,
  parseReferenceInput,
} from "./suggestions/reference-parser";

export type SuggestionStatus = {
  text: string;
  isBusy: boolean;
};

export type VerseSuggestionsControllerOptions = {
  getBibleId: () => string | undefined;
  getValue: () => string;
};

export class VerseSuggestionsController implements ReactiveController {
  #options: VerseSuggestionsControllerOptions;

  #booksTask: Task<[string | undefined], Book[] | undefined>;
  #chapterVerseListTask: Task<
    [string | undefined, string | undefined],
    Awaited<ReturnType<typeof fetchChapterVerseListWithCache>> | undefined
  >;

  matchedChapterId?: string;
  suggestions: string[] = [];

  constructor(host: LitElement, options: VerseSuggestionsControllerOptions) {
    this.#options = options;
    host.addController(this);

    this.#booksTask = new Task(host, {
      task: async ([bibleId]) => {
        if (!bibleId) {
          return;
        }
        return fetchBookListWithCache({
          bibleId,
          includeChapters: true,
          includeChaptersAndSections: false,
        });
      },
      args: () => [this.#options.getBibleId()],
    });

    this.#chapterVerseListTask = new Task(host, {
      task: async ([bibleId, chapterId]) => {
        if (!bibleId || !chapterId) {
          return;
        }
        return fetchChapterVerseListWithCache({
          bibleId,
          chapterId,
        });
      },
      args: () => [this.#options.getBibleId(), this.matchedChapterId],
    });
  }

  get #loadingChapterLabel(): string | undefined {
    const books = this.books ?? [];
    const value = this.#options.getValue();
    const matchedBook = findMatchedBook(value, books);
    const parsed = parseReferenceInput(value);

    return matchedBook && parsed?.chapter
      ? `${matchedBook.name} ${parsed.chapter}`
      : undefined;
  }

  #computeSuggestions(): string[] {
    const books = this.books;
    if (!books) {
      return [];
    }

    const chapterVerses =
      this.matchedChapterId &&
      this.#chapterVerseListTask.status === TaskStatus.COMPLETE
        ? this.#chapterVerseListTask.value
        : undefined;

    return getVerseSuggestions({
      rawInput: this.#options.getValue(),
      books,
      chapterVerses,
    });
  }

  get books(): Book[] | undefined {
    return this.#booksTask.status === TaskStatus.COMPLETE
      ? this.#booksTask.value
      : undefined;
  }

  getStatusMessage(isOpen: boolean): SuggestionStatus | undefined {
    if (!isOpen) {
      return;
    }

    if (this.#booksTask.status === TaskStatus.PENDING) {
      return { text: "Loading books...", isBusy: true };
    }
    if (this.#booksTask.status === TaskStatus.ERROR) {
      return { text: "Unable to load books. Please try again.", isBusy: false };
    }
    if (
      this.matchedChapterId &&
      this.#chapterVerseListTask.status === TaskStatus.PENDING
    ) {
      const label = this.#loadingChapterLabel;
      return {
        text: label ? `Loading verses for ${label}...` : "Loading verses...",
        isBusy: true,
      };
    }
    if (
      this.matchedChapterId &&
      this.#chapterVerseListTask.status === TaskStatus.ERROR
    ) {
      return {
        text: "Unable to load verses. Please try again.",
        isBusy: false,
      };
    }
  }

  sync(options: { isBibleIdChanged: boolean }) {
    if (options.isBibleIdChanged) {
      this.matchedChapterId = undefined;
      this.suggestions = [];
      return;
    }

    const books = this.books;
    this.matchedChapterId = books
      ? findMatchedChapterId(this.#options.getValue(), books)
      : undefined;
    this.suggestions = this.#computeSuggestions();
  }

  hostConnected() {
    // Tasks run automatically via @lit/task controller registration
  }
}
