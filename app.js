const H = CinemaHistory,
  canvas = $("film");
const sceneNames = {
  orbit: t("Orbit", "轨道"),
  files: t("File map", "文件星图"),
  city: t("City", "城市"),
  director: t("Auto cut", "自动剪辑"),
};
const paletteNames = {
  ember: t("Ember", "琥珀"),
  abyss: t("Abyss", "深海"),
  orchid: t("Orchid", "兰花"),
  silver: t("Silver", "银幕"),
};
let data,
  movie,
  origin = "",
  layout = "orbit",
  theme = "ember",
  cards = [],
  time = 0.64,
  index = -1,
  seconds = 20,
  running = false,
  frameId = 0,
  initialTime = 0,
  start = 0;
let recording = null,
  controller = null,
  loadedLimit = 100,
  voice = false,
  currentCue = -1,
  selectedFilters = {};
const portrait = () => $("ratio").value === "portrait";
const anonymous = () => $("anon").checked;
function demo() {
  const paths = [
    "src",
    "assets",
    "tests",
    "engine",
    "docs",
    "site",
    "packages",
    "tools",
  ];
  const people = [
    "Mira",
    "Leo",
    "Nova",
    "Noor",
    "Jules",
    "Kai",
    "Iris",
    "Joy",
    "Sora",
    "Ravi",
    "Eli",
    "Ana",
    "Finn",
  ];
  const messages = [
    "Launch the first orbit",
    "Introduce a star catalog",
    "Light the path between planets",
    "Add a sky map",
    "Sketch a new control deck",
    "Reduce motion in deep space",
    "Add keyboard navigation",
    "Render smaller constellations",
    "Fix the telescope lens",
    "Save each observation",
    "Publish the field guide",
    "Ship a moonlight theme",
  ];
  const commits = Array.from({ length: 168 }, (_, j) => ({
    id: "demo-" + j,
    author:
      people[(j * 7 + Math.floor(j / 9)) % Math.min(j + 1, people.length)],
    date: new Date(Date.UTC(2025, 0, 2 + j * 2, 10, 40)).toISOString(),
    message: messages[(j * 5) % messages.length],
    tags: j > 0 && j % 40 === 0 ? ["v" + j / 40 + ".0"] : [],
    files: Array.from({ length: 3 }, (_, k) => ({
      path: paths[(j + k * 5) % 8] + "/star-" + ((j * 5 + k) % 23) + ".ts",
      status: j < 46 ? "A" : "M",
    })),
  }));
  return H.normalize({ repository: "nova / orbit", commits });
}
// Keep caption positions in commit time. Recompute screen timestamps after each cut.
let shotList = [],
  selectedShot = -1,
  thumbnailsDirty = true,
  editedText = false;
