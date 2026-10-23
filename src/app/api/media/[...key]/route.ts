import { readFile, stat } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { canViewPrivateDoc } from "@/lib/authorization";
import { requireSession } from "@/lib/session";
import { uploadsRoot } from "@/lib/uploads";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key } = await context.params;
  const relative = key.join("/");
  if (relative.includes("..")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  if (relative.startsWith("private-docs/")) {
    const session = await requireSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const allowed = await canViewPrivateDoc({
      userId: session.user.id,
      isAdmin: session.user.isAdmin,
      storageKey: relative,
    });
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (!relative.startsWith("public-images/")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const absolute = path.join(uploadsRoot(), relative);
  try {
    const info = await stat(absolute);
    if (!info.isFile()) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const data = await readFile(absolute);
    const ext = path.extname(absolute).toLowerCase();
    return new NextResponse(data, {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": relative.startsWith("public-images/")
          ? "public, max-age=31536000, immutable"
          : "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
