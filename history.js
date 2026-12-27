// The browser and CLI share a small, portable data format.
const CinemaHistory = (() => {
  const FORMAT = "repocinema/v1";
  const trim = (s, max = 200) =>
    String(s ?? "")
      .replace(/[\r\n\t]+/g, " ")
      .trim()
      .slice(0, max);
  const status = {
    added: "A",
    modified: "M",
    removed: "D",
    renamed: "R",
    copied: "C",
    changed: "M",
  };
  function repoPath(input) {
    const path = String(input)
      .trim()
      .replace(/^https:\/\/github\.com\//i, "")
      .replace(/\/$/, "")
      .replace(/\.git$/, "");
    if (
      !/^[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}$/i.test(path) ||
      /\/\.\.?$/.test(path)
    )
      throw Error("Use owner/repository or a public GitHub repository URL.");
    return path;
  }
  function normalize(value) {
    const raw = Array.isArray(value) ? value : value?.commits;
    if (!Array.isArray(raw) || !raw.length)
      throw Error("The file needs a non-empty commits array.");
    if (raw.length > 5000)
      throw Error("Use a history with 5,000 commits or fewer.");
    let entries = 0;
    const commits = raw.map((r, i) => {
      const core = r?.commit ?? r;
      const time = Date.parse(
        r?.date ?? core?.author?.date ?? core?.committer?.date,
      );
      if (!Number.isFinite(time))
        throw Error("Missing date at commit " + (i + 1) + ".");
      const author =
        trim(
          r.author?.login ??
            core.author?.name ??
            (typeof r.author === "string" ? r.author : "Guest"),
          70,
        ) || "Guest";
      const files = [];
      for (const f of Array.isArray(r.files) ? r.files : []) {
        if (++entries > 120000)
          throw Error(
            "This cut exceeds 120,000 file changes. Export a shorter history.",
          );
        const path = trim(
          typeof f === "string" ? f : (f?.path ?? f?.filename),
          500,
        );
        if (!path) continue;
        const code = Object.hasOwn(status, f.status)
          ? status[f.status]
          : String(f.status || "M").charAt(0);
        files.push({
          path,
          status: code,
          previous: trim(f.previous ?? f.previous_filename, 500),
        });
      }
      return {
        id: trim(r.id ?? r.sha ?? i, 64),
        author,
        date: new Date(time).toISOString(),
        message: trim(core.message ?? r.msg, 220) || "Untitled commit",
        tags: Array.isArray(r.tags)
          ? r.tags.map((tag) => trim(tag, 80)).slice(0, 12)
          : [],
        files,
      };
    });
    // A raw GitHub REST array arrives newest first. Our normal form is oldest first.
    if (Array.isArray(value) && raw[0].commit) commits.reverse();
    return {
      format: FORMAT,
      repository: trim(value.repository ?? "Local history", 120),
      commits,
    };
  }
  function readEdit(source) {
    if (!source?.edit) return null;
    const {
      layout,
      theme,
      seconds,
      title,
      portrait,
      anonymous,
      captions,
      zh,
      cues,
    } = source.edit;
    if (
      !["orbit", "files", "city", "director"].includes(layout) ||
      !["ember", "orchid", "abyss", "silver"].includes(theme) ||
      ![10, 20, 30, 60].includes(seconds)
    )
      throw Error("Unsupported edit settings.");
    if (!Array.isArray(cues) || !cues.length || cues.length > 30)
      throw Error("Invalid captions.");
    let previous = -1;
    const clean = cues.map(({ start, caption }, i) => {
      if (
        !Number.isFinite(start) ||
        start <= previous ||
        start < 0 ||
        start >= 1 ||
        (!i && start !== 0)
      )
        throw Error("Caption times must increase from zero.");
      previous = start;
      return { start, caption: trim(caption, 300) };
    });
    return {
      layout,
      theme,
      seconds,
      title: trim(title, 54),
      portrait: !!portrait,
      anonymous: !!anonymous,
      captions: !!captions,
      zh: !!zh,
      cues: clean,
      ...(source.edit.shots != null
        ? {
            shots: (typeof module !== "undefined"
              ? require("./cuts.js")
              : CinemaCuts
            ).validate(
              source.edit.shots,
              source.commits?.length,
              source.commits?.some((c) => c.files?.length),
            ),
          }
        : {}),
    };
  }
  function resolveTags(commits, tags) {
    const map = new Map(commits.map((e) => [e.id, e]));
    for (const tag of tags)
      map.get(tag.commit?.sha)?.tags.push(trim(tag.name, 80));
  }
  function cut(data, filters = {}) {
    const { from, to, author, query } = filters;
    const commits = data.commits.filter(
      (c) =>
        (!from || c.date.slice(0, 10) >= from) &&
        (!to || c.date.slice(0, 10) <= to) &&
        (!author || author === c.author) &&
        (!query || c.message.toLowerCase().includes(query.toLowerCase())),
    );
    if (!commits.length) throw Error("No commits in this selection.");
    return { ...data, commits };
  }
  function index(data) {
    const authors = [],
      people = new Map(),
      files = new Map(),
      folders = new Map(),
      changes = [],
      tags = [],
      frames = [];
    let total = 0;
    for (let [i, commit] of data.commits.entries()) {
      if (!people.has(commit.author)) {
        const person = {
          id: authors.length,
          name: commit.author,
          first: i,
          commits: [],
        };
        people.set(commit.author, person);
        authors.push(person);
      }
      const person = people.get(commit.author);
      person.commits.push(i);
      if (commit.tags.length) tags.push({ i, name: commit.tags[0] });
      for (const file of commit.files) {
        const dir = file.path.includes("/") ? file.path.split("/")[0] : "/";
        if (!folders.has(dir)) folders.set(dir, folders.size);
        if (!files.has(file.path)) {
          const item = {
            id: files.size,
            path: file.path,
            folder: folders.get(dir),
            first: i,
            log: [],
          };
          files.set(file.path, item);
          changes.push(item);
        }
        if (file.status === "R" && file.previous && files.has(file.previous))
          files.get(file.previous).log.push({ index: i, state: "D" });
        files.get(file.path).log.push({ index: i, state: file.status });
        total++;
      }
      frames.push({
        people: people.size,
        files: files.size,
        changes: total,
        author: person.id,
        ordinal: person.commits.length,
      });
    }
    return {
      ...data,
      authors,
      files: changes,
      folders: [...folders.keys()],
      frames,
      tags,
    };
  }
  function at(t, count) {
    return Math.min(
      count - 1,
      Math.max(0, Math.floor(((t - 0.07) / 0.84) * count)),
    );
  }
  function position(i, count) {
    return 0.07 + (0.84 * (i + 0.5)) / count;
  }
  function countAt(list, index, get = (x) => x) {
    let lo = 0,
      hi = list.length;
    while (lo < hi) {
      let mid = (lo + hi) >> 1;
      if (get(list[mid]) <= index) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  function storyboard(movie, seconds, zh = false) {
    const t = (en, cn) => (zh ? cn : en),
      n = movie.commits.length,
      first = movie.commits[0],
      last = movie.commits.at(-1);
    const max = Math.min(n, Math.max(2, Math.min(8, Math.floor(seconds / 4))));
    const keys = new Set([0, n - 1]);
    for (const tag of movie.tags) if (keys.size < max) keys.add(tag.i);
    if (max > 1)
      for (let i = 1; i < max - 1 && keys.size < max; i++)
        keys.add(Math.round((i * (n - 1)) / (max - 1)));
    const sorted = [...keys].sort((a, b) => a - b);
    const cards = sorted.map((i, k) => {
      const c = movie.commits[i];
      const start = k ? position(i, n) : 0;
      let caption = c.tags.length
        ? t("Milestone " + c.tags[0] + " · ", "里程碑 " + c.tags[0] + " · ") +
          c.message
        : `${c.author} · ${c.message}`;
      if (!k)
        caption = t(
          "Our cut begins on " +
            first.date.slice(0, 10) +
            " with " +
            first.author +
            ".",
          "这段历史从 " +
            first.date.slice(0, 10) +
            " 开始，第一位贡献者是 " +
            first.author +
            "。",
        );
      if (k && i === n - 1)
        caption = t(
          n +
            " commits by " +
            movie.authors.length +
            (movie.authors.length === 1
              ? " contributor. "
              : " contributors. ") +
            last.message,
          n +
            " 次提交，" +
            movie.authors.length +
            " 位贡献者。最后一条是 " +
            last.message,
        );
      return { i, start, caption };
    });
    // Very close releases share one caption interval, so lines remain readable.
    return cards.filter(
      (c, k) => k === 0 || (c.start - cards[k - 1].start) * seconds >= 1.1,
    );
  }
  function subtitleTime(ms) {
    return new Date(ms).toISOString().slice(11, 23).replace(".", ",");
  }
  function subtitles(cards, seconds) {
    const time = (t) => subtitleTime(Math.round(t * seconds * 1000));
    return cards
      .map(
        (card, i) =>
          `${i + 1}\n${time(card.start)} --> ${time(cards[i + 1]?.start ?? 1)}\n${trim(card.caption, 300)}\n`,
      )
      .join("\n");
  }
  return {
    FORMAT,
    repoPath,
    normalize,
    readEdit,
    resolveTags,
    cut,
    index,
    at,
    position,
    countAt,
    storyboard,
    subtitles,
  };
})();
if (typeof module !== "undefined") module.exports = CinemaHistory;
