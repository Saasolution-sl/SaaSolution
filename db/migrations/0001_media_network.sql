-- SaaSolution Media Network — relational schema for a PostgreSQL storage adapter.
-- The application currently ships a JSON-file adapter (lib/media-network/store.ts) behind the same
-- transaction interface. This migration is the production target; it mirrors lib/media-network/records.ts.
-- It has NOT been applied to any database by this change. Review, then apply with your migration tool.
--
-- Conventions: timestamps are timestamptz (UTC); money is integer minor units; every row carries tenant_id
-- (always 'saasolution' for network-owned data) and organisation-owned rows carry owner_org_id so row-level
-- security can confine advertisers/partners to their own records.

begin;

create table if not exists channel_config (
  id text primary key, tenant_id text not null, channel_key text not null unique,
  status text not null check (status in ('available','pilot','coming_soon','temporarily_unavailable','planned','disabled')),
  note text, changed_by text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- Network → Country → City → Partner → Location → Screen/website → Placement
create table if not exists partners (
  id text primary key, tenant_id text not null, name text not null, industry text not null, country text not null,
  cities text[] not null default '{}', status text not null check (status in ('applicant','onboarding','active','paused','offboarded')),
  application_id text, contract_ref text, demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists locations (
  id text primary key, tenant_id text not null, partner_id text not null references partners(id),
  name text not null, country text not null, city text not null,
  status text not null, owner_permission boolean not null default false,
  regulatory_permission text not null default 'pending' check (regulatory_permission in ('not_required','pending','granted')),
  permit_ref text, time_zone text not null default 'Europe/Madrid', demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists locations_city_idx on locations (country, city);
create table if not exists screens (
  id text primary key, tenant_id text not null, location_id text not null references locations(id),
  kind text not null check (kind in ('screen','website')), name text not null,
  adapter text not null check (adapter in ('website-tag','android-tv-player','browser-signage-player','led-controller','manual-ops')),
  status text not null, width int, height int, domain text,
  device_token_hash text unique,           -- sha256 of the device token; the token itself is never stored
  last_seen_at timestamptz, demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists placements (
  id text primary key, tenant_id text not null, screen_id text not null references screens(id), location_id text not null references locations(id),
  channel_key text not null, name text not null, status text not null, spec jsonb,
  max_concurrent_campaigns int not null default 1 check (max_concurrent_campaigns > 0),
  loop_seconds int not null default 60, hours jsonb not null default '[]', time_zone text not null,
  allowed_categories text[] not null default '{}', restricted_categories text[] not null default '{}',
  measurement jsonb not null default '{"proofOfPlay":false,"impressions":false,"clicks":false}',
  estimated_weekly_audience int,           -- an ESTIMATE; never reported as measured
  demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- Pricing is data. No price or revenue percentage is hardcoded anywhere.
create table if not exists rate_cards (
  id text primary key, tenant_id text not null, placement_id text references placements(id), channel_key text,
  model text not null, currency char(3) not null, amount_cents bigint not null check (amount_cents >= 0),
  partner_share_pct numeric(5,2) check (partner_share_pct between 0 and 100), label text, demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (placement_id is not null or channel_key is not null)
);

create table if not exists campaigns (
  id text primary key, tenant_id text not null, owner_org_id text not null,
  status text not null, kind text check (kind in ('booking_request','quotation_request')),
  draft_token_hash text not null, resume_email text not null, email_verified boolean not null default false,
  data jsonb not null default '{}', creative_ids text[] not null default '{}', placement_ids text[] not null default '{}',
  start_utc timestamptz, end_utc timestamptz, priority int not null default 5,
  quote_id text, quote_accepted boolean not null default false, payment_verified boolean not null default false,
  review_notes text, submitted_at timestamptz, suspended_reason text, lifecycle_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (end_utc is null or start_utc is null or end_utc > start_utc)
);
create index if not exists campaigns_status_idx on campaigns (status);
create index if not exists campaigns_window_idx on campaigns (start_utc, end_utc);
create index if not exists campaigns_owner_idx on campaigns (owner_org_id);
create table if not exists creatives (
  id text primary key, tenant_id text not null, campaign_id text not null, owner_org_id text not null,
  filename text not null, mime text not null, bytes bigint not null, sha256 text not null, storage_key text not null unique,
  width int, height int, duration_sec numeric,
  scan text not null check (scan in ('pending_scan','clean','infected','scan_failed')),
  review text not null check (review in ('pending','approved','rejected')),
  issues text[] not null default '{}', review_notes text, scan_attempts int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists quotes (
  id text primary key, tenant_id text not null, campaign_id text not null references campaigns(id), owner_org_id text not null,
  status text not null check (status in ('draft','sent','accepted','declined','expired')), currency char(3) not null,
  lines jsonb not null, total_cents bigint not null, valid_until timestamptz, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists invoices (
  id text primary key, tenant_id text not null, quote_id text not null references quotes(id), campaign_id text not null references campaigns(id),
  owner_org_id text not null, status text not null check (status in ('draft','issued','paid','void')),
  total_cents bigint not null, currency char(3) not null, payment_verified_by text, payment_verified_at timestamptz, reference text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table if not exists applications (
  id text primary key, tenant_id text not null, industry text not null, email_verified boolean not null default false,
  contact_email text not null, status text not null check (status in ('pending_verification','submitted','in_review','approved','rejected')),
  data jsonb not null, file_ids text[] not null default '{}', demo_booked_at timestamptz, resume_token_hash text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists interests (
  id text primary key, tenant_id text not null, channel_key text not null, email text not null, name text, company text,
  consent boolean not null check (consent), locale text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (channel_key, email)
);
create table if not exists verifications (
  id text primary key, tenant_id text not null, subject_kind text not null, subject_id text not null, email text not null,
  code_hash text not null, expires_at timestamptz not null, attempts int not null default 0, consumed boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- CRM & outreach
create table if not exists leads (
  id text primary key, tenant_id text not null, segment text not null, organisation text not null, contact_name text, email text, phone text, city text,
  source text not null, owner text, status text not null, language text not null check (language in ('en','es')),
  contact_permission text not null check (contact_permission in ('none','opt_in','existing_customer','inbound_request')),
  channel_preference text not null, follow_up_at timestamptz, notes jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists suppression (
  id text primary key, tenant_id text not null, email_hash text not null unique,   -- sha256(lower(trim(email)))
  reason text not null check (reason in ('unsubscribed','complaint','bounce','erasure','manual')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists outreach (
  id text primary key, tenant_id text not null, lead_id text not null references leads(id), template_key text not null, language text not null,
  subject text not null, body text not null, status text not null check (status in ('draft','approved','sent','blocked')),
  blocked_reason text, approved_by text, sent_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- Measurement: three tiers, deliberately distinct values of `kind`; they are never summed or converted.
create table if not exists events (
  id text primary key, tenant_id text not null, kind text not null check (kind in ('verified_playback','measured_impression','click')),
  placement_id text not null, campaign_id text not null, creative_id text, device_id text, at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists events_campaign_idx on events (campaign_id, at);
create index if not exists events_placement_idx on events (placement_id, at);
create table if not exists revocations (
  id text primary key, tenant_id text not null, campaign_id text not null, reason text not null, at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists data_requests (
  id text primary key, tenant_id text not null, kind text not null check (kind in ('access','erasure','rectification')),
  email text not null, status text not null, due_by timestamptz not null, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- Append-only, hash-chained audit log.
create table if not exists audit (
  id text primary key, tenant_id text not null, seq bigint not null unique, at timestamptz not null, actor text not null, role text not null,
  action text not null, target text, detail jsonb, prev_hash text not null, hash text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create or replace function audit_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit rows are append-only'; end $$;
drop trigger if exists audit_no_update on audit;
create trigger audit_no_update before update or delete on audit for each row execute function audit_immutable();

-- Row-level security: organisation roles may only read their own rows. The application connects as a role that
-- sets `app.org_id` per request (empty for SaaSolution staff, who are authorised in application code).
alter table campaigns enable row level security;
alter table creatives enable row level security;
alter table quotes enable row level security;
alter table invoices enable row level security;
create policy org_isolation_campaigns on campaigns using (current_setting('app.org_id', true) in ('', owner_org_id));
create policy org_isolation_creatives on creatives using (current_setting('app.org_id', true) in ('', owner_org_id));
create policy org_isolation_quotes on quotes using (current_setting('app.org_id', true) in ('', owner_org_id));
create policy org_isolation_invoices on invoices using (current_setting('app.org_id', true) in ('', owner_org_id));

commit;

-- Rollback (destructive; take a backup first): drop the tables above in reverse dependency order.
