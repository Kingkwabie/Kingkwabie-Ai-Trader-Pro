import { Router } from "express";
import { db } from "@workspace/db";
import { botsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "./auth.js";

const router = Router();

const BotSchema = z.object({
  name: z.string().min(1),
  pair: z.string().min(1),
  strategy: z.string().min(1),
});

const BotUpdateSchema = z.object({
  name: z.string().optional(),
  status: z.enum(["running", "stopped"]).optional(),
  strategy: z.string().optional(),
});

const ActivateSchema = z.object({
  passkey: z.string().min(1),
});

function formatBot(b: any) {
  return {
    ...b,
    profitLoss: b.profitLoss ? parseFloat(b.profitLoss) : 0,
    trades: b.trades ?? 0,
  };
}

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const bots = await db.select().from(botsTable).where(eq(botsTable.userId, req.userId));
    res.json(bots.map(formatBot));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/activation-status", requireAuth, async (req: any, res) => {
  try {
    const [user] = await db.select({ botActivated: usersTable.botActivated })
      .from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
    res.json({ activated: user?.botActivated === "true" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/activate", requireAuth, async (req: any, res) => {
  const parsed = ActivateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid request" }); return; }
  const expected = process.env.BOT_PASSKEY ?? "KINGKWABIE";
  if (parsed.data.passkey.toUpperCase() !== expected.toUpperCase()) {
    res.status(403).json({ error: "Invalid passkey. Try your Replit identity key." });
    return;
  }
  try {
    await db.update(usersTable).set({ botActivated: "true", updatedAt: new Date() })
      .where(eq(usersTable.id, req.userId));
    res.json({ activated: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", requireAuth, async (req: any, res) => {
  const parsed = BotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { name, pair, strategy } = parsed.data;
  try {
    const [bot] = await db
      .insert(botsTable)
      .values({ userId: req.userId, name, pair, strategy, status: "stopped" })
      .returning();
    res.status(201).json(formatBot(bot));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", requireAuth, async (req: any, res) => {
  const id = parseInt(req.params.id);
  const parsed = BotUpdateSchema.safeParse(req.body);
  if (!parsed.success || isNaN(id)) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  try {
    const [existing] = await db.select().from(botsTable).where(and(eq(botsTable.id, id), eq(botsTable.userId, req.userId))).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Bot not found" });
      return;
    }
    const updates: any = {};
    if (parsed.data.name) updates.name = parsed.data.name;
    if (parsed.data.status) updates.status = parsed.data.status;
    if (parsed.data.strategy) updates.strategy = parsed.data.strategy;
    const [bot] = await db.update(botsTable).set(updates).where(eq(botsTable.id, id)).returning();
    res.json(formatBot(bot));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", requireAuth, async (req: any, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    await db.delete(botsTable).where(and(eq(botsTable.id, id), eq(botsTable.userId, req.userId)));
    res.json({ message: "Bot deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
