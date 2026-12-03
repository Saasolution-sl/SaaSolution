-- Additive staging schema. Retain the tables on application rollback to reconcile late payments.
alter table placements add column if not exists marketplace_tariff jsonb;
alter table events add column if not exists booking_slot timestamptz;
alter table events add column if not exists ended_at timestamptz;
alter table events add column if not exists media_hash text;
create unique index if not exists marketplace_proof_slot on events(campaign_id,placement_id,booking_slot)
  where booking_slot is not null;
create table if not exists marketplace_bookings (
  id text primary key references quotes(id), campaign_id text not null references campaigns(id),
  tenant_id text not null, owner_org_id text not null, created_at timestamptz not null, updated_at timestamptz not null,
  status text not null check (status in ('held','pending','confirmed','expired','failed','exception','refunded','disputed')),
  expires_at timestamptz not null, seconds int not null check(seconds between 5 and 30),
  every_minutes int not null check(every_minutes in (5,10,15)), exclusive boolean not null,
  lines jsonb not null, fingerprint text not null, media jsonb not null, approval jsonb,
  session_id text unique, payment_intent text unique, paid_minor bigint, refunded_minor bigint,
  session_created_at bigint, receipt text
);
create unique index if not exists marketplace_one_open on marketplace_bookings(campaign_id)
  where status in ('held','pending','confirmed','exception','disputed');
create table if not exists marketplace_outbox (
  id text primary key, tenant_id text not null, created_at timestamptz not null, updated_at timestamptz not null,
  topic text not null, subject text not null, state text not null check(state in ('ready','sent','dead')),
  attempts int not null default 0, next_at timestamptz not null
);
create table if not exists marketplace_ledger (
  id text primary key, tenant_id text not null, created_at timestamptz not null, updated_at timestamptz not null,
  partner_id text not null references partners(id), quote_id text not null references marketplace_bookings(id),
  placement_id text not null references placements(id), currency char(3) not null, amount bigint not null,
  kind text not null check(kind in ('pending','earned','adjustment'))
);
alter table marketplace_bookings enable row level security;
alter table marketplace_ledger enable row level security;
alter table marketplace_outbox enable row level security;

