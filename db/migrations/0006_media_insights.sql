begin;
create table if not exists marketplace_observations(
  id text primary key,tenant_id text not null,placement_id text not null references placements(id),
  measurement jsonb not null,created_at timestamptz not null,updated_at timestamptz not null,demo boolean not null default false
);
create index if not exists marketplace_observation_placement on marketplace_observations(placement_id,created_at);
alter table marketplace_observations enable row level security;
create policy marketplace_insights_staff on marketplace_observations using(current_setting('app.org_id',true)='');
commit;

