import { z } from 'zod';
import { audit, canonical, type Actor } from './audit.ts';
import { createRecord, updateRecord, type Fail } from './inventory-admin.ts';
import { sha256 } from './security.ts';
import type { Tx } from './store.ts';

const reference = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,59}$/);
export const inventoryBatch = z.strictObject({
  importId: reference,
  rows: z.array(z.strictObject({
    ref: reference,
    kind: z.enum(['partners', 'locations', 'screens', 'placements']),
    id: reference.optional(),
    fields: z.record(z.string(), z.unknown())
  })).min(1).max(100)
});

export class InvalidInventoryBatch extends Error {
  row: string;
  detail: Fail;
  constructor(row: string, detail: Fail) {
    super('invalid_inventory_batch');
    this.row = row;
    this.detail = detail;
  }
}

/** Resolve earlier row aliases only in the explicit parent foreign key. Throwing rolls back the entire import. */
export function applyInventoryBatch(tx: Tx, actor: Actor, input: z.infer<typeof inventoryBatch>) {
  const digest = sha256(canonical(input.rows));
  const previous = tx.list('audit', entry => entry.action === 'inventory.batch_applied' && entry.target === input.importId)[0];
  if (previous) {
    if (previous.detail?.digest !== digest) throw new InvalidInventoryBatch(input.importId, {ok:false, error:'conflict'});
    return previous.detail.ids as Record<string, string>;
  }
  const ids = new Map<string,string>();
  const parentField = { partners: '', locations: 'partnerId', screens: 'locationId', placements: 'screenId' };
  for (const row of input.rows) {
    if (ids.has(row.ref)) throw new InvalidInventoryBatch(row.ref, {ok:false, error:'validation', fields:{ref:'Duplicate row reference.'}});
    const fields = {...row.fields};
    const field = parentField[row.kind];
    const value = fields[field];
    if (typeof value === 'string' && value.startsWith('@')) {
      const parent = ids.get(value.slice(1));
      if (!parent) throw new InvalidInventoryBatch(row.ref, {ok:false, error:'validation', fields:{[field]:'Unknown earlier row reference.'}});
      fields[field] = parent;
    }
    const result = row.id ? updateRecord(tx, actor, row.kind, row.id, fields) : createRecord(tx, actor, row.kind, fields);
    if (!result.ok) throw new InvalidInventoryBatch(row.ref, result);
    ids.set(row.ref, result.id);
  }
  const result = Object.fromEntries(ids);
  audit(tx, actor, 'inventory.batch_applied', input.importId, {digest, ids:result});
  return result;
}

