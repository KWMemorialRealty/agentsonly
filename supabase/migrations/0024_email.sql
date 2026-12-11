-- Email system: outbox filled by triggers/digests, sent by the email-send edge function.
alter table public.email_preferences add column if not exists unsub_token uuid not null default gen_random_uuid();
create unique index if not exists email_prefs_token_idx on public.email_preferences(unsub_token);

create table if not exists public.email_outbox (
  id bigserial primary key,
  kind text not null,
  to_contact_id uuid,
  to_email text not null,
  subject text not null,
  data jsonb not null default '{}',
  status text not null default 'pending',  -- pending | sent | failed | skipped
  attempts int not null default 0,
  error text,
  resend_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists email_outbox_pending_idx on public.email_outbox(status, id) where status = 'pending';
alter table public.email_outbox enable row level security;
grant all on public.email_outbox to service_role;
grant usage, select on sequence public.email_outbox_id_seq to service_role;
grant all on public.email_log to service_role;
grant usage, select on sequence public.email_log_id_seq to service_role;

-- Queue one email to one person, unless they unsubscribed or have no real address.
create or replace function public.email_enqueue(p_kind text, p_contact uuid, p_subject text, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.contacts; st text;
begin
  select * into c from public.contacts where id = p_contact;
  if not found or c.email is null or c.email ~* '\.invalid$' then return; end if;
  select status into st from public.email_preferences where contact_id = p_contact;
  if st is distinct from 'subscribed' then return; end if;
  insert into public.email_outbox(kind, to_contact_id, to_email, subject, data) values (p_kind, c.id, c.email, p_subject, coalesce(p_data,'{}'));
end $$;
revoke all on function public.email_enqueue(text,uuid,text,jsonb) from public, anon, authenticated;

-- Open house triggers
create or replace function public.trg_oh_request_new() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.oh_slots; l public.oh_listings; d jsonb; a uuid;
begin
  select * into s from public.oh_slots where id = new.slot_id;
  select * into l from public.oh_listings where id = s.listing_id;
  d := jsonb_build_object('address', l.address, 'city', l.city, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'requester', new.first_name || ' ' || new.last_name, 'message', new.message);
  perform public.email_enqueue('oh_request_received', new.contact_id, 'We got your open house request', d);
  perform public.email_enqueue('oh_request_owner', l.contact_id, 'New request to host your open house', d);
  for a in select contact_id from public.oh_listing_approvers where listing_id = l.id and contact_id <> l.contact_id loop
    perform public.email_enqueue('oh_request_owner', a, 'New request to host an open house', d);
  end loop;
  return new;
end $$;
create or replace trigger oh_requests_email_new after insert on public.oh_requests for each row execute function public.trg_oh_request_new();

create or replace function public.trg_oh_request_status() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.oh_slots; l public.oh_listings; d jsonb;
begin
  if new.status is not distinct from old.status then return new; end if;
  select * into s from public.oh_slots where id = new.slot_id;
  select * into l from public.oh_listings where id = s.listing_id;
  d := jsonb_build_object('address', l.address, 'city', l.city, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'requester', new.first_name || ' ' || new.last_name);
  if new.status = 'approved' then
    perform public.email_enqueue('oh_approved', new.contact_id, 'You are hosting an open house', d);
    perform public.email_enqueue('oh_covered', l.contact_id, 'Your open house is covered', d);
  elsif new.status = 'declined' then
    perform public.email_enqueue('oh_declined', new.contact_id, 'Open house request update', d);
  elsif new.status = 'withdrawn' and old.status = 'approved' then
    perform public.email_enqueue('oh_released', l.contact_id, 'A host released your open house slot', d);
  end if;
  return new;
end $$;
create or replace trigger oh_requests_email_status after update of status on public.oh_requests for each row execute function public.trg_oh_request_status();

create or replace function public.trg_oh_slot_moved() returns trigger language plpgsql security definer set search_path = '' as $$
declare l public.oh_listings; d jsonb; r record;
begin
  if new.starts_at is not distinct from old.starts_at and new.ends_at is not distinct from old.ends_at then return new; end if;
  select * into l from public.oh_listings where id = new.listing_id;
  d := jsonb_build_object('address', l.address, 'city', l.city, 'starts_at', new.starts_at, 'ends_at', new.ends_at, 'old_starts_at', old.starts_at);
  for r in select distinct contact_id from public.oh_requests where slot_id = new.id and status in ('pending','approved') loop
    perform public.email_enqueue('oh_updated', r.contact_id, 'An open house time changed', d);
  end loop;
  return new;
end $$;
create or replace trigger oh_slots_email_moved after update on public.oh_slots for each row execute function public.trg_oh_slot_moved();

-- New card authorization: tell Accounting (names/amounts never in the email)
create or replace function public.trg_card_new() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.contacts where staff_group = 'Accounting' loop
    perform public.email_enqueue('card_alert', r.id, 'New card authorization form submitted', jsonb_build_object('submitted_at', new.submitted_at));
  end loop;
  return new;
end $$;
create or replace trigger card_auth_email_new after insert on public.card_authorizations for each row execute function public.trg_card_new();

-- Who gets broadcast email: active agents and program staff, subscribed, real address.
create or replace view public.email_audience as
select c.id as contact_id from public.contacts c
join public.email_preferences p on p.contact_id = c.id and p.status = 'subscribed'
where (c.label = 'active_agent' or c.staff_group is not null) and c.email is not null and c.email !~* '\.invalid$';
revoke all on public.email_audience from public, anon, authenticated;
grant select on public.email_audience to service_role;

-- 8:30 AM combined open house exchange + off-market digest
create or replace function public.email_queue_digest(p_force boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Chicago')::date; d jsonb; nl jsonb; sl jsonb; om jsonb; n int;
begin
  if not p_force and exists (select 1 from public.email_log where kind='daily_digest' and send_day = today) then return 'already sent'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('address',address,'city',city,'price',asking_price,'rental',is_rental) order by created_at desc),'[]') into nl
    from public.oh_listings where status='active' and created_at > now() - interval '24 hours';
  select coalesce(jsonb_agg(x order by (x->>'starts_at')),'[]') into sl from (
    select jsonb_build_object('address',l.address,'city',l.city,'starts_at',s.starts_at,'ends_at',s.ends_at) x
    from public.oh_slots s join public.oh_listings l on l.id=s.listing_id
    where s.status='open' and l.status='active' and s.starts_at > now() and s.starts_at < now() + interval '14 days' limit 20) q;
  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'neighborhood',neighborhood,'zip',zip,'price_low',price_low,'price_high',price_high,'old_price',old_price,'new_price',new_price,'beds',beds,'baths',baths,'note',note,'link',link,'event_name',event_name,'event_date',event_date,'buyer_type',buyer_type,'neighborhoods',neighborhoods,'property_type',property_type) order by created_at desc),'[]') into om
    from public.om_posts where status='active' and created_at > now() - interval '24 hours';
  d := jsonb_build_object('new_listings',nl,'open_slots',sl,'off_market',om);
  if jsonb_array_length(nl)=0 and jsonb_array_length(om)=0 and jsonb_array_length(sl)=0 then
    insert into public.email_log(kind,send_day,audience_count,status,detail) values ('daily_digest',today,0,'skipped','nothing new');
    return 'nothing new';
  end if;
  insert into public.email_outbox(kind,to_contact_id,to_email,subject,data)
    select 'daily_digest', c.id, c.email, 'Open House Exchange & Exclusives: today''s update', d
    from public.email_audience a join public.contacts c on c.id=a.contact_id;
  get diagnostics n = row_count;
  insert into public.email_log(kind,send_day,audience_count,status) values ('daily_digest',today,n,'queued');
  return 'queued ' || n;
