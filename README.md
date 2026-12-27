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
4. Select **Export film → Render MP4**. When the local browser can encode H.264, it produces 720p or 1080p video in landscape or portrait at 30 fps. The exporter checks for a packet at every expected frame time.

Rendering keeps the output in memory. Try 720p on constrained devices. **Record live** captures in real time while the tab is visible. You can also export a GIF or save project JSON and render it from the terminal. All video exports are silent. The voice preview is separate.

| Scene | What you see |
| --- | --- |
| Orbit | Each commit lights up an author lane. Up to 1,200 recent commits, with repeated lanes after 12 authors. |
| File map | Changed paths grouped by top-level directory. Removed paths disappear. Shows up to 850 paths in 12 shared clusters. |
| City | One tower per contributor, up to the first 49. Height follows the logarithm of the commit count. |
| Auto cut | Scene transitions across the timeline. The file scene appears when paths are available. |

Use **Space** for playback, **← →** to step through commits and the camera to export a still. Gold ticks indicate matching tags. A shared public link reloads the latest repository history and visual settings. It omits custom text, filters and file details.

**Want an animation for your README?** Choose **Export film → Save full history as GIF**. It samples the full edit into a silent loop of up to 12 seconds at 640 × 360 or 360 × 640. Works even when the browser has no video encoder. Check the title, captions and author names before publishing.

## Cut between shots

[Open the shot editor](https://bianyh.github.io/RepoCinema/?tour=shots). The middle shot follows the file map. Move its **End** slider, then step through the cut with the arrow keys. The two scenes meet on the same commit boundary even when the pace changes.

1. In **Shots** choose a thumbnail or turn on **Use shots**. Select a commit in the timeline below and click **Split at #**. The selected commit starts the next shot.
2. Set the scene, camera move and incoming transition. The first shot opens with the film. Use **Merge back** to remove the current boundary. Blue marks on the scrubber show cuts.
3. **Script** lets you edit captions and choose film labels independently of the page language. Cues follow their commit positions. SRT uses the current shot timing and duration.
4. **Save project JSON** preserves the active shots, text and settings. The browser player, video recorder, GIF encoder and MP4 renderer share the same clock. Explicit CLI `--scene` picks a single layout and overrides shots.

The story takes 84% of the runtime between opening and credits. Make up to 12 shots, each at least 3% of that section. Picking a scene under **Visuals** pauses the custom sequence. Changing the history selection resets shots and script. Public links omit custom edits.

[Download an editable 20-second example](https://bianyh.github.io/RepoCinema/examples/orbit.json) and drop it into the studio. The fictional history includes 168 commits, 13 contributors, four tagged releases and three shots. The same file is included at [examples/orbit.json](examples/orbit.json).

## Bring your own Git history

```sh
node tools/history.cjs /path/to/your/repo 1000 > history.json
```

Drop `history.json` on the studio. The Node helper uses your local Git executable to read up to 5,000 commits reachable from HEAD. It collects dates, subjects, author names, tags and changed paths, including renames. It omits email fields, file contents and uncommitted edits. Git may omit per-file details on merges. The map visualizes activity in the selected cut.

> [!NOTE]
> Local histories and project JSON can expose **names, paths, private commit subjects and edited captions**. Keep them private. The masking switch changes the rendered film only. Check your custom title before sharing.

Public imports fetch the latest 100, 300 or 500 commits and up to 100 tags from the GitHub API. Check **History → Load file paths** before loading to fetch the first page of file changes on up to 12 recent commits. Anonymous rate limits apply. Use the local helper for more complete file history. JSON import accepts a single file up to 24 MB with at most 120,000 path changes.

## Run locally

Extract the ZIP and run the built-in local server from the project directory with Node.js 22+. It serves only app files on loopback and requires no npm install. You can also generate a self-contained `RepoCinema.html` with `node tools/portable.cjs` and open it directly. The demo and local imports work offline. Public GitHub imports need a connection.

```sh
node tools/serve.cjs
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

Set `MP4_FILE=/tmp/test.mp4` in a browser with H.264 support to render a ten-second test film and check its 300 MP4 samples. The included media bundle is ready to use. Maintainers can rebuild it with the following commands.

```sh
npm install --no-save --package-lock=false esbuild@0.28.2 mediabunny@1.66.8
node tools/build-mp4.cjs
```

## License

[MIT](LICENSE) · Self-hosted fonts distributed via Fontsource · [jetbrains-mono](assets/jetbrains-mono-LICENSE.txt) · [lora](assets/lora-LICENSE.txt) · [manrope](assets/manrope-LICENSE.txt)

[gifenc 1.0.3](vendor/gifenc-LICENSE.txt) · [Source](https://github.com/mattdesl/gifenc)

[Mediabunny 1.66.8 · MPL-2.0](vendor/mediabunny-LICENSE.txt) · [Source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) · [CanvasSource](https://mediabunny.dev/guide/media-sources)
