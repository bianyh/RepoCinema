// Render one frame at a time and yield control for progress and cancellation.
// The independent canvas lets exports work without a MediaRecorder or codec.
async function animatedGif({ width, height, frames, delay, filename, paint }) {
  const dialog = document.createElement("dialog");
  dialog.className = "gif-export";
  dialog.innerHTML = `<div class="row"><h2 class="grow">${t("Rendering GIF", "生成 GIF")}</h2><small role="status"></small></div><canvas aria-label="GIF preview"></canvas><progress max="${frames}" value="0" aria-label="Progress"></progress><button>${t("Cancel", "取消")}</button>`;
  const stage = dialog.querySelector("canvas");
  stage.width = width;
  stage.height = height;
  const ctx = stage.getContext("2d", {
    willReadFrequently: true,
    alpha: false,
  });
  const progress = dialog.querySelector("progress"),
    label = dialog.querySelector("small");
  document.body.appendChild(dialog);
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.showModal();
  try {
    await document.fonts.ready;
    const gif = GifCodec.GIFEncoder();
    for (let i = 0; i < frames; i++) {
      if (!dialog.open) return;
      paint(stage, i, i / Math.max(1, frames - 1));
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const palette = GifCodec.quantize(pixels, 256, { format: "rgb444" });
      const bitmap = GifCodec.applyPalette(pixels, palette, "rgb444");
      // GIF stores centiseconds. Round boundaries to avoid cumulative timing drift.
      const delta =
        Math.round(((i + 1) * delay) / 10) - Math.round((i * delay) / 10);
      gif.writeFrame(bitmap, width, height, {
        palette,
        delay: delta * 10,
        repeat: 0,
      });
      progress.value = i + 1;
      label.textContent = i + 1 + " / " + frames;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (!dialog.open) return;
    gif.finish();
    const blob = new Blob([gif.bytesView()], { type: "image/gif" });
    save(blob, filename);
    toast(
      t("GIF ready", "GIF 已生成") +
        " · " +
        (blob.size / 1e6).toFixed(2) +
        " MB",
    );
  } catch {
    toast(
      t(
        "GIF export failed. Try a smaller project.",
        "GIF 导出失败，请尝试规模较小的项目。",
      ),
    );
  } finally {
    dialog.close();
    dialog.remove();
  }
}
