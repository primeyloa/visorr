// Run: node --test src/lib/profile/rename.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { renameStatus, formatDate } = await import("./rename.ts");

const now = new Date("2026-12-20T12:00:00Z");

test("first set is free: no current username", () => {
  assert.deepEqual(renameStatus(null, null, now), { allowed: true });
  assert.deepEqual(renameStatus(null, "2026-12-19T00:00:00Z", now), { allowed: true });
});
test("a user who never changed their name may change it", () => {
  assert.deepEqual(renameStatus("nova", null, now), { allowed: true });
});
test("a change 13 days ago is blocked until day 14", () => {
  const r = renameStatus("nova", "2026-12-07T12:00:01Z", now);
  assert.equal(r.allowed, false);
  assert.equal(r.nextAt.toISOString(), "2026-12-21T12:00:01.000Z");
});
test("exactly 14 days later is allowed", () => {
  assert.deepEqual(renameStatus("nova", "2026-12-06T12:00:00Z", now), { allowed: true });
});
test("date text is stable", () => {
  assert.equal(formatDate(new Date("2026-12-21T23:59:00Z")), "21 Dec 2026");
});
