import { z } from "zod";

const ChapterVerseSchema = z.object({
  id: z.string().min(7),
  reference: z.string(),
});

export const ChapterVerseListSchema = z.array(ChapterVerseSchema);

export type ChapterVerse = z.infer<typeof ChapterVerseSchema>;
