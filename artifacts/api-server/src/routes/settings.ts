import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
// Live Binance — untouched
import { testBinanceConnection } from "../lib/binance.js";
// Testnet Binance — separate module, never mixed
import { testTestnetConnection } from "../lib/binance-testnet.js";

const router = Router();

const BinanceKeysSchema = z.object({
  apiKey: z.string().min(10, "API Key is too short"),
  apiSecret: z.string().min(10, "API Secret is too short"),
});

// ── helpers ───────────────────────────────────────────────────────────────────
function maskKey(key: string) {
  return key.slice(0, 6) + "•".repeat(Math.max(0, key.length - 10)) + key.slice(-4);
}

async function getUser(userId: number) {
  const [user] = await db
    .select({
      binanceApiKey:           usersTable.binanceApiKey,
      binanceApiSecret:        usersTable.binanceApiSecret,
      testnetMode:             usersTable.testnetMode,
      binanceTestnetApiKey:    usersTable.binanceTestnetApiKey,
      binanceTestnetApiSecret: usersTable.binanceTestnetApiSecret,
    })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  return user;
}

// ═══════════════════════════════════════════════════════════════════════════════
// LIVE API ROUTES — unchanged behaviour
// ═══════════════════════════════════════════════════════════════════════════════

router.get("/binance", requireAuth, async (req: any, res) => {
  try {
    const user = await getUser(req.userId);
    if (!user?.binanceApiKey) { res.json({ connected: false }); return; }
    res.json({ connected: true, maskedKey: maskKey(user.binanceApiKey) });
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
    await db.update(usersTable).set({ binanceApiKey: apiKey, binanceApiSecret: apiSecret }).where(eq(usersTable.id, req.userId));
    res.json({ connected: true, maskedKey: maskKey(apiKey), usdtBalance: testResult.usdtBalance });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/binance", requireAuth, async (req: any, res) => {
  try {
    await db.update(usersTable).set({ binanceApiKey: null, binanceApiSecret: null }).where(eq(usersTable.id, req.userId));
    res.json({ connected: false });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// TESTNET MODE TOGGLE
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/settings/testnet-mode — returns current testnet mode state */
router.get("/testnet-mode", requireAuth, async (req: any, res) => {
  try {
    const user = await getUser(req.userId);
    const hasTestnetKeys = !!(user?.binanceTestnetApiKey);
    res.json({
      testnetMode: user?.testnetMode ?? false,
      hasTestnetKeys,
      maskedTestnetKey: hasTestnetKeys ? maskKey(user!.binanceTestnetApiKey!) : undefined,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/settings/testnet-mode — toggle testnet mode on/off */
router.post("/testnet-mode", requireAuth, async (req: any, res) => {
  const schema = z.object({ enabled: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "enabled (boolean) is required" }); return; }

  try {
    await db.update(usersTable).set({ testnetMode: parsed.data.enabled }).where(eq(usersTable.id, req.userId));
    const user = await getUser(req.userId);
    res.json({
      testnetMode: user?.testnetMode ?? false,
      hasTestnetKeys: !!(user?.binanceTestnetApiKey),
      maskedTestnetKey: user?.binanceTestnetApiKey ? maskKey(user.binanceTestnetApiKey) : undefined,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// TESTNET API KEY ROUTES — completely separate from live keys
// ═══════════════════════════════════════════════════════════════════════════════

/** GET /api/settings/binance/testnet — testnet connection status */
router.get("/binance/testnet", requireAuth, async (req: any, res) => {
  try {
    const user = await getUser(req.userId);
    if (!user?.binanceTestnetApiKey) {
      res.json({ connected: false, testnetMode: user?.testnetMode ?? false });
      return;
    }
    res.json({
      connected: true,
      maskedKey: maskKey(user.binanceTestnetApiKey),
      testnetMode: user?.testnetMode ?? false,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /api/settings/binance/testnet — save and verify testnet keys */
router.post("/binance/testnet", requireAuth, async (req: any, res) => {
  const parsed = BinanceKeysSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid keys" });
    return;
  }
  const { apiKey, apiSecret } = parsed.data;
  try {
    const testResult = await testTestnetConnection(apiKey, apiSecret);
    if (!testResult.ok) {
      res.status(400).json({ error: testResult.error ?? "Could not connect to Binance Testnet" });
      return;
    }
    await db
      .update(usersTable)
      .set({ binanceTestnetApiKey: apiKey, binanceTestnetApiSecret: apiSecret })
      .where(eq(usersTable.id, req.userId));

    res.json({
      connected: true,
      maskedKey: maskKey(apiKey),
      usdtBalance: testResult.usdtBalance,
      futuresUsdtBalance: testResult.futuresUsdtBalance,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** DELETE /api/settings/binance/testnet — remove testnet keys only */
router.delete("/binance/testnet", requireAuth, async (req: any, res) => {
  try {
    await db
      .update(usersTable)
      .set({ binanceTestnetApiKey: null, binanceTestnetApiSecret: null })
      .where(eq(usersTable.id, req.userId));
    res.json({ connected: false });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
