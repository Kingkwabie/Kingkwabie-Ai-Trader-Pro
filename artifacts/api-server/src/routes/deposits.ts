import { Router } from "express";
import { db } from "@workspace/db";
import { depositsTable, usersTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "./auth.js";
import { sql } from "drizzle-orm";
import { getDepositAddress } from "../lib/binance.js";

const router = Router();

const DepositSchema = z.object({
  amount: z.number().positive().min(50),
  coin: z.string().min(1),
  network: z.string().min(1),
});

// Fallback wallet addresses when Binance API is geo-restricted
// Replace these with your real platform wallet addresses
const FALLBACK_ADDRESSES: Record<string, Record<string, string>> = {
  USDT: {
    TRC20: process.env["WALLET_USDT_TRC20"] ?? "TLDsAzjkNnGvQ5XkyDWJPFVGpNBB1Kc9fB",
    ERC20: process.env["WALLET_USDT_ERC20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
    BEP20: process.env["WALLET_USDT_BEP20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
  },
  USDC: {
    ERC20: process.env["WALLET_USDC_ERC20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
    BEP20: process.env["WALLET_USDC_BEP20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
  },
  BTC: {
    BTC: process.env["WALLET_BTC"] ?? "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
  },
  ETH: {
    ERC20: process.env["WALLET_ETH_ERC20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
    BEP20: process.env["WALLET_ETH_BEP20"] ?? "0x742d35Cc6634C0532925a3b8D4C9C5F2b5e4E2b",
  },
};

router.get("/address", requireAuth, async (req: any, res) => {
  const coin = (req.query.coin as string)?.toUpperCase() ?? "USDT";
  const network = (req.query.network as string)?.toUpperCase() ?? "TRC20";

  try {
    const result = await getDepositAddress(coin, network);
    res.json(result);
  } catch (err: any) {
    const status = err?.response?.status;

    // Geo-restricted or API unavailable — fall back to configured wallet address
    if (status === 451 || status === 403 || !status) {
      const fallback = FALLBACK_ADDRESSES[coin]?.[network];
      if (fallback) {
        res.json({ address: fallback, coin, network, qrData: fallback, fallback: true });
        return;
      }
    }

    req.log.error(err, "Failed to get deposit address");
    res.status(500).json({ error: "Unable to get deposit address" });
  }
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

    // Credit balance and mark complete (in production: wait for on-chain confirmation)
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
