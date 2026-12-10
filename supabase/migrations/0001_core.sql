-- Agents Only: core schema, roles, and row-level security.
-- Rule of the house: every table is locked down by default. Nothing is readable
-- or writable unless a policy below says so. Anonymous visitors can read only
-- published events.

set search_path = public, extensions;

create extension if not exists btree_gist with schema extensions;

-- Never hand out access to new tables/functions automatically.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- types
create type public.contact_label as enum ('active_agent', 'inactive_agent', 'guest', 'vendor');
create type public.admin_role    as enum ('super_user', 'full_admin', 'content_admin');
create type public.rsvp_status   as enum ('going', 'waitlist', 'pending_payment', 'canceled');

-- ---------------------------------------------------------------- generic helpers
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- contacts
create table public.contacts (
  id             uuid primary key default gen_random_uuid(),
  auth_user_id   uuid unique references auth.users (id) on delete set null,
  email          text not null check (email = lower(email) and position('@' in email) > 1),
  first_name     text,
  last_name      text,
  phone          text,
  label          public.contact_label not null default 'guest',
  license_number text,
  company        text,
  bio            text,
  photo_url      text,
  source         text,                 -- e.g. 'wix_import', 'manual'
  wix_contact_id text,
  claimed_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index contacts_email_key on public.contacts (email);
create index contacts_label_idx on public.contacts (label);
create trigger contacts_touch before update on public.contacts
  for each row execute function public.touch_updated_at();

create table public.email_preferences (
  contact_id      uuid primary key references public.contacts (id) on delete cascade,
  status          text not null default 'subscribed'
                    check (status in ('subscribed', 'unsubscribed', 'never_subscribed')),
  opted_in_at     timestamptz,
  unsubscribed_at timestamptz,
  updated_at      timestamptz not null default now()
);
create trigger email_preferences_touch before update on public.email_preferences
  for each row execute function public.touch_updated_at();

create function public.contacts_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.email_preferences (contact_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger contacts_after_insert after insert on public.contacts
  for each row execute function public.contacts_after_insert();

-- ---------------------------------------------------------------- admin roles
create table public.admin_roles (
  contact_id uuid primary key references public.contacts (id) on delete cascade,
  role       public.admin_role not null,
  granted_by uuid references public.contacts (id) on delete set null,
  granted_at timestamptz not null default now()
);

create table public.role_changes (
  id         bigint generated always as identity primary key,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  old_role   public.admin_role,
  new_role   public.admin_role,
  changed_by uuid references public.contacts (id) on delete set null,
  changed_at timestamptz not null default now()
);

-- At most two super users, ever.
create function public.admin_roles_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'super_user' and
     (select count(*) from public.admin_roles
       where role = 'super_user' and contact_id <> new.contact_id) >= 2 then
    raise exception 'There can be at most two super users';
  end if;
  return new;
end $$;
create trigger admin_roles_limit before insert or update on public.admin_roles
  for each row execute function public.admin_roles_limit();

-- ---------------------------------------------------------------- who is asking?
-- These run with elevated rights so policies can ask questions about the
-- signed-in person without exposing the underlying tables.
create function public.current_contact_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.contacts where auth_user_id = auth.uid();
$$;

create function public.is_active_agent() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.contacts
                  where auth_user_id = auth.uid() and label = 'active_agent');
$$;

create function public.has_role(p_role public.admin_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.contacts c
      join public.admin_roles r on r.contact_id = c.id
     where c.auth_user_id = auth.uid()
       and c.label = 'active_agent'          -- deactivated agents lose admin instantly
       and r.role = p_role);
$$;

create function public.is_super_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role('super_user');
$$;

create function public.is_full_admin() returns boolean   -- full admin or super user
language sql stable security definer set search_path = '' as $$
  select public.has_role('super_user') or public.has_role('full_admin');
$$;

create function public.is_admin() returns boolean        -- any admin role
language sql stable security definer set search_path = '' as $$
  select public.has_role('super_user') or public.has_role('full_admin')
      or public.has_role('content_admin');
$$;

-- Grant / revoke admin roles. Only super users can call these, and every call is logged.
create function public.grant_admin_role(p_contact uuid, p_role public.admin_role) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old public.admin_role;
begin
  if not public.is_super_user() then raise exception 'Only a super user can change roles'; end if;
  if not exists (select 1 from public.contacts where id = p_contact and label = 'active_agent') then
    raise exception 'Roles can only go to active agents';
  end if;
  select role into v_old from public.admin_roles where contact_id = p_contact;
  if v_old = 'super_user' and p_role <> 'super_user'
     and (select count(*) from public.admin_roles where role = 'super_user') <= 1 then
    raise exception 'The last super user cannot be demoted';
  end if;
  insert into public.admin_roles (contact_id, role, granted_by)
    values (p_contact, p_role, public.current_contact_id())
  on conflict (contact_id) do update
    set role = excluded.role, granted_by = excluded.granted_by, granted_at = now();
  insert into public.role_changes (contact_id, old_role, new_role, changed_by)
    values (p_contact, v_old, p_role, public.current_contact_id());
end $$;

create function public.revoke_admin_role(p_contact uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old public.admin_role;
begin
  if not public.is_super_user() then raise exception 'Only a super user can change roles'; end if;
  select role into v_old from public.admin_roles where contact_id = p_contact;
  if v_old is null then return; end if;
  if v_old = 'super_user'
     and (select count(*) from public.admin_roles where role = 'super_user') <= 1 then
    raise exception 'The last super user cannot be removed';
  end if;
  delete from public.admin_roles where contact_id = p_contact;
  insert into public.role_changes (contact_id, old_role, new_role, changed_by)
    values (p_contact, v_old, null, public.current_contact_id());
end $$;

-- ---------------------------------------------------------------- claiming an account
-- First sign-in links the signed-in login to the pre-built profile with the same
-- (verified) email. Only active agents can be claimed.
create function public.claim_contact() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_email text; v_confirmed timestamptz; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into v_id from public.contacts where auth_user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  select lower(email), email_confirmed_at into v_email, v_confirmed
    from auth.users where id = auth.uid();
  if v_email is null or v_confirmed is null then return null; end if;
  update public.contacts
     set auth_user_id = auth.uid(), claimed_at = now()
   where email = v_email and auth_user_id is null and label = 'active_agent'
  returning id into v_id;
  return v_id;
end $$;

-- Sign-up is closed: Supabase calls this before it creates any new login (enable it
-- under Authentication > Hooks > "Before User Created"). Only emails that are already
-- an active agent on the roster get through.
create function public.hook_before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.contacts
              where email = lower(event -> 'user' ->> 'email') and label = 'active_agent') then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'message', 'This site is for active KW Memorial agents. Ask the office to add your email.',
    'http_code', 403));
