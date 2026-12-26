import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const notes = sqliteTable('notes', {
  id: integer().primaryKey({ autoIncrement: true }),
  /** The contact in erxes. */
  customerId: text('customer_id').notNull(),
  /** The branch in erxes it was written for. */
  branchId: text('branch_id'),
  text: text().notNull(),
  memberId: text('member_id').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});
