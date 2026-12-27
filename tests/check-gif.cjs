// Read the actual GIF block boundaries, not marker-like bytes in compressed data.
const assert = require("node:assert/strict");
module.exports = function verifyGif(bytes, { frames, milliseconds }) {
  assert.equal(bytes.subarray(0, 6).toString(), "GIF89a");
  const palette = (flags) => (flags & 128 ? 3 * (2 << (flags & 7)) : 0);
  let offset = 13 + palette(bytes[10]),
    images = 0,
    duration = 0;
  function skip() {
    while (offset < bytes.length) {
      const n = bytes[offset++];
      if (!n) return;
      offset += n;
    }
    assert.fail("Truncated GIF sub-block");
  }
  while (offset < bytes.length) {
    const type = bytes[offset++];
    if (type === 0x3b) break;
    if (type === 0x21) {
      const kind = bytes[offset++];
      if (kind === 0xf9) duration += bytes.readUInt16LE(offset + 2) * 10;
      skip();
    } else if (type === 0x2c) {
      images++;
      offset += 9 + palette(bytes[offset + 8]) + 1;
      skip();
    } else assert.fail("Unexpected GIF block " + type);
  }
  assert.equal(bytes.at(-1), 0x3b);
  assert.equal(images, frames);
  assert.equal(duration, milliseconds);
};
