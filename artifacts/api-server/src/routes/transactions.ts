import { Router } from "express";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "./auth.js";

const router = Router();

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const txns = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, req.userId))
      .orderBy(desc(transactionsTable.createdAt));
    res.json(txns.map((t) => ({
      ...t,
      amount: parseFloat(t.amount),
      pnl: t.pnl !== null ? parseFloat(t.pnl) : null,
      executedQty: t.executedQty !== null ? parseFloat(t.executedQty) : null,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/trades", requireAuth, async (req: any, res) => {
  try {
    const trades = await db
      .select()
      .from(transactionsTable)
      .where(and(
        eq(transactionsTable.userId, req.userId),
        eq(transactionsTable.type, "trade"),
      ))
      .orderBy(desc(transactionsTable.createdAt));
    res.json(trades.map((t) => ({
      ...t,
      amount: parseFloat(t.amount),
      pnl: t.pnl !== null ? parseFloat(t.pnl) : null,
      executedQty: t.executedQty !== null ? parseFloat(t.executedQty) : null,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
