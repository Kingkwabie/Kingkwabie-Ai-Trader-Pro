import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "./auth.js";
// Live Binance — unchanged
import { placeMarketOrder, getAccountBalance } from "../lib/binance.js";
// Testnet Binance — separate module
import { placeTestnetMarketOrder, getTestnetSpotBalance } from "../lib/binance-testnet.js";
import { db } from "@workspace/db";
import { transactionsTable, botsTable, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

const OrderSchema = z.object({
  symbol: z.string().min(1),
  side: z.enum(["BUY", "SELL"]),
  quoteOrderQty: z.number().positive(),
  botId: z.number().optional(),
});

router.post("/order", requireAuth, async (req: any, res) => {
  const parsed = OrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid order parameters", details: parsed.error.message });
    return;
  }

  const { symbol, side, quoteOrderQty, botId } = parsed.data;

  try {
    // Determine whether user has testnet mode active
    const [userRow] = await db
      .select({
        testnetMode:             usersTable.testnetMode,
        binanceTestnetApiKey:    usersTable.binanceTestnetApiKey,
        binanceTestnetApiSecret: usersTable.binanceTestnetApiSecret,
      })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId))
      .limit(1);

    const useTestnet = userRow?.testnetMode === true;

    let order: {
      orderId: number; symbol: string; side: string; status: string;
      executedQty: string; cummulativeQuoteQty: string;
      fills?: Array<{ price: string; qty: string; commission: string; commissionAsset: string }>;
    };

    if (useTestnet) {
      // ── Testnet path ──────────────────────────────────────────────────────
      if (!userRow?.binanceTestnetApiKey || !userRow?.binanceTestnetApiSecret) {
        res.status(400).json({
          error: "Testnet mode is active but no Testnet API keys are saved. Add your Testnet keys in Settings.",
          code: "TESTNET_KEYS_MISSING",
        });
        return;
      }
      req.log.info({ symbol, side, env: "TESTNET" }, "Routing order to Binance Testnet");
      order = await placeTestnetMarketOrder(
        symbol, side, quoteOrderQty,
        userRow.binanceTestnetApiKey,
        userRow.binanceTestnetApiSecret
      );
    } else {
      // ── Live path — identical to original implementation ──────────────────
      req.log.info({ symbol, side, env: "LIVE" }, "Routing order to Binance Live");
      order = await placeMarketOrder(symbol, side, quoteOrderQty);
    }

    const executedValue  = parseFloat(order.cummulativeQuoteQty);
    const executedQtyNum = parseFloat(order.executedQty);
    const pnl = side === "SELL" ? executedValue - quoteOrderQty : -quoteOrderQty;

    await db.insert(transactionsTable).values({
      userId: req.userId,
      type: "trade",
      amount: executedValue.toString(),
      coin: symbol,
      side,
      pnl: pnl.toString(),
      executedQty: executedQtyNum.toString(),
      status: "completed",
      description: `[${useTestnet ? "TESTNET" : "LIVE"}] ${side} ${order.executedQty} ${symbol} @ market — Order #${order.orderId}`,
    });

    if (botId) {
      await db
        .update(botsTable)
        .set({ trades: sql`trades + 1`, profitLoss: sql`profit_loss + ${pnl.toString()}` })
        .where(eq(botsTable.id, botId));
    }

    req.log.info({ orderId: order.orderId, symbol, side, env: useTestnet ? "TESTNET" : "LIVE" }, "Order executed");
    res.json({
      success: true,
      orderId: order.orderId,
      symbol: order.symbol,
      side: order.side,
      status: order.status,
      executedQty: order.executedQty,
      executedValue: order.cummulativeQuoteQty,
      fills: order.fills,
      environment: useTestnet ? "testnet" : "live",
    });
  } catch (err: any) {
    const status = err?.response?.status;
    const binanceMsg = err?.response?.data?.msg;

    if (status === 451) {
      res.status(503).json({
        error: "Binance API is geo-restricted in this region. Deploy the app to a supported server to execute real trades.",
        code: "GEO_RESTRICTED",
      });
      return;
    }

    req.log.error(err, "Failed to place order");
    res.status(500).json({ error: binanceMsg ?? "Failed to execute order", code: err?.response?.data?.code });
  }
});

router.get("/balance", requireAuth, async (req: any, res) => {
  try {
    // Check testnet mode
    const [userRow] = await db
      .select({
        testnetMode:             usersTable.testnetMode,
        binanceTestnetApiKey:    usersTable.binanceTestnetApiKey,
        binanceTestnetApiSecret: usersTable.binanceTestnetApiSecret,
      })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId))
      .limit(1);

    if (userRow?.testnetMode && userRow.binanceTestnetApiKey && userRow.binanceTestnetApiSecret) {
      const balance = await getTestnetSpotBalance(
        userRow.binanceTestnetApiKey,
        userRow.binanceTestnetApiSecret
      );
      res.json({ usdtBalance: balance, environment: "testnet" });
    } else {
      // Live path — unchanged
      const balance = await getAccountBalance();
      res.json({ usdtBalance: balance, environment: "live" });
    }
  } catch (err: any) {
    const status = err?.response?.status;
    if (status === 451) { res.status(503).json({ error: "Geo-restricted", code: "GEO_RESTRICTED" }); return; }
    req.log.error(err, "Failed to get balance");
    res.status(500).json({ error: "Failed to fetch balance" });
  }
});

export default router;
