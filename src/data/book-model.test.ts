import { describe, expect, test } from "vitest";
import { getNormalizedBookName } from "./book-model";

describe("getNormalizedBookName", () => {
  test("returns exact canonical matches from Old and New Testaments", () => {
    expect(getNormalizedBookName("Genesis")).toBe("Genesis");
    expect(getNormalizedBookName("Matthew")).toBe("Matthew");
    expect(getNormalizedBookName("1 Corinthians")).toBe("1 Corinthians");
  });

  test("normalizes casing and surrounding whitespace", () => {
    expect(getNormalizedBookName("genesis")).toBe("Genesis");
    expect(getNormalizedBookName("  EXODUS  ")).toBe("Exodus");
    expect(getNormalizedBookName("1 jOhN")).toBe("1 John");
  });

  test("resolves alternative book names regardless of casing or whitespace", () => {
    expect(getNormalizedBookName("Song of Songs")).toBe("Song of Solomon");
    expect(getNormalizedBookName("song of songs")).toBe("Song of Solomon");
    expect(getNormalizedBookName("Revelations")).toBe("Revelation");
    expect(getNormalizedBookName(" revelations ")).toBe("Revelation");
    expect(getNormalizedBookName("Psalms")).toBe("Psalm");
    expect(getNormalizedBookName(" psalms ")).toBe("Psalm");
    expect(getNormalizedBookName("Acts of the Apostles")).toBe("Acts");
    expect(getNormalizedBookName(" acts of the apostles ")).toBe("Acts");
  });

  test("matches prefixes and abbreviations with or without a trailing period", () => {
    expect(getNormalizedBookName("Gen")).toBe("Genesis");
    expect(getNormalizedBookName("Gen.")).toBe("Genesis");
    expect(getNormalizedBookName("gen.")).toBe("Genesis");
    expect(getNormalizedBookName("  1 Cor. ")).toBe("1 Corinthians");
  });

  test("normalizes leading Roman numerals to Arabic numerals", () => {
    expect(getNormalizedBookName("I Samuel")).toBe("1 Samuel");
    expect(getNormalizedBookName("ii kings")).toBe("2 Kings");
    expect(getNormalizedBookName("III John")).toBe("3 John");
    expect(getNormalizedBookName("  II Cor. ")).toBe("2 Corinthians");
  });

  test("does not alter book names starting with the letter I", () => {
    expect(getNormalizedBookName("Isaiah")).toBe("Isaiah");
    expect(getNormalizedBookName("Isa.")).toBe("Isaiah");
  });

  test("returns undefined for empty, whitespace-only, or unknown book names", () => {
    expect(getNormalizedBookName("")).toBeUndefined();
    expect(getNormalizedBookName(" ")).toBeUndefined();
    expect(getNormalizedBookName("Hezekiah")).toBeUndefined();
  });
});
