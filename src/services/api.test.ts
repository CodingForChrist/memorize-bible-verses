import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearApiCache,
  fetchBibleVerseWithCache,
  fetchBookListWithCache,
  fetchHealthCheck,
} from "./api";

const sampleVersePayload = {
  data: {
    id: "JHN.3.16",
    reference: "John 3:16",
    bibleId: "bba9f40183526463-01",
    verseCount: 1,
    textContent: "For God so loved the world.",
    citationText: "BSB",
    content: [
      {
        type: "tag",
        name: "para",
        attrs: { style: "p" },
        items: [{ type: "text", text: "For God so loved the world." }],
      },
    ],
  },
};

function createJsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

describe("api service", () => {
  beforeEach(() => {
    clearApiCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("caches parsed response and reuses the same result without re-fetching", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(createJsonResponse(sampleVersePayload));
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchBibleVerseWithCache({
      bibleId: "bible/id",
      verseReference: "John 3:16",
      includeTitles: false,
    });
    const second = await fetchBibleVerseWithCache({
      bibleId: "bible/id",
      verseReference: "John 3:16",
      includeTitles: false,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);

    const [requestUrl, requestInit] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toContain(
      "/api/v1/bibles/bible%2Fid/passages/verse-reference",
    );
    expect(requestInit?.headers).toEqual({
      "Application-User-Id": "memorize_bible_verses_web_app",
    });
  });

  test("uses errorDescription for 400/404 JSON errors and evicts failed entry from cache", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse({ errorDescription: "Verse not found" }, 404),
      )
      .mockResolvedValueOnce(createJsonResponse(sampleVersePayload));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchBibleVerseWithCache({
        bibleId: "bible-1",
        verseReference: "Fake 1:1",
        includeTitles: false,
      }),
    ).rejects.toThrow("Verse not found");

    const retryResult = await fetchBibleVerseWithCache({
      bibleId: "bible-1",
      verseReference: "Fake 1:1",
      includeTitles: false,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(retryResult.reference).toBe("John 3:16");
  });

  test("falls back to HTTP status when a 404 response is not JSON", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Not Found", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      fetchBookListWithCache({ bibleId: "bible-1" }),
    ).rejects.toThrow("response status: 404");
  });

  test("times out hung requests and evicts them from cache", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<typeof fetch>((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const requestPromise = fetchBookListWithCache({ bibleId: "bible-1" });
    const rejectionAssertion = expect(requestPromise).rejects.toThrow(
      "Request timed out. Please try again.",
    );

    await vi.advanceTimersByTimeAsync(15_000);
    await rejectionAssertion;

    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        data: [{ id: "GEN", name: "Genesis" }],
      }),
    );
    const books = await fetchBookListWithCache({ bibleId: "bible-1" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(books).toEqual([{ id: "GEN", name: "Genesis" }]);
  });

  test("fetchHealthCheck parses valid status and rejects when DOWN", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse({
          status: "UP",
          version: "1.2.3",
          timestamp: 1_700_000_000_000,
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          status: "DOWN",
          version: "1.2.3",
          timestamp: 1_700_000_000_000,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchHealthCheck()).resolves.toEqual({
      status: "UP",
      version: "1.2.3",
      timestamp: 1_700_000_000_000,
    });
    await expect(fetchHealthCheck()).rejects.toThrow(
      "health check returned an unexpected response",
    );
  });
});
