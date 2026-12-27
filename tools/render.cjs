// Reproducible offline MP4. Render every frame, even on slow machines.
// Requires Playwright Core, a Chromium binary and FFmpeg on PATH.
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright-core");
const H = require("../history.js");
async function main([file, destination, ...flags]) {
  if (!file || !destination || !destination.endsWith(".mp4"))
    throw Error(
      "Usage: node tools/render.cjs history.json movie.mp4 [--portrait] [--seconds=20] [--scene=director] [--theme=ember] [--hd] [--mask] [--captions]",
    );
  const option = (name, otherwise) =>
    flags.find((f) => f.startsWith("--" + name + "="))?.split("=")[1] ||
    otherwise;
  if (fs.statSync(file).size > 24e6) throw Error("History exceeds 24 MB.");
  const source = JSON.parse(fs.readFileSync(file, "utf8"));
  const raw = H.normalize(source),
    edit = H.readEdit(source);
  const seconds = Number(option("seconds", edit?.seconds || "20"));
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 120)
    throw Error("Choose 1–120 whole seconds.");
  if (fs.existsSync(destination))
    throw Error("Choose a new file for the output.");
  const options = {
    portrait: flags.includes("--portrait") || edit?.portrait,
    layout: option("scene", edit?.layout || "director"),
    theme: option("theme", edit?.theme || "ember"),
    anonymous: flags.includes("--mask") || edit?.anonymous,
    title: option("title", edit?.title || ""),
    captions: flags.includes("--captions") || edit?.captions,
    cues: edit?.cues,
    shots: flags.some((f) => f.startsWith("--scene=")) ? null : edit?.shots,
    zh: flags.includes("--zh") || edit?.zh,
    seconds,
    height: flags.includes("--hd") ? 720 : 1080,
  };
  if (
    !["director", "city", "files", "orbit"].includes(options.layout) ||
    !["ember", "abyss", "silver", "orchid"].includes(options.theme)
  )
    throw Error("Unknown scene or theme.");
  if (options.layout === "files" && !raw.commits.some((c) => c.files.length))
    throw Error("File map requires path data.");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
  });
  let ff,
    complete = false;
  try {
    const p = await browser.newPage();
    await p.route(/^https?:/, (route) => route.abort());
    await p.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    await p.evaluate(
      async ({ raw, opts }) => {
        await document.fonts.ready;
        const movie = CinemaHistory.index(raw);
        const cues = CinemaCuts.cues(
          opts.cues || CinemaHistory.storyboard(movie, opts.seconds, opts.zh),
          opts.shots,
          movie.commits.length,
        );
        const frame = document.createElement("canvas");
        const long = Math.round((opts.height * 16) / 9);
        frame.height = opts.portrait ? long : opts.height;
        frame.width = opts.portrait ? opts.height : long;
        window.render = (t) => {
          const caption =
            opts.captions && !opts.anonymous
              ? cues.findLast((c) => c.start <= t).caption
              : "";
          Film.paint(frame, movie, { ...opts, caption }, t);
          return frame.toDataURL("image/png").split(",")[1];
        };
      },
      { raw, opts: options },
    );
    const rate = 30;
    ff = spawn(
      "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-n",
        "-f",
        "image2pipe",
        "-framerate",
        String(rate),
        "-vcodec",
        "png",
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "18",
        "-preset",
        "fast",
        "-movflags",
        "+faststart",
        path.resolve(destination),
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    let failure;
    ff.once("error", (err) => {
      failure = err;
    });
    ff.stdin.on("error", (err) => {
      failure = err;
    });
    const ended = new Promise((resolve) => ff.on("close", resolve));
    for (let i = 0; i < rate * seconds; i++) {
      const image = await p.evaluate(
        (t) => window.render(t),
        i / (rate * seconds - 1),
      );
      if (failure) throw failure;
      if (ff.exitCode != null)
        throw Error(
          "FFmpeg exited early. Check the output path and H.264 support.",
        );
      if (!ff.stdin.write(Buffer.from(image, "base64")))
        await once(ff.stdin, "drain");
      if (i % rate === 0)
        console.error(
          "Rendering " + (i / rate + 1) + " / " + seconds + " seconds",
        );
    }
    ff.stdin.end();
    const code = await ended;
    if (code !== 0 || failure)
      throw failure || Error("FFmpeg exited with " + code);
    complete = true;
    console.error("Saved " + destination);
  } finally {
    if (ff && !complete) ff.kill();
    await browser.close();
  }
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
