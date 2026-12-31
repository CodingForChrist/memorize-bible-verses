import { BibleVerseSchema } from "../schemas/bible-verse-schema";
import { VerseOfTheDayListSchema } from "../schemas/verse-of-the-day-list-schema";
import { BookListSchema } from "../schemas/book-list-schema";
import { ChapterVerseListSchema } from "../schemas/chapter-verse-list-schema";
import { AwanaBookVerseListSchema } from "../schemas/awana-book-verse-list-schema";
import { HealthCheckSchema } from "../schemas/health-check-schema";

const API_BASE_URL =
  import.meta.env.VITE_MEMORIZE_BIBLE_VERSES_API_BASE_URL ??
  "https://memorize-bible-verses-api-server.fly.dev";

const APPLICATION_USER_ID =
  import.meta.env.VITE_MEMORIZE_BIBLE_VERSES_API_APPLICATION_USER_ID ??
  "memorize_bible_verses_web_app";

const REQUEST_TIMEOUT_MS = 15_000;

const endpointCaches = new Set<{ clear: () => void }>();

function createEndpointCache<T>() {
  const endpointCache = new Map<string, Promise<T>>();
  endpointCaches.add(endpointCache);
  return endpointCache;
}

const bookListCache =
  createEndpointCache<ReturnType<typeof BookListSchema.parse>>();
const chapterVerseListCache =
  createEndpointCache<ReturnType<typeof ChapterVerseListSchema.parse>>();
const bibleVerseCache =
  createEndpointCache<ReturnType<typeof BibleVerseSchema.parse>>();
const verseOfTheDayListCache =
  createEndpointCache<ReturnType<typeof VerseOfTheDayListSchema.parse>>();
const awanaBookVerseListCache =
  createEndpointCache<ReturnType<typeof AwanaBookVerseListSchema.parse>>();

type QueryParameters = Record<string, string | string[] | number | boolean>;

type BuildGetRequestURLOptions = {
  pathname: string;
  queryParameters?: QueryParameters;
};

type FetchJSONWithCacheOptions<T> = {
  cache: Map<string, Promise<T>>;
  pathname: string;
  queryParameters?: QueryParameters;
  parse: (jsonData: unknown) => T;
};

