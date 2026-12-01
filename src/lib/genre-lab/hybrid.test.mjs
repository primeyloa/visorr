// Run: node --test src/lib/genre-lab/hybrid.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { hybridList, sharedArtists, hybridName } = await import("./hybrid.ts");

const t = (id, artist) => ({ id, title: id, artist });
const A = [t("1", "Burna Boy"), t("2", "Stormzy"), t("3", "Rema")];
const B = [t("4", "Dave"), t("5", "stormzy"), t("6", "Headie One")];

test("identical genres: no duplicates", () => {
  const out = hybridList(A, A);
  assert.deepEqual(out.map((x) => x.id), ["1", "2", "3"]);
});
test("one empty: other list comes through", () => {
  assert.deepEqual(hybridList(A, []).map((x) => x.id), ["1", "2", "3"]);
  assert.deepEqual(hybridList([], []), []);
});
test("no overlap: alternates A, B", () => {
  const out = hybridList([t("1", "X"), t("2", "Y")], [t("3", "Z"), t("4", "W")]);
  assert.deepEqual(out.map((x) => x.id), ["1", "3", "2", "4"]);
});
test("shared artists first, case-insensitive", () => {
  const out = hybridList(A, B);
  assert.deepEqual(out.slice(0, 2).map((x) => x.id), ["2", "5"]);
  assert.deepEqual(sharedArtists(A, B), ["Stormzy"]);
});
test("size caps the list", () => assert.equal(hybridList(A, B, 3).length, 3));
test("name: stitched, same genre collapses", () => {
  assert.equal(hybridName("Afrobeats", "Drill"), "Afrobeats-Drill Hybrid");
  assert.equal(hybridName("Pop", "pop"), "Pop Hybrid");
});
