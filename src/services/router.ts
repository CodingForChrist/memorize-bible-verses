import { PAGE_NAME, type PageName } from "../constants";

const pageNames = new Set<string>(Object.values(PAGE_NAME));

function isPageName(value: string): value is PageName {
  return pageNames.has(value);
}

export function getStateFromURL() {
  if (!location.hash) {
    return;
  }

  const pathNameWithQueryString = location.hash.replace("#", "");
  const url = new URL(pathNameWithQueryString, location.origin);
  const pathName = url.pathname.replace("/", "");

  if (!isPageName(pathName)) {
    return;
  }

  return {
    pageName: pathName,
    verse: url.searchParams.get("verse") ?? undefined,
    translation: url.searchParams.get("translation") ?? undefined,
  };
}

export function setStateInURL({
  pageName,
  verse,
  translation,
  shouldUpdateBrowserHistory,
}: {
  pageName: PageName;
  verse?: string;
  translation?: string;
  shouldUpdateBrowserHistory?: boolean;
}) {
  const url = getURLWithoutHash();
  url.pathname = `/memorize-bible-verses/${pageName}`;
  url.hash = "";

  if (translation) {
    url.searchParams.set("translation", translation);
  } else if (translation === "") {
    url.searchParams.delete("translation");
  }
  if (verse) {
    url.searchParams.set("verse", verse);
  }

  if (shouldUpdateBrowserHistory) {
    history.pushState({}, "", convertToHashURL(url));
  } else {
    history.replaceState({}, "", convertToHashURL(url));
  }
}

export function deleteUnknownParametersInURL() {
  const allowedParameters = new Set(["translation", "verse"]);
  const url = getURLWithoutHash();

  const parametersToDelete = [];
  for (const [key] of url.searchParams.entries()) {
    if (!allowedParameters.has(key)) {
      parametersToDelete.push(key);
    }
  }

  // exit early when all params are valid
  if (parametersToDelete.length === 0) {
    return;
  }

  for (const parameter of parametersToDelete) {
    url.searchParams.delete(parameter);
  }

  history.replaceState({}, "", convertToHashURL(url));
}

function getURLWithoutHash() {
  const urlWithoutHash = location.href.replace(
    "/memorize-bible-verses/#/",
    "/memorize-bible-verses/",
  );

  return new URL(urlWithoutHash);
}

function convertToHashURL(url: URL) {
  return url.href.replace(
    "/memorize-bible-verses/",
    "/memorize-bible-verses/#/",
  );
}
