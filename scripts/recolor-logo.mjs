import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const sharp = require(path.join(root, "node_modules/next/node_modules/sharp"));
const brandDir = path.join(root, "public", "brand");
const sourcePath = path.join(brandDir, "logo.png");
const originalPath = path.join(brandDir, "logo-original.png");

const FUCHSIA = [0xe5, 0x00, 0x7d];
const ORANGE = [0xff, 0x79, 0x00];
const WHITE = [255, 255, 255];

function hue(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (!d) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return h;
}

function sat(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function val(r, g, b) {
  return Math.max(r, g, b) / 255;
}

function isTealFamily(h, s) {
  if (s < 0.08) return false;
  return (h >= 70 && h <= 230) || (h >= 150 && h < 210);
}

function isLilacFamily(h, s) {
  if (s < 0.08) return false;
  return h >= 230 && h <= 340;
}

function classify(r, g, b) {
  const h = hue(r, g, b);
  const s = sat(r, g, b);
  const v = val(r, g, b);
  if (s < 0.08 && v > 0.88) return "white";
  if (s < 0.1 && v < 0.18) return "black";
  // Lilac/pink: red and blue dominate green (wordmark + sunburst dots).
  if (r > g * 1.04 && b > g * 0.95) return "lilac";
  // Teal/petrol: green leads, blue follows, red stays low.
  if (g > r * 1.12 && g >= b * 0.65) return "teal";
  if (isLilacFamily(h, s)) return "lilac";
  if (isTealFamily(h, s)) return "teal";
  if (s < 0.12) return v > 0.5 ? "white" : "black";
  return h < 50 || h > 340 ? "lilac" : "teal";
}

function cropBox(data, width, height, alphaMin = 28) {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a >= alphaMin) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return { left: 0, top: 0, width, height };
  const pad = 8;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(width - 1, maxX + pad);
  const bottom = Math.min(height - 1, maxY + pad);
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function extract(data, width, box) {
  const out = Buffer.alloc(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    const src = ((box.top + y) * width + box.left) * 4;
    data.copy(out, y * box.width * 4, src, src + box.width * 4);
  }
  return out;
}

async function savePng(data, width, height, file) {
  await sharp(data, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(file);
}

async function main() {
  if (!fs.existsSync(originalPath)) {
    fs.copyFileSync(sourcePath, originalPath);
    console.log("copied original", originalPath);
  } else {
    console.log("original already present");
  }

  const { data, info } = await sharp(originalPath).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  const { width, height } = info;
  const counts = { teal: 0, lilac: 0, white: 0, black: 0, empty: 0 };
  const lilacYs = [];

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 12) {
      counts.empty++;
      continue;
    }
    const kind = classify(data[i], data[i + 1], data[i + 2]);
    counts[kind] = (counts[kind] || 0) + 1;
    if (kind === "lilac") lilacYs.push(Math.floor(i / 4 / width));
  }
  lilacYs.sort((a, b) => a - b);
  const yAt = (p) => lilacYs[Math.floor((lilacYs.length - 1) * p)] ?? 0;
  const retreatsTop = yAt(0.08);
  const retreatsBottom = yAt(0.78);
  console.log({ width, height, counts, retreatsTop, retreatsBottom });

  const def = Buffer.from(data);
  const vivid = Buffer.from(data);

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    const y = Math.floor(i / 4 / width);

    if (a < 12) {
      def[i] = 0;
      def[i + 1] = 0;
      def[i + 2] = 0;
      def[i + 3] = 0;
      vivid[i] = 0;
      vivid[i + 1] = 0;
      vivid[i + 2] = 0;
      vivid[i + 3] = 0;
      continue;
    }

    const kind = classify(r, g, b);
    if (kind === "white" || kind === "black") {
      def[i] = 0;
      def[i + 1] = 0;
      def[i + 2] = 0;
      def[i + 3] = 0;
      vivid[i] = 0;
      vivid[i + 1] = 0;
      vivid[i + 2] = 0;
      vivid[i + 3] = 0;
      continue;
    }

    const useOrange = kind === "lilac";
    const [dr, dg, db] = useOrange ? ORANGE : FUCHSIA;
    def[i] = dr;
    def[i + 1] = dg;
    def[i + 2] = db;
    def[i + 3] = a;

    const inRetreats = kind === "lilac" && y >= retreatsTop && y <= retreatsBottom;
    const [vr, vg, vb] = inRetreats ? ORANGE : WHITE;
    vivid[i] = vr;
    vivid[i + 1] = vg;
    vivid[i + 2] = vb;
    vivid[i + 3] = a;
  }

  const box = cropBox(def, width, height);
  console.log("crop", box);
  const defCrop = extract(def, width, box);
  const vividCrop = extract(vivid, width, box);

  const logoOut = path.join(brandDir, "logo.png");
  const vividOut = path.join(brandDir, "logo-on-vivid.png");
  const darkOut = path.join(brandDir, "logo-on-dark.png");

  await savePng(defCrop, box.width, box.height, logoOut);
  await savePng(vividCrop, box.width, box.height, vividOut);
  fs.copyFileSync(vividOut, darkOut);

  const verify = await sharp(logoOut).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let opaqueWhite = 0;
  let opaque = 0;
  for (let i = 0; i < verify.data.length; i += 4) {
    if (verify.data[i + 3] < 20) continue;
    opaque++;
    if (verify.data[i] > 245 && verify.data[i + 1] > 245 && verify.data[i + 2] > 245) opaqueWhite++;
  }
  console.log({
    out: { width: verify.info.width, height: verify.info.height },
    opaque,
    opaqueWhite,
    logoBytes: fs.statSync(logoOut).size,
    vividBytes: fs.statSync(vividOut).size,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
