// Run: node --test src/lib/charts/trend.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { trend, parseDay } = await import("./trend.ts");

test("trend: new, up, down, same", () => {
  assert.deepEqual(trend(3, null), { kind: "new", by: 0 });
  assert.deepEqual(trend(1, 4), { kind: "up", by: 3 });
  assert.deepEqual(trend(5, 2), { kind: "down", by: 3 });
  assert.deepEqual(trend(2, 2), { kind: "same", by: 0 });
});

test("parseDay accepts real dates only", () => {
  assert.equal(parseDay("2026-12-01"), "2026-12-01");
  for (const bad of ["2026-02-30", "2026-1-1", "x", "", null, undefined, 5, "2026-12-01; drop"]) assert.equal(parseDay(bad), null);
});
