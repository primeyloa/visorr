// Run: node --test src/lib/spotify/play.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const P = await import("./play.ts");
const R = await import("../rooms/picker.ts");
const S = await import("../select-menu.ts");
const ID = "4uLU6hMCjMI75M1A2tKUQC";

test("cleanQuery trims, collapses, bounds", () => {
  assert.equal(P.cleanQuery("  hello   world \n"), "hello world");
  assert.equal(P.cleanQuery(""), null);
  assert.equal(P.cleanQuery("   "), null);
  assert.equal(P.cleanQuery("x".repeat(101)), null);
  assert.equal(P.cleanQuery("x".repeat(100))?.length, 100);
  assert.equal(P.cleanQuery(42), null);
  assert.equal(P.cleanQuery("a\u0000b"), "a b");
});

test("parseId and isKind", () => {
  assert.equal(P.parseId(ID), ID);
  for (const bad of ["", "short", ID + "x", "../etc/passwd/aaaaaaaa", "4uLU6hMCjMI75M1A2tK?", null, 5]) assert.equal(P.parseId(bad), null);
  assert.ok(P.isKind("album"));
  assert.ok(!P.isKind("artist"));
});

test("url builders only point at open.spotify.com", () => {
  assert.equal(P.openUrl("track", ID), `https://open.spotify.com/track/${ID}`);
  assert.equal(P.embedUrl("playlist", ID), `https://open.spotify.com/embed/playlist/${ID}`);
  assert.equal(P.uriOf("album", ID), `spotify:album:${ID}`);
  const s = P.searchUrl("A/B ?", "x&y#");
  assert.ok(s.startsWith("https://open.spotify.com/search/"));
  assert.ok(!/[?#&]/.test(s.slice("https://open.spotify.com/search/".length)));
  assert.ok(P.isSpotifyUrl(s));
  for (const bad of ["http://open.spotify.com/x", "https://open.spotify.com.evil.com/x", "https://evil.com/?https://open.spotify.com", "https://user@open.spotify.com/x", "javascript:alert(1)", 5]) assert.ok(!P.isSpotifyUrl(bad), String(bad));
});

test("mapItem keeps only minimal fields and skips bad rows", () => {
  const t = P.mapItem("track", { id: ID, name: "Song", artists: [{ name: "A" }, { name: "B" }], album: { images: [{ url: "https://i/1" }, { url: "https://i/2" }, { url: "https://i/3" }] }, extra: "secret" });
  assert.deepEqual(Object.keys(t).sort(), ["artists", "id", "image", "kind", "name", "uri", "url"]);
  assert.equal(t.artists, "A, B");
  assert.equal(t.image, "https://i/2");
  assert.equal(P.mapItem("track", { id: "bad", name: "x" }), null);
  assert.equal(P.mapItem("playlist", { id: ID, name: "P", owner: { display_name: "Me" }, images: [] }).artists, "Me");
  assert.equal(P.mapItems("album", [null, { id: ID, name: "Al", artists: [] }]).length, 1);
});

test("bestMatch, postUrl, cache, limiter", () => {
  const items = P.mapItems("track", [{ id: ID, name: "Other" }, { id: ID.replace("4", "5"), name: "Hello (Live)" }]);
  assert.equal(P.bestMatch(items, "Other")?.name, "Other");
  assert.equal(P.bestMatch(items, "Nope")?.name, "Other");
  assert.equal(P.bestMatch([], "x"), null);
  assert.equal(P.postUrl("Song", "A, B"), "/search?q=Song%20A");
  const c = P.makeCache(100, 2);
  c.set("a", 1, 0); c.set("b", 2, 0); c.set("c", 3, 0);
  assert.equal(c.get("a", 1), undefined);
  assert.equal(c.get("c", 50), 3);
  assert.equal(c.get("c", 500), undefined);
  const ok = P.makeLimiter(2, 1000);
  assert.ok(ok("u", 0)); assert.ok(ok("u", 1)); assert.ok(!ok("u", 2)); assert.ok(ok("u", 2000)); assert.ok(ok("v", 2));
});

test("room picker grouping, filter, typeahead", () => {
  const rooms = [{ slug: "rap", name: "Rap", kind: "genre" }, { slug: "pop", name: "Pop", kind: "genre" }, { slug: "my-crew", name: "My Crew", kind: "user" }];
  const g = R.groupRooms(rooms);
  assert.deepEqual(g.map((x) => x.title), ["Feed", "Genre rooms", "Your rooms"]);
  assert.deepEqual(R.groupRooms([]).map((x) => x.title), ["Feed"]);
  const f = S.filterGroups(g, "cr");
  assert.deepEqual(f.flatMap((x) => x.options.map((o) => o.value)), ["", "my-crew"]);
  assert.equal(S.filterGroups(g, " ").length, 3);
  assert.equal(S.typeahead(["Just the feed", "Rap", "Pop"], "p", 0), 2);
  assert.equal(S.typeahead(["Just the feed", "Rap", "Pop"], "z", 0), -1);
});
