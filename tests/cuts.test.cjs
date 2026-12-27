const { test } = require("node:test");
const assert = require("node:assert/strict");
const H = require("../history.js");
const C = require("../cuts.js");
test("scrubbing back from every commit works with extreme timing and short histories", () => {
  for (const count of [1, 2, 3, 5, 10, 600, 5000]) {
    let shots = C.initial(count, true);
    for (const endpoint of [0, 10000]) {
      for (let j = 1; j <= 12; j++) shots = C.split(shots, j, count) || shots;
      for (let i = 1; i < shots.length; i++) shots = C.move(shots, i, endpoint);
      C.validate(shots, count, true);
      for (let i = 0; i < count; i++) {
        const screen = C.position(shots, i, count);
        assert.equal(C.locate(shots, screen, count).index, i);
        assert.ok(
          Math.abs(C.retime(shots, H.position(i, count), count) - screen) <
            1e-9,
        );
      }
      for (const [id, s] of shots.entries()) {
        const location = C.locate(shots, C.time(s.tick), count);
        assert.equal(location.index, s.from);
        assert.equal(location.shot, id);
      }
      assert.equal(C.locate(shots, 0, count).index, 0);
      assert.equal(C.locate(shots, 1, count).index, count - 1);
      assert.ok(shots.length <= 12);
    }
  }
});
test("a split inherits the shot and adding or removing cuts never modifies the source", () => {
  const original = C.initial(100, false);
  const initial = JSON.stringify(original);
  const split = C.split(original, 28, 100);
  assert.equal(split[1].scene, "orbit");
  assert.equal(split[1].from, 28);
  assert.equal(split[1].tick, 2800);
  assert.equal(C.split(split, 28, 100), null);
  assert.equal(C.split(split, 0, 100), null);
  assert.equal(C.split(split, 100, 100), null);
  const moved = C.move(split, 1, -50);
  assert.equal(moved[1].tick, C.GAP);
  assert.equal(C.split(moved, 1, 100), null);
  assert.equal(C.join(moved, 0), null);
  assert.deepEqual(C.join(moved, 1), original);
  assert.equal(JSON.stringify(original), initial);
});
test("a subtitle stays attached to the same commit after shots are retimed", () => {
  const count = 3;
  const shots = C.move(C.split(C.initial(count, true), 1, count), 1, 5000);
  const cards = [
    { start: 0, caption: "Opening" },
    { start: H.position(2, count), caption: "Last" },
  ];
  const moved = C.cues(cards, shots, count);
  assert.equal(moved[0].start, 0);
  assert.ok(Math.abs(moved[1].start - 0.805) < 1e-9);
  assert.equal(C.locate(shots, moved[1].start, count).index, 2);
  assert.match(H.subtitles(moved, 10), /00:00:08,050/);
  assert.equal(cards[1].start, H.position(2, count));
  assert.deepEqual(C.cues(cards, null, count), cards);
});
test("project round trip rejects unordered cuts, unavailable assets and unknown effects", () => {
  const valid = C.initial(8, true);
  const edit = (shots) => ({
    layout: "orbit",
    theme: "ember",
    seconds: 20,
    cues: [{ start: 0, caption: "Start" }],
    shots,
  });
  const commits = Array.from({ length: 8 }, () => ({ files: ["a.js"] }));
  const read = (shots) => H.readEdit({ edit: edit(shots), commits });
  assert.deepEqual(read(valid).shots, valid);
  assert.equal(read(undefined).shots, undefined);
  assert.throws(
    () =>
      H.readEdit({
        edit: edit(valid),
        commits: [
          { files: [] },
          ...commits.slice(1).map(() => ({ files: [] })),
        ],
      }),
    /shot/,
  );
  for (const change of [
    { from: 0 },
    { from: 9 },
    { tick: 10 },
    { tick: 9999 },
    { scene: "unknown" },
    { enter: "invalid" },
    { motion: "invalid" },
  ]) {
    const bad = valid.map((s, i) => (i === 1 ? { ...s, ...change } : s));
    assert.throws(() => read(bad), /shot/);
  }
  assert.throws(() => read([]), /shot list/);
});
