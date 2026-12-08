// The README's shortcut table has to say what the actions really use.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describeShortcut, viewNotesShortcuts } from "../src/lib/shortcuts";

const readme = fs.readFileSync(path.join(process.cwd(), "README.md"), "utf8");

/** The rows of the first table after a heading, without the header and the separator. */
const tableAfter = (heading: string): string[][] => {
  const start = readme.indexOf(heading);
  assert.notEqual(start, -1, `README has no "${heading}"`);
  const lines = readme.slice(start).split("\n").slice(1);
  const first = lines.findIndex((line) => line.startsWith("|"));
  const rows: string[][] = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith("|")) {
      break;
    }
    rows.push(
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  }
  return rows.slice(2);
};

test("the README lists every View Notes shortcut as it is defined", () => {
  assert.deepEqual(
    tableAfter("### View Notes"),
    viewNotesShortcuts.map(({ action, shortcut }) => [
      action,
      describeShortcut(shortcut, "macOS"),
      describeShortcut(shortcut, "Windows"),
    ]),
  );
});

test("no two actions share a shortcut", () => {
  for (const platform of ["macOS", "Windows"] as const) {
    const seen = new Map<string, string>();
    for (const { action, shortcut } of viewNotesShortcuts) {
      const keys = describeShortcut(shortcut, platform);
      assert.equal(seen.get(keys), undefined, `${action} and ${seen.get(keys)} both use ${keys} on ${platform}`);
      seen.set(keys, action);
    }
  }
});
