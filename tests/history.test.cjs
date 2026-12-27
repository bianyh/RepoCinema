const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path"),
  fs = require("node:fs");
const { tmpdir } = require("node:os");
const { execFileSync } = require("node:child_process");
const H = require("../history");
const { history } = require("../tools/history.cjs");
const raw = {
  repository: "test",
  commits: [
    {
      id: "1",
      author: "A",
      date: "2025-01-01",
      message: "start",
      files: ["app/a.ts"],
    },
    {
      id: "2",
      author: "B",
      date: "2025-01-02",
      message: "fix view",
      tags: ["v1"],
      files: [{ path: "app/b.ts", previous: "app/a.ts", status: "renamed" }],
    },
    {
      id: "3",
      author: "A",
      date: "2025-01-03",
      message: "fix search",
      files: [{ path: "app/b.ts", status: "removed" }],
    },
  ],
};
test("normalizes public GitHub input and resolves tags by SHA", () => {
  assert.equal(
    H.repoPath("https://github.com/example/a-b.git/"),
    "example/a-b",
  );
  for (const bad of [
    "../x",
    "a/..",
    "x/a?query",
    "local",
    "https://example.com/a/b",
  ])
    assert.throws(() => H.repoPath(bad));
  const { commits } = H.normalize(
    ["last", "first"].map((sha) => ({
      sha,
      commit: { author: { name: "Alex", date: "2025-11-02" }, message: "x" },
    })),
  );
  H.resolveTags(commits, [{ name: "initial", commit: { sha: "first" } }]);
  assert.equal(commits[0].author, "Alex");
  assert.deepEqual(commits[0].tags, ["initial"]);
});
test("indexes path lifetimes including renames, deletion and folder", () => {
  const m = H.index(H.normalize(raw));
  assert.equal(m.frames[2].people, 2);
  assert.equal(m.frames[1].changes, 2);
  assert.deepEqual(m.folders, ["app"]);
  assert.equal(m.files[0].log[1].state, "D");
  assert.equal(m.files[1].log[1].state, "D");
  assert.equal(
    H.countAt(m.files[1].log, 1, (e) => e.index),
    1,
  );
  assert.equal(H.countAt(m.authors[0].commits, 1), 1);
});
test("date, subject and author filters combine without mutating source", () => {
  const m = H.normalize(raw);
  assert.equal(
    H.cut(m, { from: "2025-01-02", query: "FIX", author: "A" }).commits[0].id,
    "3",
  );
  assert.equal(m.commits.length, 3);
  assert.throws(() => H.cut(m, { from: "2026-01-02" }));
  assert.throws(() => H.normalize([{ author: "x", date: "oops" }]));
});
test("commit seek and lookup are inverse at every sample size", () => {
  for (const n of [1, 3, 22, 500, 5000]) {
    for (let i = 0; i < n; i++) assert.equal(H.at(H.position(i, n), n), i);
    assert.equal(H.at(1, n), n - 1);
    assert.equal(H.at(0, n), 0);
  }
});
test("captions start at zero, honor milestone and end at film duration", () => {
  const movie = H.index(H.normalize(raw));
  const s = H.subtitles(H.storyboard(movie, 20), 20);
  assert.match(s, /00:00:00,000/);
  assert.match(s, /v1/);
  assert.match(s, /00:00:20,000/);
});
test("real Git export preserves tags, unicode paths and rename status", (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "repocinema-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Demo",
        "-c",
        "user.email=demo@example.org",
        "-c",
        "commit.gpgSign=false",
        ...args,
      ],
      { cwd: dir, stdio: "pipe" },
    );
  git("init", "-q", "-b", "main");
  fs.writeFileSync(path.join(dir, "银河 系.txt"), "private file contents");
  git("add", ".");
  git("commit", "-qm", "first scene");
  git("tag", "v1");
  git("mv", "银河 系.txt", "space.txt");
  git("commit", "-qm", "second scene");
  git("commit", "--allow-empty", "-qm", "empty");
  const data = history(dir);
  assert.equal(data.commits.length, 3);
  assert.equal(data.commits[0].files[0].path, "银河 系.txt");
  assert.deepEqual(data.commits[0].tags, ["v1"]);
  assert.equal(data.commits[1].files[0].status, "R");
  assert.equal(data.commits[1].files[0].previous, "银河 系.txt");
  assert.equal(data.commits[2].files.length, 0);
  assert.doesNotMatch(
    JSON.stringify(data),
    /private file contents|demo@example/,
  );
});
test("project settings and subtitle edits survive a round trip", () => {
  const edit = {
    layout: "city",
    theme: "silver",
    seconds: 30,
    title: "Our cut",
    captions: true,
    cues: [
      { start: 0, caption: "Scene one" },
      { start: 0.5, caption: "Finale" },
    ],
  };
  const parsed = H.readEdit({ edit });
  assert.deepEqual(parsed.cues, edit.cues);
  assert.equal(parsed.title, edit.title);
  assert.throws(() =>
    H.readEdit({ edit: { ...edit, cues: [{ start: 1, caption: "no" }] } }),
  );
});
