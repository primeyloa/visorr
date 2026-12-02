// Run: node --test src/lib/spotify/pure.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { redirectUri, checkState, packCookie, challengeFor, mapTop, notice, randomToken } = await import("./pure.ts");

test("redirectUri: prod origin and the 127.0.0.1 local case", () => {
  assert.equal(redirectUri("https://visorr-ten.vercel.app"), "https://visorr-ten.vercel.app/api/spotify/callback");
  assert.equal(redirectUri("https://visorr-ten.vercel.app/some/path"), "https://visorr-ten.vercel.app/api/spotify/callback");
  assert.equal(redirectUri("http://localhost:3000"), "http://127.0.0.1:3000/api/spotify/callback");
  assert.equal(redirectUri("http://127.0.0.1:3000"), "http://127.0.0.1:3000/api/spotify/callback");
  assert.equal(redirectUri(undefined), "http://127.0.0.1:3000/api/spotify/callback");
  assert.equal(redirectUri("not a url"), "http://127.0.0.1:3000/api/spotify/callback");
});

test("checkState: matches only the same state; rejects missing, wrong, malformed", () => {
  const c = packCookie("abc123", "verif");
  assert.equal(checkState(c, "abc123"), "verif");
  assert.equal(checkState(c, "abc124"), null);
  assert.equal(checkState(c, "abc12"), null);
  assert.equal(checkState(c, null), null);
  assert.equal(checkState(undefined, "abc123"), null);
  assert.equal(checkState("abc123", "abc123"), null);
  assert.equal(checkState("a.b.c", "a"), null);
});

test("challengeFor: RFC 7636 example vector", async () => {
  assert.equal(await challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  assert.match(randomToken(32), /^[A-Za-z0-9_-]{43}$/);
});

test("mapTop: songs, genres, skips malformed rows", () => {
  const out = mapTop(
    [{ id: "a1", name: "Burna Boy", genres: ["afrobeats", "afro fusion", "x"], images: [{ url: "u1" }] }, { id: "", name: "bad" }],
    [{ id: "t1", name: "Last Last", artists: [{ name: "Burna Boy" }], album: { images: [{ url: "u2" }] } }, { id: "t2", name: "No artist", artists: [] }],
  );
  assert.deepEqual(out.songs.map((s) => s.id), ["spa:a1", "sp:t1"]);
  assert.equal(out.songs[1].genre, "afrobeats");
  assert.equal(out.songs[1].art_url, "u2");
  assert.deepEqual(out.genres, ["afrobeats", "afro fusion"]);
  assert.deepEqual(mapTop(), { songs: [], recent: [], relink: false, genres: [], artists: [], tracks: [] });
  assert.equal(mapTop([], [], null).relink, true);
  const r = mapTop([], [], [{ id: "r1", name: "Recent", artists: [{ name: "Tems" }] }, { id: "", name: "bad" }]);
  assert.deepEqual(r.recent.map((s) => s.artist), ["Tems"]);
});

test("notice: known codes map, unknown is null", () => {
  assert.match(notice("notallowed").text, /allowed list/);
  assert.equal(notice("zzz"), null);
  assert.equal(notice(null), null);
});
