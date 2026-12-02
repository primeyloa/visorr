// Run: node --test src/lib/spotify/share.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { shapeSnapshot, readSnapshot, ageDays, isStale, asOf, safeImg, isEmpty } = await import("./share.ts");

const id = (n) => `abcdefghi${String(n).padStart(3, "0")}`;
const artists = Array.from({ length: 30 }, (_, i) => ({ id: id(i), name: `A${i}`, genres: i < 12 ? ["afrobeats", "pop"] : ["rock"], images: [{ url: "https://i.scdn.co/x.jpg" }] }));
const tracks = Array.from({ length: 15 }, (_, i) => ({ id: id(i), name: `T${i}`, artists: [{ name: "X" }], album: { images: [{ url: "http://insecure/x.jpg" }] } }));

test("shapeSnapshot caps 10 artists, 10 tracks, 8 genres and ranks from 1", () => {
  const s = shapeSnapshot(artists, tracks);
  assert.equal(s.artists.length, 10);
  assert.equal(s.tracks.length, 10);
  assert.equal(s.artists[9].rank, 10);
  assert.deepEqual(s.genres, ["rock", "afrobeats", "pop"]); // rock x18 first, then the 12-count ties in first-seen order
});

test("shapeSnapshot drops malformed rows, non-https images and keeps only known fields", () => {
  const s = shapeSnapshot([{ id: "bad", name: "x" }, { id: id(1), name: "Ok", email: "a@b.c", images: [{ url: "javascript:1" }] }], [{ id: id(2), name: "t", artists: [] }]);
  assert.equal(s.artists.length, 1);
  assert.deepEqual(Object.keys(s.artists[0]).sort(), ["id", "img", "name", "rank"]);
  assert.equal(s.artists[0].img, null);
  assert.equal(s.tracks.length, 0);
  assert.equal(shapeSnapshot(artists, tracks).tracks[0].img, null);
});

test("empty and junk input give an empty snapshot", () => {
  assert.ok(isEmpty(shapeSnapshot()));
  assert.ok(isEmpty(shapeSnapshot(null, "x")));
  assert.equal(readSnapshot(null), null);
  assert.equal(readSnapshot({ artists: [], tracks: [], genres: [] }), null);
});

test("readSnapshot re-validates stored data", () => {
  const r = readSnapshot({ artists: [{ id: id(1), name: "A", img: "http://x" }, { id: "no", name: "B" }], tracks: [], genres: ["pop", 5, ""] });
  assert.equal(r.artists.length, 1);
  assert.equal(r.artists[0].img, null);
  assert.deepEqual(r.genres, ["pop"]);
});

test("staleness: more than 30 days is stale", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  assert.equal(ageDays("2026-12-01T12:00:00Z", now), 1);
  assert.equal(isStale("2026-11-02T12:00:00Z", now), false); // 30 days
  assert.equal(isStale("2026-11-01T11:00:00Z", now), true);
  assert.equal(ageDays("garbage", now), 0);
  assert.equal(asOf("2026-12-02T12:00:00Z"), "2 Dec 2026");
});

test("safeImg allows only Spotify image hosts over https", () => {
  assert.equal(safeImg("https://i.scdn.co/image/abc"), "https://i.scdn.co/image/abc");
  assert.equal(safeImg("https://mosaic.scdn.co/640/x"), "https://mosaic.scdn.co/640/x");
  for (const bad of ["https://evil.com/x.jpg", "https://i.scdn.co.evil.com/x", "https://i.scdn.co@evil.com/x", "http://i.scdn.co/x", "https://evil.com/?https://i.scdn.co/", null, 5]) assert.equal(safeImg(bad), null);
});

test("readSnapshot drops foreign image urls and trims names", () => {
  const s = readSnapshot({ artists: [{ id: id(1), name: "  " + "n".repeat(300), img: "https://evil.com/t.gif" }], tracks: [], genres: [] });
  assert.equal(s.artists[0].img, null);
  assert.equal(s.artists[0].name.length, 120);
});