const C = CinemaCuts;
const filmChinese = () => $("filmLanguage").value === "zh";
$("filmLanguage").onchange = () => {
  stop();
  if (!editedText) cards = H.storyboard(movie, seconds, filmChinese());
  script();
  frame();
};
const activeShots = () => ($("custom").checked ? shotList : null);
const timedCards = () => C.cues(cards, activeShots(), movie.commits.length);
const commitTime = (i) => C.position(activeShots(), i, movie.commits.length);
function refreshShots() {
  thumbnailsDirty = false;
  const n = movie.commits.length;
  $("shotScene").querySelector('[value="files"]').disabled =
    !movie.files.length;
  $("reel").innerHTML = shotList
    .map((shot, id) => {
      const { first, stop } = C.span(shotList, id, n);
      const desc =
        sceneNames[shot.scene] + " · #" + (first + 1) + " – #" + stop;
      return `<button data-shot="${id}" title="${desc}" aria-label="${desc}"><canvas width="208" height="117" aria-hidden="true"></canvas>${id + 1} · ${sceneNames[shot.scene]}</button>`;
    })
    .join("");
  for (const [id, shot] of shotList.entries()) {
    const range = C.span(shotList, id, n);
    Film.paint(
      $("reel").children[id].firstElementChild,
      movie,
      { theme, layout: shot.scene, anonymous: true, shots: shotList },
      C.time((range.left + range.right) / 2),
    );
  }
}
function syncShots(i, force = false) {
  $("shotHint").hidden = !activeShots();
  if ($("shots").hidden || !shotList.length) return;
  const n = movie.commits.length;
  const id = shotList.findLastIndex((s) => s.from <= i);
  if (id < 0) return;
  if (thumbnailsDirty) {
    refreshShots();
    force = true;
  }
  $("splitShot").disabled = !!recording || !C.split(shotList, i, n);
  $("splitShot").textContent = t("Split at #", "分割于 #") + (i + 1);
  if (!force && id === selectedShot) return;
  selectedShot = id;
  const shot = shotList[id],
    { first, stop, left, right } = C.span(shotList, id, n);
  for (const [k, b] of [...$("reel").children].entries()) {
    b.classList.toggle("active", id === k);
    b.setAttribute("aria-pressed", String(id === k));
  }
  const tile = $("reel").children[id];
  const top =
    tile.getBoundingClientRect().top - $("reel").getBoundingClientRect().top;
  if (top < 0 || top + tile.offsetHeight > $("reel").clientHeight + 1)
    $("reel").scrollTop += top;
  $("shotStrip").innerHTML = shotList
    .map(
      (s, k) =>
        `<i class="${k === id ? "active" : ""}" style="flex:${(shotList[k + 1]?.tick ?? C.TICKS) - s.tick}"></i>`,
    )
    .join("");
  $("shotLabel").textContent =
    `#${first + 1} – #${stop}   /   ${(C.time(left) * seconds).toFixed(2)} – ${(C.time(right) * seconds).toFixed(2)}s`;
  $("shotScene").value = shot.scene;
  $("motion").value = shot.motion;
  $("transition").value = shot.enter;
  $("joinShot").disabled = $("transition").disabled = !!recording || id === 0;
  const editable = id === shotList.length - 1 ? id : id + 1;
  $("cutTime").disabled = !!recording || !editable;
  if (editable) {
    const { min, max } = C.limits(shotList, editable);
    const tick = shotList[editable].tick;
    $("cutAt").textContent =
      (editable === id ? t("Start ", "起点 ") : t("End ", "终点 ")) +
      (C.time(tick) * seconds).toFixed(2) +
      "s";
    Object.assign($("cutTime"), { min, max, value: tick });
    $("cutTime").setAttribute(
      "aria-valuetext",
      (C.time(tick) * seconds).toFixed(2) + "s",
    );
  } else {
    $("cutAt").textContent = t("Split to retime", "分割后可调节");
    $("cutTime").value = 0;
  }
}
function commitShots(next, i, dirty = true) {
  if (!next || recording) return;
  stop();
  const before = !!activeShots();
  shotList = next;
  $("custom").checked = true;
  thumbnailsDirty ||= dirty;
  if (!before) refreshVisuals();
  selectedShot = -1;
  ticks();
  script();
  seekCommit(i);
}
$("custom").onchange = () => {
  stop();
  refreshVisuals();
  ticks();
  script();
  seekCommit(index);
};
$("reel").onclick = (e) => {
  const b = e.target.closest("[data-shot]");
  if (!b) return;
  const { first, stop } = C.span(
    shotList,
    +b.dataset.shot,
    movie.commits.length,
  );
  commitShots(shotList, Math.floor((first + stop - 1) / 2), false);
};
$("resetShots").onclick = () =>
  commitShots(C.initial(movie.commits.length, !!movie.files.length), index);
$("splitShot").onclick = () =>
  commitShots(C.split(shotList, index, movie.commits.length), index);
$("joinShot").onclick = () =>
  commitShots(C.join(shotList, selectedShot), index);
$("cutTime").oninput = (e) => {
  const id =
    selectedShot === shotList.length - 1 ? selectedShot : selectedShot + 1;
  commitShots(C.move(shotList, id, +e.target.value), index, false);
};
for (const [id, key] of [
  ["shotScene", "scene"],
  ["motion", "motion"],
  ["transition", "enter"],
]) {
  $(id).onchange = (e) =>
    commitShots(
      shotList.map((s, k) =>
        k === selectedShot ? { ...s, [key]: e.target.value } : s,
      ),
      index,
      key === "scene",
    );
}

