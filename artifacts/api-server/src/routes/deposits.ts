import { Router } from "express";
import { db } from "@workspace/db";
import { depositsTable, usersTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { sql } from "drizzle-orm";

const router = Router();

const DepositSchema = z.object({
  amount: z.number().positive().min(50),
  coin: z.string().min(1),
  network: z.string().min(1),
});

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const deposits = await db
      .select()
      .from(depositsTable)
      .where(eq(depositsTable.userId, req.userId))
      .orderBy(depositsTable.createdAt);
    res.json(deposits.map((d) => ({
      ...d,
      amount: parseFloat(d.amount),
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", requireAuth, async (req: any, res) => {
  const parsed = DepositSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { amount, coin, network } = parsed.data;
  try {
    const [deposit] = await db
      .insert(depositsTable)
      .values({ userId: req.userId, amount: amount.toString(), coin, network, status: "pending" })
      .returning();

    // In production this would wait for on-chain confirmation
    // For now, credit immediately and mark complete
    await db
      .update(usersTable)
      .set({ balance: sql`balance + ${amount}` })
      .where(eq(usersTable.id, req.userId));

    await db.update(depositsTable).set({ status: "completed" }).where(eq(depositsTable.id, deposit.id));

    await db.insert(transactionsTable).values({
      userId: req.userId,
      type: "deposit",
      amount: amount.toString(),
      coin,
      status: "completed",
      description: `Deposit ${amount} USD via ${coin} (${network})`,
    });

    res.status(201).json({ ...deposit, amount, status: "completed" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
