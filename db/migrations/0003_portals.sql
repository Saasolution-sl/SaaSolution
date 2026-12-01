-- Portals: advertiser pause and partner placement hold.
alter table campaigns add column if not exists paused_by_advertiser boolean;
alter table placements add column if not exists partner_hold boolean not null default false;
-- Rollback: alter table campaigns drop column paused_by_advertiser; alter table placements drop column partner_hold;
