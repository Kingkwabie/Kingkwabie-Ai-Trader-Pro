import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { placeMarketOrder, getAccountBalance } from "../lib/binance.js";
import { db } from "@workspace/db";
import { transactionsTable, botsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";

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
    const order = await placeMarketOrder(symbol, side, quoteOrderQty);

    const executedValue = parseFloat(order.cummulativeQuoteQty);
    const executedQtyNum = parseFloat(order.executedQty);
    // For SELL: profit = what we received minus what we spent buying
    // For BUY: cost recorded as negative pnl (we're spending)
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
      description: `${side} ${order.executedQty} ${symbol} @ market — Order #${order.orderId}`,
    });

    if (botId) {
      await db
        .update(botsTable)
        .set({
          trades: sql`trades + 1`,
          profitLoss: sql`profit_loss + ${pnl.toString()}`,
        })
        .where(eq(botsTable.id, botId));
    }

    req.log.info({ orderId: order.orderId, symbol, side, qty: order.executedQty }, "Order executed");
    res.json({
      success: true,
      orderId: order.orderId,
      symbol: order.symbol,
      side: order.side,
      status: order.status,
      executedQty: order.executedQty,
      executedValue: order.cummulativeQuoteQty,
      fills: order.fills,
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

    req.log.error(err, "Failed to place Binance order");
    res.status(500).json({
      error: binanceMsg ?? "Failed to execute order",
      code: err?.response?.data?.code,
    });
  }
});

router.get("/balance", requireAuth, async (req: any, res) => {
  try {
    const balance = await getAccountBalance();
    res.json({ usdtBalance: balance });
  } catch (err: any) {
    const status = err?.response?.status;
    if (status === 451) {
      res.status(503).json({ error: "Geo-restricted", code: "GEO_RESTRICTED" });
      return;
    }
    req.log.error(err, "Failed to get Binance balance");
    res.status(500).json({ error: "Failed to fetch balance" });
  }
});

export default router;
