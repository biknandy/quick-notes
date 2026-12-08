// Stand-in for "@raycast/api" while running tests outside Raycast. Only what the tested
// modules touch is here; anything that reaches the file system is recorded, not performed.
import fs from "node:fs";

export const environment = {
  get supportPath(): string {
    return process.env.QUICK_NOTES_TEST_SUPPORT_PATH ?? "";
  },
};

export const getPreferenceValues = () => ({ fileLocation: process.env.QUICK_NOTES_TEST_FOLDER || undefined });

export const Icon: Record<string, string> = { Document: "document-16", Clock: "clock-16", Pencil: "pencil-16" };

export const toasts: unknown[] = [];
export const showToast = async (options: unknown) => {
  toasts.push(options);
};

export const trashed: string[] = [];
export const trash = async (paths: string | string[]) => {
  for (const filePath of Array.isArray(paths) ? paths : [paths]) {
    trashed.push(filePath);
    fs.rmSync(filePath, { force: true });
  }
};
