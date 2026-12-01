import { NETWORK_TENANT, type Role } from './types.ts';
import type { AuditEntry } from './records.ts';
import { newId, sha256 } from './security.ts';
import { nowIso, type Tx } from './store.ts';

/** Deterministic JSON (sorted keys, undefined dropped) so hashes survive storage that reorders keys (PostgreSQL jsonb). */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v === undefined ? null : v)).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export type Actor = { id: string; role: Role | 'public' | 'system' | 'device' };

/**
 * Append-only, hash-chained audit log: each entry commits to the previous one, so deletion or edits are detectable
 * with verifyAuditChain(). Details must never contain secrets or free-text personal data.
 */
export function audit(tx: Tx, actor: Actor, action: string, target?: string, detail?: Record<string, unknown>): AuditEntry {
  const entries = tx.list('audit');
  const last = entries.reduce<AuditEntry | undefined>((a, e) => (!a || e.seq > a.seq ? e : a), undefined);
  const seq = (last?.seq ?? 0) + 1;
  const at = nowIso();
  const prevHash = last?.hash ?? 'GENESIS';
  const body = canonical({ seq, at, actor: actor.id, role: actor.role, action, target, detail, prevHash });
  return tx.put('audit', {
    id: newId('aud'), tenantId: NETWORK_TENANT, createdAt: at, updatedAt: at,
    seq, at, actor: actor.id, role: actor.role, action, target, detail, prevHash, hash: sha256(body),
  });
}

export function verifyAuditChain(entries: AuditEntry[]): { ok: boolean; brokenAt?: number } {
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  let prev = 'GENESIS';
  for (const e of sorted) {
    const body = canonical({ seq: e.seq, at: e.at, actor: e.actor, role: e.role, action: e.action, target: e.target, detail: e.detail, prevHash: e.prevHash });
    if (e.prevHash !== prev || e.hash !== sha256(body)) return { ok: false, brokenAt: e.seq };
    prev = e.hash;
  }
  return { ok: true };
}
