alter table institutions add column timezone text not null default 'Asia/Kolkata';
create function cf.zone_check() returns trigger language plpgsql as $$
begin perform now() at time zone new.timezone;return new;end $$;
create trigger check_zone before insert or update of timezone on institutions for each row execute function cf.zone_check();
create function set_zone(zone text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare m members:=cf.guard('timezone',null,'{}');begin
 if m.role<>'admin' then raise exception 'Admin required';end if;
 update institutions set timezone=zone where id=m.org;
end $$;
create index devices_owner on devices(member);
create table cf.jobs(
 id bigint generated always as identity primary key,
 alert int references alerts on delete cascade not null,
 endpoint text references devices on delete cascade not null,
 attempts int default 0 not null, ready timestamptz default now(), lease uuid, result text,
 unique(alert,endpoint));
create index queue on cf.jobs(ready,id) where result is null;
create function cf.enqueue() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into cf.jobs(alert,endpoint) select new.id,d.endpoint from devices d join preferences p using(member) join members m on m.id=p.member where p.push and m.active and d.member=new.member;
 return null;
end $$;
create trigger enqueue after insert on alerts for each row execute function cf.enqueue();
create function unregister_device(address text) returns void language sql security definer set search_path=public,pg_temp as $$
 delete from devices where endpoint=address and member=(cf.me()).id $$;
create function claim_push() returns table(job bigint,token uuid,notification int,address text,config jsonb)
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update cf.jobs j set result='expired' from alerts a join members m on m.id=a.member left join preferences p on p.member=m.id
 where j.alert=a.id and j.result is null and (not m.active or p.push is not true or a.seen or (j.attempts>=7 and j.ready<=now()));
 return query with batch as (
 select j.id from cf.jobs j where result is null and ready<=now() order by ready,j.id limit 24 for update skip locked
 ), claimed as (update cf.jobs j set ready=now()+interval '3 minutes',lease=gen_random_uuid(),attempts=attempts+1 from batch where j.id=batch.id returning j.*)
 select c.id,c.lease,c.alert,c.endpoint,d.keys from claimed c join devices d using(endpoint);
end $$;
create function finish_push(job bigint,token uuid,outcome text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare addr text; aid int;
begin
 if outcome not in ('sent','gone','retry','invalid') then raise exception 'Unknown outcome';end if;
 update cf.jobs set lease=null,result=case when outcome<>'retry' then outcome when attempts>=7 then 'failed' end,
 ready=now()+make_interval(mins=>least(360,5*(1<<(attempts-1))))
 where id=job and lease=token and result is null returning endpoint,alert into addr,aid;
 if not found then return false;end if;
 if outcome in ('invalid','gone') then delete from devices where endpoint=addr;end if;
 perform 1 from alerts where id=aid for update;
 if outcome='sent' and not exists(select from cf.jobs where alert=aid and result is distinct from 'sent') then update alerts set sent=true where id=aid;end if;
 return true;
end $$;
create function push_health() returns jsonb language sql security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('pending',count(*) filter(where result is null),'failed',count(*) filter(where result='failed'),'oldest_ready',min(ready) filter(where result is null)) from cf.jobs $$;
revoke all on function claim_push,finish_push,push_health from public,anon,authenticated;
grant execute on function claim_push,finish_push,push_health to service_role;
revoke all on function unregister_device,set_zone from public,anon;
grant execute on function unregister_device,set_zone to authenticated;
create function cf.limit_devices() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if length(new.endpoint)>2048 or new.endpoint not like 'https://%' or jsonb_typeof(new.keys)<>'object' or not(new.keys ?& array['auth','p256dh']) or
 (select count(*) from devices where member=new.member and endpoint<>new.endpoint)>=8 then raise exception 'Invalid subscription or device limit reached';end if;
 return new;
end $$;
create trigger device_limit before insert or update on devices for each row execute function cf.limit_devices();
