import { sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";

// Even user-generated record keys are unique only inside a single account.
export const records = sqliteTable(
  "records",
  {
    principal: text("principal").notNull(),
    id: text("id").notNull(),
    version: text("version").notNull(),
    body: text("body").notNull(),
  },
  (t) => [primaryKey({ columns: [t.principal, t.id] })],
);
