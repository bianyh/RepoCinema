// Fixed-duration samples keep the story clock independent of screen refresh.
// The host controls painting and cancellation. No project data is sent out.
const FrameExport = (() => {
  const rate = 30;
  function available() {
    return !!(
      window.MediaRecorder &&
      window.VideoFrame &&
      window.VideoEncoder?.isConfigSupported &&
      window.MP4Api
    );
  }
  async function supports(width, height) {
    if (!available()) return false;
    try {
      return await MP4Api.canEncodeVideo("avc", {
        width,
        height,
        frameRate: rate,
        quality: MP4Api.QUALITY_HIGH,
        latencyMode: "quality",
      });
    } catch {
      return false;
    }
  }
  async function encode(canvas, seconds, paint, canceled) {
    const {
      Output,
      BufferTarget,
      Mp4OutputFormat,
      CanvasSource,
      QUALITY_HIGH,
    } = MP4Api;
    const total = rate * seconds;
    const target = new BufferTarget();
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: "in-memory" }),
      target,
    });
    const stamps = new Set();
    let received = 0;
    const source = new CanvasSource(canvas, {
      codec: "avc",
      quality: QUALITY_HIGH,
      latencyMode: "quality",
      keyFrameInterval: 2,
      onEncodedPacket(packet) {
        received++;
        stamps.add(Math.round(packet.timestamp * rate));
      },
    });
    output.addVideoTrack(source, { frameRate: rate });
    let ready = false;
    try {
      await output.start();
      let lastYield = performance.now();
      for (let i = 0; i < total; i++) {
        if (canceled()) return null;
        paint(i / (total - 1), i, total);
        await source.add(i / rate, 1 / rate);
        if (performance.now() - lastYield > 42) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          lastYield = performance.now();
        }
      }
      if (canceled()) return null;
      source.close();
      await output.finalize();
      ready = true;
      if (canceled()) return null;
      if (received !== total || stamps.size !== total || !target.buffer)
        throw Error("Missing video samples");
      for (let i = 0; i < total; i++)
        if (!stamps.has(i)) throw Error("Unexpected frame timestamp");
      return new Blob([target.buffer], { type: "video/mp4" });
    } finally {
      if (!ready) await output.cancel().catch(() => {});
    }
  }
  return { encode, supports, available, rate };
})();
