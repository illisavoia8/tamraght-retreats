import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const sources = [
  "C:/Users/Utente/AppData/Roaming/Cursor/User/workspaceStorage/f89e678cfa79e659ed8c38d9623793fa/images/image-2e07156e-093f-4be2-85b5-0f151d20b9be.png",
  "C:/Users/Utente/.cursor/projects/c-Users-Utente-TamraghtRetreats/assets/c__Users_Utente_AppData_Roaming_Cursor_User_workspaceStorage_f89e678cfa79e659ed8c38d9623793fa_images_image-2e07156e-093f-4be2-85b5-0f151d20b9be.png",
];

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buf) {
  if (buf[0] !== 0x89 || buf[1] !== 0x50) {
    throw new Error("not a PNG");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  while (offset + 12 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + len;
  }
  if (depth !== 8) throw new Error(`unsupported depth ${depth}`);
  if (interlace !== 0) throw new Error("interlaced PNG not supported");
  if (colorType !== 2 && colorType !== 6) throw new Error(`colorType ${colorType}`);
  const bpp = colorType === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const rgba = Buffer.alloc(width * height * 4);
  let src = 0;
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = raw.subarray(src, src + stride);
    src += stride;
    const recon = Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const x = row[i];
      const a = i >= bpp ? recon[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = x;
      if (filter === 1) v = (x + a) & 255;
      else if (filter === 2) v = (x + b) & 255;
      else if (filter === 3) v = (x + ((a + b) >> 1)) & 255;
      else if (filter === 4) v = (x + paeth(a, b, c)) & 255;
      else if (filter !== 0) throw new Error(`filter ${filter}`);
      recon[i] = v;
    }
    for (let x = 0; x < width; x++) {
      const si = x * bpp;
      const di = (y * width + x) * 4;
      rgba[di] = recon[si];
      rgba[di + 1] = recon[si + 1];
      rgba[di + 2] = recon[si + 2];
      rgba[di + 3] = colorType === 6 ? recon[si + 3] : 255;
    }
    prev = recon;
  }
  return { width, height, rgba };
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  function chunk(type, data) {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4);
    data.copy(out, 8);
    const crcBuf = Buffer.concat([Buffer.from(type), data]);
    out.writeUInt32BE(crc32(crcBuf), 8 + data.length);
    return out;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function knockWhite({ width, height, rgba }) {
  const out = Buffer.from(rgba);
  let opaque = 0;
  let cleared = 0;
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const maxDiff = 255 - min;
    const sat = max === 0 ? 0 : (max - min) / max;
    const value = max / 255;

    // Paper / near-white: fully transparent. Lilac ink stays because it has hue.
    if (value >= 0.965 && sat <= 0.035 && maxDiff <= 18) {
      out[i + 3] = 0;
      cleared += 1;
      continue;
    }

    // Anti-aliased fringe on white: recover ink and set alpha.
    if (sat < 0.08 && maxDiff < 46) {
      const a = Math.min(1, maxDiff / 42);
      if (a < 0.04) {
        out[i + 3] = 0;
        cleared += 1;
        continue;
      }
      out[i] = Math.max(0, Math.min(255, Math.round(255 - (255 - r) / a)));
      out[i + 1] = Math.max(0, Math.min(255, Math.round(255 - (255 - g) / a)));
      out[i + 2] = Math.max(0, Math.min(255, Math.round(255 - (255 - b) / a)));
      out[i + 3] = Math.round(a * 255);
      opaque += 1;
      continue;
    }

    out[i + 3] = 255;
    opaque += 1;
  }
  return { width, height, rgba: out, opaque, cleared };
}

function crop({ width, height, rgba }) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("no opaque pixels");
  const pad = 8;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const next = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    rgba.copy(next, y * w * 4, ((minY + y) * width + minX) * 4, ((minY + y) * width + minX + w) * 4);
  }
  return { width: w, height: h, rgba: next, box: { minX, minY, maxX, maxY } };
}

const srcPath = sources.find((p) => fs.existsSync(p));
if (!srcPath) throw new Error("attached wordmark not found");

const decoded = decodePng(fs.readFileSync(srcPath));
const knocked = knockWhite(decoded);
const cropped = crop(knocked);
const png = encodePng(cropped.width, cropped.height, cropped.rgba);

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dest = path.join(root, "public", "brand", "logo.png");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, png);

console.log(
  JSON.stringify(
    {
      source: srcPath,
      sourceSize: `${decoded.width}x${decoded.height}`,
      dest,
      destSize: `${cropped.width}x${cropped.height}`,
      destBytes: png.length,
      opaque: knocked.opaque,
      cleared: knocked.cleared,
      crop: cropped.box,
    },
    null,
    2,
  ),
);
