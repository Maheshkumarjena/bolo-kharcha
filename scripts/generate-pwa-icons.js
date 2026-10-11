const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function createPng(width, height, drawFn) {
  // 1. Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // 2. IHDR Chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // 8 bits per channel
  ihdr.writeUInt8(6, 9); // Color type 6: RGBA
  ihdr.writeUInt8(0, 10); // Compression
  ihdr.writeUInt8(0, 11); // Filter
  ihdr.writeUInt8(0, 12); // Interlace
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // 3. Raw image scanlines
  const rawData = Buffer.alloc(height * (1 + width * 4));
  let offset = 0;

  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // Filter: None
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawData[offset++] = r;
      rawData[offset++] = g;
      rawData[offset++] = b;
      rawData[offset++] = a;
    }
  }

  // Compress with zlib
  const compressedData = zlib.deflateSync(rawData);
  const idatChunk = makeChunk('IDAT', compressedData);

  // 4. IEND Chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function makeChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const crc = crc32(chunk.subarray(4, 8 + len));
  chunk.writeUInt32BE(crc, 8 + len);
  return chunk;
}

// Precomputed CRC32 table
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function drawAppIcon(x, y, w, h, isMaskable = false) {
  const cx = w / 2;
  const cy = h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);

  // Background
  const maxRadius = w * (isMaskable ? 0.48 : 0.44);

  // Dark background base
  let r = 7, g = 11, b = 18, a = 255;

  if (!isMaskable && dist > maxRadius) {
    // Transparent outside rounded icon
    return [0, 0, 0, 0];
  }

  // Inner vibrant glow circle
  const innerRadius = w * 0.38;
  if (dist < innerRadius) {
    // Gradient from emerald-400 (#34d399) to green-600 (#16a34a)
    const t = (dy + innerRadius) / (2 * innerRadius);
    const glowR = Math.round(34 + t * (22 - 34));
    const glowG = Math.round(211 + t * (163 - 211));
    const glowB = Math.round(153 + t * (74 - 153));

    // Outer glow falloff
    const glowEdge = innerRadius - dist;
    if (glowEdge < 4) {
      const alpha = Math.min(1, Math.max(0, glowEdge / 4));
      r = Math.round(r * (1 - alpha) + glowR * alpha);
      g = Math.round(g * (1 - alpha) + glowG * alpha);
      b = Math.round(b * (1 - alpha) + glowB * alpha);
    } else {
      r = glowR;
      g = glowG;
      b = glowB;
    }
  }

  // Center Mic Symbol
  // Mic head: rounded capsule centered at (cx, cy - h*0.04)
  const micHeadW = w * 0.08;
  const micHeadH = h * 0.14;
  const micHeadY = cy - h * 0.04;
  const inMicCapsule =
    Math.abs(dx) <= micHeadW &&
    y >= micHeadY - micHeadH &&
    y <= micHeadY + micHeadH;

  const micCupRadius = w * 0.14;
  const inMicCup =
    dist < micCupRadius + 4 &&
    dist > micCupRadius - 4 &&
    y >= micHeadY &&
    y <= micHeadY + micHeadH + 6;

  // Mic base stand
  const inStand =
    Math.abs(dx) <= 3 &&
    y >= micHeadY + micHeadH + 6 &&
    y <= micHeadY + micHeadH + 20;

  const inBase =
    Math.abs(dx) <= w * 0.1 &&
    y >= micHeadY + micHeadH + 20 &&
    y <= micHeadY + micHeadH + 24;

  if (inMicCapsule || inMicCup || inStand || inBase) {
    // Dark sleek microphone on top of green background
    r = 10;
    g = 15;
    b = 26;
    a = 255;
  }

  return [r, g, b, a];
}

const publicDir = path.join(__dirname, '..', 'public');

console.log('Generating PWA icons...');
const icon192 = createPng(192, 192, (x, y, w, h) => drawAppIcon(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), icon192);

const icon512 = createPng(512, 512, (x, y, w, h) => drawAppIcon(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), icon512);

const iconMaskable = createPng(512, 512, (x, y, w, h) => drawAppIcon(x, y, w, h, true));
fs.writeFileSync(path.join(publicDir, 'icon-maskable-512.png'), iconMaskable);

const appleTouchIcon = createPng(180, 180, (x, y, w, h) => drawAppIcon(x, y, w, h, false));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleTouchIcon);

console.log('PWA icons generated successfully in public/');
