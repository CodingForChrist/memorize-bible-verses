import { describe, expect, test } from "vitest";
import { findMatchedBook, findMatchedChapterId } from "./reference-parser";
import { SAMPLE_BOOKS } from "./test-fixtures";

import type { Book } from "../../../schemas/book-list-schema";

describe("findMatchedBook", () => {
  test.each([
    ["Genesis", "GEN"],
    ["  genesis 1:1  ", "GEN"],
    ["III John 1:1-3", "3JN"],
    ["1 Peter 2", "1PE"],
    ["Psalm 23:1", "PSA"],
  ])("matches %j to book id %s", (rawInput, expectedId) => {
    expect(findMatchedBook(rawInput, SAMPLE_BOOKS)?.id).toBe(expectedId);
  });

  test.each(["", " ".repeat(3), "123", "Hezekiah 1:1"])(
    "returns undefined for %j",
    (rawInput) => {
      expect(findMatchedBook(rawInput, SAMPLE_BOOKS)).toBeUndefined();
    },
  );
});

describe("findMatchedChapterId", () => {
  test.each([
    ["Genesis 1", "GEN.1"],
    ["Genesis 50:12-15", "GEN.50"],
    ["III John 1:4", "3JN.1"],
    ["  1 Peter 5:1  ", "1PE.5"],
  ])("resolves %j to chapter id %s", (rawInput, expectedChapterId) => {
    expect(findMatchedChapterId(rawInput, SAMPLE_BOOKS)).toBe(
      expectedChapterId,
    );
  });

  test.each(["", "Genesis", "Genesis 51", "Hezekiah 1", "Obadiah 1"])(
    "returns undefined for %j",
    (rawInput) => {
      const booksWithChapterlessBook: Book[] = [
        ...SAMPLE_BOOKS,
        { id: "OBA", name: "Obadiah" },
      ];
      expect(
        findMatchedChapterId(rawInput, booksWithChapterlessBook),
      ).toBeUndefined();
    },
  );
});
