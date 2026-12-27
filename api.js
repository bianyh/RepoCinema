// Public endpoints only. This app never asks for a token.
async function github(path, signal) {
  const response = await fetch("https://api.github.com/" + path, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) {
    if ([403, 429].includes(response.status)) {
      const reset = Number(response.headers.get("x-ratelimit-reset"));
      throw Error(
        t(
          "GitHub request limit. Retry later or import a local file.",
          "GitHub 请求已受限。请稍后重试，或导入本地文件。",
        ) +
          (reset
            ? " (" + new Date(reset * 1000).toLocaleTimeString() + ")"
            : ""),
      );
    }
    if (response.status === 404)
      throw Error(t("No public result at this address.", "未找到公开数据。"));
    if (response.status === 409)
      throw Error(t("This repository has no commits.", "这个仓库还没有提交。"));
    throw Error(
      t("GitHub request failed", "GitHub 请求失败") + " · " + response.status,
    );
  }
  return response.json();
}
async function publicHistory(repo, limit, files, signal, report) {
  const base = "repos/" + repo,
    all = [],
    warnings = [];
  for (let page = 1; page <= limit / 100; page++) {
    report(t("Loading commits…", "加载提交中…") + " " + page);
    const data = await github(
      base + "/commits?per_page=100&page=" + page,
      signal,
    );
    all.push(...data);
    if (data.length < 100) break;
  }
  const commits = [...new Map(all.map((c) => [c.sha, c])).values()];
  if (files) {
    for (const [i, entry] of commits.slice(0, 12).entries()) {
      report(
        t("Loading paths ", "读取文件路径 ") +
          (i + 1) +
          " / " +
          Math.min(12, commits.length),
      );
      try {
        const result = await github(base + "/commits/" + entry.sha, signal);
        entry.files = result.files;
      } catch (err) {
        if (signal.aborted) throw err;
        warnings.push(t("Partial path data", "文件记录不完整"));
        break;
      }
    }
  }
  const data = CinemaHistory.normalize(commits);
  data.repository = repo;
  try {
    const tags = await github(base + "/tags?per_page=100", signal);
    CinemaHistory.resolveTags(data.commits, tags);
  } catch (err) {
    if (signal.aborted) throw err;
    warnings.push(t("Tags unavailable", "标签不可用"));
  }
  return { data, warnings };
}
