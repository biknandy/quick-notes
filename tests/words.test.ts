import { test } from "node:test";
import assert from "node:assert/strict";
import { countWords } from "../src/lib/words";
import { wordCountInputs } from "./fixtures/legacy-input";
import { golden } from "./helpers/golden";

test("word counts are the ones the published version shows", () => {
  assert.deepEqual(
    wordCountInputs.map((input) => countWords(input)),
    golden.wordCounts,
  );
});
