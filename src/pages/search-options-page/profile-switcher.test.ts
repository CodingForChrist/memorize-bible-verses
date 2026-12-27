import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./profile-switcher";
import type { ProfileSwitcher } from "./profile-switcher";
import type { ProfileManagePanel } from "./profile-manage-panel";
import { CUSTOM_EVENT } from "../../constants";
import { getActiveSession, getSessions } from "../../services/sessions";

describe("<profile-switcher>", () => {
  let element: ProfileSwitcher;

  beforeEach(() => {
    localStorage.clear();
    element = document.createElement("profile-switcher") as ProfileSwitcher;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    localStorage.clear();
  });

  test("creates, switches, renames, and deletes profiles with update-session events", async () => {
    await element.updateComplete;
    const sessionHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.UPDATE_SESSION, sessionHandler);

    // Open manage panel
    const manageButton = element.shadowRoot!.querySelector(
      ".manage-toggle",
    ) as HTMLButtonElement;
    manageButton.click();
    await element.updateComplete;

    const managePanel = element.shadowRoot!.querySelector(
      "profile-manage-panel",
    ) as ProfileManagePanel;
    await managePanel.updateComplete;

    // Rename default profile to Micah
    const renameInput = managePanel.shadowRoot!.querySelector(
      "#rename-profile-name",
    ) as HTMLInputElement;
    renameInput.value = "Micah";
    renameInput.dispatchEvent(new Event("input"));
    renameInput.closest("form")!.dispatchEvent(new Event("submit"));
    await element.updateComplete;
    await managePanel.updateComplete;

    expect(getActiveSession().name).toBe("Micah");
    expect(sessionHandler).toHaveBeenCalledTimes(1);

    // Cannot delete the only remaining profile
    expect(managePanel.shadowRoot!.querySelector(".delete-button")).toBeNull();

    // Add Delilah
    const newProfileInput = managePanel.shadowRoot!.querySelector(
      "#new-profile-name",
    ) as HTMLInputElement;
    newProfileInput.value = "Delilah";
    newProfileInput.dispatchEvent(new Event("input"));
    newProfileInput.closest("form")!.dispatchEvent(new Event("submit"));
    await element.updateComplete;
    await managePanel.updateComplete;

    expect(getSessions().map((session) => session.name)).toEqual([
      "Micah",
      "Delilah",
    ]);
    expect(getActiveSession().name).toBe("Delilah");
    expect(sessionHandler).toHaveBeenCalledTimes(2);

    // Switch back to Micah using dropdown
    const select = element.shadowRoot!.querySelector(
      "select",
    ) as HTMLSelectElement;
    const micahId = getSessions()[0].id;
    select.value = micahId;
    select.dispatchEvent(new Event("change"));
    await element.updateComplete;
    await managePanel.updateComplete;

    expect(getActiveSession().name).toBe("Micah");
    expect(sessionHandler).toHaveBeenCalledTimes(3);

    // Delete Micah via two-step confirmation
    const deleteButton = managePanel.shadowRoot!.querySelector(
      ".delete-button",
    ) as HTMLButtonElement;
    deleteButton.click();
    await managePanel.updateComplete;
    expect(managePanel.shadowRoot!.textContent).toContain(
      "Delete Micah and their points?",
    );

    const confirmButton = managePanel.shadowRoot!.querySelector(
      ".delete-row button.primary",
    ) as HTMLButtonElement;
    confirmButton.click();
    await element.updateComplete;
    await managePanel.updateComplete;

    expect(getSessions().map((session) => session.name)).toEqual(["Delilah"]);
    expect(getActiveSession().name).toBe("Delilah");
    expect(managePanel.shadowRoot!.activeElement).toBe(renameInput);
    expect(sessionHandler).toHaveBeenCalledTimes(4);
  });

  test("shows validation error when profile name is fewer than two characters and clears on input", async () => {
    await element.updateComplete;
    const manageButton = element.shadowRoot!.querySelector(
      ".manage-toggle",
    ) as HTMLButtonElement;
    manageButton.click();
    await element.updateComplete;

    const managePanel = element.shadowRoot!.querySelector(
      "profile-manage-panel",
    ) as ProfileManagePanel;
    await managePanel.updateComplete;

    // Rename validation
    const renameInput = managePanel.shadowRoot!.querySelector(
      "#rename-profile-name",
    ) as HTMLInputElement;
    renameInput.value = "A";
    renameInput.dispatchEvent(new Event("input"));
    renameInput.closest("form")!.dispatchEvent(new Event("submit"));
    await managePanel.updateComplete;

    const renameFeedback = renameInput
      .closest("form")!
      .querySelector(".invalid-feedback")!;
    expect(renameInput.classList.contains("invalid")).toBe(true);
    expect(renameInput.getAttribute("aria-invalid")).toBe("true");
    expect(renameInput.getAttribute("aria-describedby")).toBe(
      "rename-profile-error",
    );
    expect(renameFeedback.id).toBe("rename-profile-error");
    expect(renameFeedback.classList.contains("hidden")).toBe(false);
    expect(renameFeedback.textContent?.trim()).toBe(
      "Name must be at least 2 characters long.",
    );

    renameInput.value = "Ab";
    renameInput.dispatchEvent(new Event("input"));
    await managePanel.updateComplete;
    expect(renameInput.classList.contains("invalid")).toBe(false);
    expect(renameInput.hasAttribute("aria-describedby")).toBe(false);
    expect(renameFeedback.classList.contains("hidden")).toBe(true);

    // Add validation (trimmed length < 2)
    const newProfileInput = managePanel.shadowRoot!.querySelector(
      "#new-profile-name",
    ) as HTMLInputElement;
    newProfileInput.value = "  J  ";
    newProfileInput.dispatchEvent(new Event("input"));
    newProfileInput.closest("form")!.dispatchEvent(new Event("submit"));
    await managePanel.updateComplete;

    const addFeedback = newProfileInput
      .closest("form")!
      .querySelector(".invalid-feedback")!;
    expect(newProfileInput.classList.contains("invalid")).toBe(true);
    expect(newProfileInput.getAttribute("aria-describedby")).toBe(
      "new-profile-error",
    );
    expect(addFeedback.id).toBe("new-profile-error");
    expect(addFeedback.classList.contains("hidden")).toBe(false);
    expect(addFeedback.textContent?.trim()).toBe(
      "Name must be at least 2 characters long.",
    );
    expect(getSessions()).toHaveLength(1);
  });

  test("shows validation error when adding or renaming to a duplicate profile name", async () => {
    await element.updateComplete;
    const manageButton = element.shadowRoot!.querySelector(
      ".manage-toggle",
    ) as HTMLButtonElement;
    manageButton.click();
    await element.updateComplete;

    const managePanel = element.shadowRoot!.querySelector(
      "profile-manage-panel",
    ) as ProfileManagePanel;
    await managePanel.updateComplete;

    const renameInput = managePanel.shadowRoot!.querySelector(
      "#rename-profile-name",
    ) as HTMLInputElement;
    renameInput.value = "Micah";
    renameInput.dispatchEvent(new Event("input"));
    renameInput.closest("form")!.dispatchEvent(new Event("submit"));
    await element.updateComplete;
    await managePanel.updateComplete;

    // Adding a case-insensitive duplicate shows an error
    const newProfileInput = managePanel.shadowRoot!.querySelector(
      "#new-profile-name",
    ) as HTMLInputElement;
    newProfileInput.value = "micah";
    newProfileInput.dispatchEvent(new Event("input"));
    newProfileInput.closest("form")!.dispatchEvent(new Event("submit"));
    await managePanel.updateComplete;

    const addFeedback = newProfileInput
      .closest("form")!
      .querySelector(".invalid-feedback")!;
    expect(newProfileInput.classList.contains("invalid")).toBe(true);
    expect(addFeedback.textContent?.trim()).toBe(
      "A profile with that name already exists.",
    );
    expect(getSessions()).toHaveLength(1);

    // Add Delilah, then try renaming Delilah to Micah
    newProfileInput.value = "Delilah";
    newProfileInput.dispatchEvent(new Event("input"));
    newProfileInput.closest("form")!.dispatchEvent(new Event("submit"));
    await element.updateComplete;
    await managePanel.updateComplete;

    renameInput.value = "MICAH";
    renameInput.dispatchEvent(new Event("input"));
    renameInput.closest("form")!.dispatchEvent(new Event("submit"));
    await managePanel.updateComplete;

    const renameFeedback = renameInput
      .closest("form")!
      .querySelector(".invalid-feedback")!;
    expect(renameInput.classList.contains("invalid")).toBe(true);
    expect(renameFeedback.textContent?.trim()).toBe(
      "A profile with that name already exists.",
    );
    expect(getActiveSession().name).toBe("Delilah");
  });
});
