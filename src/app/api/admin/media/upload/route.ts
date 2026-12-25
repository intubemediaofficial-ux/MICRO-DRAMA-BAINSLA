import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminSession } from "@/server/admin";
import { storage } from "@/server/storage";

const kind = z.enum(["poster", "teaser", "cast", "content"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
const IMAGE_EXTS = /\.(jpe?g|png|webp|gif|avif)$/i;
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const VIDEO_EXTS = /\.(mp4|webm|mov)$/i;

export async function POST(request: Request) {
  try {
    await adminSession();
    const form = await request.formData();
    const file = form.get("file");
    const category = kind.parse(form.get("category") ?? "poster");
    if (!(file instanceof File) || file.size === 0)
      return NextResponse.json({ error: { message: "Choose a file to upload." } }, { status: 400 });
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    if (category === "teaser") {
      if ((file.type && !VIDEO_TYPES.has(file.type)) || !VIDEO_EXTS.test(safeName))
        return NextResponse.json(
          { error: { message: "Choose a supported video file (MP4, WebM, MOV)." } },
          { status: 400 },
        );
      if (file.size > 200 * 1024 * 1024)
        return NextResponse.json(
          { error: { message: "Files must be smaller than 200 MB." } },
          { status: 400 },
        );
    } else {
      if ((file.type && !IMAGE_TYPES.has(file.type)) || !IMAGE_EXTS.test(safeName))
        return NextResponse.json(
          { error: { message: "Choose a supported image file (JPG, PNG, WebP, GIF, AVIF)." } },
          { status: 400 },
        );
      if (file.size > 10 * 1024 * 1024)
        return NextResponse.json(
          { error: { message: "Images must be smaller than 10 MB." } },
          { status: 400 },
        );
    }
    const key = `admin/${category}/${crypto.randomUUID()}-${safeName}`;
    await storage.put(key, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ key, url: storage.url(key) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    const status =
      message === "UNAUTHENTICATED" ? 401 : message === "FORBIDDEN" ? 403 : 400;
    return NextResponse.json({ error: { message } }, { status });
  }
}
