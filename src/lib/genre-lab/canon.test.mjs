// Run: node --test src/lib/genre-lab/canon.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { canonGenre, aliasesOf } = await import("./canon.ts");

test("rap spellings are one genre", () => {
  for (const n of ["Rap", "rap/hip hop", "Rap/Hip Hop", " Hip  Hop ", "hip-hop"]) assert.equal(canonGenre(n), "Rap");
});
test("other families", () => {
  assert.equal(canonGenre("r&b/soul"), "R&B");
  assert.equal(canonGenre("Electronic"), "Electro");
  assert.equal(canonGenre("afrobeat"), "Afrobeats");
});
test("unknown genres are kept, trimmed", () => {
  assert.equal(canonGenre("  Drill "), "Drill");
  assert.equal(canonGenre("K-Pop"), "K-Pop");
});
test("blank and non-strings give null", () => {
  assert.equal(canonGenre("  "), null);
  assert.equal(canonGenre(null), null);
  assert.equal(canonGenre(undefined), null);
});
test("aliasesOf covers the family from any member", () => {
  assert.ok(aliasesOf("Rap/Hip Hop").includes("Rap"));
  assert.ok(aliasesOf("rap").includes("Rap/Hip Hop"));
  assert.deepEqual(aliasesOf("Drill"), ["Drill"]);
  assert.deepEqual(aliasesOf(""), []);
});
