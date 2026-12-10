-- Local test of the security rules. Prints PASS/FAIL per check; any FAIL aborts.
\set ON_ERROR_STOP on
create or replace function public.t_assert(cond boolean, msg text) returns void language plpgsql as
$$ begin if cond is not true then raise exception 'FAIL: %', msg; else raise notice 'PASS: %', msg; end if; end $$;
-- returns true if running the sql raises an error (rolls back its own work)
create or replace function public.t_fails(q text) returns boolean language plpgsql as
$$ begin execute q; return false; exception when others then return true; end $$;
create or replace function public.t_count(q text) returns bigint language plpgsql as
$$ declare n bigint; begin execute 'select count(*) from (' || q || ') x' into n; return n; end $$;
create or replace function public.t_as(u uuid) returns void language plpgsql as
$$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', u)::text, false);
  execute 'set role authenticated';
end $$;
grant execute on all functions in schema public to public;

-- ---- fixtures (as owner)
insert into auth.users (id,email,email_confirmed_at) values
 ('00000000-0000-0000-0000-0000000000a1','brandon@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a2','second@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a3','content@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a4','agent@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a5','agent2@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a6','gone@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a7','new@x.com',now()),
 ('00000000-0000-0000-0000-0000000000a8','unverified@x.com',null),
 ('00000000-0000-0000-0000-0000000000a9','third@x.com',now());
insert into contacts (id,auth_user_id,email,first_name,label) values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000a1','brandon@x.com','Brandon','active_agent'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000a2','second@x.com','Second','active_agent'),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000a3','content@x.com','Content','active_agent'),
 ('00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000a4','agent@x.com','AgentA','active_agent'),
 ('00000000-0000-0000-0000-0000000000b5','00000000-0000-0000-0000-0000000000a5','agent2@x.com','AgentB','active_agent'),
 ('00000000-0000-0000-0000-0000000000b6','00000000-0000-0000-0000-0000000000a6','gone@x.com','Gone','inactive_agent'),
 ('00000000-0000-0000-0000-0000000000b7',null,'new@x.com','NewAgent','active_agent'),
 ('00000000-0000-0000-0000-0000000000b8',null,'unverified@x.com','Unver','active_agent'),
 ('00000000-0000-0000-0000-0000000000b9','00000000-0000-0000-0000-0000000000a9','third@x.com','Third','active_agent'),
 ('00000000-0000-0000-0000-0000000000c1',null,'guest@x.com','Guest','guest'),
 ('00000000-0000-0000-0000-0000000000c2',null,'vendor@x.com','Vendor','vendor');
-- bootstrap the first super user and a full admin + content admin as the owner
insert into admin_roles (contact_id, role) values
 ('00000000-0000-0000-0000-0000000000b1','super_user'),
 ('00000000-0000-0000-0000-0000000000b2','full_admin'),
 ('00000000-0000-0000-0000-0000000000b3','content_admin');
insert into events (id,slug,title,starts_at,status,capacity,waitlist) values
 ('00000000-0000-0000-0000-0000000000e1','pub','Published',now()+interval '1 day','published',2,true),
 ('00000000-0000-0000-0000-0000000000e2','draft','Draft',now()+interval '1 day','draft',null,false);
insert into rooms (id,name) values ('00000000-0000-0000-0000-0000000000f1','Big Room');
insert into room_display_tokens (room_id, token) values ('00000000-0000-0000-0000-0000000000f1','tok123');
insert into courses (id,slug,title,published) values ('00000000-0000-0000-0000-0000000000d1','c','Course',true);
insert into lessons (id,course_id,position,title) values ('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d1',1,'L1');

-- ---- anonymous visitor
set role anon;
select t_assert(t_count('select 1 from events') = 1, 'anon sees only the published event');
select t_assert(t_fails('select 1 from contacts'), 'anon cannot read contacts');
select t_assert(t_fails('select 1 from partners'), 'anon cannot read partners');
select t_assert(t_fails('select * from room_display_tokens'), 'anon cannot read display tokens');
select t_assert(t_fails('insert into events (slug,title,starts_at,status) values (''x'',''x'',now(),''published'')'), 'anon cannot create events');
select t_assert(t_count('select * from room_display(''wrong'')') = 0, 'wrong iPad token returns nothing');
reset role;

-- ---- signed in, but not on the roster / not active
select t_as('00000000-0000-0000-0000-0000000000a6');   -- inactive agent
select t_assert(t_count('select 1 from contacts') = 1, 'inactive agent sees only themselves');
select t_assert(t_count('select 1 from calendar_events') = 0 and not t_fails('select 1 from calendar_events'), 'inactive agent sees no member content');
select t_assert(t_count('select 1 from courses') = 0, 'inactive agent sees no courses');
select t_assert(t_fails('select rsvp_to_event(''00000000-0000-0000-0000-0000000000e1'')'), 'inactive agent cannot RSVP');
reset role;

