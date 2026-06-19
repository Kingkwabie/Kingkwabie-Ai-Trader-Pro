import { Router } from "express";
import { db } from "@workspace/db";
import { withdrawalsTable, usersTable, transactionsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "./auth.js";

const router = Router();

const WithdrawalSchema = z.object({
  amount: z.number().positive().min(10),
  coin: z.string().min(1),
  network: z.string().min(1),
  walletAddress: z.string().min(10),
});

router.get("/", requireAuth, async (req: any, res) => {
  try {
    const withdrawals = await db
      .select()
      .from(withdrawalsTable)
      .where(eq(withdrawalsTable.userId, req.userId))
      .orderBy(withdrawalsTable.createdAt);
    res.json(withdrawals.map((w) => ({ ...w, amount: parseFloat(w.amount) })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", requireAuth, async (req: any, res) => {
  const parsed = WithdrawalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { amount, coin, network, walletAddress } = parsed.data;
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
    if (!user || parseFloat(user.balance) < amount) {
      res.status(400).json({ error: "Insufficient balance" });
      return;
    }

    await db
      .update(usersTable)
      .set({ balance: sql`balance - ${amount}` })
      .where(eq(usersTable.id, req.userId));

    const [withdrawal] = await db
      .insert(withdrawalsTable)
      .values({ userId: req.userId, amount: amount.toString(), coin, network, walletAddress, status: "pending" })
      .returning();

    await db.insert(transactionsTable).values({
      userId: req.userId,
      type: "withdrawal",
      amount: amount.toString(),
      coin,
      status: "pending",
      description: `Withdrawal ${amount} USD via ${coin} (${network}) to ${walletAddress.slice(0, 8)}...`,
    });

    res.status(201).json({ ...withdrawal, amount });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
