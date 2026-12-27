// Export metadata only. No diffs, author emails or working-tree files.
const { execFileSync } = require("node:child_process");
const { basename, resolve } = require("node:path");
const { normalize } = require("../history.js");
function parseGit(text) {
  const parts = text.split("\0"),
    commits = [];
  let current;
  for (let i = 0; i < parts.length;) {
    const token = parts[i++].trim();
    if (!token) continue;
    if (/^[0-9a-f]{40,64}$/.test(token)) {
      const date = parts[i++],
        author = parts[i++],
        message = parts[i++],
        refs = parts[i++];
      const tags = (refs || "")
        .split(", ")
        .filter((s) => s.startsWith("tag: "))
        .map((s) => s.slice(5));
      current = { id: token, date, author, message, tags, files: [] };
      commits.push(current);
    } else {
      if (!current || !/^[ACDMRTUXB]\d*$/.test(token))
        throw Error("Unexpected Git record " + token.slice(0, 8));
      const status = token[0];
      const previous = /[RC]/.test(status) ? parts[i++] : undefined;
      const path = parts[i++];
      current.files.push({ path, status, previous });
    }
  }
  return commits.reverse();
}
function history(folder, limit = 1000) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000)
    throw Error("Choose 1–5000 commits.");
  const dir = resolve(folder);
  const text = execFileSync(
    "git",
    [
      "-C",
      dir,
      "log",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "--topo-order",
      "--max-count=" + limit,
      "--decorate=short",
      "--format=%H%x00%aI%x00%an%x00%s%x00%D",
      "--name-status",
      "-M",
      "-z",
      "HEAD",
      "--",
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return normalize({ repository: basename(dir), commits: parseGit(text) });
}
if (require.main === module) {
  try {
    process.stdout.write(
      JSON.stringify(
        history(process.argv[2] || ".", Number(process.argv[3] || 1000)),
      ) + "\n",
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { parseGit, history };