-- ---- ordinary active agent
select t_as('00000000-0000-0000-0000-0000000000a4');
select t_assert(t_count('select 1 from contacts') >= 8 and t_count('select 1 from contacts where label <> ''active_agent'' and auth_user_id <> auth.uid()') = 0, 'agent sees active directory only (no guests/vendors/inactive)');
select t_assert(t_count('select 1 from events') = 1, 'agent sees published events only (not drafts)');
select t_assert(t_count('select 1 from courses') = 1 and t_count('select 1 from lessons') = 1, 'agent sees published courses and lessons');
update contacts set bio='hello' where id='00000000-0000-0000-0000-0000000000b4';
select t_assert((select bio from contacts where id='00000000-0000-0000-0000-0000000000b4')='hello', 'agent can edit own bio');
select t_assert(t_fails('update contacts set label=''guest'' where id=''00000000-0000-0000-0000-0000000000b4'''), 'agent cannot change own label');
select t_assert(t_fails('update contacts set email=''z@x.com'' where id=''00000000-0000-0000-0000-0000000000b4'''), 'agent cannot change own email');
select t_assert(t_fails('update contacts set auth_user_id=null where id=''00000000-0000-0000-0000-0000000000b4'''), 'agent cannot unlink own login');
update contacts set bio='hacked' where id='00000000-0000-0000-0000-0000000000b5';
reset role;
select t_assert((select bio from contacts where id='00000000-0000-0000-0000-0000000000b5') is null, 'agent cannot edit another agent');
select t_as('00000000-0000-0000-0000-0000000000a4');
select t_assert(t_fails('insert into admin_roles (contact_id,role) values (''00000000-0000-0000-0000-0000000000b4'',''super_user'')'), 'agent cannot insert admin role');
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b4'',''super_user'')'), 'agent cannot grant themselves a role');
select t_assert(t_fails('insert into events (slug,title,starts_at,status) values (''x'',''x'',now(),''published'')'), 'agent cannot create events');
select t_assert(t_fails('insert into partners (name) values (''x'')'), 'agent cannot create partners');
select t_assert(t_count('select 1 from email_log') = 0 and not t_fails('select 1 from email_log'), 'agent sees no email log');
select t_assert(t_count('select 1 from role_changes') = 0, 'agent sees no role history');
-- RSVP + waitlist (capacity 2)
select t_assert(rsvp_to_event('00000000-0000-0000-0000-0000000000e1') = 'going', 'first RSVP goes through');
select t_assert(t_fails('select rsvp_to_event(''00000000-0000-0000-0000-0000000000e2'')'), 'cannot RSVP to a draft event');
select t_as('00000000-0000-0000-0000-0000000000a5');
select t_assert(rsvp_to_event('00000000-0000-0000-0000-0000000000e1') = 'going', 'second RSVP fills the event');
select t_as('00000000-0000-0000-0000-0000000000a9');
select t_assert(rsvp_to_event('00000000-0000-0000-0000-0000000000e1') = 'waitlist', 'third RSVP goes to the waitlist');
select t_assert(t_count('select 1 from event_rsvps') = 1, 'agent sees only their own RSVP row');
select t_as('00000000-0000-0000-0000-0000000000a4');
select cancel_rsvp('00000000-0000-0000-0000-0000000000e1');
reset role;
select t_assert((select status from event_rsvps where email='third@x.com')='going', 'waitlisted agent moves up when someone cancels');
-- bookings
select t_as('00000000-0000-0000-0000-0000000000a4');
insert into bookings (room_id,contact_id,title,during) values ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000b4','Mine', tstzrange(now()+interval '1 hour', now()+interval '2 hours'));
select t_assert(t_fails('insert into bookings (room_id,contact_id,title,during) values (''00000000-0000-0000-0000-0000000000f1'',''00000000-0000-0000-0000-0000000000b4'',''Overlap'', tstzrange(now()+interval ''90 minutes'', now()+interval ''3 hours''))'), 'overlapping booking is rejected');
select t_assert(not t_fails('insert into bookings (room_id,contact_id,title,during) values (''00000000-0000-0000-0000-0000000000f1'',''00000000-0000-0000-0000-0000000000b4'',''Back to back'', tstzrange(now()+interval ''2 hours'', now()+interval ''3 hours''))'), 'back-to-back booking is allowed');
select t_assert(t_fails('insert into bookings (room_id,contact_id,title,during) values (''00000000-0000-0000-0000-0000000000f1'',''00000000-0000-0000-0000-0000000000b5'',''As someone else'', tstzrange(now()+interval ''5 hours'', now()+interval ''6 hours''))'), 'cannot book in someone else''s name');
select t_as('00000000-0000-0000-0000-0000000000a5');
select t_assert(t_count('select 1 from bookings') = 2, 'other agents can see the schedule');
update bookings set status='canceled' where title='Mine';
reset role;
select t_assert((select status from bookings where title='Mine')='confirmed', 'agent cannot cancel someone else''s booking');
-- iPad display
set role anon;
select t_assert(t_count('select * from room_display(''tok123'')') = 2, 'iPad link shows the room schedule');
reset role;
-- course progress
select t_as('00000000-0000-0000-0000-0000000000a4');
insert into lesson_progress (contact_id,lesson_id) values ('00000000-0000-0000-0000-0000000000b4','00000000-0000-0000-0000-0000000000d2');
select t_assert(t_fails('insert into lesson_progress (contact_id,lesson_id) values (''00000000-0000-0000-0000-0000000000b5'',''00000000-0000-0000-0000-0000000000d2'')'), 'cannot record progress for someone else');
-- off-market
insert into off_market_posts (contact_id,kind) values ('00000000-0000-0000-0000-0000000000b4','have');
select t_assert(t_fails('insert into off_market_posts (contact_id,kind) values (''00000000-0000-0000-0000-0000000000b5'',''have'')'), 'cannot post off-market as someone else');
select t_assert(t_count('select 1 from off_market_posts') = 1, 'agent sees active off-market posts');
reset role;

