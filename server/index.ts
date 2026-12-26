import { definePlugin, ErxesError, type MemberContext } from '@erxes/hosted/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import * as schema from './schema';

interface Customer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  primaryEmail: string | null;
}

const app = new Hono<{ Bindings: MemberContext<typeof schema> }>();

/** A preview runs outside any workspace, so it has nobody to show. */
const customersOf = async ({ erxes }: MemberContext<typeof schema>, query: { ids?: string; search?: string | undefined; limit: number }) => {
  try {
    return (await erxes.get<{ data: Customer[] }>('/customers', query)).data;
  } catch (error) {
    if (error instanceof ErxesError && error.code === 'PREVIEW') return [];

    throw error;
  }
};

const nameOf = (customer: Customer) =>
  [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.primaryEmail || customer.id;

app.get('/customers', async (c) => {
  const search = c.req.query('search')?.trim();
  const customers = await customersOf(c.env, { limit: 20, search: search || undefined });

  return c.json(customers.map((customer) => ({ id: customer.id, name: nameOf(customer) })));
});

const BranchId = z.string().min(1).max(64);
/** `?branches=a,b`: the branch picked in erxes's top bar and those under it. A view, not a permission. */
const Branches = z.string().transform((ids) => ids.split(',')).pipe(z.array(BranchId).max(500)).optional();

app.get('/notes', async (c) => {
  const branches = Branches.safeParse(c.req.query('branches'));

  if (!branches.success) return c.json({ code: 'NOT_VALID' }, 400);

  const rows = await c.env.db.query.notes.findMany({
    ...(branches.data && { where: inArray(schema.notes.branchId, branches.data) }),
    orderBy: desc(schema.notes.id),
    limit: 100,
  });
  const ids = [...new Set(rows.map((row) => row.customerId))];
  const customers = ids.length ? await customersOf(c.env, { ids: ids.join(','), limit: 100 }) : [];
  const names = new Map(customers.map((customer) => [customer.id, nameOf(customer)]));

  return c.json(rows.map((row) => ({ ...row, customer: names.get(row.customerId) ?? null })));
});

const NewNote = z.object({ customerId: z.string().min(1).max(64), text: z.string().trim().min(1).max(2000), branchId: BranchId.optional() });

app.post('/notes', async (c) => {
  const { member, db } = c.env;
  const input = NewNote.safeParse(await c.req.json());

  if (!member.canChange) return c.json({ code: 'READ_ONLY' }, 403);
  if (!input.success) return c.json({ code: 'NOT_VALID' }, 400);

  const [note] = await db.insert(schema.notes).values({ ...input.data, memberId: member.id, createdAt: new Date() }).returning();

  return c.json(note, 201);
});

app.delete('/notes/:id', async (c) => {
  if (!c.env.member.canChange) return c.json({ code: 'READ_ONLY' }, 403);

  await c.env.db.delete(schema.notes).where(eq(schema.notes.id, Number(c.req.param('id'))));

  return c.json({ ok: true });
});

export default definePlugin({ schema, fetch: (request, context) => app.fetch(request, context) });
