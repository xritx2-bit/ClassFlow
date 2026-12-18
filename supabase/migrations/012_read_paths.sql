-- Plan membership lookups once per statement instead of once per row.
alter policy own on alerts using(member=(select whoami()));
alter policy own on audit using(org=(select (cf.me()).org) and (select (cf.me()).role)='admin' and action not in ('done','undo','seen'));
alter policy own on roster using(member=(select whoami()) or subject in (select sid from cf.scope() where staff));
alter policy own on subjects using(id in (select sid from cf.scope()));
alter policy own on sessions using(subject in (select sid from cf.scope()));
alter policy own on materials using(subject in (select sid from cf.scope()));
alter policy own on events using(subject in (select sid from cf.scope()));
alter policy own on tasks using(subject in (select sid from cf.scope()) and (publish<=now() or (select (cf.me()).role) in ('teacher','admin')));
alter policy own on messages using(subject in (select sid from cf.scope()) and (not removed or (select (cf.me()).role) in ('teacher','admin')));
alter policy own on submissions using(task in (select id from tasks) and (student=(select whoami()) or (select (cf.me()).role) in ('teacher','admin')));
alter policy own on completed using(student=(select whoami()) and task in (select id from tasks));
alter policy own on records using(session in (select id from sessions) and (student=(select whoami()) or (select (cf.me()).role) in ('teacher','admin')));
create function cf.peers() returns table(member int) language sql stable security definer set search_path=public,pg_temp as $$
 select distinct r.member from roster r join cf.scope() q on q.sid=r.subject $$;
alter policy own on members using(org=(select (cf.me()).org) and (id=(select whoami()) or (select (cf.me()).role)='admin' or id in (select member from cf.peers())));
create index pending_notifications on alerts(member,id desc) where not seen;
create index events_next on events(start_at);
create index deadlines_window on tasks(due);
create index message_reminders on messages(at) where announcement and not removed;
create index timetable_changes on events(updated);
create index jobs_device on cf.jobs(endpoint);
create index audit_cleanup on audit(org,at);
create index alert_cleanup on alerts(member,at);
create function cf.terminate_devices() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin delete from devices where member=new.id;return null;end $$;
create trigger suspend_devices after update of active on members for each row when (not new.active) execute function cf.terminate_devices();