function config() {
  const cue = timedCards().findLast((card) => card.start <= time);
  return {
    layout,
    theme,
    shots: activeShots(),
    portrait: portrait(),
    zh: filmChinese(),
    title: $("title").value.trim(),
    anonymous: anonymous(),
    caption: !anonymous() && $("captions").checked ? cue?.caption : "",
  };
}
function size(height = 900) {
  const wide = Math.round((height * 16) / 9);
  canvas.width = portrait() ? height : wide;
  canvas.height = portrait() ? wide : height;
  $("screen").classList.toggle("portrait", portrait());
}
function frame() {
  const { i } = Film.paint(canvas, movie, config(), time);
  if (
    !$("shots").hidden &&
    (i !== index || selectedShot < 0 || thumbnailsDirty)
  )
    syncShots(i);
  $("seek").value = Math.round(time * 10000);
  $("time").textContent = (time * seconds).toFixed(1) + " / " + seconds + "s";
  if (i !== index) {
    index = i;
    const list = $("timeline"),
      old = list.querySelector(".active");
    old?.classList.remove("active");
    const active = list.children[i];
    if (active) {
      active.classList.add("active");
      if (
        active.offsetTop < list.scrollTop ||
        active.offsetTop + active.offsetHeight >
          list.scrollTop + list.clientHeight
      )
        list.scrollTop = active.offsetTop - 96;
    }
  }
  if (recording)
    $("renderState").textContent =
      t("Rendering ", "正在渲染 ") + Math.round(time * 100) + "%";
  if (voice && running) {
    const cue = timedCards().findLastIndex((c) => c.start <= time);
    if (cue >= 0 && cue !== currentCue) {
      currentCue = cue;
      speechSynthesis.cancel();
      const line = new SpeechSynthesisUtterance(cards[cue].caption);
      line.voice = voice;
      line.lang = voice.lang;
      speechSynthesis.speak(line);
    }
  }
}
function refreshVisuals() {
  thumbnailsDirty = true;
  $("shotHint").hidden = !activeShots();
  $("layout").innerHTML = Object.entries(sceneNames)
    .map(
      ([key, title]) =>
        `<button data-scene="${key}" class="${key === layout && !activeShots() ? "active" : ""}" ${key === "files" && !movie.files.length ? "disabled" : ""}><canvas width="240" height="124" aria-hidden="true"></canvas>${title}</button>`,
    )
    .join("");
  for (const b of $("layout").children) {
    Film.paint(
      b.firstElementChild,
      movie,
      { theme, layout: b.dataset.scene, anonymous: true },
      0.765,
    );
  }
  $("themes").innerHTML =
    Object.entries(Film.themes)
      .map(
        ([id, p]) =>
          `<button data-theme="${id}" class="${theme === id ? "active" : ""}" style="background:linear-gradient(135deg,${p[4]},${p[1]} 38%,${p[2]} 55%,${p[0]})" aria-label="${paletteNames[id]}" title="${paletteNames[id]}"></button>`,
      )
      .join("") +
    "<span>" +
    paletteNames[theme] +
    "</span>";
}
function historyList() {
  const hidden = anonymous(),
    palette = Film.themes[theme];
  $("timeline").innerHTML = movie.commits
    .map((e, i) => {
      const who = movie.frames[i].author;
      return `<button data-index="${i}"><small>${i + 1}</small><small>${e.date.slice(0, 10)}</small><span class="clamp"><i class="swatch" style="background:${palette[(who % 6) + 1]}"></i>${hidden ? "#" + (who + 1) : esc(e.author)}</span><b class="clamp msg">${hidden ? t("Commit ", "提交 ") + (i + 1) : esc(e.message)}</b><span class="tag clamp">${hidden ? "" : esc(e.tags.join(" · "))}${e.files.length ? " ＋" + e.files.length : ""}</span></button>`;
    })
    .join("");
  $("author").innerHTML =
    '<option value="">' +
    t("All authors", "所有作者") +
    "</option>" +
    [...new Set(data.commits.map((e) => e.author))]
      .map(
        (name, i) =>
          `<option value="${esc(name)}">${hidden ? "#" + (i + 1) : esc(name)}</option>`,
      )
      .join("");
  $("author").value = selectedFilters.author || "";
  $("totals").textContent =
    fmt(movie.commits.length) +
    t(" commits · ", " 次提交 · ") +
    fmt(movie.authors.length) +
    t(" authors · ", " 位作者 · ") +
    fmt(movie.files.length) +
    t(" paths · ", " 个路径 · ") +
    movie.tags.length +
    t(" milestones", " 个里程碑");
  $("source").textContent =
    (hidden ? "•••" : movie.repository) +
    "   /   " +
    movie.commits[0].date.slice(0, 10) +
    " → " +
    movie.commits.at(-1).date.slice(0, 10);
  ticks();
  index = -1;
}
function ticks() {
  const count = movie.commits.length,
    sample = Math.min(count, 128);
  $("ticks").innerHTML =
    Array.from(
      { length: Math.min(movie.commits.length, 128) },
      (_, k) =>
        `<i style="left:${commitTime(Math.floor((k * count) / sample)) * 100}%"></i>`,
    ).join("") +
    movie.tags
      .map(
        (tag) =>
          `<i class="mark" style="left:${commitTime(tag.i) * 100}%"></i>`,
      )
      .join("") +
    (activeShots() || [])
      .slice(1)
      .map(
        (s) => `<i class="shotMark" style="left:${C.time(s.tick) * 100}%"></i>`,
      )
      .join("");
}
function script() {
  $("storyTip").textContent = anonymous()
    ? t(
        "Captions and narration are disabled when names are hidden.",
        "隐藏名称时将关闭字幕和旁白。",
      )
    : t(
        "Cues follow the shot timing. Applying history filters resets the script.",
        "字幕随分镜切点同步调整。重新筛选历史会重置字幕。",
      );
  $("captions").disabled =
    $("speech").disabled =
    $("srt").disabled =
      anonymous();
  $("cards").innerHTML = anonymous()
    ? ""
    : timedCards()
        .map(
          (card, i) =>
            `<button class="bare mini" data-cue="${i}">▶ ${(card.start * seconds).toFixed(1)}s</button><textarea maxlength="300" data-edit="${i}" aria-label="Caption ${i + 1}" rows="3">${esc(card.caption)}</textarea>`,
        )
        .join("");
}
function apply(filters = {}, progress = 0) {
  const next = H.index(H.cut(data, filters));
  stop();
  selectedFilters = filters;
  movie = next;
  selectedShot = -1;
  shotList = C.initial(movie.commits.length, !!movie.files.length);
  $("custom").checked = false;
  editedText = false;
  time = progress;
  if (layout === "files" && !movie.files.length) layout = "orbit";
  if (layout === "city" && movie.authors.length > 49)
    toast(
      t(
        "City shows the first 49 contributors.",
        "城市显示最早出现的 49 位贡献者。",
      ),
    );
  cards = H.storyboard(movie, seconds, filmChinese());
  refreshVisuals();
  historyList();
  script();
  frame();
}
function load(next, kind, progress = 0) {
  data = next;
  $("filmLanguage").value = zh ? "zh" : "en";
  origin = kind;
  $("title").value = "";
  $("filter").reset();
  $("mode").textContent =
    kind === "github"
      ? "GitHub · " + next.repository
      : kind === "demo"
        ? t("Showreel · Demo data", "样片 · 示例数据")
        : t("Local Git · Private preview", "本地 Git · 私人预览");
  $("link").hidden = kind !== "github";
  apply({}, progress);
  say(
    t(
      "Orbit follows authors. City height shows commits. Gold timeline markers indicate tags.",
      "轨道按作者分组，楼高对应提交数，金色刻度代表标签。",
    ),
  );
}
function haltSpeech() {
  if (voice) window.speechSynthesis?.cancel();
  voice = false;
  currentCue = -1;
  $("speech").textContent = t("Preview voice", "试听旁白");
}
function stop() {
  running = false;
  cancelAnimationFrame(frameId);
  haltSpeech();
  $("play").innerHTML = icon("play") + t("Play", "播放");
}
function step(now) {
  if (!running) return;
  time = clamp(initialTime + Math.max(0, now - start) / (seconds * 1000), 0, 1);
  frame();
  if (time === 1) {
    stop();
    if (recording && recording.rec?.state === "recording") recording.rec.stop();
  } else frameId = requestAnimationFrame(step);
}
function play() {
  if (running) return stop();
  if (time >= 1) time = 0;
  initialTime = time;
  start = performance.now();
  running = true;
  $("play").innerHTML = icon("pause") + t("Pause", "暂停");
  frameId = requestAnimationFrame(step);
}
function seek(t) {
  if (recording) return;
  time = clamp(t, 0, 1);
  initialTime = time;
  start = performance.now();
  frame();
}
function seekCommit(i) {
  stop();
  seek(commitTime(clamp(i, 0, movie.commits.length - 1)));
}
$("play").onclick = play;
$("seek").oninput = (e) => seek(+e.target.value / 10000);
$("prev").onclick = () => seekCommit(index - 1);
$("next").onclick = () => seekCommit(index + 1);
$("timeline").onclick = (e) => {
  const btn = e.target.closest("button");
  if (btn) seekCommit(+btn.dataset.index);
};
$("tabs").onclick = (e) => {
  const tab = e.target.dataset.tab;
  if (!tab) return;
  for (const b of $("tabs").children) {
    const active = b.dataset.tab === tab;
    b.classList.toggle("active", active);
    $(b.dataset.tab).hidden = !active;
  }
  if (tab === "shots") syncShots(index, true);
};
$("title").oninput = frame;
$("duration").onchange = (e) => {
  stop();
  seconds = +e.target.value;
  if (!editedText) cards = H.storyboard(movie, seconds, filmChinese());
  syncShots(index, true);
  script();
  frame();
};
$("ratio").onchange = () => {
  size();
  frame();
};
$("anon").onchange = () => {
  haltSpeech();
  historyList();
  script();
  frame();
  if (anonymous())
    toast(
      t("Review your custom title before sharing.", "分享前请检查自定义标题。"),
    );
};
$("themes").onclick = (e) => {
  if (e.target.dataset.theme) {
    theme = e.target.dataset.theme;
    refreshVisuals();
    historyList();
    frame();
  }
};
$("layout").onclick = (e) => {
  const b = e.target.closest("[data-scene]");
  if (!b) return;
  const previous = index;
  const custom = !!activeShots();
  layout = b.dataset.scene;
  $("custom").checked = false;
  refreshVisuals();
  if (custom) {
    ticks();
    script();
    seekCommit(previous);
  } else frame();
  if (layout === "files")
    say(
      t(
        "Each point represents a recorded path. Deleted paths disappear. Labels are top-level folders.",
        "每个点代表一个已记录路径，删除后消失。标签代表顶层文件夹。",
      ),
    );
  else if (layout === "city")
    say(
      t(
        "One tower per contributor, up to the first 49. Height follows commit count.",
        "每位贡献者对应一座塔，最多展示前 49 位。高度对应提交次数。",
      ),
    );
};
$("filter").onsubmit = (e) => {
  e.preventDefault();
  try {
    apply(
      {
        from: $("from").value,
        to: $("to").value,
        author: $("author").value,
        query: $("query").value,
      },
      0.55,
    );
  } catch (err) {
    toast(err.message);
  }
};
$("clear").onclick = () => {
  $("filter").reset();
  apply({}, 0.55);
};
$("cards").oninput = (e) => {
  if (e.target.dataset.edit != null) {
    editedText = true;
    cards[+e.target.dataset.edit].caption = e.target.value;
    frame();
  }
};
$("cards").onclick = (e) => {
  if (e.target.dataset.cue != null) {
    stop();
    seek(timedCards()[+e.target.dataset.cue].start);
  }
};
$("captions").onchange = frame;
$("srt").onclick = () =>
  save(
    new Blob([H.subtitles(timedCards(), seconds)], {
      type: "application/x-subrip",
    }),
    "captions.srt",
  );
