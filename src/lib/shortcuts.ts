// The keyboard shortcuts of View Notes in one place. The README lists them too, and a test
// checks that list against this file.
import type { Keyboard } from "@raycast/api";

interface Keys {
  modifiers: Keyboard.KeyModifier[];
  key: Keyboard.KeyEquivalent;
}

export interface PlatformShortcut {
  macOS: Keys;
  Windows: Keys;
}

/** Shortcuts Quick Notes defines itself. */
export const shortcuts = {
  summarize: { macOS: { modifiers: ["cmd", "shift"], key: "a" }, Windows: { modifiers: ["ctrl", "shift"], key: "a" } },
  clearSummary: { macOS: { modifiers: ["cmd", "opt"], key: "a" }, Windows: { modifiers: ["ctrl", "alt"], key: "a" } },
  toggleTag: { macOS: { modifiers: ["cmd", "shift"], key: "t" }, Windows: { modifiers: ["ctrl", "shift"], key: "t" } },
  newTag: { macOS: { modifiers: ["cmd", "shift"], key: "n" }, Windows: { modifiers: ["ctrl", "shift"], key: "n" } },
  toggleInfo: { macOS: { modifiers: ["cmd"], key: "i" }, Windows: { modifiers: ["ctrl"], key: "i" } },
} satisfies Record<string, PlatformShortcut>;

/**
 * What Raycast documents for the common shortcuts the actions use
 * (https://developers.raycast.com/api-reference/keyboard). The actions take them from
 * `Keyboard.Shortcut.Common` when they run; this copy is only what the README is checked against.
 */
export const commonShortcuts = {
  Edit: { macOS: { modifiers: ["cmd"], key: "e" }, Windows: { modifiers: ["ctrl"], key: "e" } },
  Copy: { macOS: { modifiers: ["cmd", "shift"], key: "c" }, Windows: { modifiers: ["ctrl", "shift"], key: "c" } },
  Open: { macOS: { modifiers: ["cmd"], key: "o" }, Windows: { modifiers: ["ctrl"], key: "o" } },
  New: { macOS: { modifiers: ["cmd"], key: "n" }, Windows: { modifiers: ["ctrl"], key: "n" } },
  Remove: { macOS: { modifiers: ["ctrl"], key: "x" }, Windows: { modifiers: ["ctrl"], key: "d" } },
  RemoveAll: { macOS: { modifiers: ["ctrl", "shift"], key: "x" }, Windows: { modifiers: ["ctrl", "alt"], key: "d" } },
  Save: { macOS: { modifiers: ["cmd"], key: "s" }, Windows: { modifiers: ["ctrl"], key: "s" } },
} satisfies Record<string, PlatformShortcut>;

/** The actions of View Notes that have a shortcut, in the order the README lists them. */
export const viewNotesShortcuts: { action: string; shortcut: PlatformShortcut }[] = [
  { action: "Edit Note", shortcut: commonShortcuts.Edit },
  { action: "Copy Note", shortcut: commonShortcuts.Copy },
  { action: "Open Note Externally", shortcut: commonShortcuts.Open },
  { action: "New Note", shortcut: commonShortcuts.New },
  { action: "Delete Note", shortcut: commonShortcuts.Remove },
  { action: "Delete All Notes", shortcut: commonShortcuts.RemoveAll },
  { action: "Summarize with AI", shortcut: shortcuts.summarize },
  { action: "Clear AI Summary", shortcut: shortcuts.clearSummary },
  { action: "Apply / Remove Tag", shortcut: shortcuts.toggleTag },
  { action: "New Tag", shortcut: shortcuts.newTag },
  { action: "Toggle Info Panel", shortcut: shortcuts.toggleInfo },
  { action: "Sort", shortcut: commonShortcuts.Save },
];

const MAC_KEYS: Record<string, string> = { cmd: "⌘", shift: "⇧", opt: "⌥", alt: "⌥", ctrl: "⌃" };
const WINDOWS_KEYS: Record<string, string> = { ctrl: "Ctrl", shift: "⇧", alt: "Alt", opt: "Alt", windows: "Win" };

/** A shortcut the way the README writes it, e.g. `⌘`+`⇧`+`C`. */
export const describeShortcut = (shortcut: PlatformShortcut, platform: "macOS" | "Windows"): string => {
  const names = platform === "macOS" ? MAC_KEYS : WINDOWS_KEYS;
  const { modifiers, key } = shortcut[platform];
  return [...modifiers.map((modifier) => names[modifier] ?? modifier), key.toUpperCase()]
    .map((part) => `\`${part}\``)
    .join("+");
};
