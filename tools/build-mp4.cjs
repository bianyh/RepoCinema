// Optional maintainer task. See README for pinned dev-only dependencies.
const path = require("node:path");
const root = path.join(__dirname, "..");
const esbuild = require("esbuild");
const { outputFiles } = esbuild.buildSync({
  stdin: {
    contents:
      'export { Output, BufferTarget, Mp4OutputFormat, CanvasSource, QUALITY_HIGH, canEncodeVideo } from "mediabunny";',
    resolveDir: root,
  },
  nodePaths: require.resolve.paths("mediabunny") || [],
  bundle: true,
  globalName: "MP4Api",
  target: "es2022",
  minify: true,
  write: false,
});
require("node:fs").writeFileSync(
  path.join(root, "vendor", "mediabunny.js"),
  outputFiles[0].contents,
);
