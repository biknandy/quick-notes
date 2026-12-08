// What Raycast AI is asked about a note in View Notes and what is made of its answers, and
// the link a quicklink to a note opens.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { noteDeeplink, noteIdFrom } from "../src/lib/links";
import {
  MAX_SUGGESTED_TAGS,
  nothingToGoBy,
  parseTagSuggestions,
  parseTitleSuggestion,
  tagPrompt,
  titlePrompt,
} from "../src/lib/suggestions";
import type { Note } from "../src/lib/types";

const note = (title: string, extra: Partial<Note> = {}): Note => ({
  id: `id-${title}`,
  title,
  body: `Body of ${title}`,
  tags: [],
  is_draft: false,
  createdAt: "2026-05-07T17:00:00.000Z",
  updatedAt: "2026-05-08T01:02:03.000Z",
  ...extra,
});

describe("asking for tags", () => {
  test("the question names the tags that exist and the ones the note has, and carries the note", () => {
    const prompt = tagPrompt(note("Standup", { body: "Talked about the release", tags: ["work"] }), ["work", "home"]);
    assert.match(prompt, /^Suggest up to 5 tags for the note below\./);
    assert.match(prompt, /These tags exist already\..*: work, home\./);
    assert.match(prompt, /The note has these tags already, so leave them out: work\./);
    assert.match(prompt, /\nTitle: Standup\n\nTalked about the release$/);
  });

  test("without any tags yet it asks for short general ones, and says nothing about the note's tags", () => {
    const prompt = tagPrompt(note("Standup"), []);
    assert.match(prompt, /Suggest short, general tags/);
    assert.doesNotMatch(prompt, /exist already|leave them out/);
  });

  test("only the beginning of a very long note goes along", () => {
    const prompt = tagPrompt(note("Long", { body: "word ".repeat(5000) }), []);
    assert.ok(prompt.length < 8_500, `${prompt.length} characters`);
    assert.match(prompt, /\n…$/);
  });

  test("a note with no text gives the AI nothing to go by", () => {
    assert.equal(nothingToGoBy(note("Empty", { body: "" })), true);
    assert.equal(nothingToGoBy(note("Blank", { body: " \n\t" })), true);
    assert.equal(nothingToGoBy(note("Alpha")), false);
  });
});

describe("reading the tags the AI answers with", () => {
  const read = (answer: string, known: string[] = [], onNote: string[] = []) =>
    parseTagSuggestions(answer, { known, onNote });

  test("one tag per line", () => {
    assert.deepEqual(read("work\nplanning\nrelease"), ["work", "planning", "release"]);
  });

  test("whatever the answer is dressed up with is taken off", () => {
    assert.deepEqual(read("- work\n* planning\n• release\n1. meetings\n2) notes"), [
      "work",
      "planning",
      "release",
      "meetings",
      "notes",
    ]);
    assert.deepEqual(read('#work, "planning"; `release`, **meetings**, notes.'), [
      "work",
      "planning",
      "release",
      "meetings",
      "notes",
    ]);
    assert.deepEqual(read("  project   plan  \r\n\r\nwork\r\n"), ["project plan", "work"]);
  });

  test("an introduction and a sentence are not tags", () => {
    assert.deepEqual(read("Here are some tags:\nwork\nplanning"), ["work", "planning"]);
    assert.deepEqual(read(`work\n${"long ".repeat(10)}`), ["work"]);
    assert.deepEqual(read(""), []);
    assert.deepEqual(read("\n \n-\n#\n• \n...\n**"), []);
  });

  test("a tag that exists is spelled the way it exists", () => {
    assert.deepEqual(read("WORK\nPlanning", ["Work", "planning"]), ["Work", "planning"]);
  });

  test("tags the note has, and repeats, are left out, whatever their capitals", () => {
    assert.deepEqual(read("work\nWork\nhome\nplanning", ["work"], ["Home"]), ["work", "planning"]);
  });

  test("no more tags than were asked for", () => {
    const answer = ["a", "b", "c", "d", "e", "f", "g"].join("\n");
    assert.deepEqual(read(answer), ["a", "b", "c", "d", "e"]);
    assert.equal(MAX_SUGGESTED_TAGS, 5);
  });
});

describe("asking for a title", () => {
  test("the question carries the current title and the note", () => {
    const prompt = titlePrompt(note("Untitled", { body: "Milk and eggs" }));
    assert.match(prompt, /^Suggest a title for the note below/);
    assert.match(prompt, /\nCurrent title: Untitled\n\nMilk and eggs$/);
  });

  test("the title is the first line of the answer, without what it is dressed up with", () => {
    assert.equal(parseTitleSuggestion("Weekend groceries"), "Weekend groceries");
    assert.equal(parseTitleSuggestion('\n\n"Weekend groceries"\n\nI chose this because…'), "Weekend groceries");
    assert.equal(parseTitleSuggestion("# Weekend groceries"), "Weekend groceries");
    assert.equal(parseTitleSuggestion("**Weekend groceries**"), "Weekend groceries");
    assert.equal(parseTitleSuggestion("Title: Weekend groceries."), "Weekend groceries");
    assert.equal(parseTitleSuggestion("New title:   Weekend   groceries"), "Weekend groceries");
    assert.equal(parseTitleSuggestion("C# for beginners"), "C# for beginners");
  });

  test("no answer is no title", () => {
    assert.equal(parseTitleSuggestion(""), "");
    assert.equal(parseTitleSuggestion(" \n \n"), "");
    assert.equal(parseTitleSuggestion('""'), "");
    assert.equal(parseTitleSuggestion("-"), "");
    assert.equal(parseTitleSuggestion("…"), "");
  });

  test("a title longer than a note's title can be is cut, not in the middle of an emoji", () => {
    assert.equal(parseTitleSuggestion("x".repeat(150)), "x".repeat(100));
    assert.equal(parseTitleSuggestion(`${"x".repeat(99)}😀`), "x".repeat(99));
    assert.equal(parseTitleSuggestion(`${"x".repeat(99)} and more`), "x".repeat(99));
  });
});

describe("the link to a note", () => {
  const VIEW_NOTES = "raycast://extensions/biknandy/quick-notes/index";

  test("it opens View Notes and says which note to select", () => {
    const link = noteDeeplink(VIEW_NOTES, "id-1");
    assert.equal(link, `${VIEW_NOTES}?context=%7B%22noteId%22%3A%22id-1%22%7D`);
    const context: unknown = JSON.parse(new URL(link).searchParams.get("context") ?? "");
    assert.deepEqual(context, { noteId: "id-1" });
    assert.equal(noteIdFrom(context), "id-1");
  });

  test("an id with characters a link cannot carry as they are comes back the same", () => {
    for (const id of ["2026-05-07T17:00:00.000Z a+b&c=d/é#?", "legacy:1715101200000:Title with spaces", "😀"]) {
      const context: unknown = JSON.parse(new URL(noteDeeplink(VIEW_NOTES, id)).searchParams.get("context") ?? "");
      assert.equal(noteIdFrom(context), id);
      const raw = noteDeeplink(VIEW_NOTES, id).split("?context=")[1];
      assert.doesNotMatch(raw, /[ +&#?]/, "nothing in it can be taken for another part of the link");
      assert.equal(noteIdFrom(JSON.parse(decodeURIComponent(raw))), id);
    }
  });

  test("anything else View Notes is launched with selects nothing", () => {
    for (const context of [undefined, null, "id-1", 7, [], {}, { noteId: "" }, { noteId: 7 }, { note: "id-1" }]) {
      assert.equal(noteIdFrom(context), undefined);
    }
  });
});