$("speech").onclick = () => {
  if (voice) {
    stop();
    return;
  }
  stop();
  const voices =
    window.speechSynthesis?.getVoices?.().filter((v) => v.localService) || [];
  voice = voices.find((v) => v.lang.startsWith(filmChinese() ? "zh" : "en"));
  if (!voice)
    return toast(
      t(
        "No on-device voice for this language. Export SRT instead.",
        "本机没有相应语音，可导出 SRT 字幕。",
      ),
    );
  $("speech").textContent = t("Stop voice", "停止旁白");
  time = 0;
  play();
};
$("still").onclick = () => canvas.toBlob((b) => save(b, "repocinema.png"));
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.querySelector(".monitor").requestFullscreen();
  } catch {
    toast(t("Full screen unavailable.", "无法全屏。"));
  }
};
$("demo").onclick = () => {
  if (controller) controller.abort();
  $("repo").value = "";
  layout = "orbit";
  theme = "ember";
  $("anon").checked = false;
  $("duration").value = "20";
  seconds = 20;
  $("ratio").value = "wide";
  size();
  $("captions").checked = false;
  load(demo(), "demo", 0.64);
};

function lock(on) {
  // Store disabled controls individually so unavailable options stay unavailable.
  document.querySelectorAll("button,input,select,textarea").forEach((el) => {
    if (el.id === "cancel") return;
    if (on && !el.disabled) {
      el.dataset.locked = "1";
      el.disabled = true;
    } else if (!on && el.dataset.locked) {
      el.disabled = false;
      delete el.dataset.locked;
    }
  });
}
async function request(repo, shared = false) {
  if (controller) {
    controller.abort();
    return;
  }
  stop();
  controller = new AbortController();
  const abort = controller;
  const limit = +$("limit").value,
    withFiles = $("detail").checked;
  $("load").textContent = t("Cancel", "取消");
  $("export").disabled = true;
  try {
    const { data: next, warnings } = await publicHistory(
      repo,
      limit,
      withFiles,
      abort.signal,
      say,
    );
    if (abort.signal.aborted) return;
    loadedLimit = limit;
    if (shared) {
      if (Object.hasOwn(Film.themes, params.get("theme")))
        theme = params.get("theme");
      if (Object.hasOwn(sceneNames, params.get("scene")))
        layout = params.get("scene");
      if (["10", "20", "30", "60"].includes(params.get("s"))) {
        seconds = +params.get("s");
        $("duration").value = seconds;
      }
      $("ratio").value =
        params.get("ratio") === "portrait" ? "portrait" : "wide";
      $("anon").checked = params.get("mask") === "1";
      size();
    }
    load(next, "github", shared ? 0.56 : 0);
    if (warnings.length) say(warnings.join(" · "));
    if (!reduceMotion && !shared) play();
  } catch (err) {
    say(
      abort.signal.aborted
        ? t("Import canceled.", "载入已取消。")
        : err.message,
    );
  } finally {
    controller = null;
    $("load").innerHTML = icon("git") + t("Load commits", "读取提交");
    $("export").disabled = false;
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  try {
    if (controller) return controller.abort();
    request(H.repoPath($("repo").value));
  } catch (err) {
    toast(err.message);
  }
};
$("link").onclick = () => {
  if (origin !== "github" || location.protocol === "file:")
    return toast(
      t(
        "Use the hosted studio to share public cuts.",
        "使用在线工作台分享公开项目。",
      ),
    );
  const url = new URL("https://bianyh.github.io/RepoCinema/");
  url.search = new URLSearchParams({
    repo: data.repository,
    theme,
    scene: layout,
    s: seconds,
    ratio: $("ratio").value,
    limit: loadedLimit,
    mask: +anonymous(),
    lang: t("en", "zh"),
  });
  if (
    confirm(
      t(
        "Copy a link containing the public repository name and visual settings? It reloads the latest commits without filters, shots, custom text or file detail.",
        "复制带公开仓库名和画面设置的链接？链接将重新读取最新提交，不包含筛选、分镜、自定义文字或文件详情。",
      ),
    )
  )
    copyText(url.href);
};
$("local").onclick = () => $("importGuide").showModal();
$("pick").onclick = () => {
  $("importGuide").close();
  $("input").click();
};
let importSerial = 0;
async function local(files) {
  if (recording || !files.length) return;
  const serial = ++importSerial;
  if (controller) controller.abort();
  try {
    if (files.length !== 1 || files[0].size > 24e6)
      throw Error(
        t(
          "Choose a single history JSON under 24 MB.",
          "请选择一份小于 24 MB 的历史 JSON。",
        ),
      );
    const raw = JSON.parse(await files[0].text()),
      next = H.normalize(raw),
      edit = H.readEdit(raw);
    if (serial !== importSerial || recording) return;
    if (edit) {
      layout = edit.layout;
      theme = edit.theme;
      seconds = edit.seconds;
      $("duration").value = seconds;
      $("ratio").value = edit.portrait ? "portrait" : "wide";
      $("anon").checked = edit.anonymous;
      $("captions").checked = edit.captions;
      size();
    }
    load(next, "local", 0.6);
    if (edit) {
      $("title").value = edit.title;
      $("filmLanguage").value = edit.zh ? "zh" : "en";
      cards = edit.cues;
      editedText = true;
      if (edit.shots) {
        shotList = edit.shots;
        selectedShot = -1;
        $("custom").checked = true;
        refreshVisuals();
        historyList();
      }
      script();
      frame();
    }
  } catch (e) {
    toast(
      e instanceof SyntaxError
        ? t(
            "Invalid JSON. Export with tools/history.cjs first.",
            "无效的 JSON。请先运行 tools/history.cjs。",
          )
        : e.message,
    );
  }
}
$("input").onchange = (e) => {
  local([...e.target.files]);
  e.target.value = "";
};
fileDrop(t("Drop history JSON", "放下历史 JSON"), local);
$("metadata").onclick = () => {
  if (
    confirm(
      t(
        "This file includes unmasked paths, subjects and author names for the selected commits. Keep it private. Save?",
        "此文件包含选中提交的真实路径、说明和作者名。请妥善保管。确认保存？",
      ),
    )
  )
    save(
      new Blob(
        [
          JSON.stringify({
            format: H.FORMAT,
            repository: movie.repository,
            commits: movie.commits,
            edit: {
              ...config(),
              seconds,
              captions: $("captions").checked,
              cues: cards,
            },
          }),
        ],
        { type: "application/json" },
      ),
      "repocinema-project.json",
    );
};
const formats = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/mp4;codecs=avc1.42001f",
  "video/mp4",
]
  .filter((type) => window.MediaRecorder?.isTypeSupported(type))
  .filter(
    (type, i, all) =>
      type !== "video/mp4" ||
      !all.some((other) => other.startsWith("video/mp4;")),
  );
