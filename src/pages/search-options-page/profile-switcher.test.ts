import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./profile-switcher";
import type { ProfileSwitcher } from "./profile-switcher";
import type { ProfileManagePanel } from "./profile-manage-panel";
import type { ProfileNameForm } from "./profile-name-form";
import { CUSTOM_EVENT } from "../../constants";
import { getActiveSession, getSessions } from "../../services/sessions";

function getFormElements(formHost: ProfileNameForm) {
  const input = formHost.shadowRoot!.querySelector("input") as HTMLInputElement;
  const form = formHost.shadowRoot!.querySelector("form") as HTMLFormElement;
  const feedback = formHost.shadowRoot!.querySelector(
    ".invalid-feedback",
  ) as HTMLElement;
  return { input, form, feedback };
}

async function submitProfileName(formHost: ProfileNameForm, name: string) {
  await formHost.updateComplete;
  const { input, form } = getFormElements(formHost);
  input.value = name;
  input.dispatchEvent(new Event("input"));
  form.dispatchEvent(new Event("submit"));
  await formHost.updateComplete;
}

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

  test("prompts default unnamed users to personalize their profile inline", async () => {
    await element.updateComplete;
    const sessionHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.UPDATE_SESSION, sessionHandler);

    const setupForm = element.shadowRoot!.querySelector(
      "profile-name-form",
    ) as ProfileNameForm;
    expect(setupForm).not.toBeNull();
    expect(element.shadowRoot!.querySelector("select")).toBeNull();

    // Validation error on short name
    await submitProfileName(setupForm, "A");
    const { input, feedback } = getFormElements(setupForm);
    expect(input.classList.contains("invalid")).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(
      "setup-profile-name-error",
    );
    expect(feedback.classList.contains("hidden")).toBe(false);
    expect(feedback.textContent?.trim()).toBe(
      "Name must be at least 2 characters long.",
    );

    // Valid name saves, emits update-session, and transitions to switcher
    await submitProfileName(setupForm, "Hannah");
    await element.updateComplete;

    expect(getActiveSession().name).toBe("Hannah");
    expect(sessionHandler).toHaveBeenCalledTimes(1);
    expect(element.shadowRoot!.querySelector("profile-name-form")).toBeNull();
    expect(element.shadowRoot!.querySelector("select")).not.toBeNull();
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

    const [renameForm, addForm] = [
      ...managePanel.shadowRoot!.querySelectorAll("profile-name-form"),
    ] as ProfileNameForm[];

    // Rename default profile to Micah
    await submitProfileName(renameForm, "Micah");
    await element.updateComplete;
    await managePanel.updateComplete;

    expect(getActiveSession().name).toBe("Micah");
    expect(sessionHandler).toHaveBeenCalledTimes(1);

    // Cannot delete the only remaining profile
    expect(managePanel.shadowRoot!.querySelector(".delete-button")).toBeNull();

    // Add Delilah
    await submitProfileName(addForm, "Delilah");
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
    await renameForm.updateComplete;

    expect(getSessions().map((session) => session.name)).toEqual(["Delilah"]);
    expect(getActiveSession().name).toBe("Delilah");
    expect(renameForm.shadowRoot!.activeElement).toBe(
      getFormElements(renameForm).input,
    );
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

    const [renameForm, addForm] = [
      ...managePanel.shadowRoot!.querySelectorAll("profile-name-form"),
    ] as ProfileNameForm[];

    // Rename validation
    await submitProfileName(renameForm, "A");
    const rename = getFormElements(renameForm);
    expect(rename.input.classList.contains("invalid")).toBe(true);
    expect(rename.input.getAttribute("aria-invalid")).toBe("true");
    expect(rename.input.getAttribute("aria-describedby")).toBe(
      "rename-profile-name-error",
    );
    expect(rename.feedback.id).toBe("rename-profile-name-error");
    expect(rename.feedback.classList.contains("hidden")).toBe(false);
    expect(rename.feedback.textContent?.trim()).toBe(
      "Name must be at least 2 characters long.",
    );

    rename.input.value = "Ab";
    rename.input.dispatchEvent(new Event("input"));
    await renameForm.updateComplete;
    expect(rename.input.classList.contains("invalid")).toBe(false);
    expect(rename.input.hasAttribute("aria-describedby")).toBe(false);
    expect(rename.feedback.classList.contains("hidden")).toBe(true);

    // Add validation (trimmed length < 2)
    await submitProfileName(addForm, "  J  ");
    const add = getFormElements(addForm);
    expect(add.input.classList.contains("invalid")).toBe(true);
    expect(add.input.getAttribute("aria-describedby")).toBe(
      "new-profile-name-error",
    );
    expect(add.feedback.id).toBe("new-profile-name-error");
    expect(add.feedback.classList.contains("hidden")).toBe(false);
    expect(add.feedback.textContent?.trim()).toBe(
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

    const [renameForm, addForm] = [
      ...managePanel.shadowRoot!.querySelectorAll("profile-name-form"),
    ] as ProfileNameForm[];

    await submitProfileName(renameForm, "Micah");
    await element.updateComplete;
    await managePanel.updateComplete;

    // Adding a case-insensitive duplicate shows an error
    await submitProfileName(addForm, "micah");
    const add = getFormElements(addForm);
    expect(add.input.classList.contains("invalid")).toBe(true);
    expect(add.feedback.textContent?.trim()).toBe(
      "A profile with that name already exists.",
    );
    expect(getSessions()).toHaveLength(1);

    // Add Delilah, then try renaming Delilah to Micah
    await submitProfileName(addForm, "Delilah");
    await element.updateComplete;
    await managePanel.updateComplete;

    await submitProfileName(renameForm, "MICAH");
    const rename = getFormElements(renameForm);
    expect(rename.input.classList.contains("invalid")).toBe(true);
    expect(rename.feedback.textContent?.trim()).toBe(
      "A profile with that name already exists.",
    );
    expect(getActiveSession().name).toBe("Delilah");
  });
});