end $$;
revoke all on function public.email_queue_digest(boolean) from public, anon, authenticated;

-- 7:45 AM myKW Education Update: today and the week ahead
create or replace function public.email_queue_education(p_force boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'America/Chicago')::date; d jsonb; items jsonb; n int;
begin
  if not p_force and exists (select 1 from public.email_log where kind='education_update' and send_day = today) then return 'already sent'; end if;
  select coalesce(jsonb_agg(x order by (x->>'starts_at')),'[]') into items from (
    select jsonb_build_object('title',title,'starts_at',starts_at,'ends_at',ends_at,'location',location,'url',url,'today',((starts_at at time zone 'America/Chicago')::date = today)) x
    from public.calendar_events
    where starts_at >= (today::timestamp at time zone 'America/Chicago') and starts_at < ((today+7)::timestamp at time zone 'America/Chicago')
      and title !~* '^private event' limit 40) q;
  if jsonb_array_length(items)=0 then
    insert into public.email_log(kind,send_day,audience_count,status,detail) values ('education_update',today,0,'skipped','no events');
    return 'no events';
  end if;
  d := jsonb_build_object('items', items);
  insert into public.email_outbox(kind,to_contact_id,to_email,subject,data)
    select 'education_update', c.id, c.email, 'myKW Education Update', d
    from public.email_audience a join public.contacts c on c.id=a.contact_id;
  get diagnostics n = row_count;
  insert into public.email_log(kind,send_day,audience_count,status) values ('education_update',today,n,'queued');
  return 'queued ' || n;
end $$;
revoke all on function public.email_queue_education(boolean) from public, anon, authenticated;

-- Scheduler: runs every 5 minutes, decides by Central time.
create or replace function public.email_tick() returns void language plpgsql security definer set search_path = '' as $$
declare t time := (now() at time zone 'America/Chicago')::time;
begin
  if t >= '07:45' and t < '12:00' then perform public.email_queue_education(false); end if;
  if t >= '08:30' and t < '12:00' then perform public.email_queue_digest(false); end if;
end $$;
revoke all on function public.email_tick() from public, anon, authenticated;
