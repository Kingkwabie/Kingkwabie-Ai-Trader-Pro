import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { testBinanceConnection } from "../lib/binance.js";

const router = Router();

const BinanceKeysSchema = z.object({
  apiKey: z.string().min(10, "API Key is too short"),
  apiSecret: z.string().min(10, "API Secret is too short"),
});

router.get("/binance", requireAuth, async (req: any, res) => {
  try {
    const [user] = await db
      .select({
        binanceApiKey: usersTable.binanceApiKey,
        binanceApiSecret: usersTable.binanceApiSecret,
      })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId))
      .limit(1);

    if (!user?.binanceApiKey) {
      res.json({ connected: false });
      return;
    }

    const key = user.binanceApiKey;
    res.json({
      connected: true,
      maskedKey: key.slice(0, 6) + "•".repeat(Math.max(0, key.length - 10)) + key.slice(-4),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/binance", requireAuth, async (req: any, res) => {
  const parsed = BinanceKeysSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid keys" });
    return;
  }

  const { apiKey, apiSecret } = parsed.data;

  try {
    const testResult = await testBinanceConnection(apiKey, apiSecret);
    if (!testResult.ok) {
      res.status(400).json({ error: testResult.error ?? "Could not connect to Binance with these keys" });
      return;
    }

    await db
      .update(usersTable)
      .set({ binanceApiKey: apiKey, binanceApiSecret: apiSecret })
      .where(eq(usersTable.id, req.userId));

    const maskedKey = apiKey.slice(0, 6) + "•".repeat(Math.max(0, apiKey.length - 10)) + apiKey.slice(-4);
    res.json({
      connected: true,
      maskedKey,
      usdtBalance: testResult.usdtBalance,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/binance", requireAuth, async (req: any, res) => {
  try {
    await db
      .update(usersTable)
      .set({ binanceApiKey: null, binanceApiSecret: null })
      .where(eq(usersTable.id, req.userId));
    res.json({ connected: false });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
