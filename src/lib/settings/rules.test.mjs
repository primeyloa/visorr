// Run: node --test src/lib/settings/rules.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { withDefaults, cleanPatch, deleteConfirmed, parsePlayback, DEFAULT_SETTINGS } = await import("./rules.ts");

test("withDefaults fills gaps and ignores non-booleans", () => {
  assert.deepEqual(withDefaults(null), DEFAULT_SETTINGS);
  const s = withDefaults({ hide_dna: true, notify_follow: "no", extra: true });
  assert.equal(s.hide_dna, true);
  assert.equal(s.notify_follow, true);
  assert.equal("extra" in s, false);
});

test("cleanPatch keeps known boolean keys only", () => {
  assert.deepEqual(cleanPatch({ hide_wrapped: true, is_admin: true, notify_reply: 1 }), { hide_wrapped: true });
  assert.equal(cleanPatch({ nope: true }), null);
  assert.equal(cleanPatch([true]), null);
  assert.equal(cleanPatch("x"), null);
});

test("deleteConfirmed needs the exact word or the username", () => {
  assert.equal(deleteConfirmed("DELETE", "nova"), true);
  assert.equal(deleteConfirmed(" Nova ", "nova"), true);
  assert.equal(deleteConfirmed("delete", "nova"), false);
  assert.equal(deleteConfirmed("", ""), false);
  assert.equal(deleteConfirmed(null, "nova"), false);
});

test("parsePlayback clamps and survives bad data", () => {
  assert.deepEqual(parsePlayback(null), { autoplay: false, volume: 1 });
  assert.deepEqual(parsePlayback("{bad"), { autoplay: false, volume: 1 });
  assert.deepEqual(parsePlayback('{"autoplay":true,"volume":4}'), { autoplay: true, volume: 1 });
  assert.equal(parsePlayback('{"volume":-2}').volume, 0);
  assert.equal(parsePlayback('{"autoplay":"yes"}').autoplay, false);
});
