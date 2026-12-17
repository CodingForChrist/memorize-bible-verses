import { z } from "zod";
import { standardizeVerseReference } from "./bible-verse-format-api-response";

const ChapterVerseSchema = z
  .object({
    id: z.string().min(7),
    reference: z.string(),
  })
  .transform((chapterVerse, context) => {
    try {
      const validVerseReference = standardizeVerseReference(
        chapterVerse.reference,
      );
      return {
        ...chapterVerse,
        reference: validVerseReference,
      };
    } catch {
      context.addIssue({
        code: "custom",
        path: ["reference"],
        message: `Invalid verse reference: "${chapterVerse.reference}"`,
      });
      return z.NEVER;
    }
  });

export const ChapterVerseListSchema = z.array(ChapterVerseSchema);

export type ChapterVerse = z.infer<typeof ChapterVerseSchema>;
