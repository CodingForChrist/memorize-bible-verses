import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  resetStorageWarningDismissed,
  type StorageWarningBanner,
} from "./storage-warning-banner";
import { CUSTOM_EVENT } from "../constants";
import { clearLocalStorageFallback } from "../services/local-storage";

describe("<storage-warning-banner>", () => {
  let banner: StorageWarningBanner;

  beforeEach(() => {
    localStorage.clear();
    clearLocalStorageFallback();
    resetStorageWarningDismissed();
  });

  afterEach(() => {
    banner?.remove();
    localStorage.clear();
    clearLocalStorageFallback();
    resetStorageWarningDismissed();
    vi.restoreAllMocks();
  });

  async function mountBanner() {
    banner = document.createElement(
      "storage-warning-banner",
    ) as StorageWarningBanner;
    document.body.append(banner);
    await banner.updateComplete;
    return banner;
  }

  test("stays hidden when localStorage is available", async () => {
    await mountBanner();
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeNull();
  });

  test("shows warning when localStorage is unavailable on mount and allows dismissing", async () => {
    const setItemSpy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage disabled", "SecurityError");
      });

    try {
      await mountBanner();

      const alert = banner.shadowRoot!.querySelector("alert-message");
      expect(alert).toBeTruthy();
      expect(alert?.textContent).toContain(
        "Changes won't be saved after you close this tab.",
      );

      const dismissButton = banner.shadowRoot!.querySelector(
        ".storage-warning-dismiss",
      ) as HTMLButtonElement;
      dismissButton.click();
      await banner.updateComplete;

      expect(banner.shadowRoot!.querySelector("alert-message")).toBeNull();
    } finally {
      setItemSpy.mockRestore();
    }
  });

  test("reacts to local-storage-status events for failure, recovery, and subsequent failure", async () => {
    await mountBanner();
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeNull();

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, {
        detail: { isAvailable: false },
      }),
    );
    await banner.updateComplete;
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeTruthy();

    const dismissButton = banner.shadowRoot!.querySelector(
      ".storage-warning-dismiss",
    ) as HTMLButtonElement;
    dismissButton.click();
    await banner.updateComplete;
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeNull();

    // A newly mounted banner stays dismissed during the same failure episode
    banner.remove();
    await mountBanner();
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeNull();

    // Recovery followed by a new failure should show the warning again
    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, {
        detail: { isAvailable: true },
      }),
    );
    await banner.updateComplete;
    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, {
        detail: { isAvailable: false },
      }),
    );
    await banner.updateComplete;
    expect(banner.shadowRoot!.querySelector("alert-message")).toBeTruthy();
  });

  test("removes global status listener when disconnected", async () => {
    await mountBanner();
    banner.remove();

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOCAL_STORAGE_STATUS, {
        detail: { isAvailable: false },
      }),
    );

    expect(banner.isLocalStorageAvailable).toBe(true);
  });
});
