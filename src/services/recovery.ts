// Getting notes back: from the screen shown when the notes file cannot be read, and from
// Restore Backup in View Notes.
import { Alert, Color, confirmAlert, Icon, showToast, Toast } from "@raycast/api";
import { listBackups, restoreBackup, startOver } from "../storage/store";
import type { BackupInfo } from "../storage/store";
import { dataPaths } from "./config";
import { plural, showFailure } from "./feedback";
import { catchUp, refreshStore } from "./store";

/** The copies Quick Notes keeps of its data, newest first. */
export const backups = (): BackupInfo[] => listBackups(dataPaths());

/** What a backup was taken for, in a few words. */
export const backupKind = (backup: BackupInfo): string => {
  switch (backup.label) {
    case undefined:
      return "Daily backup";
    case "pre-upgrade":
      return "Before the update";
    case "before-delete-all":
      return "Before Delete All Notes";
    case "before-restore":
      return "Before a restore";
    default:
      return "Backup";
  }
};

/**
 * Puts a backup back in place of the notes. What it replaces is kept aside, not deleted.
 * Resolves to whether the backup was put back.
 */
export const restoreFromBackup = async (backup: BackupInfo): Promise<boolean> => {
  try {
    restoreBackup(dataPaths(), backup.name);
    const { notes } = refreshStore();
    // The Markdown files follow, as after any other change
    catchUp().catch(() => undefined);
    await showToast({ style: Toast.Style.Success, title: "Backup Restored", message: plural(notes.length, "note") });
    return true;
  } catch (error) {
    await showFailure("Backup Not Restored", error);
    return false;
  }
};

/**
 * Restore Backup in View Notes. The notes that are there now can be read, so this asks
 * first. Resolves to whether the backup was put back.
 */
export const restoreOverNotes = async (backup: BackupInfo): Promise<boolean> => {
  const confirmed = await confirmAlert({
    icon: { source: Icon.ArrowCounterClockwise, tintColor: Color.Orange },
    title: "Restore this backup?",
    message:
      `Your notes and tags are replaced with what this backup holds: ${plural(backup.noteCount, "note")}. ` +
      "What you have now is backed up first, so you can go back.",
    primaryAction: { title: "Restore" },
  });
  return confirmed ? restoreFromBackup(backup) : false;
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
