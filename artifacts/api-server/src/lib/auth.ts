import crypto from "crypto";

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

// Simple in-memory session store (production would use Redis/DB)
const sessions = new Map<string, number>();

export function createSession(token: string, userId: number): void {
  sessions.set(token, userId);
}

export function getSessionUserId(token: string): number | undefined {
  return sessions.get(token);
}

export function deleteSession(token: string): void {
  sessions.delete(token);
}