$("export").onclick = () => {
  stop();
  $("format").innerHTML = formats
    .map(
      (format) =>
        `<option value="${format}">${format.includes("mp4") ? "MP4" : "WebM · " + format.split("=")[1].toUpperCase()}</option>`,
    )
    .join("");
  $("record").disabled = !formats.length || !canvas.captureStream;
  $("format").hidden = $("record").hidden = $("record").disabled;
  $("resolution").hidden = $("record").disabled && !FrameExport.available();
  $("outputInfo").textContent =
    $("record").disabled && !FrameExport.available()
      ? t(
          "Choose GIF here or render an MP4 with the command-line tool.",
          "可直接导出 GIF，或使用命令行渲染 MP4。",
        )
      : seconds +
        t(" seconds · ", " 秒 · ") +
        (portrait() ? "9:16" : "16:9") +
        " · " +
        (anonymous()
          ? t("Masked · review title", "已隐藏名称，请检查标题")
          : t("Includes visible commit metadata.", "包含可见的提交元数据。"));
  $("output").showModal();
  checkMp4();
};
let probe = 0;
async function checkMp4() {
  const epoch = ++probe;
  const el = $("renderMp4");
  el.hidden = $("mp4Note").hidden = !FrameExport.available();
  if (el.hidden) return;
  el.disabled = true;
  $("mp4Note").textContent = t(
    "Checking the local H.264 encoder…",
    "正在检查本机 H.264 编码能力…",
  );
  const short = +$("resolution").value,
    long = Math.round((short * 16) / 9);
  const ok = await FrameExport.supports(
    portrait() ? short : long,
    portrait() ? long : short,
  );
  if (epoch !== probe || !$("output").open || recording) return;
  el.disabled = !ok;
  el.hidden = !ok;
  $("mp4Note").textContent = ok
    ? t(
        `${FrameExport.rate * seconds} frames · Render time depends on your device.`,
        `${FrameExport.rate * seconds} 帧 · 渲染用时取决于本机性能。`,
      )
    : t(
        "This browser cannot encode H.264 at this size. Try HD, GIF or the CLI.",
        "本机无法以此尺寸逐帧编码 H.264，请尝试 720p、GIF 或命令行。",
      );
}
$("resolution").onchange = checkMp4;
$("renderMp4").onclick = async () => {
  if (recording) return;
  stop();
  $("output").close();
  const at = time;
  const record = { canceled: false, exact: true };
  recording = record;
  lock(true);
  $("renderState").textContent = t("Preparing MP4…", "正在准备 MP4…");
  $("recording").hidden = false;
  try {
    await document.fonts.ready;
    size(+$("resolution").value);
    const settings = config(),
      cues = timedCards(),
      film = movie;
    const captions = $("captions").checked && !settings.anonymous;
    const blob = await FrameExport.encode(
      canvas,
      seconds,
      (progress, i, n) => {
        const caption = captions
          ? cues.findLast((c) => c.start <= progress)?.caption || ""
          : "";
        Film.paint(canvas, film, { ...settings, caption }, progress);
        $("renderState").textContent =
          `MP4 · ${i + 1} / ${n} · ${Math.round(progress * 100)}%`;
      },
      () => record.canceled,
    );
    if (blob && !record.canceled) {
      save(blob, "repocinema.mp4");
      say(t("MP4 exported at 30 fps.", "已导出每秒 30 帧的 MP4。"));
    } else say(t("MP4 export canceled.", "已取消 MP4 导出。"));
  } catch {
    const message = record.canceled
      ? t("MP4 export canceled.", "已取消 MP4 导出。")
      : t(
          "MP4 encoding failed. Try 720p, live capture, GIF or the CLI.",
          "MP4 编码失败。请试用 720p、实时录制、GIF 或命令行。",
        );
    toast(message);
    say(message);
  } finally {
    time = at;
    clean(record);
  }
};