end $$;

-- ---------------------------------------------------------------- guard sensitive contact columns
-- Agents can edit their own profile details, but never their label, email,
-- login link, or source. Only full admins change label/email; the login link is
-- only ever set by claim_contact().
create function public.contacts_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.auth_user_id is distinct from old.auth_user_id
       or new.claimed_at is distinct from old.claimed_at
       or new.wix_contact_id is distinct from old.wix_contact_id
       or new.source is distinct from old.source then
      raise exception 'These fields cannot be changed directly';
    end if;
    if (new.label is distinct from old.label or new.email is distinct from old.email)
       and not public.is_full_admin() then
      raise exception 'Only a full admin can change a label or email';
    end if;
  end if;
  return new;
end $$;
create trigger contacts_guard before update on public.contacts
  for each row execute function public.contacts_guard();

-- ---------------------------------------------------------------- events + RSVPs
create table public.events (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  description   text,
  starts_at     timestamptz not null,
  ends_at       timestamptz,
  location      text,
  image_url     text,
  capacity      integer check (capacity is null or capacity >= 0),
  waitlist      boolean not null default false,
  price_cents   integer not null default 0 check (price_cents >= 0),
  rsvp_open     boolean not null default true,
  status        text not null default 'draft' check (status in ('draft', 'published', 'canceled')),
  wix_event_id  text,
  created_by    uuid references public.contacts (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index events_starts_idx on public.events (starts_at);
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

create table public.event_rsvps (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events (id) on delete cascade,
  contact_id        uuid references public.contacts (id) on delete set null,
  email             text not null check (email = lower(email)),
  first_name        text,
  last_name         text,
  status            public.rsvp_status not null default 'going',
  guests            integer not null default 1 check (guests between 1 and 10),
  checked_in_at     timestamptz,
  paid              boolean not null default false,
  square_payment_id text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (event_id, email)
);
create index event_rsvps_event_idx on public.event_rsvps (event_id, status);
create trigger event_rsvps_touch before update on public.event_rsvps
  for each row execute function public.touch_updated_at();

-- RSVP: one place that enforces capacity and the waitlist, safely when many people click at once.
create function public.rsvp_to_event(p_event uuid) returns public.rsvp_status
language plpgsql security definer set search_path = '' as $$
declare
  v_ev public.events;
  v_c  public.contacts;
  v_taken integer;
  v_status public.rsvp_status;
begin
  if not public.is_active_agent() then raise exception 'Only active agents can RSVP'; end if;
  select * into v_c from public.contacts where auth_user_id = auth.uid();
  select * into v_ev from public.events where id = p_event for update;   -- serializes concurrent RSVPs
  if not found or v_ev.status <> 'published' or not v_ev.rsvp_open then
    raise exception 'This event is not open for RSVPs';
  end if;
  select coalesce(sum(guests), 0) into v_taken from public.event_rsvps
    where event_id = p_event and status in ('going', 'pending_payment');
  if v_ev.capacity is not null and v_taken + 1 > v_ev.capacity then
    if v_ev.waitlist then v_status := 'waitlist';
    else raise exception 'This event is full'; end if;
  elsif v_ev.price_cents > 0 then v_status := 'pending_payment';
  else v_status := 'going';
  end if;
  insert into public.event_rsvps (event_id, contact_id, email, first_name, last_name, status)
    values (p_event, v_c.id, v_c.email, v_c.first_name, v_c.last_name, v_status)
  on conflict (event_id, email) do update
    set status = case when public.event_rsvps.status = 'canceled' then excluded.status
                      else public.event_rsvps.status end
  returning status into v_status;
  return v_status;
end $$;

create function public.cancel_rsvp(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ev public.events; v_c public.contacts; v_next uuid;
begin
  if not public.is_active_agent() then raise exception 'Not allowed'; end if;
  select * into v_c from public.contacts where auth_user_id = auth.uid();
  select * into v_ev from public.events where id = p_event for update;
  update public.event_rsvps set status = 'canceled'
   where event_id = p_event and email = v_c.email and status <> 'canceled';
  if found and v_ev.waitlist then                       -- move the next waitlisted person up
    select id into v_next from public.event_rsvps
     where event_id = p_event and status = 'waitlist' order by created_at limit 1;
    if v_next is not null then
      update public.event_rsvps
         set status = (case when v_ev.price_cents > 0 then 'pending_payment' else 'going' end)::public.rsvp_status
       where id = v_next;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------- calendar (synced from Google)
create table public.calendar_events (
  id              uuid primary key default gen_random_uuid(),
  google_event_id text not null unique,
  calendar_id     text,
  title           text not null,
  description     text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  all_day         boolean not null default false,
  location        text,
  url             text,
  synced_at       timestamptz not null default now()
);
create index calendar_events_starts_idx on public.calendar_events (starts_at);

-- ---------------------------------------------------------------- rooms + bookings
create table public.rooms (
  id       uuid primary key default gen_random_uuid(),
  name     text not null unique,
  capacity integer,
  notes    text,
  active   boolean not null default true
);

-- iPads on the wall show a room's schedule with a private link, not a login.
create table public.room_display_tokens (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  token   text not null unique default
            replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
);

create table public.bookings (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  title      text not null,
  during     tstzrange not null check (not isempty(during) and lower(during) is not null and upper(during) is not null),
  status     text not null default 'confirmed' check (status in ('confirmed', 'canceled')),
  created_at timestamptz not null default now(),
  -- No two confirmed bookings can overlap in the same room.
  constraint bookings_no_overlap exclude using gist (room_id with =, during with &&)
    where (status = 'confirmed')
);
create index bookings_room_idx on public.bookings using gist (room_id, during);

create function public.room_display(p_token text)
returns table (room_name text, title text, booked_by text, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.name, b.title,
         nullif(trim(coalesce(c.first_name, '') || ' ' || coalesce(c.last_name, '')), ''),
         lower(b.during), upper(b.during)
    from public.room_display_tokens t
    join public.rooms r on r.id = t.room_id
    join public.bookings b on b.room_id = r.id and b.status = 'confirmed'
    join public.contacts c on c.id = b.contact_id
   where t.token = p_token
     and b.during && tstzrange(now() - interval '1 day', now() + interval '2 days')
   order by lower(b.during);
$$;

-- ---------------------------------------------------------------- phone duty
create table public.phone_duty_shifts (
  id             uuid primary key default gen_random_uuid(),
  contact_id     uuid not null references public.contacts (id) on delete cascade,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null check (ends_at > starts_at),
  notes          text,
  swap_requested boolean not null default false
);
create index phone_duty_starts_idx on public.phone_duty_shifts (starts_at);

-- ---------------------------------------------------------------- partners, videos, courses, wall of value
create table public.partners (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  category     text,
  contact_name text,
  email        text,
  phone        text,
  website      text,
  description  text,
  offer        text,
  logo_url     text,
  sort_order   integer not null default 0,
  active       boolean not null default true,
  contact_id   uuid references public.contacts (id) on delete set null,  -- vendor record, if any
  wix_id       text,
  updated_at   timestamptz not null default now()
);
create trigger partners_touch before update on public.partners
  for each row execute function public.touch_updated_at();

create table public.training_videos (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  youtube_url   text not null,
  youtube_id    text,
  thumbnail_url text,
  category      text,
  tags          text[] not null default '{}',
  published_at  timestamptz not null default now(),
  active        boolean not null default true,
  wix_id        text
);

create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  title       text not null,
  description text,
  cover_url   text,
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
create table public.lessons (
  id               uuid primary key default gen_random_uuid(),
  course_id        uuid not null references public.courses (id) on delete cascade,
  position         integer not null,
  title            text not null,
  description      text,
  video_key        text,          -- file name in the Cloudflare R2 bucket
  youtube_url      text,
  duration_seconds integer,
  unique (course_id, position)
);
create table public.lesson_progress (
  contact_id        uuid not null references public.contacts (id) on delete cascade,
  lesson_id         uuid not null references public.lessons (id) on delete cascade,
  last_position_sec integer not null default 0,
  completed_at      timestamptz,
  updated_at        timestamptz not null default now(),
  primary key (contact_id, lesson_id)
);

create table public.wall_of_value_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  sort_order integer not null default 0,
  wix_id     text
);
create table public.wall_of_value_links (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid references public.wall_of_value_categories (id) on delete set null,
  title       text not null,
  url         text not null,
  description text,
  image_url   text,
  sort_order  integer not null default 0,
  active      boolean not null default true,
  wix_id      text
);

-- ---------------------------------------------------------------- off-market + open house exchange
create table public.off_market_posts (
  id             uuid primary key default gen_random_uuid(),
  contact_id     uuid not null references public.contacts (id) on delete cascade,
  kind           text not null check (kind in ('have', 'want')),
  status         text not null default 'active' check (status in ('active', 'removed', 'expired')),
  payload        jsonb not null default '{}',   -- type, neighborhood, zip, price range, beds, baths, sqft, note, link, photo
  posted_at      timestamptz not null default now(),
  last_confirmed timestamptz,
  expires_at     timestamptz,
  wix_id         text
);
create index off_market_active_idx on public.off_market_posts (status, posted_at desc);

create table public.open_house_posts (
  id         uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts (id) on delete cascade,
  open_date  date not null,
  status     text not null default 'active' check (status in ('active', 'removed')),
  payload    jsonb not null default '{}',       -- address, times, price, photos, notes
  created_at timestamptz not null default now(),
  wix_id     text
);
create index open_house_date_idx on public.open_house_posts (open_date, status);

-- ---------------------------------------------------------------- email log (duplicate guard)
create table public.email_log (
  id             bigint generated always as identity primary key,
  kind           text not null,                 -- 'daily_events', 'daily_open_house'
  send_day       date not null,
  audience_count integer,
  resend_id      text,
  status         text not null default 'started' check (status in ('started', 'sent', 'failed', 'skipped')),
  detail         text,
  created_at     timestamptz not null default now(),
  unique (kind, send_day)                       -- one of each kind per day, no matter what
);

-- ================================================================ row-level security
alter table public.contacts                 enable row level security;
alter table public.email_preferences        enable row level security;
alter table public.admin_roles              enable row level security;
alter table public.role_changes             enable row level security;
alter table public.events                   enable row level security;
alter table public.event_rsvps              enable row level security;
alter table public.calendar_events          enable row level security;
alter table public.rooms                    enable row level security;
alter table public.room_display_tokens      enable row level security;
alter table public.bookings                 enable row level security;
alter table public.phone_duty_shifts        enable row level security;
alter table public.partners                 enable row level security;
alter table public.training_videos          enable row level security;
alter table public.courses                  enable row level security;
alter table public.lessons                  enable row level security;
alter table public.lesson_progress          enable row level security;
alter table public.wall_of_value_categories enable row level security;
alter table public.wall_of_value_links      enable row level security;
alter table public.off_market_posts         enable row level security;
alter table public.open_house_posts         enable row level security;
alter table public.email_log                enable row level security;

-- contacts: active agents see the directory of active agents; everyone sees themselves; admins see all.
create policy contacts_read on public.contacts for select to authenticated
  using (auth_user_id = auth.uid()
         or public.is_admin()
         or (public.is_active_agent() and label = 'active_agent'));
create policy contacts_update on public.contacts for update to authenticated
  using (auth_user_id = auth.uid() or public.is_admin())
  with check (auth_user_id = auth.uid() or public.is_admin());
create policy contacts_insert on public.contacts for insert to authenticated
  with check (public.is_full_admin());
create policy contacts_delete on public.contacts for delete to authenticated
  using (public.is_super_user());

create policy prefs_read on public.email_preferences for select to authenticated
  using (contact_id = public.current_contact_id() or public.is_admin());
create policy prefs_update on public.email_preferences for update to authenticated
  using (contact_id = public.current_contact_id() or public.is_full_admin())
  with check (contact_id = public.current_contact_id() or public.is_full_admin());

-- roles: read-only from the app. All writes go through grant_admin_role / revoke_admin_role.
create policy roles_read on public.admin_roles for select to authenticated
  using (contact_id = public.current_contact_id() or public.is_admin());
create policy role_changes_read on public.role_changes for select to authenticated
  using (public.is_super_user());

-- events: the public sees published events; admins manage everything.
create policy events_public_read on public.events for select to anon
  using (status = 'published');
create policy events_read on public.events for select to authenticated
  using (status = 'published' or public.is_admin());
create policy events_write on public.events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- RSVPs: you see your own; admins see everyone's. Agents RSVP only through rsvp_to_event().
create policy rsvps_read on public.event_rsvps for select to authenticated
  using (contact_id = public.current_contact_id() or public.is_admin());
create policy rsvps_admin_write on public.event_rsvps for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- member-only content: active agents read, admins write
create policy calendar_read on public.calendar_events for select to authenticated
  using (public.is_active_agent() or public.is_admin());
create policy calendar_write on public.calendar_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy rooms_read on public.rooms for select to authenticated
  using (public.is_active_agent() or public.is_admin());
create policy rooms_write on public.rooms for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy room_tokens_admin on public.room_display_tokens for all to authenticated
  using (public.is_full_admin()) with check (public.is_full_admin());

create policy bookings_read on public.bookings for select to authenticated
  using (public.is_active_agent() or public.is_admin());
create policy bookings_insert on public.bookings for insert to authenticated
  with check ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin());
create policy bookings_update on public.bookings for update to authenticated
  using ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin())
  with check ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin());
