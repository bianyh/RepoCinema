<div align="center">
  <a href="https://bianyh.github.io/RepoCinema/"><img width="56" height="56" src="assets/icon.svg" alt=""></a>
  <h1>RepoCinema</h1>
  <p><strong>A Git history is a cast, a timeline and a plot. Direct it in your browser.</strong></p>
  <p><a href="https://bianyh.github.io/RepoCinema/"><strong>▶ Try it in your browser</strong></a>　·　<a href="https://github.com/bianyh/RepoCinema/archive/refs/heads/main.zip">Download ZIP</a>　·　<a href="https://bianyh.github.io/AgentTown/gallery/">Project gallery</a>　·　<a href="README.zh-CN.md">简体中文</a></p>
  <a href="https://bianyh.github.io/RepoCinema/"><img src="demo.gif" width="100%" alt="RepoCinema · interactive demo with fictional data"></a>
</div>

## Make your first film

1. [Open the studio](https://bianyh.github.io/RepoCinema/). Enter a public repository such as `octocat/Hello-World`, or use the local exporter below.
2. Select a date range, contributor or search term in **History**. Choose a color grade, title, aspect ratio and duration.
3. Review **Script** to edit generated captions. Save an SRT, burn captions into the film or preview them with an on-device voice when available.
4. Click **Export film**. Leave the tab visible during real-time capture. Or save the project JSON and render it frame by frame in the terminal.

| Scene | What you see |
| --- | --- |
| Orbit | Each commit lights up an author lane. Up to 1,200 recent commits, with repeated lanes after 12 authors. |
| File map | Changed paths grouped by top-level directory. Removed paths disappear. Shows up to 850 paths in 12 shared clusters. |
| City | One tower per contributor, up to the first 49. Height follows the logarithm of the commit count. |
| Auto cut | Scene transitions across the timeline. The file scene appears when paths are available. |

Use **Space** for playback, **← →** to step through commits and the camera to export a still. Gold ticks indicate matching tags. A shared public link reloads the latest repository history and visual settings. It omits custom text, filters and file details.

**Want an animation for your README?** Choose **Export film → Save full history as GIF**. It samples the full edit into a silent loop of up to 12 seconds at 640 × 360 or 360 × 640. Works even when the browser has no video encoder. Check the title, captions and author names before publishing.

## Bring your own Git history

```sh
node tools/history.cjs /path/to/your/repo 1000 > history.json
```

Drop `history.json` on the studio. The Node helper uses your local Git executable to read up to 5,000 commits reachable from HEAD. It collects dates, subjects, author names, tags and changed paths, including renames. It omits email fields, file contents and uncommitted edits. Git may omit per-file details on merges. The map visualizes activity in the selected cut.

> [!NOTE]
> Local histories and project JSON can expose **names, paths, private commit subjects and edited captions**. Keep them private. The masking switch changes the rendered film only. Check your custom title before sharing.

Public imports fetch the latest 100, 300 or 500 commits and up to 100 tags from the GitHub API. Check **History → Load file paths** before loading to fetch the first page of file changes on up to 12 recent commits. Anonymous rate limits apply. Use the local helper for more complete file history. JSON import accepts a single file up to 24 MB with at most 120,000 path changes.

## Run locally

The demo needs no build, account or API key. For local use, download the ZIP above, extract it, and serve the project directory on its own port.

```sh
python3 -m http.server 8081 --bind 127.0.0.1
```

Open [127.0.0.1:8081](http://127.0.0.1:8081/). Press **?** for help. Switch between English and Chinese in the header.

## Frame-by-frame MP4

Install FFmpeg with H.264 support and point `CHROME` at your Chromium executable. The optional renderer uses Node.js and keeps the data local.

```sh
npm install --no-save --package-lock=false playwright-core
CHROME=/path/to/chromium node tools/render.cjs history.json movie.mp4 --seconds=20 --scene=director --theme=ember --captions
```

Pass `repocinema-project.json` instead of `history.json` to reuse the saved edit. The default output is 1080p at 30 fps. Options include `--hd` for 720p, `--portrait`, `--mask` and `--zh`. Use a fresh destination. Browser and CLI exports are silent. Browser codecs and frame rates depend on the device.

## Tests and contributions

Use Node.js 22+ for the tests. The browser checks use Playwright Core. The default engine is Chromium. Set `BROWSER=firefox` or `BROWSER=webkit` for another Playwright engine and `BROWSER_PATH` to specify a matching binary.

```sh
node --test tests/*.test.cjs
npm install --no-save --package-lock=false playwright-core
CHROME=/path/to/chromium node tests/browser.cjs
```

When reporting a bug, include a minimal example with fictional data, browser version and expected behavior. Please keep private files out of issues and pull requests.

## License

[MIT](LICENSE) · Self-hosted fonts distributed via Fontsource · [jetbrains-mono](assets/jetbrains-mono-LICENSE.txt) · [lora](assets/lora-LICENSE.txt) · [manrope](assets/manrope-LICENSE.txt)

[gifenc 1.0.3](vendor/gifenc-LICENSE.txt) · [Source](https://github.com/mattdesl/gifenc)
