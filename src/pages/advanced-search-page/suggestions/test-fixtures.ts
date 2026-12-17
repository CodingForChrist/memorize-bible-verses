import type { Book } from "../../../schemas/book-list-schema";
import type { ChapterVerse } from "../../../schemas/chapter-verse-list-schema";

export function createBook({
  id = "GEN",
  name = "Genesis",
  chapterCount = 3,
}: {
  id?: string;
  name?: string;
  chapterCount?: number;
} = {}): Book {
  return {
    id,
    name,
    chapters: Array.from({ length: chapterCount }, (_, index) => {
      const number_ = String(index + 1);
      return {
        id: `${id}.${number_}`,
        number: number_,
      };
    }),
  };
}

export function createChapterVerses({
  bookId = "GEN",
  bookName = "Genesis",
  chapter = 1,
  verseCount = 15,
}: {
  bookId?: string;
  bookName?: string;
  chapter?: number;
  verseCount?: number;
} = {}): ChapterVerse[] {
  return Array.from({ length: verseCount }, (_, index) => {
    const verse = index + 1;
    return {
      id: `${bookId}.${chapter}.${verse}`,
      reference: `${bookName} ${chapter}:${verse}`,
    };
  });
}

export const SAMPLE_BOOKS: Book[] = [
  createBook({ id: "GEN", name: "Genesis", chapterCount: 50 }),
  createBook({ id: "PSA", name: "Psalm", chapterCount: 150 }),
  createBook({ id: "1PE", name: "1 Peter", chapterCount: 5 }),
  createBook({ id: "2PE", name: "2 Peter", chapterCount: 3 }),
  createBook({ id: "1JN", name: "1 John", chapterCount: 5 }),
  createBook({ id: "2JN", name: "2 John", chapterCount: 1 }),
  createBook({ id: "3JN", name: "3 John", chapterCount: 1 }),
  createBook({ id: "JHN", name: "John", chapterCount: 21 }),
];