create policy bookings_delete on public.bookings for delete to authenticated
  using (public.is_admin());

create policy duty_read on public.phone_duty_shifts for select to authenticated
  using (public.is_active_agent() or public.is_admin());
create policy duty_write on public.phone_duty_shifts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy partners_read on public.partners for select to authenticated
  using ((public.is_active_agent() and active) or public.is_admin());
create policy partners_write on public.partners for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy videos_read on public.training_videos for select to authenticated
  using ((public.is_active_agent() and active) or public.is_admin());
create policy videos_write on public.training_videos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy courses_read on public.courses for select to authenticated
  using ((public.is_active_agent() and published) or public.is_admin());
create policy courses_write on public.courses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy lessons_read on public.lessons for select to authenticated
  using (public.is_admin()
         or (public.is_active_agent()
             and exists (select 1 from public.courses c where c.id = course_id and c.published)));
create policy lessons_write on public.lessons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy progress_read on public.lesson_progress for select to authenticated
  using (contact_id = public.current_contact_id() or public.is_admin());
create policy progress_insert on public.lesson_progress for insert to authenticated
  with check (public.is_active_agent() and contact_id = public.current_contact_id());
create policy progress_update on public.lesson_progress for update to authenticated
  using (public.is_active_agent() and contact_id = public.current_contact_id())
  with check (public.is_active_agent() and contact_id = public.current_contact_id());

