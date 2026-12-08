import { NextResponse } from "next/server";
import { getArtKV, kvGetFile } from "@/lib/kv-store";

export const dynamic = "force-dynamic";

/** Serves admin-uploaded photos from Cloudflare KV (test copy only). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { key } = await params;
  const path = key.join("/");
  if (!path.startsWith("artworks/") || path.includes("..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const kv = await getArtKV();
  const file = kv ? await kvGetFile(kv, path) : null;
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(file.body, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
