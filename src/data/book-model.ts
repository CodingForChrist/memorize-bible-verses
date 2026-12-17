import books from "./books.json";

const alternativeBookNames = new Map<string, string>([
  ["song of songs", "Song of Solomon"],
  ["revelations", "Revelation"],
  ["psalms", "Psalm"],
  ["psalm", "Psalm"],
  ["acts of the apostles", "Acts"],
]);

const romanNumeralBookNumberLookup = new Map<string, string>([
  ["iii", "3"],
  ["ii", "2"],
  ["i", "1"],
]);

const allBooks = [...books.oldTestamentBooks, ...books.newTestamentBooks];

export function getAllBooks() {
  return allBooks;
}

function normalizeBookNumber(input: string) {
  return input.replace(/^(iii|ii|i)(?=\s+)/, (match) => {
    return romanNumeralBookNumberLookup.get(match) ?? match;
  });
}

export function getNormalizedBookName(bookNameInput: string) {
  const trimmedLowerCase = bookNameInput.trim().toLowerCase();

  if (!trimmedLowerCase) {
    return;
  }

  const normalizedInput = normalizeBookNumber(trimmedLowerCase);

  const alternativeMatch = alternativeBookNames.get(normalizedInput);
  if (alternativeMatch) {
    return alternativeMatch;
  }

  const matchedBookIgnoreCasing = allBooks.find(
    (book) => book.toLowerCase() === normalizedInput,
  );
  if (matchedBookIgnoreCasing) {
    return matchedBookIgnoreCasing;
  }

  const abbreviationWithoutPeriod = normalizedInput.endsWith(".")
    ? normalizedInput.slice(0, -1)
    : normalizedInput;

  const matchedBookFromAbbreviation = allBooks.find((book) =>
    book.toLowerCase().startsWith(abbreviationWithoutPeriod),
  );
  if (matchedBookFromAbbreviation) {
    return matchedBookFromAbbreviation;
  }
}
