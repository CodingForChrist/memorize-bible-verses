import { describe, expect, test } from "vitest";
import { BookListSchema } from "./book-list-schema";

describe("BookListSchema", () => {
  test("filters out non-numeric chapter numbers like 'intro'", () => {
    // NIV book data
    const input = [
      {
        id: "GEN",
        bibleId: "78a9f6124f344018-01",
        abbreviation: "Ge",
        name: "Gen.",
        nameLong: "Genesis",
        chapters: [
          {
            id: "GEN.intro",
            bibleId: "78a9f6124f344018-01",
            bookId: "GEN",
            number: "intro",
            position: 0,
          },
          {
            id: "GEN.1",
            bibleId: "78a9f6124f344018-01",
            bookId: "GEN",
            number: "1",
            position: 1,
          },
          {
            id: "GEN.2",
            bibleId: "78a9f6124f344018-01",
            bookId: "GEN",
            number: "2",
            position: 2,
          },
          {
            id: "GEN.3",
            bibleId: "78a9f6124f344018-01",
            bookId: "GEN",
            number: "3",
            position: 3,
          },
        ],
      },
    ];

    const result = BookListSchema.parse(input);

    expect(result).toEqual([
      {
        id: "GEN",
        name: "Genesis",
        chapters: [
          { id: "GEN.1", number: "1" },
          { id: "GEN.2", number: "2" },
          { id: "GEN.3", number: "3" },
        ],
      },
    ]);
  });
});
