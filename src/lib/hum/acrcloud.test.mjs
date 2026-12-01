// Run: node --test src/lib/hum/acrcloud.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { sign, toCandidates } = await import("./acrcloud.ts");

test("sign is deterministic HMAC-SHA1 base64", () => {
  const a = sign("k", "s", 1700000000);
  assert.equal(a, sign("k", "s", 1700000000));
  assert.notEqual(a, sign("k", "s", 1700000001));
  assert.match(a, /^[A-Za-z0-9+/]{27}=$/);
});

test("toCandidates merges music+humming, sorts, dedupes, caps at 3", () => {
  const hit = (title, score, artist = "A") => ({ title, score, artists: [{ name: artist }] });
  const out = toCandidates({
    metadata: {
      music: [hit("One", 90), hit("Two", 50)],
      humming: [hit("one", 70), hit("Three", 80), hit("Four", 10)],
    },
  });
  assert.deepEqual(out.map((c) => c.title), ["One", "Three", "Two"]);
  assert.deepEqual(toCandidates({}), []);
});
