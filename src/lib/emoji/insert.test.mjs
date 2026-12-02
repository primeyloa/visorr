// Run: node --test src/lib/emoji/insert.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { insertAtCaret, pushRecent } = await import("./insert.ts");

test("insert at caret, over a selection, and at the end when unknown", () => {
  assert.deepEqual(insertAtCaret("helloworld", 5, 5, "🔥"), { value: "hello🔥world", caret: 7 });
  assert.deepEqual(insertAtCaret("abcdef", 1, 4, "🎵"), { value: "a🎵ef", caret: 3 });
  assert.deepEqual(insertAtCaret("hi", null, null, "👋"), { value: "hi👋", caret: 4 });
  assert.deepEqual(insertAtCaret("hi", 99, 99, "x"), { value: "hix", caret: 3 });
});

test("insert respects max length (emoji are 2 units)", () => {
  assert.equal(insertAtCaret("abc", 3, 3, "🔥", 4), null);
  assert.deepEqual(insertAtCaret("abc", 3, 3, "🔥", 5), { value: "abc🔥", caret: 5 });
  assert.deepEqual(insertAtCaret("abcd", 1, 4, "🔥", 3), { value: "a🔥", caret: 3 });
});

test("pushRecent moves to front, dedupes and caps", () => {
  assert.deepEqual(pushRecent(["a", "b"], "b"), ["b", "a"]);
  assert.equal(pushRecent(Array.from({ length: 16 }, (_, i) => String(i)), "x").length, 16);
});
