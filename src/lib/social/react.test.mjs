// Run: node --test src/lib/social/react.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { applyReaction } = await import("./react.ts");

test("first tap lights the kind and adds one", () => {
  assert.deepEqual(applyReaction({}, null, "fire"), { counts: { fire: 1 }, mine: "fire" });
});
test("tapping the same kind again removes it", () => {
  assert.deepEqual(applyReaction({ fire: 1 }, "fire", "fire"), { counts: { fire: 0 }, mine: null });
});
test("tapping another kind switches, never two at once", () => {
  assert.deepEqual(applyReaction({ fire: 2, heart: 1 }, "fire", "heart"), { counts: { fire: 1, heart: 2 }, mine: "heart" });
});
test("counts never go below zero", () => {
  assert.equal(applyReaction({ fire: 0 }, "fire", "heart").counts.fire, 0);
});
