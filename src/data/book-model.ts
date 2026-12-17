import books from "./books.json";

const ALL_BOOKS: readonly string[] = [
  ...books.oldTestamentBooks,
  ...books.newTestamentBooks,
];

const ALTERNATIVE_BOOK_NAMES = new Map<string, string>([
  ["song of songs", "Song of Solomon"],
  ["revelations", "Revelation"],
  ["psalm", "Psalms"],
  ["acts of the apostles", "Acts"],
]);

const ROMAN_NUMERAL_LOOKUP = new Map<string, string>([
  ["iii", "3"],
  ["ii", "2"],
  ["i", "1"],
]);

const PREFERRED_DISPLAY_NAMES = new Map<string, string>([["psalms", "Psalm"]]);

const ROMAN_NUMERAL_PREFIX_REGEX = /^(iii|ii|i)(?=\s+)/;

export function getAllBooks() {
  return ALL_BOOKS;
}

export function getNormalizedBookName(bookNameInput: string) {
  const normalizedInput = prepareInput(bookNameInput);
  if (!normalizedInput) {
    return;
  }

  const canonicalMatch =
    matchAlternativeName(normalizedInput) ??
    matchExactName(normalizedInput) ??
    matchAbbreviation(normalizedInput);

  return canonicalMatch ? applyPreferredDisplayName(canonicalMatch) : undefined;
}

function prepareInput(rawInput: string) {
  const trimmedLowerCase = rawInput.trim().toLowerCase();
  return normalizeBookNumber(trimmedLowerCase);
}

function normalizeBookNumber(input: string) {
  return input.replace(
    ROMAN_NUMERAL_PREFIX_REGEX,
    (match) => ROMAN_NUMERAL_LOOKUP.get(match) ?? match,
  );
}

function matchAlternativeName(normalizedInput: string) {
  return ALTERNATIVE_BOOK_NAMES.get(normalizedInput);
}

function matchExactName(normalizedInput: string) {
  return ALL_BOOKS.find((book) => book.toLowerCase() === normalizedInput);
}

function matchAbbreviation(normalizedInput: string) {
  const withoutTrailingPeriod = normalizedInput.replace(/\.$/, "");
  return withoutTrailingPeriod
    ? ALL_BOOKS.find((book) =>
        book.toLowerCase().startsWith(withoutTrailingPeriod),
      )
    : undefined;
}

function applyPreferredDisplayName(bookName: string) {
  return PREFERRED_DISPLAY_NAMES.get(bookName.toLowerCase()) ?? bookName;
}
