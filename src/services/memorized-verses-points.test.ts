import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  getIndividualVerseKeys,
  getTotalMemorizedPoints,
  getVerseCountForReference,
  saveMemorizedVerse,
} from "./memorized-verses-points";

describe("memorized-verses-points", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  test("saves unique memorized verses regardless of case or translation", () => {
    const firstSave = saveMemorizedVerse({
      reference: "John 3:16",
      bibleAbbreviation: "NKJV",
    });
    expect(firstSave.isNew).toBe(true);
    expect(firstSave.pointsEarned).toBe(1);
    expect(firstSave.totalPoints).toBe(1);

    const duplicateSave = saveMemorizedVerse({
      reference: " john 3:16 ",
      bibleAbbreviation: "BSB",
    });
    expect(duplicateSave.isNew).toBe(false);
    expect(duplicateSave.pointsEarned).toBe(0);
    expect(duplicateSave.totalPoints).toBe(1);

    const secondSave = saveMemorizedVerse({
      reference: "Romans 3:23",
      bibleAbbreviation: "BSB",
    });
    expect(secondSave.isNew).toBe(true);
    expect(secondSave.pointsEarned).toBe(1);
    expect(secondSave.totalPoints).toBe(2);
  });

  test("awards 1 point per individual verse in ranges without double-counting overlaps", () => {
    expect(getVerseCountForReference("John 3:16")).toBe(1);
    expect(getVerseCountForReference("Galatians 5:22-23")).toBe(2);
    expect(getVerseCountForReference("Psalm 23:1-6")).toBe(6);
    expect(getIndividualVerseKeys("Galatians 5:22-23")).toEqual([
      "galatians 5:22",
      "galatians 5:23",
    ]);

    expect(
      saveMemorizedVerse({
        reference: "Psalm 23:1",
        bibleAbbreviation: "NKJV",
      }),
    ).toMatchObject({ isNew: true, pointsEarned: 1, totalPoints: 1 });

    expect(
      saveMemorizedVerse({
        reference: "Psalm 23:1-6",
        bibleAbbreviation: "NKJV",
      }),
    ).toMatchObject({ isNew: true, pointsEarned: 5, totalPoints: 6 });

    expect(
      saveMemorizedVerse({
        reference: "Psalm 23:4",
        bibleAbbreviation: "BSB",
      }),
    ).toMatchObject({ isNew: false, pointsEarned: 0, totalPoints: 6 });

    expect(
      saveMemorizedVerse({
        reference: "Galatians 5:22-23",
        bibleAbbreviation: "NKJV",
      }),
    ).toMatchObject({ isNew: true, pointsEarned: 2, totalPoints: 8 });

    expect(getTotalMemorizedPoints()).toBe(8);
  });
});
