// Run: node --test src/lib/taste-monster/matches.test.mjs   (Node 22.6+)
import test from "node:test";
import assert from "node:assert/strict";
const { rankMatches: rank } = await import("./matches.ts");
const { tasteScore } = await import("./score.ts");
const rankMatches = (...a) => rank(tasteScore, ...a);

const t = (id, artist, genre) => ({ id, title: id, artist, genre });
const mine = [t("1", "Burna Boy", "Afrobeats"), t("2", "Rema", "Afrobeats")];

test("ranks by score, drops zero and empty, respects limit", () => {
  const cands = [
    { username: "far", songs: [t("9", "Adele", "Pop")] },
    { username: "close", songs: [t("1", "Burna Boy", "Afrobeats"), t("2", "Rema", "Afrobeats")] },
    { username: "mid", songs: [t("3", "Rema", "Afrobeats")] },
    { username: "empty", songs: [] },
  ];
  const r = rankMatches(mine, cands, 2);
  assert.deepEqual(r.map((m) => m.username), ["close", "mid"]);
  assert.equal(r[0].score, 100);
});

test("no songs of mine gives no matches", () => {
  assert.deepEqual(rankMatches([], [{ username: "x", songs: mine }]), []);
});

test("ties sort by name", () => {
  const same = [t("1", "Burna Boy", "Afrobeats")];
  const r = rankMatches(mine, [{ username: "b", songs: same }, { username: "a", songs: same }]);
  assert.deepEqual(r.map((m) => m.username), ["a", "b"]);
});
