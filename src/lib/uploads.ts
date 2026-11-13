import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const PDF_TYPE = "application/pdf";
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_PDF = 10 * 1024 * 1024;

export function uploadsRoot() {
  return path.join(process.cwd(), "storage");
}

function extensionFor(mime: string) {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "application/pdf") return "pdf";
  return "bin";
}

export async function saveUpload(file: File, folder: "public-images" | "private-docs") {
  const mime = file.type;
  const isImage = IMAGE_TYPES.has(mime);
  const isPdf = mime === PDF_TYPE;
  if (!isImage && !isPdf) {
    throw new Error("Unsupported file type. Use JPEG, PNG, WebP or PDF.");
  }
  if (isImage && file.size > MAX_IMAGE) {
    throw new Error("Images must be 8 MB or smaller.");
  }
  if (isPdf && file.size > MAX_PDF) {
    throw new Error("PDFs must be 10 MB or smaller.");
  }
  if (folder === "public-images" && !isImage) {
    throw new Error("Only images can be stored as public photos.");
  }

  const ext = extensionFor(mime);
  const id = randomUUID();
  const relative = path.join(folder, `${id}.${ext}`);
  const absolute = path.join(uploadsRoot(), relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(absolute, buffer);

  return {
    storageKey: relative.replaceAll("\\", "/"),
    mimeType: mime,
    sizeBytes: file.size,
    originalName: file.name.slice(0, 180),
  };
}

export function publicImageSrc(storageKey: string) {
  if (
    storageKey.startsWith("http://") ||
    storageKey.startsWith("https://") ||
    storageKey.startsWith("/")
  ) {
    return storageKey;
  }
  return `/api/media/${storageKey}`;
}
