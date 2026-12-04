import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, secureLinks } from "@/db";

export const newToken = () => randomBytes(24).toString("base64url");

export function appUrl(path: string) {
  const base = process.env.APP_URL ?? "http://localhost:3100";
  return base.replace(/\/$/, "") + path;
}

/** Look up a live (not expired, not revoked) secure link. */
export async function findLink(token: string, purpose: string) {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const [l] = await db.select().from(secureLinks).where(and(eq(secureLinks.token, token), eq(secureLinks.purpose, purpose), eq(secureLinks.revoked, false), gt(secureLinks.expiresAt, new Date())));
  return l ?? null;
}
