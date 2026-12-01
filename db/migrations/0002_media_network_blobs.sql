-- Private binary storage for uploaded creatives and partner documents when the PostgreSQL adapter is used
-- (so the application needs no persistent local disk). Never served directly: media is only delivered through
-- signed, expiring URLs after the malware scan and moderation gates.
create table if not exists blobs (
  key text primary key,
  data bytea not null,
  created_at timestamptz not null default now()
);
