-- Package membership and pricing are versioned in the audit log and copied onto locked booking lines.
create table if not exists marketplace_packages (
  id text primary key, tenant_id text not null, created_at timestamptz not null, updated_at timestamptz not null,
  definition jsonb not null
);
alter table marketplace_packages enable row level security;
create policy marketplace_packages_staff on marketplace_packages using (current_setting('app.org_id',true)='');