-- ---- content admin
select t_as('00000000-0000-0000-0000-0000000000a3');
select t_assert(t_count('select 1 from events') = 2, 'content admin sees draft events too');
select t_assert(not t_fails('insert into partners (name) values (''Acme'')'), 'content admin can add partners');
select t_assert(not t_fails('update contacts set bio=''edited'' where id=''00000000-0000-0000-0000-0000000000b4'''), 'content admin can edit agent profiles');
select t_assert(t_fails('update contacts set label=''inactive_agent'' where id=''00000000-0000-0000-0000-0000000000b4'''), 'content admin cannot change labels');
select t_assert(t_fails('insert into contacts (email,label) values (''q@x.com'',''active_agent'')'), 'content admin cannot create accounts');
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b4'',''content_admin'')'), 'content admin cannot assign roles');
select t_assert(t_count('select 1 from email_log') = 0, 'content admin cannot see email log');
reset role;

-- ---- full admin
select t_as('00000000-0000-0000-0000-0000000000a2');
select t_assert(not t_fails('insert into contacts (email,label) values (''q@x.com'',''active_agent'')'), 'full admin can create accounts');
select t_assert(not t_fails('update contacts set label=''inactive_agent'' where email=''q@x.com'''), 'full admin can change labels');
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b4'',''content_admin'')'), 'full admin cannot assign roles (super user only)');
delete from contacts where email='q@x.com';
select t_assert(t_count('select 1 from contacts where email=''q@x.com''') = 1, 'full admin cannot delete contacts');
reset role;
insert into email_log (kind, send_day) values ('daily_events', current_date);
select t_assert(t_fails('insert into email_log (kind, send_day) values (''daily_events'', current_date)'), 'second daily email for the same day is blocked');

-- ---- super user and roles
select t_as('00000000-0000-0000-0000-0000000000a1');
select grant_admin_role('00000000-0000-0000-0000-0000000000b4','content_admin');
select t_assert(t_count('select 1 from role_changes') = 1, 'role change is logged');
select grant_admin_role('00000000-0000-0000-0000-0000000000b2','super_user');   -- second super user
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b9'',''super_user'')'), 'third super user is rejected');
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b6'',''content_admin'')'), 'roles cannot go to inactive agents');
select revoke_admin_role('00000000-0000-0000-0000-0000000000b4');
select revoke_admin_role('00000000-0000-0000-0000-0000000000b2');
select t_assert(t_fails('select revoke_admin_role(''00000000-0000-0000-0000-0000000000b1'')'), 'last super user cannot be removed');
select t_assert(t_fails('select grant_admin_role(''00000000-0000-0000-0000-0000000000b1'',''full_admin'')'), 'last super user cannot be demoted');
reset role;

-- ---- deactivation is instant
update contacts set label='inactive_agent' where id='00000000-0000-0000-0000-0000000000b3';
select t_as('00000000-0000-0000-0000-0000000000a3');
select t_assert(t_fails('insert into partners (name) values (''Nope'')'), 'deactivated content admin loses admin power at once');
select t_assert(t_count('select 1 from partners') = 0, 'deactivated admin loses member access at once');
reset role;

-- ---- claiming accounts and closed sign-up
select t_as('00000000-0000-0000-0000-0000000000a7');
select t_assert(claim_contact() = '00000000-0000-0000-0000-0000000000b7', 'verified email claims the pre-built profile');
select t_assert(claim_contact() = '00000000-0000-0000-0000-0000000000b7', 'claiming twice is harmless');
select t_as('00000000-0000-0000-0000-0000000000a8');
select t_assert(claim_contact() is null, 'unverified email cannot claim');
reset role;
select t_assert((hook_before_user_created('{"user":{"email":"AGENT@x.com"}}')) = '{}'::jsonb, 'sign-up hook lets an active agent in');
select t_assert((hook_before_user_created('{"user":{"email":"random@x.com"}}')) ? 'error', 'sign-up hook blocks strangers');
select t_assert((hook_before_user_created('{"user":{"email":"gone@x.com"}}')) ? 'error', 'sign-up hook blocks inactive agents');
select t_assert((hook_before_user_created('{"user":{"email":"vendor@x.com"}}')) ? 'error', 'sign-up hook blocks vendors and guests');
\echo ALL CHECKS PASSED
