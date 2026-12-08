/**
 * Cloudflare storage for the test copy of the site.
 *
 * On Cloudflare the painting list and admin uploads live in Workers KV
 * (binding ART_KV). On Vercel there is no ART_KV, so getArtKV() returns
 * null and blob-store.ts keeps using Vercel Blob exactly as before.
 */

type KVMeta = { etag?: string; uploadedAt?: string; contentType?: string };

interface KVLike {
  get(key: string, type: "text"): Promise<string | null>;
  getWithMetadata<M>(
    key: string,
    type: "text" | "arrayBuffer"
  ): Promise<{ value: string | ArrayBuffer | null; metadata: M | null }>;
  put(
    key: string,
    value: string | ArrayBuffer,
    options?: { metadata?: KVMeta }
  ): Promise<void>;
  delete(key: string): Promise<void>;
  list(options: { prefix: string; cursor?: string }): Promise<{
    keys: { name: string; metadata?: KVMeta }[];
    list_complete: boolean;
    cursor?: string;
  }>;
}

/** Thrown when a save loses a race with another save (same role as BlobPreconditionFailedError). */
export class StorageConflictError extends Error {
  constructor() {
    super("The painting list changed while saving. Try again.");
    this.name = "StorageConflictError";
  }
}

export const FILES_ROUTE = "/files/";

export async function getArtKV(): Promise<KVLike | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    return ((env as unknown as Record<string, unknown>).ART_KV as KVLike) ?? null;
  } catch {
    return null;
  }
}

export async function kvGetText(
  kv: KVLike,
  key: string
): Promise<{ text: string; etag?: string } | null> {
  const { value, metadata } = await kv.getWithMetadata<KVMeta>(key, "text");
  if (value === null) return null;
  return { text: value as string, etag: metadata?.etag };
}

export async function kvPutText(
  kv: KVLike,
  key: string,
  text: string,
  ifMatch?: string
): Promise<void> {
  if (ifMatch) {
    const current = await kvGetText(kv, key);
    if (current && current.etag && current.etag !== ifMatch) {
      throw new StorageConflictError();
    }
  }
  await kv.put(key, text, {
    metadata: { etag: crypto.randomUUID(), uploadedAt: new Date().toISOString() },
  });
}

export async function kvList(
  kv: KVLike,
  prefix: string
): Promise<{ pathname: string; uploadedAt: Date; url: string }[]> {
  const out: { pathname: string; uploadedAt: Date; url: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list({ prefix, cursor });
    for (const k of page.keys) {
      out.push({
        pathname: k.name,
        uploadedAt: new Date(k.metadata?.uploadedAt ?? 0),
        url: `${FILES_ROUTE}${k.name}`,
      });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out;
}

export async function kvPutFile(kv: KVLike, key: string, file: File): Promise<string> {
  await kv.put(key, await file.arrayBuffer(), {
    metadata: {
      contentType: file.type || "application/octet-stream",
      uploadedAt: new Date().toISOString(),
    },
  });
  return `${FILES_ROUTE}${key}`;
}

export async function kvGetFile(
  kv: KVLike,
  key: string
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  const { value, metadata } = await kv.getWithMetadata<KVMeta>(key, "arrayBuffer");
  if (value === null) return null;
  return {
    body: value as ArrayBuffer,
    contentType: metadata?.contentType ?? "application/octet-stream",
  };
}

export async function kvDeleteByUrl(kv: KVLike, url: string): Promise<void> {
  if (!url.startsWith(FILES_ROUTE)) return;
  await kv.delete(url.slice(FILES_ROUTE.length));
}
