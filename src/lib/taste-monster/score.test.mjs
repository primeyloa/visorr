// Run: node --test src/lib/taste-monster/score.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { tasteScore } = await import("./score.ts");
const { stitchMix, monsterName } = await import("./mix.ts");

const t = (id, artist, genre) => ({ id, title: id, artist, genre });
const A = [t("1", "Burna Boy", "Afrobeats"), t("2", "Rema", "Afrobeats"), t("3", "Dave", "Rap")];

test("identical lists score 100", () => assert.equal(tasteScore(A, A), 100));
test("disjoint lists score 0", () =>
  assert.equal(tasteScore(A, [t("9", "Adele", "Soul"), t("8", "Sade", "Soul")]), 0));
test("partial overlap is in the middle", () => {
  const s = tasteScore(A, [t("1", "Burna Boy", "Afrobeats"), t("7", "Drake", "Rap")]);
  assert.ok(s > 0 && s < 100, String(s));
});
test("no genres: still works", () =>
  assert.equal(tasteScore([t("1", "X")], [t("1", "X")]), 100));
test("mix: shared first, alternating, max 10", () => {
  const B = [t("2", "Rema"), t("5", "Tems"), t("6", "Ayra")];
  const m = stitchMix(A, B, 10).map((x) => x.id);
  assert.deepEqual(m, ["2", "1", "5", "3", "6"]);
});
test("monster name", () => assert.equal(monsterName(A, [t("9", "D", "Drill")], 50), "Afrobeats-Drill Chimera"));
test("both empty scores 0", () => assert.equal(tasteScore([], []), 0));
test("one empty scores 0, both orders", () => {
  assert.equal(tasteScore(A, []), 0);
  assert.equal(tasteScore([], A), 0);
});
test("artist and genre case/spaces are ignored", () =>
  assert.equal(tasteScore([t("1", "Burna Boy", "Afrobeats")], [t("1", "  BURNA BOY ", "afrobeats")]), 100));
test("monster name does not repeat a genre in another case", () =>
  assert.equal(monsterName([t("1", "X", "Pop")], [t("2", "Y", "pop")], 10), "Pop Gremlin"));
