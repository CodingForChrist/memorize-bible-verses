import { z } from "zod";
import { getAllBooks, getNormalizedBookName } from "../data/book-model";

const ChapterSchema = z.object({
  id: z.string().min(5),
  number: z.string(),
});

export const BookSchema = z
  .object({
    id: z.string().length(3),
    name: z.string().min(3),
    chapters: z
      .array(ChapterSchema)
      // exclude intro chapters like { id: "GEN.intro", number: "intro" }
      .transform((chapters) => chapters.filter((ch) => /^\d+$/.test(ch.number)))
      .optional(),
  })
  .transform((book, context) => {
    const allBooks = getAllBooks();
    if (allBooks.includes(book.name)) {
      return book;
    }

    const unknownBookName = book.name;

    const knownBook = getNormalizedBookName(unknownBookName);

    if (!knownBook) {
      context.addIssue({
        code: "custom",
        path: ["name"],
        message: `Unknown book name: "${book.name}"`,
      });
      return z.NEVER;
    }

    return {
      ...book,
      name: knownBook,
    };
  });

export const BookListSchema = z.array(BookSchema);

export type Book = z.infer<typeof BookSchema>;
