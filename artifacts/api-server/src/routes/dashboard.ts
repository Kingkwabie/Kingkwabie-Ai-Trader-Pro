import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, depositsTable, withdrawalsTable, botsTable, transactionsTable } from "@workspace/db";
import { eq, sum, count } from "drizzle-orm";
import { requireAuth } from "./auth.js";

const router = Router();

router.get("/summary", requireAuth, async (req: any, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
    if (!user) {
      res.status(401).json({ error: "User not found" });
      return;
    }

    const [depositSum] = await db
      .select({ total: sum(depositsTable.amount) })
      .from(depositsTable)
      .where(eq(depositsTable.userId, req.userId));

    const [withdrawalSum] = await db
      .select({ total: sum(withdrawalsTable.amount) })
      .from(withdrawalsTable)
      .where(eq(withdrawalsTable.userId, req.userId));

    const [activeBotsCount] = await db
      .select({ count: count() })
      .from(botsTable)
      .where(eq(botsTable.userId, req.userId));

    const [tradeCount] = await db
      .select({ count: count() })
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, req.userId));

    const balance = parseFloat(user.balance);
    const totalDeposited = parseFloat(depositSum?.total ?? "0");
    const totalWithdrawn = parseFloat(withdrawalSum?.total ?? "0");
    const totalPnl = balance - totalDeposited + totalWithdrawn;

    res.json({
      balance,
      totalDeposited,
      totalWithdrawn,
      totalPnl,
      activeBots: activeBotsCount?.count ?? 0,
      totalTrades: tradeCount?.count ?? 0,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
