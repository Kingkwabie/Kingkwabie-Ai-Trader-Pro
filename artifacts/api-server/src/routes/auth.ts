import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword, generateToken, createSession, getSessionUserId, deleteSession } from "../lib/auth.js";
import { z } from "zod";

const router = Router();

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function requireAuth(req: any, res: any, next: any) {
  // If authMiddleware already set userId from OIDC session, pass through
  if (req.userId) {
    next();
    return;
  }

  const authHeader = req.headers["authorization"] as string | undefined;
  const token = authHeader?.replace("Bearer ", "");
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = await getSessionUserId(token);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;
  req.token = token;
  next();
}

router.post("/register", async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, password, name } = parsed.data;
  try {
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: "Email already registered" });
      return;
    }
    const passwordHash = hashPassword(password);
    const [user] = await db.insert(usersTable).values({ email, passwordHash, name }).returning();
    const token = generateToken(user.id);
    await createSession(token, user.id);
    res.status(201).json({
      user: { id: user.id, email: user.email, name: user.name, balance: parseFloat(user.balance), createdAt: user.createdAt },
      token,
    });
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, password } = parsed.data;
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }
    const token = generateToken(user.id);
    await createSession(token, user.id);
    res.json({
      user: { id: user.id, email: user.email, name: user.name, balance: parseFloat(user.balance), createdAt: user.createdAt },
      token,
    });
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/logout", requireAuth, async (req: any, res) => {
  if (req.token) await deleteSession(req.token);
  res.json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req: any, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }
    res.json({ id: user.id, email: user.email, name: user.name, balance: parseFloat(user.balance), createdAt: user.createdAt });
  } catch (err: any) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
