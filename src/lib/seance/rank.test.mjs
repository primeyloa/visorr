// Run: node --test src/lib/seance/rank.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { rankForgotten, sleepLabel, daysBetween } = await import("./rank.ts");

const now = new Date("2026-12-01T00:00:00Z");
const ago = (d) => new Date(now.getTime() - d * 86_400_000).toISOString();
const row = (id, artist, lastDays, extra = {}) => ({
  song_id: id, title: id, artist, art_url: null, preview_url: null,
  first_username: "nova", first_color: "#a78bfa",
  first_at: ago(lastDays + 30), last_at: ago(lastDays), story_count: 2, reaction_count: 0, ...extra,
});

test("recent songs are not forgotten", () => {
  assert.deepEqual(rankForgotten([row("a", "X", 3), row("b", "Y", 13)], now), []);
});
test("sleepiest first", () => {
  const out = rankForgotten([row("a", "X", 20), row("b", "Y", 200), row("c", "Z", 90)], now);
  assert.deepEqual(out.map((x) => x.song_id), ["b", "c", "a"]);
});
test("reactions make a song sleep less deeply", () => {
  const out = rankForgotten([row("a", "X", 100, { reaction_count: 6 }), row("b", "Y", 60)], now);
  assert.deepEqual(out.map((x) => x.song_id), ["b", "a"]);
});
test("max 2 per artist, no duplicate ids, size cap", () => {
  const rows = [row("1", "Dave", 300), row("2", "dave", 290), row("3", "Dave", 280), row("1", "Dave", 300), row("4", "Rema", 100)];
  assert.deepEqual(rankForgotten(rows, now).map((x) => x.song_id), ["1", "2", "4"]);
  const many = Array.from({ length: 30 }, (_, i) => row(`s${i}`, `A${i}`, 100 + i));
  assert.equal(rankForgotten(many, now).length, 10);
});
test("labels and days", () => {
  assert.equal(sleepLabel(1), "1 day");
  assert.equal(sleepLabel(21), "3 weeks");
  assert.equal(sleepLabel(95), "3 months");
  assert.equal(sleepLabel(800), "2 years");
  assert.equal(daysBetween(ago(5), now), 5);
  assert.equal(daysBetween("2030-01-01T00:00:00Z", now), 0);
});
test("empty input", () => {
  assert.deepEqual(rankForgotten([], now), []);
});
