import bibleData from "./mocks/bibles.json" with { type: "json" };

export function findBibleId(abbreviationLocal: string) {
  const bible = bibleData.data.find((entry) => {
    return entry.abbreviationLocal === abbreviationLocal;
  });

  if (!bible) {
    throw new Error(
      `Failed to find bible by abbreviation: ${abbreviationLocal}`,
    );
  }

  return bible.id;
}

export const bibleIdNKJV = findBibleId("NKJV");
export const bibleIdBSB = findBibleId("BSB");
