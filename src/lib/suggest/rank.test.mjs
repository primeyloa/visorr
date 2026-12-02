// Run: node --test src/lib/suggest/rank.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { artistWeights, pickForYou, genrePairs, sharableSongs } = await import("./rank.ts");

const s = (id, artist, extra = {}) => ({ id, title: `t${id}`, artist, art_url: null, preview_url: null, ...extra });

test("artistWeights: own posts beat reactions beat follows", () => {
  const w = artistWeights({ stories: [s("1", "A")], liked: [s("2", "B")], follows: [s("3", "C")], favGenres: [] });
  assert.deepEqual(w.map((x) => x.artist), ["A", "B", "C"]);
});

test("artistWeights: same artist adds up, case-insensitive; empty taste is empty", () => {
  const w = artistWeights({ stories: [s("1", "A")], liked: [s("2", "a")], follows: [], favGenres: [] });
  assert.equal(w.length, 1);
  assert.deepEqual(artistWeights({ stories: [], liked: [], follows: [], favGenres: [] }), []);
});

test("pickForYou: drops posted ids and same title+artist under another id", () => {
  const dup = { ...s("9", "A"), title: "t1" };
  const out = pickForYou([{ weight: 3, songs: [s("1", "A"), dup, s("2", "B")] }], [s("1", "A")]);
  assert.deepEqual(out.map((x) => x.id), ["2"]);
});

test("pickForYou: higher weight first, a repeat keeps its best score, limit and per-artist cap", () => {
  const groups = [
    { weight: 1, songs: [s("1", "X"), s("2", "X"), s("3", "X")] },
    { weight: 5, songs: [s("4", "Y"), s("1", "X")] },
  ];
  const out = pickForYou(groups, [], 3, 2);
  assert.deepEqual(out.map((x) => x.id), ["4", "1", "2"]);
  assert.equal(pickForYou(groups, [], 1).length, 1);
});

test("pickForYou: nothing in, nothing out", () => {
  assert.deepEqual(pickForYou([], []), []);
});

test("genrePairs: only known genres, no repeats, adds one stranger", () => {
  const all = ["Pop", "Rock", "Jazz", "Afrobeats"];
  const out = genrePairs(["pop", "Rock", "Nonsense", "Pop"], all, 3);
  assert.deepEqual(out, [["Pop", "Rock"], ["Pop", "Jazz"], ["Rock", "Jazz"]]);
  assert.ok(out.every(([a, b]) => a !== b));
});

test("genrePairs: no taste falls back to the popular genres; one genre gets a stranger", () => {
  assert.equal(genrePairs([], ["Pop", "Rock", "Jazz"]).length > 0, true);
  assert.deepEqual(genrePairs(["Pop"], ["Pop", "Rock"]), [["Pop", "Rock"]]);
  assert.deepEqual(genrePairs([], []), []);
});

test("sharableSongs: skips mine, prefers my artists and genres", () => {
  const mine = [s("1", "A", { genre: "Pop" })];
  const theirs = [s("1", "A"), s("2", "Z", { genre: "Rock" }), s("3", "Q", { genre: "Pop" }), s("4", "A")];
  assert.deepEqual(sharableSongs(mine, theirs).map((x) => x.id), ["4", "3", "2"]);
  assert.deepEqual(sharableSongs([], []), []);
});
