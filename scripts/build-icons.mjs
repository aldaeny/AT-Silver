import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import zlib from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const sourcePath = resolve(root, 'scripts/assets/at-silver-brown-leather.png');
const targets = [
  ['icons', 'icon-1024.png', 1024],
  ['icons', 'pwa-512.png', 512],
  ['icons', 'pwa-192.png', 192],
  ['icons', 'apple-touch-icon.png', 180],
  ['', 'favicon.png', 64],
];

function failSafe(message) {
  // Never break the production build because of an unexpected source image format.
  const source = readFileSync(sourcePath);
  for (const [dir, name] of targets) {
    writeFileSync(resolve(root, 'public', dir, name), source);
  }
  console.warn(`[build-icons] ${message}; copied source icon to all sizes.`);
}

function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47 || buffer.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error('invalid PNG signature');
  let offset = 8;
  let header = null;
  const idat = [];
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        compression: data[10],
        filter: data[11],
        interlace: data[12],
      };
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (!header) throw new Error('missing IHDR');
  const channelsByType = { 0: 1, 2: 3, 4: 2, 6: 4 };
  const channels = channelsByType[header.colorType];
  if (
    !channels ||
    header.bitDepth !== 8 ||
    header.compression !== 0 ||
    header.filter !== 0 ||
    header.interlace !== 0
  ) {
    throw new Error('unsupported PNG format');
  }
  const { width, height } = header;
  const stride = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const pixels = Buffer.alloc(stride * height);
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const row = y * stride;
    const prev = (y - 1) * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[pos];
      pos += 1;
      const a = x >= channels ? pixels[row + x - channels] : 0;
      const b = y > 0 ? pixels[prev + x] : 0;
      const c = x >= channels && y > 0 ? pixels[prev + x - channels] : 0;
      let result;
      if (filter === 0) result = value;
      else if (filter === 1) result = value + a;
      else if (filter === 2) result = value + b;
      else if (filter === 3) result = value + ((a + b) >> 1);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        result = value + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else {
        throw new Error(`unsupported PNG filter ${filter}`);
      }
      pixels[row + x] = result & 0xff;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const source = i * channels;
    const dest = i * 4;
    if (header.colorType === 6) {
      rgba[dest] = pixels[source];
      rgba[dest + 1] = pixels[source + 1];
      rgba[dest + 2] = pixels[source + 2];
      rgba[dest + 3] = pixels[source + 3];
    } else if (header.colorType === 2) {
      rgba[dest] = pixels[source];
      rgba[dest + 1] = pixels[source + 1];
      rgba[dest + 2] = pixels[source + 2];
      rgba[dest + 3] = 255;
    } else if (header.colorType === 4) {
      rgba[dest] = pixels[source];
      rgba[dest + 1] = pixels[source];
      rgba[dest + 2] = pixels[source];
      rgba[dest + 3] = pixels[source + 1];
    } else {
      rgba[dest] = pixels[source];
      rgba[dest + 1] = pixels[source];
      rgba[dest + 2] = pixels[source];
      rgba[dest + 3] = 255;
    }
  }
  return { width, height, rgba };
}

function resizeSquare(rgba, side, startX, startY, size) {
  const output = Buffer.alloc(size * size * 4);
  const scale = side / size;
  for (let y = 0; y < size; y += 1) {
    const sy0 = Math.floor(y * scale);
    const sy1 = Math.max(sy0 + 1, Math.floor((y + 1) * scale));
    for (let x = 0; x < size; x += 1) {
      const sx0 = Math.floor(x * scale);
      const sx1 = Math.max(sx0 + 1, Math.floor((x + 1) * scale));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy += 1) {
        for (let sx = sx0; sx < sx1; sx += 1) {
          const index = ((startY + sy) * side + (startX + sx)) * 4;
          r += rgba[index];
          g += rgba[index + 1];
          b += rgba[index + 2];
          a += rgba[index + 3];
          count += 1;
        }
      }
      const dest = (y * size + x) * 4;
      output[dest] = Math.round(r / count);
      output[dest + 1] = Math.round(g / count);
      output[dest + 2] = Math.round(b / count);
      output[dest + 3] = Math.round(a / count);
    }
  }
  return output;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(rgba, size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(pngBuffer, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, pngBuffer]);
}

try {
  const source = readFileSync(sourcePath);
  const { width, height, rgba } = decodePng(source);
  const side = Math.min(width, height);
  const startX = Math.floor((width - side) / 2);
  const startY = Math.floor((height - side) / 2);
  let faviconPng = null;
  for (const [dir, name, size] of targets) {
    const resized = resizeSquare(rgba, side, startX, startY, size);
    const png = encodePng(resized, size);
    writeFileSync(resolve(root, 'public', dir, name), png);
    if (name === 'favicon.png') faviconPng = png;
  }
  if (faviconPng) writeFileSync(resolve(root, 'public/favicon.ico'), encodeIco(faviconPng, 64));
  console.log(`[build-icons] generated ${targets.length + 1} icons from the brown leather source (${width}x${height}).`);
} catch (error) {
  failSafe(error instanceof Error ? error.message : 'icon resize failed');
}
