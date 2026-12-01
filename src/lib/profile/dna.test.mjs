// Run: node --test src/lib/profile/dna.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { dnaBars, dnaName } = await import("./dna.ts");

test("empty list gives no bars and a fallback name", () => {
  assert.deepEqual(dnaBars([]), []);
  assert.deepEqual(dnaBars([null, undefined, " "]), []);
  assert.equal(dnaName([]), "Taste still loading");
});
test("one genre is 100 percent", () => {
  const b = dnaBars(["Pop", "Pop"]);
  assert.deepEqual(b, [{ genre: "Pop", count: 2, pct: 100 }]);
  assert.equal(dnaName(b), "Pure Pop head");
});
test("ties sort by name and name uses top two", () => {
  const b = dnaBars(["Rap", "Pop", "Rap", "Pop", "Jazz"]);
  assert.deepEqual(b.map((x) => x.genre), ["Pop", "Rap", "Jazz"]);
  assert.equal(dnaName(b), "Pop-Rap blender");
});
test("majority genre leans; top is capped at 5", () => {
  const b = dnaBars(["A", "A", "A", "A", "A", "B", "C", "D", "E", "F"]);
  assert.equal(b.length, 5);
  assert.equal(b[0].genre, "A");
  assert.equal(dnaName(b), "A-leaning listener");
});
