import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/*
 * File storage for uploads (contracts, intake files).
 * On Netlify, files go to Netlify Blobs and the stored path is "blob:<key>".
 * Locally, files go to ./uploads and the stored path is the file path.
 */
const onNetlify = () => Boolean(process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT);

async function store() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "uploads", consistency: "strong" });
}

export async function saveUpload(companyId: string, file: File) {
  const safe = file.name.replace(/[^\w.\- ]+/g, "_");
  const name = `${randomUUID()}-${safe}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (onNetlify()) {
    const key = `${companyId}/${name}`;
    await (await store()).set(key, new Blob([bytes], { type: file.type || "application/octet-stream" }));
    return `blob:${key}`;
  }
  const dir = path.join(process.cwd(), "uploads", companyId);
  await mkdir(dir, { recursive: true });
  const p = path.join(dir, name);
  await writeFile(p, bytes);
  return p;
}

export async function readUpload(stored: string): Promise<Buffer> {
  if (stored.startsWith("blob:")) {
    const data = await (await store()).get(stored.slice(5), { type: "arrayBuffer" });
    if (!data) throw new Error("File not found");
    return Buffer.from(data);
  }
  return readFile(stored);
}
