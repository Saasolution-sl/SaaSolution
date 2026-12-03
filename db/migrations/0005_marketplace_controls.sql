begin;
-- Late payments on superseded quotes keep their own financial exception alongside a new reservation.
drop index if exists marketplace_one_open;
create unique index marketplace_one_open on marketplace_bookings(campaign_id) where status in ('held','pending','confirmed');
create policy marketplace_bookings_scope on marketplace_bookings using (current_setting('app.org_id',true) in ('',owner_org_id));
create policy marketplace_outbox_staff on marketplace_outbox using (current_setting('app.org_id',true)='');
create policy marketplace_ledger_scope on marketplace_ledger using (current_setting('app.org_id',true) in ('',partner_id));
create trigger marketplace_ledger_append_only before update or delete on marketplace_ledger for each row execute function audit_immutable();
create function marketplace_lock_snapshot() returns trigger language plpgsql as $$
begin
  if old.approval is not null and new.approval is distinct from old.approval then
    raise exception 'Approval evidence is immutable';
  end if;
  if (new.lines,new.media,new.fingerprint,new.expires_at,new.seconds,new.every_minutes,new.exclusive,new.campaign_id,new.owner_org_id,new.tenant_id)
    is distinct from (old.lines,old.media,old.fingerprint,old.expires_at,old.seconds,old.every_minutes,old.exclusive,old.campaign_id,old.owner_org_id,old.tenant_id) then
    raise exception 'Booking evidence is immutable';
  end if;
  return new;
end $$;
create trigger marketplace_booking_immutable before update on marketplace_bookings for each row execute function marketplace_lock_snapshot();
commit;

