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

const cache = new Map<string, Promise<Response>>();

async function resolveResponseToJSON(responsePromise: Promise<Response>) {
  const response = await responsePromise;
  if (!response.ok) {
    if ([400, 404].includes(response.status)) {
      const { errorDescription } = await response.clone().json();
      throw new Error(errorDescription);
    }
    throw new Error(`response status: ${response.status}`);
  }

  const json = await response.clone().json();
  return json as unknown;
}

function assert(
  condition: unknown,
  message = "Assertion failed",
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

type buildGetRequestURLOptions = {
  pathname: string;
  queryParameters: Record<string, string | string[] | number | boolean>;
};

function buildGetRequestURL({
  pathname,
  queryParameters = {},
}: buildGetRequestURLOptions) {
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

type FetchBookListOptions = {
  bibleId: string;
  includeChapters: boolean;
  includeChaptersAndSections: boolean;
};

export async function fetchBookListWithCache({
  bibleId,
  includeChapters = false,
  includeChaptersAndSections = false,
}: FetchBookListOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/bibles/${bibleId}/books`,
    queryParameters: { includeChapters, includeChaptersAndSections },
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }

  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && typeof jsonData === "object" && "data" in jsonData,
      'expected Books API to return an object containing a "data" key',
    );

    return BookListSchema.parse(jsonData.data);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

type FetchChapterVerseListOptions = {
  bibleId: string;
  chapterId: string;
};

export async function fetchChapterVerseListWithCache({
  bibleId,
  chapterId,
}: FetchChapterVerseListOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/bibles/${bibleId}/chapters/${chapterId}/verses`,
    queryParameters: {},
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }

  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && typeof jsonData === "object" && "data" in jsonData,
      'expected Chapter API to return an object containing a "data" key',
    );

    return ChapterVerseListSchema.parse(jsonData.data);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

type FetchBibleVerseOptions = {
  bibleId: string;
  verseReference: string;
  includeTitles: boolean;
};

export async function fetchBibleVerseWithCache({
  bibleId,
  verseReference,
  includeTitles,
}: FetchBibleVerseOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/bibles/${bibleId}/passages/verse-reference`,
    queryParameters: { verseReference, includeTitles },
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }
  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && typeof jsonData === "object" && "data" in jsonData,
      "expected Bible Verse API to return an object",
    );
    return BibleVerseSchema.parse(jsonData.data);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

type FetchBibleVerseOfTheDayOptions = {
  bibleId: string;
  // ISO8601 date with timezone offset
  date: string;
};

export async function fetchBibleVerseOfTheDayWithCache({
  bibleId,
  date,
}: FetchBibleVerseOfTheDayOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/bibles/${bibleId}/verse-of-the-day`,
    queryParameters: { date },
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }

  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && typeof jsonData === "object" && "data" in jsonData,
      'expected Verse of the Day API to return an object containing a "data" key',
    );

    return BibleVerseSchema.parse(jsonData.data);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

type FetchVerseOfTheDayVerseListOptions = {
  year: string;
};

export async function fetchVerseOfTheDayVerseListWithCache({
  year,
}: FetchVerseOfTheDayVerseListOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/verse-of-the-day/verse-list`,
    queryParameters: { year },
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      method: "POST",
      body: JSON.stringify({
        year,
      }),
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }
  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && Array.isArray(jsonData),
      "expected Verse of the Day List API to return an array",
    );
    return VerseOfTheDayListSchema.parse(jsonData);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

type FetchAwanaBookOptions = {
  awanaBookId: string;
};

export async function fetchAwanaBookVerseListWithCache({
  awanaBookId,
}: FetchAwanaBookOptions) {
  const url = buildGetRequestURL({
    pathname: `/api/v1/awana-books/${awanaBookId}`,
    queryParameters: { includeVerses: true },
  });

  const cacheResult = cache.get(url.href);
  let responsePromise: Promise<Response>;

  if (cacheResult) {
    responsePromise = cacheResult;
  } else {
    responsePromise = fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "Application-User-Id": APPLICATION_USER_ID,
      },
    });

    cache.set(url.href, responsePromise);
  }
  try {
    const jsonData = await resolveResponseToJSON(responsePromise);
    assert(
      jsonData && typeof jsonData === "object",
      "expected Awana Book Verse List API to return an object",
    );
    return AwanaBookVerseListSchema.parse(jsonData);
  } catch (error) {
    cache.delete(url.href);
    throw error;
  }
}

export async function fetchHealthCheck() {
  try {
    const responsePromise = fetch(`${API_BASE_URL}/health`, {
      headers: {
        "Content-Type": "application/json",
      },
    });
    const jsonData = await resolveResponseToJSON(responsePromise);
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
