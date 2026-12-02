// Run: node --test src/lib/admin/rules.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { isAdminFlag, showRemove, missingAdminColumn } = await import("./rules.ts");
const { renameStatus } = await import("../profile/rename.ts");

test("only true is admin", () => {
  assert.equal(isAdminFlag(true), true);
  for (const v of [false, null, undefined, "true", 1, {}]) assert.equal(isAdminFlag(v), false);
});

test("Remove shows for admins on other people's things only", () => {
  assert.equal(showRemove(true, false), true);
  assert.equal(showRemove(true, true), false);
  assert.equal(showRemove(false, false), false);
  assert.equal(showRemove(false, true), false);
});

test("missing column is detected", () => {
  assert.equal(missingAdminColumn({ code: "42703" }), true);
  assert.equal(missingAdminColumn({ message: "column profiles.is_admin does not exist" }), true);
  assert.equal(missingAdminColumn({ code: "500", message: "boom" }), false);
  assert.equal(missingAdminColumn(null), false);
});

test("admin skips the rename wait; others keep it", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const recent = "2026-12-19T00:00:00Z";
  assert.equal(renameStatus("nova", recent, now).allowed, false);
  assert.equal(renameStatus("nova", recent, now, true).allowed, true);
  assert.equal(renameStatus("nova", recent, now, false).allowed, false);
});
