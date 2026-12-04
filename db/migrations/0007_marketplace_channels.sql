alter table channel_config add column if not exists definition jsonb;
create unique index if not exists marketplace_channel_key on channel_config(tenant_id,channel_key);

