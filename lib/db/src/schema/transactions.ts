import { pgTable, serial, integer, text, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // deposit | withdrawal | trade
  amount: numeric("amount", { precision: 18, scale: 8 }).notNull(),
  coin: text("coin"),
  side: text("side"), // BUY | SELL (for trades)
  pnl: numeric("pnl", { precision: 18, scale: 8 }), // profit/loss for this trade
  executedQty: numeric("executed_qty", { precision: 18, scale: 8 }), // asset qty received/sold
  status: text("status").notNull().default("completed"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;