function clean(record) {
  cancelAnimationFrame(frameId);
  stop();
  record.stream?.getTracks().forEach((track) => track.stop());
  recording = null;
  lock(false);
  syncShots(index, true);
  $("recording").hidden = true;
  size();
  frame();
}
$("record").onclick = async () => {
  $("output").close();
  const record = { parts: [], canceled: false };
  try {
    recording = record;
    lock(true);
    $("recording").hidden = false;
    $("renderState").textContent = t("Preparing capture…", "正在准备录制…");
    await document.fonts.ready;
    if (record.canceled) {
      clean(record);
      return;
    }
    const type = $("format").value;
    time = 0;
    size(+$("resolution").value);
    frame();
    record.stream = canvas.captureStream(30);
    const rec = (record.rec = new MediaRecorder(record.stream, {
      mimeType: type,
      videoBitsPerSecond: 8_000_000,
    }));
    rec.ondataavailable = (e) => {
      if (e.data.size) record.parts.push(e.data);
    };
    rec.onerror = () => {
      record.canceled = true;
      toast(
        t(
          "Capture failed. Try HD or another codec.",
          "录制失败，请尝试 720p 或其他编码。",
        ),
      );
    };
    rec.onstop = () => {
      if (!record.canceled && record.parts.length) {
        const mp4 = type.includes("mp4");
        save(
          new Blob(record.parts, { type: mp4 ? "video/mp4" : "video/webm" }),
          "repocinema." + (mp4 ? "mp4" : "webm"),
        );
        say(t("Film exported.", "影片已导出。"));
      } else say(t("Export canceled or unavailable.", "录制已取消或不可用。"));
      clean(record);
    };
    rec.start(1000);
    play();
  } catch (err) {
    clean(record);
    toast(
      t(
        "Capture failed. Try another resolution or codec.",
        "录制失败，请更换分辨率或编码。",
      ),
    );
  }
};
function cancel() {
  if (!recording) return;
  recording.canceled = true;
  if (recording.rec?.state === "recording") recording.rec.stop();
}
$("cancel").onclick = cancel;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && recording && !recording.exact) cancel();
});
document.addEventListener("keydown", (e) => {
  if (typing(e) || recording || e.target.tagName === "BUTTON") return;
  if (e.code === "Space") {
    e.preventDefault();
    play();
  }
  if (e.key === "ArrowLeft") $("prev").click();
  if (e.key === "ArrowRight") $("next").click();
});
guide(
  [
    t("Choose your material", "选择素材"),
    t(
      "Enter a public GitHub repository. History controls the import size and optional path data. For local Git, export metadata using tools/history.cjs.",
      "输入公开仓库地址。「范围」可以调整读取上限和文件记录。本地 Git 请使用 tools/history.cjs 导出元数据。",
    ),
  ],
  [
    t("Read the animation", "观看动画"),
    t(
      "Orbit shows recent commits on author lanes. File map groups paths by folder. City towers grow with each contributor’s commits. Space toggles playback. Use ← → to inspect commits.",
      "轨道按作者展示最近提交。文件星图按文件夹分组。城市根据贡献次数增加楼高。用空格播放或暂停，方向键逐条查看。",
    ),
  ],
  [
    t("Publish your cut", "导出短片"),
    t(
      "Export video in real time, save a frame as PNG or edit and download SRT captions. Use the CLI renderer for deterministic MP4 output.",
      "支持实时导出视频、保存 PNG 和编辑 SRT 字幕。命令行渲染器可逐帧输出 MP4。",
    ),
  ],
);
load(demo(), "demo", 0.64);
if (params.get("tour") === "shots" && !params.get("repo")) {
  document.querySelector('[data-tab="shots"]').click();
  $("reel").children[1]?.click();
}
document.fonts.ready.then(() => {
  refreshVisuals();
  frame();
});
if (params.get("repo")) {
  try {
    const path = H.repoPath(params.get("repo"));
    $("repo").value = path;
    if (["100", "300", "500"].includes(params.get("limit")))
      $("limit").value = params.get("limit");
    request(path, true);
  } catch (err) {
    say(err.message);
  }
}

// Export the entire history in a compact loop, independent of video codec support.
$("gif").onclick = async () => {
  stop();
  $("output").close();
  const settings = config(),
    film = movie,
    cues = timedCards().map((c) => ({ ...c }));
  const captioned = $("captions").checked && !settings.anonymous;
  const duration = Math.min(12, seconds);
  await animatedGif({
    width: settings.portrait ? 360 : 640,
    height: settings.portrait ? 640 : 360,
    frames: duration * 8,
    delay: 125,
    filename: "repocinema.gif",
    paint(stage, index, progress) {
      const caption = captioned
        ? cues.findLast((card) => card.start <= progress)?.caption
        : "";
      Film.paint(stage, film, { ...settings, caption }, progress);
    },
  });
};
