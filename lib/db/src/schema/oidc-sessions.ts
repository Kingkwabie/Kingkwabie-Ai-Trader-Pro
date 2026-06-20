import { index, jsonb, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const oidcSessionsTable = pgTable(
  "oidc_sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_oidc_session_expire").on(table.expire)],
);
