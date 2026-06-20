import * as oidcClient from "openid-client";
import crypto from "crypto";
import { type Request, type Response } from "express";
import { db, oidcSessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export const ISSUER_URL = process.env.ISSUER_URL ?? "https://replit.com/oidc";
export const SESSION_COOKIE = "sid";
export const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;

export interface OidcUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

export interface OidcSessionData {
  user: OidcUser;
  platformUserId: number;
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
}

let oidcConfig: oidcClient.Configuration | null = null;

export async function getOidcConfig(): Promise<oidcClient.Configuration> {
  if (!oidcConfig) {
    oidcConfig = await oidcClient.discovery(
      new URL(ISSUER_URL),
      process.env.REPL_ID!,
    );
  }
  return oidcConfig;
}

export async function createOidcSession(data: OidcSessionData): Promise<string> {
  const sid = crypto.randomBytes(32).toString("hex");
  await db.insert(oidcSessionsTable).values({
    sid,
    sess: data as unknown as Record<string, unknown>,
    expire: new Date(Date.now() + SESSION_TTL),
  });
  return sid;
}

export async function getOidcSession(sid: string): Promise<OidcSessionData | null> {
  const [row] = await db
    .select()
    .from(oidcSessionsTable)
    .where(eq(oidcSessionsTable.sid, sid));

  if (!row || row.expire < new Date()) {
    if (row) await deleteOidcSession(sid);
    return null;
  }
  return row.sess as unknown as OidcSessionData;
}

export async function updateOidcSession(sid: string, data: OidcSessionData): Promise<void> {
  await db
    .update(oidcSessionsTable)
    .set({ sess: data as unknown as Record<string, unknown>, expire: new Date(Date.now() + SESSION_TTL) })
    .where(eq(oidcSessionsTable.sid, sid));
}

export async function deleteOidcSession(sid: string): Promise<void> {
  await db.delete(oidcSessionsTable).where(eq(oidcSessionsTable.sid, sid));
}

export async function clearOidcSession(res: Response, sid?: string): Promise<void> {
  if (sid) await deleteOidcSession(sid);
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export function getOidcSessionId(req: Request): string | undefined {
  return req.cookies?.[SESSION_COOKIE];
}
