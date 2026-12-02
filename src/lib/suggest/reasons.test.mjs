import test from "node:test";
import assert from "node:assert/strict";
const { buildPicks, cleanSearch, recentTerms, trendSource, tasteRank, reasonLabel } = await import("./reasons.ts");

const s = (id, title, artist) => ({ id, title, artist, art_url: null, preview_url: null });
const R = (kind) => ({ kind, label: kind });

test("drops posted songs, by id and by title+artist", () => {
  const out = buildPicks([{ reason: R("listen"), weight: 1, songs: [s("1", "A", "x"), s("2", "B", "y"), s("9", "c", "Z")] }], [s("1", "q", "q"), s("8", "C", "z")]);
  assert.deepEqual(out.map((p) => p.id), ["2"]);
});

test("a song in two sources keeps the best reason", () => {
  const out = buildPicks([
    { reason: R("trending"), weight: 1, songs: [s("1", "A", "x")] },
    { reason: R("listen"), weight: 3, songs: [s("2", "a", "X")] },
  ], []);
  assert.equal(out.length, 1);
  assert.equal(out[0].reason.kind, "listen");
});

test("caps per artist and per kind, then fills", () => {
  const many = (k, w, art) => ({ reason: R(k), weight: w, songs: [1, 2, 3, 4, 5].map((n) => s(`${k}${n}`, `${k}${n}`, art(n))) });
  const out = buildPicks([many("listen", 5, (n) => `a${n}`), many("trending", 1, (n) => `t${n}`)], [], { limit: 5, perKind: 3 });
  assert.equal(out.length, 5);
  assert.equal(out.filter((p) => p.reason.kind === "listen").length, 3);
  assert.equal(out.filter((p) => p.reason.kind === "trending").length, 2);
  const one = buildPicks([many("listen", 5, () => "same")], [], { limit: 5 });
  assert.equal(one.length, 2);
});

test("fills past the kind cap when nothing else exists", () => {
  const out = buildPicks([{ reason: R("listen"), weight: 1, songs: [1, 2, 3, 4, 5].map((n) => s(`${n}`, `t${n}`, `a${n}`)) }], [], { limit: 5, perKind: 2 });
  assert.equal(out.length, 5);
});

test("empty and malformed input is safe", () => {
  assert.deepEqual(buildPicks([], []), []);
  assert.deepEqual(buildPicks([{ reason: R("posted"), weight: 1, songs: [{ id: "", title: "", artist: "" }] }], []), []);
});

test("cleanSearch", () => {
  assert.equal(cleanSearch("  hi   there\n"), "hi there");
  assert.equal(cleanSearch("a"), null);
  assert.equal(cleanSearch("https://x.y/z"), null);
  assert.equal(cleanSearch("x".repeat(101)), null);
  assert.equal(cleanSearch(5), null);
});

test("recentTerms dedupes and limits", () => {
  assert.deepEqual(recentTerms(["Burna Boy", "burna boy", "a", "Tems", "Rema", "Ayra"], 3), ["Burna Boy", "Tems", "Rema"]);
});

test("trendSource drops zero scores and sorts", () => {
  const src = trendSource([{ ...s("1", "A", "x"), score: 1 }, { ...s("2", "B", "y"), score: 4 }, { ...s("3", "C", "z"), score: 0 }], R("trending"));
  assert.deepEqual(src.songs.map((x) => x.id), ["2", "1"]);
  assert.equal("score" in src.songs[0], false);
});

test("tasteRank moves known artists up and keeps order otherwise", () => {
  const out = tasteRank([{ artist: "A" }, { artist: "B" }, { artist: "C" }], [{ artist: "c", label: "you listen" }]);
  assert.deepEqual(out.map((x) => x.artist), ["C", "A", "B"]);
  assert.equal(out[0].why, "you listen");
});

test("labels", () => {
  assert.equal(reasonLabel.listen("Tems"), "Because you listen to Tems");
});
