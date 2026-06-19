import { Router } from "express";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "./auth.js";

const router = Router();

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const txns = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, req.userId))
      .orderBy(transactionsTable.createdAt);
    res.json(txns.map((t) => ({ ...t, amount: parseFloat(t.amount) })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
