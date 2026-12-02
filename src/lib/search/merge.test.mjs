// Run: node --test src/lib/search/merge.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
const { matchKey, tagAndSplit, addResolved } = await import("./merge.ts");

const d = (id, title, artist) => ({ id, title, artist, album: "", art_url: "", preview_url: "" });

test("matchKey ignores case, accents, brackets and feat", () => {
  assert.equal(matchKey("Déjà Vu (Remastered)", "Beyoncé"), matchKey("deja vu", "beyonce"));
  assert.equal(matchKey("Song feat. Other", "A, B"), matchKey("Song", "A"));
});

test("Deezer-only list is tagged Deezer", () => {
  const { hits, extra } = tagAndSplit([d("1", "A", "x")], []);
  assert.deepEqual(hits[0].sources, ["Deezer"]);
  assert.equal(hits[0].source, "Deezer");
  assert.equal(extra.length, 0);
});

test("a Spotify hit that Deezer has is marked both, not repeated", () => {
  const { hits, extra } = tagAndSplit([d("1", "Ye", "Burna Boy")], [{ name: "Ye (Live)", artists: "Burna Boy" }]);
  assert.deepEqual(hits[0].sources, ["Deezer", "Spotify"]);
  assert.equal(extra.length, 0);
});

test("Spotify-only hits go to extra once", () => {
  const { extra } = tagAndSplit([d("1", "A", "x")], [{ name: "B", artists: "y" }, { name: "b", artists: "Y" }]);
  assert.equal(extra.length, 1);
});

test("resolved Deezer matches are added once and tagged Spotify", () => {
  const { hits } = tagAndSplit([d("1", "A", "x")], []);
  const out = addResolved(hits, [d("1", "A", "x"), d("2", "B", "y"), d("3", "b", "Y")]);
  assert.deepEqual(out.map((h) => h.id), ["1", "2"]);
  assert.equal(out[1].source, "Spotify");
});
