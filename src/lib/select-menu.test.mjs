// Run: node --test src/lib/select-menu.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { groupOptions, filterGroups, moveIndex, typeahead, placeBelow } = await import("./select-menu.ts");

const opts = [
  { value: "", label: "Any", keep: true },
  { value: "rap", label: "Rap", group: "Genres" },
  { value: "pop", label: "Pop", group: "Genres" },
  { value: "crew", label: "My Crew", group: "Rooms" },
];

test("groupOptions keeps order and makes an untitled group", () => {
  const g = groupOptions(opts);
  assert.deepEqual(g.map((x) => x.title), ["", "Genres", "Rooms"]);
  assert.deepEqual(g[1].options.map((o) => o.value), ["rap", "pop"]);
  assert.deepEqual(groupOptions([]), []);
});

test("filterGroups: contains, case, keep, empty groups dropped", () => {
  const g = groupOptions(opts);
  assert.equal(filterGroups(g, "  ").length, 3);
  assert.deepEqual(filterGroups(g, "CR").flatMap((x) => x.options.map((o) => o.value)), ["", "crew"]);
  assert.deepEqual(filterGroups(g, "zzz").flatMap((x) => x.options.map((o) => o.value)), [""]);
  assert.deepEqual(filterGroups(groupOptions(opts.slice(1)), "zzz"), []);
});

test("moveIndex clamps and handles empty lists", () => {
  assert.equal(moveIndex(0, "ArrowUp", 5), 0);
  assert.equal(moveIndex(4, "ArrowDown", 5), 4);
  assert.equal(moveIndex(1, "ArrowDown", 5), 2);
  assert.equal(moveIndex(3, "Home", 5), 0);
  assert.equal(moveIndex(1, "End", 5), 4);
  assert.equal(moveIndex(1, "PageDown", 20), 9);
  assert.equal(moveIndex(3, "PageUp", 20), 0);
  assert.equal(moveIndex(9, "x", 5), 4);
  assert.equal(moveIndex(3, "ArrowDown", 0), 0);
});

test("typeahead cycles, extends and misses", () => {
  const l = ["Any", "Rap", "Rock", "Pop"];
  assert.equal(typeahead(l, "r", 0), 1);
  assert.equal(typeahead(l, "r", 1), 2);
  assert.equal(typeahead(l, "r", 2), 1);
  assert.equal(typeahead(l, "ro", 1), 2);
  assert.equal(typeahead(l, "z", 0), -1);
  assert.equal(typeahead([], "a", 0), -1);
  assert.equal(typeahead(l, "", 0), -1);
});

test("placeBelow flips only when cramped and the top is roomier", () => {
  assert.ok(placeBelow(400, 100, 280));
  assert.ok(!placeBelow(100, 400, 280));
  assert.ok(placeBelow(100, 90, 280));
});