create policy wov_cat_read on public.wall_of_value_categories for select to authenticated
  using (public.is_active_agent() or public.is_admin());
create policy wov_cat_write on public.wall_of_value_categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy wov_link_read on public.wall_of_value_links for select to authenticated
  using ((public.is_active_agent() and active) or public.is_admin());
create policy wov_link_write on public.wall_of_value_links for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- off-market + open house: agents read active posts, manage their own
create policy offmarket_read on public.off_market_posts for select to authenticated
  using ((public.is_active_agent() and status = 'active') or contact_id = public.current_contact_id() or public.is_admin());
create policy offmarket_insert on public.off_market_posts for insert to authenticated
  with check (public.is_active_agent() and contact_id = public.current_contact_id());
create policy offmarket_update on public.off_market_posts for update to authenticated
  using ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin())
  with check ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin());
create policy offmarket_delete on public.off_market_posts for delete to authenticated
  using (public.is_admin());

create policy ohpost_read on public.open_house_posts for select to authenticated
  using ((public.is_active_agent() and status = 'active') or contact_id = public.current_contact_id() or public.is_admin());
create policy ohpost_insert on public.open_house_posts for insert to authenticated
  with check (public.is_active_agent() and contact_id = public.current_contact_id());
create policy ohpost_update on public.open_house_posts for update to authenticated
  using ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin())
  with check ((public.is_active_agent() and contact_id = public.current_contact_id()) or public.is_admin());
create policy ohpost_delete on public.open_house_posts for delete to authenticated
  using (public.is_admin());

create policy email_log_read on public.email_log for select to authenticated
  using (public.is_full_admin());

-- ================================================================ grants
-- Start from nothing, then open exactly what the policies above govern.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select on public.events to anon;

grant select, insert, update, delete on
  public.contacts, public.email_preferences, public.events, public.event_rsvps,
  public.calendar_events, public.rooms, public.room_display_tokens, public.bookings,
  public.phone_duty_shifts, public.partners, public.training_videos, public.courses,
  public.lessons, public.lesson_progress, public.wall_of_value_categories,
  public.wall_of_value_links, public.off_market_posts, public.open_house_posts
  to authenticated;
grant select on public.admin_roles, public.role_changes, public.email_log to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Functions the app may call
grant execute on function
  public.current_contact_id(), public.is_active_agent(), public.has_role(public.admin_role),
  public.is_super_user(), public.is_full_admin(), public.is_admin(),
  public.claim_contact(), public.rsvp_to_event(uuid), public.cancel_rsvp(uuid),
  public.grant_admin_role(uuid, public.admin_role), public.revoke_admin_role(uuid)
  to authenticated;
grant execute on function public.room_display(text) to anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
