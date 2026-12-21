import { test } from "node:test";
import assert from "node:assert/strict";
import { excerpt } from "../src/text.js";

test("excerpt keeps short bodies whole", () => {
  assert.equal(excerpt("short"), "short");
});

test("excerpt cuts long bodies at a word boundary", () => {
  assert.equal(excerpt("one two three", 8), "one two…");
});
