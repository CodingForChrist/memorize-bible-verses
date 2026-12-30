import { CUSTOM_EVENT } from "../constants";
import { logger } from "./logger";

const memoryStorage = new Map<string, string>();
const supportTestKey = "__local_storage_test__";
const supportState: {
  supported?: boolean;
  errorMessage?: string;
  writeFailed: boolean;
} = { writeFailed: false };

function notifyLocalStorageStatus(isAvailable: boolean) {
  dispatchEvent(
    new CustomEvent(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, {
      detail: { isAvailable },
    }),
  );
}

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

export function isLocalStorageAvailable() {
  return isLocalStorageSupported() && !supportState.writeFailed;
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
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    // Ignore values that cannot be serialized to JSON without marking storage unavailable
    return;
  }

  if (!isLocalStorageSupported()) {
    memoryStorage.set(key, serialized);
    return;
  }

  try {
    localStorage.setItem(key, serialized);
    memoryStorage.delete(key);
    if (supportState.writeFailed && memoryStorage.size === 0) {
      supportState.writeFailed = false;
      notifyLocalStorageStatus(true);
    }
  } catch (error) {
    const wasWriteFailed = supportState.writeFailed;
    supportState.writeFailed = true;
    if (!wasWriteFailed) {
      logger.warn({
        message: "Failed to write to local storage; using in-memory fallback",
        payload: {
          key,
          errorMessage: formatErrorMessage(error),
        },
      });
      notifyLocalStorageStatus(false);
    }

    memoryStorage.set(key, serialized);
  }
}

export function clearLocalStorageFallback() {
  memoryStorage.clear();
  supportState.supported = undefined;
  supportState.errorMessage = undefined;
  supportState.writeFailed = false;
}
