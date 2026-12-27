import { describe, expect, test, beforeEach, vi } from "vitest";

import {
  getStateFromURL,
  setStateInURL,
  deleteUnknownParametersInURL,
} from "./router";

function stubLocationData({ hash }: { hash: string }) {
  const {
    origin,
    pathname,
    href,
    hash: hashValue,
  } = new URL(hash, `http://localhost:3000/memorize-bible-verses/`);
  vi.stubGlobal("location", {
    ...location,
    origin,
    pathname,
    href,
    hash: hashValue,
  });
}

describe("getStateFromURL()", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  test("should return undefined for url with no hash", () => {
    stubLocationData({ hash: "" });

    expect(getStateFromURL()).toBeUndefined();
  });

  test("should return undefined for an invalid page name", () => {
    stubLocationData({ hash: "#/invalid-page-name" });
    expect(getStateFromURL()).toBeUndefined();
  });

  test("should return valid page name", () => {
    stubLocationData({ hash: "#/instructions" });
    expect(getStateFromURL()?.pageName).toBe("instructions");
  });

  test("should return valid page name, translation, and verse", () => {
    stubLocationData({
      hash: "#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10",
    });

    expect(getStateFromURL()).toEqual({
      pageName: "verses-for-awana",
      translation: "NASB 1995",
      verse: "Psalm 9:10",
    });
  });
});

describe("setStateInURL()", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  test("should add page name to url with no hash", () => {
    stubLocationData({
      hash: "",
    });

    const pushStateSpy = vi.spyOn(history, "pushState");
    setStateInURL({
      pageName: "instructions",
      shouldUpdateBrowserHistory: true,
    });

    expect(pushStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "http://localhost:3000/memorize-bible-verses/#/instructions",
    );
  });

  test("should call replaceState when shouldUpdateBrowserHistory is false", () => {
    stubLocationData({
      hash: "",
    });

    const replaceStateSpy = vi.spyOn(history, "replaceState");
    setStateInURL({
      pageName: "instructions",
      shouldUpdateBrowserHistory: false,
    });

    expect(replaceStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "http://localhost:3000/memorize-bible-verses/#/instructions",
    );
  });

  test("should preserve existing parameters", () => {
    stubLocationData({
      hash: "#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10",
    });

    const pushStateSpy = vi.spyOn(history, "pushState");
    setStateInURL({
      pageName: "advanced-search",
      verse: "John 3:16",
      shouldUpdateBrowserHistory: true,
    });

    expect(pushStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "http://localhost:3000/memorize-bible-verses/#/advanced-search?translation=NASB+1995&verse=John+3%3A16",
    );
  });

  test("should remove translation parameter when translation is an empty string", () => {
    stubLocationData({
      hash: "#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10",
    });

    const replaceStateSpy = vi.spyOn(history, "replaceState");
    setStateInURL({
      pageName: "verses-for-awana",
      translation: "",
      shouldUpdateBrowserHistory: false,
    });

    expect(replaceStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "http://localhost:3000/memorize-bible-verses/#/verses-for-awana?verse=Psalm+9%3A10",
    );
  });
});

describe("deleteUnknownParametersInURL()", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  test("should not update url when there is no hash", () => {
    stubLocationData({
      hash: "",
    });

    const replaceStateSpy = vi.spyOn(history, "replaceState");
    deleteUnknownParametersInURL();

    expect(replaceStateSpy).not.toHaveBeenCalled();
  });

  test("should not update url when all params are valid", () => {
    stubLocationData({
      hash: "#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10",
    });

    const replaceStateSpy = vi.spyOn(history, "replaceState");
    deleteUnknownParametersInURL();

    expect(replaceStateSpy).not.toHaveBeenCalled();
  });

  test("should remove unknown parameters", () => {
    stubLocationData({
      hash: "#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10&unknown-parameter=1&tracking=12345",
    });

    const replaceStateSpy = vi.spyOn(history, "replaceState");
    deleteUnknownParametersInURL();

    expect(replaceStateSpy).toHaveBeenCalledWith(
      {},
      "",
      "http://localhost:3000/memorize-bible-verses/#/verses-for-awana?translation=NASB+1995&verse=Psalm+9%3A10",
    );
  });
});
