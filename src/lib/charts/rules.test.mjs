import test from "node:test";
import assert from "node:assert/strict";
import { CHART_USER_CAP, cappedPlays, dayOfYear, rotatedPromptIndex } from "./rules.ts";

test("cap is 3", () => assert.equal(CHART_USER_CAP, 3));

test("one user cannot dominate a song", () => {
  assert.equal(cappedPlays([50]), 3);
  assert.equal(cappedPlays([50, 1, 2]), 6);
  assert.equal(cappedPlays([1, 1]), 2);
  assert.equal(cappedPlays([]), 0);
});

test("day of year", () => {
  assert.equal(dayOfYear("2026-01-01"), 1);
  assert.equal(dayOfYear("2026-12-31"), 365);
  assert.equal(dayOfYear("2028-12-31"), 366);
});

test("prompt rotation never runs out and wraps", () => {
  for (let i = 0; i < 800; i++) {
    const day = new Date(Date.UTC(2027, 0, 1) + i * 86400000).toISOString().slice(0, 10);
    const k = rotatedPromptIndex(day, 30);
    assert.ok(k >= 0 && k < 30);
  }
  assert.equal(rotatedPromptIndex("2026-12-02", 30), 336 % 30);
  assert.equal(rotatedPromptIndex("2026-12-02", 0), -1);
});
