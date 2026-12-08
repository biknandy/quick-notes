import { test } from "node:test";
import assert from "node:assert/strict";
import { countWords, wordCountOf } from "../src/lib/words";
import { wordCountInputs } from "./fixtures/legacy-input";
import { golden } from "./helpers/golden";

test("word counts are the ones the published version shows", () => {
  assert.deepEqual(
    wordCountInputs.map((input) => countWords(input)),
    golden.wordCounts,
  );
});

test("a note's word count is that of its text, and is worked out once per version of the note", () => {
  const note = { body: "one **two** three" };
  assert.equal(wordCountOf(note), countWords(note.body));
  assert.equal(wordCountOf(note), 3);
  // The same object is the same version: what it holds is not looked at again
  note.body = "one";
  assert.equal(wordCountOf(note), 3);
  // A note that changed is another object, as the store hands them out
  assert.equal(wordCountOf({ ...note }), 1);
  assert.equal(wordCountOf({ body: "" }), 0);
});
