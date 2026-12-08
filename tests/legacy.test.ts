// Records what the published version does, so later changes can be checked against it.
// Run with UPDATE_GOLDEN=1 to regenerate tests/fixtures/legacy-golden.json from the code under test.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import slugify from "slugify";
import { parseMarkdownNote, serializeNoteToMarkdown } from "../src/lib/frontmatter";
import { notes, parseInputs, syncScenarios, titles, wordCountInputs } from "./fixtures/legacy-input";
import type { LegacyNote } from "./fixtures/legacy-input";

const GOLDEN_PATH = path.join(process.cwd(), "tests", "fixtures", "legacy-golden.json");
const UPDATE = process.env.UPDATE_GOLDEN === "1";
const FILE_MTIME = new Date("2026-06-01T12:00:00.000Z");

interface Golden {
  about: string;
  slugs: [string, string][];
  serialized: [string, string][];
  exported: Record<string, string>;
  parsed: { name: string; result: unknown }[];
  sync: { name: string; notes: unknown[]; staleFiles: string[]; folderAfter: Record<string, string> }[];
  wordCounts: number[];
}

const golden: Golden = UPDATE
  ? {
      about:
        "Output of Quick Notes as published in the Raycast Store (raycast/extensions@7969535), " +
        "generated with TZ=America/Los_Angeles. Do not edit by hand.",
      slugs: [],
      serialized: [],
      exported: {},
      parsed: [],
      sync: [],
      wordCounts: [],
    }
  : JSON.parse(fs.readFileSync(GOLDEN_PATH, "utf8"));

const check = <K extends keyof Golden>(key: K, actual: Golden[K]) => {
  if (UPDATE) {
    golden[key] = actual;
  } else {
    assert.deepEqual(actual, golden[key]);
  }
};

const readFolder = (dir: string): Record<string, string> =>
  Object.fromEntries(
    fs
      .readdirSync(dir)
      .sort()
      .map((name) => [name, fs.readFileSync(path.join(dir, name), "utf8")]),
  );

// Dates survive a JSON round trip as ISO strings, which is what ends up in quick-notes.json
const asStored = <T>(value: T): T => JSON.parse(JSON.stringify(value));

let tmp: string;
let supportPath: string;
// The legacy module reads its paths when it is first imported, so the environment is set first
let legacy: typeof import("../src/utils/utils");

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "quick-notes-legacy-"));
  supportPath = path.join(tmp, "support");
  fs.mkdirSync(supportPath, { recursive: true });
  process.env.QUICK_NOTES_TEST_SUPPORT_PATH = supportPath;
  legacy = await import("../src/utils/utils");
});

after(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
  if (UPDATE) {
    fs.writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 2)}\n`);
  }
});

describe("published behavior", () => {
  test("file names come from slugify", () => {
    check(
      "slugs",
      titles.map((title) => [title, slugify(title)]),
    );
  });

  test("notes are written as frontmatter, heading and body", () => {
    check(
      "serialized",
      // The published code types dates as Date but stores and reads them back as strings
      notes.map((note) => [note.title, serializeNoteToMarkdown(note as never)]),
    );
  });

  test("exporting a store writes one file per slug", { skip: process.platform === "win32" }, async () => {
    const folder = path.join(tmp, "export");
    fs.mkdirSync(folder);
    await legacy.exportNotes(folder, notes as never);
    check("exported", readFolder(folder));
  });

  test("markdown files are parsed into title, tags, date and body", () => {
    check(
      "parsed",
      parseInputs.map(({ name, input }) => ({ name, result: asStored(parseMarkdownNote(input)) })),
    );
  });

  test("word count ignores markdown syntax", () => {
    check(
      "wordCounts",
      wordCountInputs.map((input) => legacy.countWords(input)),
    );
  });

  test("sync with folder", async () => {
    const results: Golden["sync"] = [];
    for (const [index, scenario] of syncScenarios.entries()) {
      const folder = path.join(tmp, `sync-${index}`);
      fs.mkdirSync(folder);
      const birthtimes = new Set<string>();
      for (const [name, content] of Object.entries(scenario.files)) {
        const filePath = path.join(folder, name);
        fs.writeFileSync(filePath, content);
        fs.utimesSync(filePath, FILE_MTIME, FILE_MTIME);
        birthtimes.add(fs.statSync(filePath).birthtime.toISOString());
      }
      fs.writeFileSync(path.join(supportPath, "quick-notes.json"), JSON.stringify(scenario.notes, null, 2));

      // The same steps the published "Sync with Folder" command runs
      const { notes: synced, staleFiles } = await legacy.getSyncWithDirectory(folder);
      await legacy.exportNotes(folder, synced);
      for (const stale of staleFiles) {
        fs.rmSync(stale, { force: true });
      }

      const stored = (asStored(synced) as unknown as LegacyNote[])
        // A file without a date gets its creation time, which changes on every run
        .map((note) => (birthtimes.has(note.createdAt) ? { ...note, createdAt: "<file birthtime>" } : note))
        // The published version returns notes in directory order, which is not worth pinning
        .sort((a, b) => a.title.localeCompare(b.title, "en"));
      results.push({
        name: scenario.name,
        notes: stored,
        staleFiles: staleFiles.map((file) => path.basename(file)).sort(),
        folderAfter: readFolder(folder),
      });
    }
    check("sync", results);
  });
});
