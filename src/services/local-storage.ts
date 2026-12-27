import { logger } from "./logger";

const fallbackStorage = new Map<string, string>();
const supportTestKey = "__local_storage_test__";

function formatErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function logLocalStorageSupport() {
  try {
    localStorage.setItem(supportTestKey, "1");
    localStorage.removeItem(supportTestKey);
    logger.info({ message: "Local storage is supported" });
    return true;
  } catch (error) {
    logger.warn({
      message: "Local storage is not supported; using in-memory fallback",
      payload: { errorMessage: formatErrorMessage(error) },
    });
    return false;
  }
}

export function getLocalStorageItem(key: string): unknown {
  let rawValue: string | undefined;

  try {
    rawValue = localStorage.getItem(key) ?? fallbackStorage.get(key);
  } catch {
    rawValue = fallbackStorage.get(key);
  }

  if (!rawValue) {
    return;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    // Ignore malformed JSON and treat the entry as missing
  }
}

export function setLocalStorageItem(key: string, value: unknown) {
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return;
  }

  try {
    localStorage.setItem(key, serialized);
    fallbackStorage.delete(key);
  } catch {
    fallbackStorage.set(key, serialized);
  }
}

export function clearLocalStorageFallback() {
  fallbackStorage.clear();
}