function assert(
  condition: unknown,
  message = "Assertion failed",
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function buildGetRequestURL({
  pathname,
  queryParameters = {},
}: BuildGetRequestURLOptions) {
  const urlObject = new URL(pathname, API_BASE_URL);
  for (const [key, value] of Object.entries(queryParameters)) {
    if (Array.isArray(value)) {
      for (const valueFromArray of value) {
        urlObject.searchParams.append(key, valueFromArray);
      }
    } else {
      urlObject.searchParams.set(key, String(value));
    }
  }

  return urlObject;
}

async function fetchWithTimeout(url: URL, headers?: HeadersInit) {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, { headers, signal: abortController.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Request timed out. Please try again.", { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseErrorDescription(response: Response) {
  try {
    const errorBody: unknown = await response.json();
    if (
      errorBody &&
      typeof errorBody === "object" &&
      "errorDescription" in errorBody &&
      typeof errorBody.errorDescription === "string" &&
      errorBody.errorDescription.trim()
    ) {
      return errorBody.errorDescription;
    }
  } catch {
    // Non-JSON or empty error body falls back to HTTP status message
  }
}

async function resolveResponseToJSON(response: Response): Promise<unknown> {
  if (!response.ok) {
    if (response.status === 400 || response.status === 404) {
      const errorDescription = await parseErrorDescription(response);
      if (errorDescription) {
        throw new Error(errorDescription);
      }
    }
    throw new Error(`response status: ${response.status}`);
  }

  return response.json();
}

function extractDataField(jsonData: unknown, apiName: string) {
  assert(
    jsonData && typeof jsonData === "object" && "data" in jsonData,
    `expected ${apiName} API to return an object containing a "data" key`,
  );
  return jsonData.data;
}

async function fetchJSONWithCache<T>({
  cache,
  pathname,
  queryParameters,
  parse,
}: FetchJSONWithCacheOptions<T>): Promise<T> {
  const url = buildGetRequestURL({ pathname, queryParameters });

  let requestPromise = cache.get(url.href);
  if (!requestPromise) {
    requestPromise = (async () => {
      const response = await fetchWithTimeout(url, {
        "Application-User-Id": APPLICATION_USER_ID,
      });
      const jsonData = await resolveResponseToJSON(response);
      return parse(jsonData);
    })();
    cache.set(url.href, requestPromise);
  }

  try {
    return await requestPromise;
  } catch (error) {
    if (cache.get(url.href) === requestPromise) {
      cache.delete(url.href);
    }
    throw error;
  }
}

export function clearApiCache() {
  for (const endpointCache of endpointCaches) {
    endpointCache.clear();
  }
}

type FetchBookListOptions = {
  bibleId: string;
  includeChapters?: boolean;
  includeChaptersAndSections?: boolean;
};

export function fetchBookListWithCache({
  bibleId,
  includeChapters = false,
  includeChaptersAndSections = false,
}: FetchBookListOptions) {
  return fetchJSONWithCache({
    cache: bookListCache,
    pathname: `/api/v1/bibles/${encodeURIComponent(bibleId)}/books`,
    queryParameters: { includeChapters, includeChaptersAndSections },
    parse: (jsonData) =>
      BookListSchema.parse(extractDataField(jsonData, "Books")),
  });
}

type FetchChapterVerseListOptions = {
  bibleId: string;
  chapterId: string;
};

export function fetchChapterVerseListWithCache({
  bibleId,
  chapterId,
}: FetchChapterVerseListOptions) {
  return fetchJSONWithCache({
    cache: chapterVerseListCache,
    pathname: `/api/v1/bibles/${encodeURIComponent(bibleId)}/chapters/${encodeURIComponent(chapterId)}/verses`,
    parse: (jsonData) =>
      ChapterVerseListSchema.parse(extractDataField(jsonData, "Chapter")),
  });
}

type FetchBibleVerseOptions = {
  bibleId: string;
  verseReference: string;
  includeTitles: boolean;
};

export function fetchBibleVerseWithCache({
  bibleId,
  verseReference,
  includeTitles,
}: FetchBibleVerseOptions) {
  return fetchJSONWithCache({
    cache: bibleVerseCache,
    pathname: `/api/v1/bibles/${encodeURIComponent(bibleId)}/passages/verse-reference`,
    queryParameters: { verseReference, includeTitles },
    parse: (jsonData) =>
      BibleVerseSchema.parse(extractDataField(jsonData, "Bible Verse")),
  });
}

type FetchBibleVerseOfTheDayOptions = {
  bibleId: string;
  // ISO8601 date with timezone offset
  date: string;
};

export function fetchBibleVerseOfTheDayWithCache({
  bibleId,
  date,
}: FetchBibleVerseOfTheDayOptions) {
  return fetchJSONWithCache({
    cache: bibleVerseCache,
    pathname: `/api/v1/bibles/${encodeURIComponent(bibleId)}/verse-of-the-day`,
    queryParameters: { date },
    parse: (jsonData) =>
      BibleVerseSchema.parse(extractDataField(jsonData, "Verse of the Day")),
  });
}

type FetchVerseOfTheDayVerseListOptions = {
  year: string;
};

export function fetchVerseOfTheDayVerseListWithCache({
  year,
}: FetchVerseOfTheDayVerseListOptions) {
  return fetchJSONWithCache({
    cache: verseOfTheDayListCache,
    pathname: "/api/v1/verse-of-the-day/verse-list",
    queryParameters: { year },
    parse: (jsonData) => {
      assert(
        Array.isArray(jsonData),
        "expected Verse of the Day List API to return an array",
      );
      return VerseOfTheDayListSchema.parse(jsonData);
    },
  });
}

type FetchAwanaBookOptions = {
  awanaBookId: string;
};

export function fetchAwanaBookVerseListWithCache({
  awanaBookId,
}: FetchAwanaBookOptions) {
  return fetchJSONWithCache({
    cache: awanaBookVerseListCache,
    pathname: `/api/v1/awana-books/${encodeURIComponent(awanaBookId)}`,
    queryParameters: { includeVerses: true },
    parse: (jsonData) => {
      assert(
        jsonData && typeof jsonData === "object",
        "expected Awana Book Verse List API to return an object",
      );
      return AwanaBookVerseListSchema.parse(jsonData);
    },
  });
}

export async function fetchHealthCheck() {
  try {
    const url = buildGetRequestURL({ pathname: "/health" });
    const response = await fetchWithTimeout(url);
    const jsonData = await resolveResponseToJSON(response);
    assert(
      jsonData && typeof jsonData === "object" && "status" in jsonData,
      "unexpected JSON",
    );
    if (jsonData.status === "DOWN") {
      throw new Error("status is down");
    }
    return HealthCheckSchema.parse(jsonData);
  } catch (error) {
    throw new Error("health check returned an unexpected response", {
      cause: error,
    });
  }
}
