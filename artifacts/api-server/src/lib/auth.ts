import crypto from "crypto";
import { db } from "@workspace/db";
import { sessionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "kingkwabie_salt_2024").digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export function generateToken(userId: number): string {
  const payload = `${userId}:${Date.now()}:${Math.random()}`;
  return crypto.createHash("sha256").update(payload + "token_secret_2024").digest("hex");
}

const SESSION_TTL_DAYS = 30;

export async function createSession(token: string, userId: number): Promise<void> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_TTL_DAYS);
  await db.insert(sessionsTable).values({ token, userId, expiresAt });
}

export async function getSessionUserId(token: string): Promise<number | undefined> {
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.token, token))
    .limit(1);
  if (!session) return undefined;
  if (new Date() > session.expiresAt) {
    await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
    return undefined;
  }
  return session.userId;
}

export async function deleteSession(token: string): Promise<void> {
  await db.delete(sessionsTable).where(eq(sessionsTable.token, token));
}
