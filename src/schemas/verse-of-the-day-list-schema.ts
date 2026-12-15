import { z } from "zod";

export const VerseOfTheDaySchema = z.object({
  verse: z.string().min(5),
  date: z.iso.date(),
  formattedDate: z.string().min(10),
  plan: z.string().optional(),
  description: z.string().optional(),
});

export const VerseOfTheDayListSchema = z.array(VerseOfTheDaySchema);

export type VerseOfTheDay = z.infer<typeof VerseOfTheDaySchema>;
