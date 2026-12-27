// Every frame is a pure function of the normalized timeline and playhead.
const Film = (() => {
  const themes = {
    ember: [
      "#0f0b13",
      "#ffb761",
      "#f9603b",
      "#ffcfc2",
      "#ffecb5",
      "#9de8f8",
      "#bc91ff",
    ],
    abyss: [
      "#071226",
      "#76edd7",
      "#286ad1",
      "#b0dafa",
      "#e6ffff",
      "#889aff",
      "#ffbe7b",
    ],
    orchid: [
      "#170d21",
      "#e7b0ff",
      "#943ac2",
      "#ffa6bc",
      "#f6e7ff",
      "#7fdcd4",
      "#ffc195",
    ],
    silver: [
      "#090b10",
      "#d6e2f2",
      "#6b7a92",
      "#e9eff4",
      "#ffffff",
      "#bbcabc",
      "#98a6cd",
    ],
  };
  const TAU = Math.PI * 2;
  const bound = (n) => Math.max(0, Math.min(1, n));
  const smooth = (n) => bound(n) ** 2 * (3 - 2 * bound(n));
  const noise = (n) => Math.abs(Math.sin(n * 78.43 + 509.5) * 6712.6) % 1;
  const dots = Array.from({ length: 1100 }, (_, i) => [
    noise(i) * 1800 - 100,
    noise(i + 1500) * 1800 - 100,
    0.25 + noise(i * 13) * 1.55,
  ]);
  function paint(canvas, movie, settings, progress) {
    const t = bound(progress),
      {
        theme,
        layout,
        portrait,
        caption,
        title,
        anonymous,
        zh = false,
      } = settings;
    const c = canvas.getContext("2d"),
      p = themes[theme] ?? themes.ember;
    const w = portrait ? 900 : 1600,
      h = portrait ? 1600 : 900;
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    const n = movie.commits.length,
      timing = settings.shots ? CinemaCuts.locate(settings.shots, t, n) : null,
      shot = timing && settings.shots[timing.shot],
      i = timing?.index ?? CinemaHistory.at(t, n),
      commit = movie.commits[i],
      frame = movie.frames[i];
    const label = (en, cn) => (zh ? cn : en);
    const artist = anonymous
      ? label("Contributor ", "贡献者 ") + (frame.author + 1)
      : commit.author;
    function text(
      content,
      x,
      y,
      size,
      color = "#fff8f0",
      font = "Mono",
      max = w - 140,
      align = "left",
      bold = 500,
    ) {
      c.fillStyle = color;
      c.font = bold + " " + size + "px " + font + ", system-ui";
      c.textAlign = align;
      let line = String(content);
      if (c.measureText(line).width > max * 1.25) {
        const a = Array.from(line);
        let length = Math.ceil((a.length * max) / c.measureText(line).width);
        line = a.slice(0, length).join("") + "…";
      }
      c.fillText(line, x, y, max);
    }
    function paragraph(str, x, y, size, max, rows, font, color, bold = 600) {
      c.font = bold + " " + size + "px " + font + ",system-ui";
      const lines = [];
      let line = "";
      for (const word of str.split(/(\s+|[\u3000-\u9fff])/u)) {
        if (line && c.measureText(line + word).width > max) {
          lines.push(line.trim());
          line = "";
        }
        line += word;
      }
      if (line) lines.push(line.trim());
      lines
        .slice(0, rows)
        .forEach((s, j) =>
          text(
            s + (j === rows - 1 && lines.length > rows ? "…" : ""),
            x,
            y + j * size * 1.22,
            size,
            color,
            font,
            max,
            "left",
            bold,
          ),
        );
    }
    function rect(x, y, width, height, color) {
      c.fillStyle = color;
      c.fillRect(x, y, width, height);
    }
    function dot(x, y, r, color) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = color;
      c.fill();
    }
    function glow(x, y, r, color) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + "00");
      rect(x - r, y - r, r * 2, r * 2, g);
    }
    function line(x, y, X, Y, col, width = 1) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.strokeStyle = col;
      c.lineWidth = width;
      c.stroke();
    }
    const sunX = portrait ? 450 : 1038,
      sunY = portrait ? 720 : 406;
    rect(0, 0, w, h, p[0]);
    glow(sunX, sunY, portrait ? 760 : 920, p[2] + "42");
    for (const [x, y, size] of dots) {
      if (x > w + 80 || y > h) continue;
      dot(x - t * 65 * size, y + Math.sin(x + t * 7) * 4, size, "#fcf4ff66");
    }
    function orbit() {
      c.save();
      c.rotate(-0.32 + 0.12 * Math.sin(t * 4));
      glow(0, 0, 480, p[2] + "77");
      // Each author travels on an orbital lane. Lanes repeat for large teams.
      for (let k = 0; k < 12; k++) {
        const radius = 100 + k * 36;
        c.beginPath();
        c.ellipse(0, 0, radius, radius * 0.592, 0, 0, TAU);
        c.strokeStyle = p[1] + (k === frame.author % 12 ? "b0" : "47");
        c.lineWidth = k === frame.author % 12 ? 2 : 1;
        c.stroke();
      }
      c.globalCompositeOperation = "lighter";
      for (let j = 0; j < 390; j++) {
        const r = 66 + noise(15 + j) * 440;
        const a = j * 2.4 + (t * 450) / r;
        const x = r * Math.cos(a),
          y = r * Math.sin(a) * 0.592;
        dot(x, y, noise(j * 4) * 2 + 0.3, p[j % 2 ? 3 : 1] + "61");
      }
      let focus;
      const low = Math.max(0, i - 1199);
      for (let j = low; j <= i; j++) {
        const f = movie.frames[j],
          k = f.author % 12,
          r = 100 + k * 36;
        const a = f.ordinal * 2.39996 + f.author * 1.37 + t * (1.7 + 90 / r);
        const x = r * Math.cos(a),
          y = r * Math.sin(a) * 0.592;
        const col = p[1 + (f.author % 6)],
          radius = movie.commits[j].tags.length ? 9 : 3 + noise(j) * 3;
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.592, 0, a - 0.3, a);
        c.lineWidth = 1.7;
        c.strokeStyle = col + "55";
        c.stroke();
        if (j > i - 110) glow(x, y, radius * 4.5, col + "68");
        dot(x, y, radius, col);
        if (j === i) focus = [x, y];
      }
      if (focus) {
        let [x, y] = focus;
        glow(x, y, 66, p[1] + "a0");
        dot(x, y, 12, p[4]);
        c.beginPath();
        c.arc(x, y, 24, 0, TAU);
        c.strokeStyle = p[4];
        c.lineWidth = 2;
        c.stroke();
      }
      glow(0, 0, 200, p[2]);
      glow(0, 0, 116, p[1]);
      const radius = 47 + Math.sin(t * 22) * 3;
      dot(0, 0, radius, p[4]);
      for (let k = 0; k < 8; k++)
        line(-200 - k * 37, k - 4, 200 + k * 37, k - 4, p[1] + "15", 2);
      c.restore();
    }
    function constellation() {
      const dirs = Math.min(movie.folders.length, 12);
      const centers = [];
      for (let j = 0; j < dirs; j++) {
        const a = (TAU * j) / dirs + t * 0.3 - 0.6,
          r = dirs === 1 ? 0 : dirs > 5 ? 324 : 256;
        centers.push([Math.cos(a) * r, Math.sin(a) * r * 0.72]);
      }
      const nodes = [],
        counts = Array(dirs).fill(0);
      for (let j = 0; j < Math.min(frame.files, 850); j++) {
        const f = movie.files[j],
          pos = CinemaHistory.countAt(f.log, i, (x) => x.index) - 1;
        if (pos < 0) continue;
        const last = f.log[pos];
        if (last.state === "D" && last.index !== i) continue;
        const group = f.folder % dirs,
          [cx, cy] = centers[group],
          ord = counts[group]++;
        const a = ord * 2.3999 + t * 0.65 + group * 3;
        const r =
          (dirs === 1 ? 320 : dirs > 6 ? 100 : 154) *
          Math.sqrt((ord + 3) / (ord + 24));
        const x = cx + Math.cos(a) * r,
          y = cy + Math.sin(a) * r * 0.86;
        const col = p[1 + (group % 6)];
        line(cx, cy, x, y, col + "52", 1);
        nodes.push({
          x,
          y,
          col,
          hot: last.index === i,
          removed: last.state === "D",
          weight: pos,
        });
      }
      for (let j = 0; j < dirs; j++) {
        if (counts[j] === 0) continue;
        const [x, y] = centers[j],
          col = p[1 + (j % 6)];
        line(0, 0, x, y, col + "70", 2);
        glow(x, y, 98, col + "40");
      }
      for (const { x, y, col, hot, removed, weight } of nodes) {
        if (hot) glow(x, y, 42, removed ? "#ff4343de" : col + "eb");
        dot(
          x,
          y,
          hot ? 10 : 3 + Math.min(5, Math.log2(weight + 1)),
          removed ? "#ff9088" : col,
        );
      }
      centers.forEach(([x, y], j) => {
        if (!counts[j]) return;
        const col = p[1 + (j % 6)],
          name = anonymous ? "#" + (j + 1) : movie.folders[j];
        dot(x, y, 14, p[0]);
        dot(x, y, 9, col);
        const width = Math.min(160, Math.max(72, name.length * 11 + 24));
        rect(x - width / 2, y + 15, width, 30, p[0] + "df");
        text(name, x, y + 36, 17, p[4], "Mono", width - 12, "center");
      });
    }
    function towers() {
      // One column per contributor. Its height follows the number of commits.
      const side = Math.max(
        3,
        Math.min(7, Math.ceil(Math.sqrt(movie.authors.length))),
      );
      const unit = 420 / side;
      const cellsByRadius = Array.from({ length: side * side }, (_, i) => [
        i % side,
        Math.floor(i / side),
      ]);
      const radius = ([x, y]) =>
        Math.hypot(x - (side - 1) / 2, y - (side - 1) / 2);
      cellsByRadius.sort((a, b) => radius(a) - radius(b));
      function point(x, y, z = 0) {
        return [(x - y) * unit, (x + y - side) * unit * 0.49 - z + 98];
      }
      function face(points, color) {
        c.beginPath();
        points.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.fillStyle = color;
        c.fill();
      }
      for (let j = 0; j <= side; j++) {
        line(...point(0, j), ...point(side, j), p[1] + "66");
        line(...point(j, 0), ...point(j, side), p[1] + "66");
      }
      const cells = [];
      for (let j = 0; j < Math.min(frame.people, 49); j++) {
        const [x, y] = cellsByRadius[j];
        const count = CinemaHistory.countAt(movie.authors[j].commits, i);
        cells.push({ j, x, y, count });
      }
      for (const { x, y, count, j } of cells.sort(
        (a, b) => a.x + a.y - b.x - b.y,
      )) {
        const height = Math.min(302, 20 + Math.log2(1 + count) * 36);
        const a = point(x + 0.12, y + 0.12, height),
          b = point(x + 0.88, y + 0.12, height),
          d = point(x + 0.12, y + 0.88, height),
          v = point(x + 0.88, y + 0.88, height),
          col = p[1 + (j % 6)];
        const base = ([x, y]) => [x, y + height];
        face([b, v, base(v), base(b)], p[0]);
        face([d, v, base(v), base(d)], p[0]);
        face([b, v, base(v), base(b)], col + "6e");
        face([d, v, base(v), base(d)], col + "28");
        for (let z = 10; z < height - 5; z += 11) {
          line(v[0] + 4, v[1] + z, b[0] - 4, b[1] + z + 4, col + "bb", 2);
          if (z % 4 !== 0)
            line(d[0] + 4, d[1] + z + 4, v[0] - 4, v[1] + z, col + "66", 2);
        }
        face([a, b, v, d], col);
        if (j === frame.author) {
          glow(a[0], a[1] + 12, 90, col + "9a");
          line(a[0], a[1], a[0], a[1] - 48, col, 2);
          dot(a[0], a[1] - 48, 6, col);
          text(artist, a[0], a[1] - 66, 20, "#fff", "Mono", 210, "center");
        }
      }
    }
    const scene = shot
      ? shot.scene
      : layout === "director"
        ? t < 0.4
          ? "orbit"
          : t < 0.71 && movie.files.length
            ? "files"
            : "city"
        : layout;
    const opening = 1 - smooth((t - 0.045) / 0.045),
      closing = smooth((t - 0.915) / 0.05),
      curtain = Math.max(opening, closing);
    c.save();
    const phase = timing ? smooth(timing.local) : 0;
    const pan =
      shot?.motion === "drift" ? (phase - 0.5) * (portrait ? 76 : 140) : 0;
    c.translate(sunX + pan, sunY);
    const lens =
      shot?.motion === "push"
        ? 0.86 + 0.29 * phase
        : shot?.motion === "pull"
          ? 1.15 - 0.29 * phase
          : 1;
    const scale =
      lens *
      (portrait ? 0.79 : 0.97) *
      (shot ? 1 : 1 + t * 0.055) *
      (1 - 0.12 * curtain);
    c.scale(scale, scale);
    if (scene === "files" && movie.files.length) constellation();
    else if (scene === "city") towers();
    else orbit();
    c.restore();
    if (shot) {
      for (let j = 1; j < settings.shots.length; j++) {
        const s = settings.shots[j];
        if (s.enter === "cut") continue;
        const edge = CinemaCuts.time(s.tick);
        const width = Math.min(
          0.016,
          (CinemaCuts.BODY * 0.46 * (s.tick - settings.shots[j - 1].tick)) /
            CinemaCuts.TICKS,
          (CinemaCuts.BODY *
            0.46 *
            ((settings.shots[j + 1]?.tick ?? CinemaCuts.TICKS) - s.tick)) /
            CinemaCuts.TICKS,
        );
        const distance = (t - edge) / width;
        if (Math.abs(distance) >= 1) continue;
        c.save();
        if (s.enter === "fade") {
          c.globalAlpha = (1 - smooth(Math.abs(distance))) * 0.93;
          rect(0, 0, w, h, p[0]);
        } else {
          const x = distance < 0 ? w * smooth(-distance) : 0;
          const reach = distance < 0 ? w : w * (1 - smooth(distance));
          rect(x, 0, reach - x, h, p[0]);
          rect(distance < 0 ? x : reach, 0, 5, h, p[1]);
        }
        c.restore();
      }
    } else if (layout === "director") {
      for (const cut of movie.files.length ? [0.4, 0.71] : [0.4]) {
        const mix = 1 - smooth(Math.abs(t - cut) / 0.018);
        if (mix > 0.01) {
          c.save();
          c.globalAlpha = mix;
          rect(0, 0, w, h, p[0]);
          c.restore();
        }
      }
    }
    const gradient = c.createLinearGradient(0, h - 370, 0, h);
    gradient.addColorStop(0, p[0] + "00");
    gradient.addColorStop(1, p[0] + "f5");
    rect(0, h - 370, w, 370, gradient);
    c.save();
    c.globalAlpha = 1 - curtain;
    const base = portrait ? 250 : 340;
    text(commit.date.slice(0, 10), 70, base - 83, 26, p[1]);
    text(
      String(i + 1).padStart(3, "0"),
      60,
      base + 68,
      148,
      p[4],
      "Sans",
      420,
      "left",
      800,
    );
    text(
      label(i === 0 ? "COMMIT" : "COMMITS", "次提交") +
        "  /  " +
        frame.people +
        " " +
        label(frame.people === 1 ? "AUTHOR" : "AUTHORS", "位作者"),
      72,
      base + 121,
      23,
      p[3],
    );
    if (frame.files)
      text(
        frame.files +
          " " +
          label(
            frame.files === 1 ? "FILE TOUCHED" : "FILES TOUCHED",
            "个涉及文件",
          ),
        72,
        base + 160,
        21,
        p[1],
      );
    const y = portrait ? 1160 : 665;
    text(
      artist,
      70,
      y,
      29,
      p[1],
      "Mono",
      commit.tags.length ? w * 0.46 : w - 150,
    );
    paragraph(
      anonymous ? label("Commit ", "提交 ") + (i + 1) : commit.message,
      66,
      y + 61,
      portrait ? 45 : 38,
      w - 136,
      portrait ? 4 : 2,
      "Sans",
      "#fff8ed",
      720,
    );
    if (commit.tags.length && !anonymous) {
      text(
        "★ " + commit.tags[0],
        w - 70,
        y,
        25,
        p[4],
        "Mono",
        w * 0.35,
        "right",
      );
    }
    if (caption)
      paragraph(
        caption,
        70,
        portrait ? h - 162 : h - 99,
        portrait ? 28 : 22,
        w - 140,
        portrait ? 4 : 2,
        "Display",
        p[4],
        500,
      );
    c.restore();
    if (curtain > 0) {
      c.save();
      c.globalAlpha = curtain;
      rect(0, 0, w, h, p[0] + "9b");
      text(
        opening
          ? label("A   G I T   H I S T O R Y", "一段代码历史")
          : label("E N D   C R E D I T S", "尾声"),
        w / 2,
        h * 0.39,
        25,
        p[1],
        "Mono",
        w - 130,
        "center",
      );
      const name = title || (anonymous ? "Untitled" : movie.repository);
      text(
        name,
        w / 2,
        h * 0.53,
        portrait ? 82 : 106,
        p[4],
        "Display",
        w - 170,
        "center",
        650,
      );
      const sub = opening
        ? movie.commits[0].date.slice(0, 10) +
          "   /   " +
          movie.commits.at(-1).date.slice(0, 10)
        : n +
          " " +
          label(n === 1 ? "commit" : "commits", "次提交") +
          "   ·   " +
          movie.authors.length +
          " " +
          label(
            movie.authors.length === 1 ? "contributor" : "contributors",
            "位贡献者",
          );
      text(sub, w / 2, h * 0.63, 25, "#f5eae4", "Mono", w - 120, "center");
      c.restore();
    }
    text("R E P O C I N E M A", 70, 72, 18, p[3]);
    text(
      title || (anonymous ? "Untitled" : movie.repository),
      w - 70,
      72,
      22,
      p[4],
      "Mono",
      w * 0.5,
      "right",
    );
    rect(70, h - 38, w - 140, 2, "#ffffff33");
    rect(70, h - 39, (w - 140) * t, 4, p[1]);
    return { i, scene };
  }
  return { paint, themes };
})();
