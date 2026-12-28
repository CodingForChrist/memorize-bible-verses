import { logger } from "./logger";

const memoryStorage = new Map<string, string>();
const supportTestKey = "__local_storage_test__";
const supportState: { supported?: boolean; errorMessage?: string } = {};

function formatErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function parseJson(rawValue: string | undefined): unknown {
  if (!rawValue) {
    return;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    // Ignore malformed JSON and treat the entry as missing
  }
}

export function isLocalStorageSupported() {
  if (supportState.supported !== undefined) {
    return supportState.supported;
  }

  try {
    localStorage.setItem(supportTestKey, "1");
    localStorage.removeItem(supportTestKey);
    supportState.supported = true;
    supportState.errorMessage = undefined;
  } catch (error) {
    supportState.supported = false;
    supportState.errorMessage = formatErrorMessage(error);
  }

  return supportState.supported;
}

export function logLocalStorageSupport() {
  if (isLocalStorageSupported()) {
    logger.info({ message: "Local storage is supported" });
    return true;
  }

  logger.warn({
    message: "Local storage is not supported; using in-memory fallback",
    payload: { errorMessage: supportState.errorMessage },
  });
  return false;
}

export function readFromLocalStorage(key: string): unknown {
  const rawValue = localStorage.getItem(key) ?? undefined;
  return parseJson(rawValue);
}

export function writeToLocalStorage(key: string, value: unknown) {
  const serialized = JSON.stringify(value);
  localStorage.setItem(key, serialized);
}

export function readFromMemory(key: string): unknown {
  return parseJson(memoryStorage.get(key));
}

export function writeToMemory(key: string, value: unknown) {
  const serialized = JSON.stringify(value);
  memoryStorage.set(key, serialized);
}

export function getLocalStorageItem(key: string): unknown {
  if (!isLocalStorageSupported() || memoryStorage.has(key)) {
    return readFromMemory(key);
  }

  try {
    return readFromLocalStorage(key);
  } catch {
    return readFromMemory(key);
  }
}

export function setLocalStorageItem(key: string, value: unknown) {
  if (!isLocalStorageSupported()) {
    try {
      writeToMemory(key, value);
    } catch {
      // Ignore values that cannot be serialized to JSON
    }
    return;
  }

  try {
    writeToLocalStorage(key, value);
    memoryStorage.delete(key);
  } catch {
    try {
      writeToMemory(key, value);
    } catch {
      // Ignore values that cannot be serialized to JSON
    }
  }
}

export function clearLocalStorageFallback() {
  memoryStorage.clear();
  supportState.supported = undefined;
  supportState.errorMessage = undefined;
}
