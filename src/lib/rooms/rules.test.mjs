// Run: node --test src/lib/rooms/rules.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { ROOM_SLUG_RE, slugify, cleanRoomName, cleanRoomSlug, roomError } = await import("./rules.ts");

test("slug pattern", () => {
  for (const ok of ["abc", "a-b-c", "afrobeats-x-drill", "a".repeat(30), "r-and-b"]) assert.ok(ROOM_SLUG_RE.test(ok), ok);
  for (const bad of ["ab", "a".repeat(31), "Rap", "a b", "a_b", "a/b", "a%b", "", "a\nbc"]) assert.ok(!ROOM_SLUG_RE.test(bad), JSON.stringify(bad));
});
test("slugify", () => {
  assert.equal(slugify("Afrobeats x Drill Hybrid!"), "afrobeats-x-drill-hybrid");
  assert.equal(slugify("R&B"), "randb");
  assert.equal(slugify("  --Hi  there--  "), "hi-there");
  assert.equal(slugify("x".repeat(40)).length, 30);
  assert.ok(!slugify("a".repeat(29) + " b").endsWith("-"));
  assert.equal(slugify("!!"), "");
});
test("cleanRoomName", () => {
  assert.equal(cleanRoomName("  Late night  "), "Late night");
  assert.equal(cleanRoomName("ab"), null);
  assert.equal(cleanRoomName("x".repeat(41)), null);
  assert.equal(cleanRoomName("ab\ncd"), null);
  assert.equal(cleanRoomName(5), null);
  assert.equal(cleanRoomName("x".repeat(40)), "x".repeat(40));
});
test("cleanRoomSlug is exact", () => {
  assert.equal(cleanRoomSlug("late-night"), "late-night");
  assert.equal(cleanRoomSlug("Late-Night"), null);
  assert.equal(cleanRoomSlug(" late-night"), null);
  assert.equal(cleanRoomSlug(null), null);
  assert.equal(cleanRoomSlug({}), null);
});
test("roomError maps codes", () => {
  assert.equal(roomError("one_per_day").status, 429);
  assert.equal(roomError("slug_taken").status, 409);
  assert.equal(roomError("not_signed_in").status, 401);
  assert.equal(roomError("no_room").status, 404);
  assert.equal(roomError("boom").status, 500);
});
