// What can be done when the notes file cannot be read.
import { Alert, Color, confirmAlert, Icon, showToast, Toast } from "@raycast/api";
import { listBackups, restoreBackup, startOver } from "../storage/store";
import type { BackupInfo } from "../storage/store";
import { dataPaths } from "./config";
import { plural, showFailure } from "./feedback";
import { refreshStore } from "./store";

/** The copies Quick Notes keeps of its data, newest first. */
export const backups = (): BackupInfo[] => listBackups(dataPaths());

/** Puts a backup back in place of the notes. What it replaces is kept aside, not deleted. */
export const restoreFromBackup = async (backup: BackupInfo): Promise<void> => {
  try {
    restoreBackup(dataPaths(), backup.name);
    const { notes } = refreshStore();
    await showToast({ style: Toast.Style.Success, title: "Backup Restored", message: plural(notes.length, "note") });
  } catch (error) {
    await showFailure("Backup Not Restored", error);
  }
};

/** Sets the unreadable notes file aside and starts again with an empty list. */
export const startWithNoNotes = async (): Promise<void> => {
  const confirmed = await confirmAlert({
    icon: { source: Icon.Warning, tintColor: Color.Orange },
    title: "Start with no notes?",
    message:
      "The file that cannot be read stays in the data folder under another name, so nothing is deleted. " +
      "Quick Notes then starts again with an empty list.",
    primaryAction: { title: "Start with No Notes", style: Alert.ActionStyle.Destructive },
  });
  if (!confirmed) {
    return;
  }
  try {
    startOver(dataPaths());
    refreshStore();
    await showToast({ style: Toast.Style.Success, title: "Started with No Notes" });
  } catch (error) {
    await showFailure("Could Not Start Over", error);
  }
};
