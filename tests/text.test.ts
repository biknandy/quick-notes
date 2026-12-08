// Cutting text without splitting a character, and titles that have to fit.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { sliceWhole } from "../src/lib/text";
import { fitUniqueTitle, makeUniqueTitle } from "../src/lib/titles";

describe("cutting text", () => {
  test("it cuts like slice where no character is in the way", () => {
    assert.equal(sliceWhole("abcdef", 1, 4), "bcd");
    assert.equal(sliceWhole("abcdef", 0, 99), "abcdef");
    assert.equal(sliceWhole("abcdef", -3, 2), "ab");
    assert.equal(sliceWhole("abcdef", 4, 2), "");
    assert.equal(sliceWhole("", 0, 5), "");
  });

  test("an emoji is kept whole or left out, never cut in half", () => {
    const text = "a😀b";
    assert.equal(text.length, 4);
    assert.equal(sliceWhole(text, 0, 2), "a", "the end would fall inside the emoji");
    assert.equal(sliceWhole(text, 0, 3), "a😀");
    assert.equal(sliceWhole(text, 2, 4), "b", "the start would fall inside the emoji");
    assert.equal(sliceWhole(text, 1, 3), "😀");
    assert.equal(sliceWhole("😀", 0, 1), "");
  });
});

describe("a title that is free and fits", () => {
  const taken = (...titles: string[]) => new Set(titles);

  test("a free title stays as it is, a taken one gets a number, as before", () => {
    assert.equal(fitUniqueTitle("Alpha", taken("Beta"), 100), "Alpha");
    assert.equal(fitUniqueTitle("Alpha", taken("Alpha"), 100), "Alpha (1)");
    assert.equal(fitUniqueTitle("Alpha", taken("Alpha", "Alpha (1)"), 100), "Alpha (2)");
    for (const titles of [taken(), taken("Alpha"), taken("Alpha", "Alpha (1)", "Alpha (3)")]) {
      assert.equal(fitUniqueTitle("Alpha", titles, 100), makeUniqueTitle("Alpha", titles));
    }
  });

  test("where the number would not fit, the title makes room for it", () => {
    const long = "x".repeat(100);
    assert.equal(fitUniqueTitle(long, taken(long), 100), `${"x".repeat(96)} (1)`);
    assert.equal(fitUniqueTitle(long, taken(long, `${"x".repeat(96)} (1)`), 100), `${"x".repeat(96)} (2)`);
    // 98 characters and " (1)" are two too many
    const nearly = "y".repeat(98);
    const fitted = fitUniqueTitle(nearly, taken(nearly), 100);
    assert.equal(fitted, `${"y".repeat(96)} (1)`);
    assert.equal(fitted.length, 100);
  });

  test("the shortened title does not end in a space or in half an emoji", () => {
    const spaced = `${"a".repeat(95)} bcde`;
    assert.equal(spaced.length, 100);
    assert.equal(fitUniqueTitle(spaced, taken(spaced), 100), `${"a".repeat(95)} (1)`);

    const emoji = `${"x".repeat(95)}😀yyy`;
    assert.equal(emoji.length, 100);
    assert.equal(fitUniqueTitle(emoji, taken(emoji), 100), `${"x".repeat(95)} (1)`);
  });

  test("with ten or more copies the number takes more room", () => {
    const long = "z".repeat(100);
    const titles = taken(long);
    for (let i = 1; i <= 9; i++) {
      titles.add(`${"z".repeat(96)} (${i})`);
    }
    assert.equal(fitUniqueTitle(long, titles, 100), `${"z".repeat(95)} (10)`);
  });
});
