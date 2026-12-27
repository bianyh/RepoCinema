const $ = (id) => document.getElementById(id),
  say = (s) => ($("notice").textContent = s),
  esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
function save(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function github(path) {
  let r = await fetch("https://api.github.com/" + path);
  if (!r.ok)
    throw Error(
      r.status === 404
        ? "No public results found"
        : r.status === 403
          ? "GitHub access limited. Try again later."
          : "GitHub returned " + r.status,
    );
  return r.json();
}

let canvas = $("film"),
  c = canvas.getContext("2d"),
  repo = "nova / orbit",
  data = Array.from({ length: 72 }, (_, i) => ({
    author: ["Kai", "Juno", "Alex", "Mei", "Zoe", "Raul", "Ash"][
      ((i * i) % 5) + (i % 3)
    ],
    date: new Date(Date.UTC(2025, 0, i * 4 + 1)).toISOString().slice(0, 10),
    msg: [
      "First light",
      "Refine the orbit controls",
      "Fix a race in the renderer",
      "Add star catalog search",
      "Tune the launch sequence",
      "Ship the new sky map",
    ][i % 6],
  })),
  t = 0.68,
  running = false,
  rec,
  start,
  frameId;
function draw() {
  let n = Math.min(data.length - 1, Math.floor(t * data.length)),
    e = data[n],
    authors = [...new Set(data.slice(0, n + 1).map((d) => d.author))];
  c.fillStyle = "#0c0b10";
  c.fillRect(0, 0, 1440, 810);
  let g = c.createRadialGradient(930, 390, 0, 930, 390, 620);
  g.addColorStop(0, "#974122");
  g.addColorStop(0.5, "#321c23");
  g.addColorStop(1, "#0c0b10");
  c.fillStyle = g;
  c.fillRect(0, 0, 1440, 810);
  function dot(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = col;
    c.fill();
  }
  for (let i = 1; i < 600; i++)
    dot((i * 293) % 1440, (i * i * 37) % 810, 1 + (i % 3) * 0.28, "#fff7df66");
  c.save();
  c.translate(930, 390);
  c.rotate(-0.4);
  for (let k = 1; k < 9; k++) {
    c.beginPath();
    c.ellipse(0, 0, k * 57, k * 34, 0, 0, 7);
    c.strokeStyle = "#ffa67445";
    c.stroke();
  }
  let pts = [];
  for (let i = 0; i <= n; i++) {
    let a = authors.indexOf(data[i].author),
      angle = i * 2.4 + t * 2,
      r = 57 * (1 + (a % 8)),
      x = Math.cos(angle) * r,
      y = Math.sin(angle) * r * 0.596;
    let col = ["#ffbf72", "#fff1c9", "#fa7656", "#d5b6ff", "#75e0e6"][a % 5];
    if (pts[a]) {
      c.beginPath();
      c.moveTo(...pts[a]);
      c.lineTo(x, y);
      c.strokeStyle = col + "55";
      c.stroke();
    }
    pts[a] = [x, y];
    c.shadowColor = col;
    c.shadowBlur = 18;
    dot(x, y, i === n ? 15 : 5 + (i % 4), col);
  }
  c.shadowBlur = 60;
  c.shadowColor = "#ff9534";
  dot(0, 0, 35, "#ffebba");
  c.restore();
  function label(s, x, y, font, col = "#fff3df", w = 1280) {
    c.fillStyle = col;
    c.font = font;
    c.fillText(s, x, y, w);
  }
  label(
    "R E P O C I N E M A    /    " + repo,
    60,
    72,
    "24px monospace",
    "#ffc27b",
  );
  label(e.date, 60, 285, "30px monospace", "#ffa76a");
  label(String(n + 1).padStart(3, "0"), 48, 452, "bold 180px sans-serif");
  label(
    "COMMITS    /    " + authors.length + " AUTHORS",
    65,
    510,
    "24px monospace",
  );
  label(e.author, 62, 661, "26px monospace", "#ffa76a");
  label(e.msg, 60, 727, "bold 44px sans-serif");
  c.fillStyle = "#ffa76a";
  c.fillRect(0, 801, 1440 * t, 9);
  $("seek").value = t * 1000;
  $("clock").textContent = (20 * t).toFixed(1) + " / 20s";
}
function frame(now) {
  if (!running) return;
  t = Math.max(0, Math.min(1, (now - start) / 20000));
  draw();
  if (t >= 1) stop();
  else frameId = requestAnimationFrame(frame);
}
function stop() {
  cancelAnimationFrame(frameId);
  running = false;
  $("play").textContent = "▶ Play";
  if (rec?.state === "recording") rec.stop();
}
function play() {
  if (t >= 1) t = 0;
  start = performance.now() - t * 20000;
  running = true;
  $("play").textContent = "Ⅱ Pause";
  frameId = requestAnimationFrame(frame);
}
$("play").onclick = () => (running ? stop() : play());
$("seek").oninput = (e) => {
  t = e.target.value / 1000;
  start = performance.now() - t * 20000;
  draw();
};
$("record").onclick = () => {
  try {
    if (!MediaRecorder.isTypeSupported("video/webm"))
      throw Error("WebM unavailable");
    stop();
    t = 0;
    draw();
    let stream = canvas.captureStream(30),
      parts = [];
    rec = new MediaRecorder(stream, { mimeType: "video/webm" });
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((x) => x.stop());
      save(new Blob(parts, { type: "video/webm" }), "history.webm");
      lock(false);
      say("Film exported.");
    };
    rec.start();
    lock(true);
    say("Recording · Keep this tab visible for 20 seconds.");
    play();
  } catch (e) {
    say("Recording requires a browser with WebM capture, such as Chrome.");
  }
};
function lock(on) {
  document.querySelectorAll("button,input").forEach((b) => (b.disabled = on));
}
$("form").onsubmit = async (e) => {
  e.preventDefault();
  let path = $("repo")
    .value.trim()
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\/$/, "");
  if (!/^[\w-]+\/[\w.-]+$/.test(path)) return say("Use owner/repository");
  stop();
  lock(true);
  say("Fetching commits…");
  try {
    let arr = await github("repos/" + path + "/commits?per_page=100");
    if (!arr.length) throw Error("Empty repository");
    data = arr
      .reverse()
      .map(({ commit, author }) => ({
        author: author?.login || commit.author?.name || "Unknown",
        date: commit.author?.date?.slice(0, 10) || "",
        msg: commit.message.split("\n")[0],
      }));
    repo = path;
    $("mode").textContent = "GitHub · " + data.length + " commits";
    say("One dot per commit · Orbits group authors.");
    t = 0;
    play();
  } catch (e) {
    say(e.message);
  } finally {
    lock(false);
  }
};
draw();
say("One dot per commit · Orbits group authors.");
