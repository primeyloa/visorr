// Run: node --test src/lib/nav-model.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { navGroups, activeHref } = await import("./nav-model.ts");

test("activeHref picks the longest owner", () => {
  const h = ["/genre", "/genre/lab", "/feed"];
  assert.equal(activeHref("/genre/lab", h), "/genre/lab");
  assert.equal(activeHref("/genre/afrobeats", h), "/genre");
  assert.equal(activeHref("/feed", h), "/feed");
  assert.equal(activeHref("/genres", h), null);
  assert.equal(activeHref("/", h), null);
});

test("navGroups keeps every old link", () => {
  const all = navGroups(true).flatMap((g) => g.links.map((l) => l.href)).sort();
  assert.deepEqual(all, ["/charts", "/feed", "/genre", "/genre/lab", "/hum", "/monster", "/prompt", "/rooms", "/seance", "/search", "/spotify"]);
  assert.equal(navGroups(false)[1].links[0].label, "Search");
});
