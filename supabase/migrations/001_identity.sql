create schema cf;
revoke all on schema cf from public;
grant usage on schema cf to authenticated;
create table institutions(id serial primary key,name text not null,logo text,threshold int default 75 check(threshold between 1 and 100), late_counts boolean default true, retention int default 365 check(retention>=30));
create table units(id serial primary key,org int references institutions not null,parent int references units,kind text check(kind in ('Department','Course','Year','Semester','Section')),name text not null,unique nulls not distinct(org,parent,kind,name));
create table members(id serial primary key,account uuid unique not null references auth.users,org int not null references institutions,name text not null,role text not null check(role in ('admin','teacher','student')),title text,active boolean default true);
create table subjects(id serial primary key,section int references units not null,name text not null,unique(section,name),locked boolean default false,slow int default 0 check(slow between 0 and 86400));
create table roster(subject int references subjects,member int references members,muted timestamptz,seen timestamptz,primary key(subject,member));
create index by_member on roster(member);
create table audit(id bigserial primary key,org int references institutions,actor int references members,action text,target int,at timestamptz default now(),details jsonb);
create index audit_actor on audit(actor,at);
create function cf.me() returns members language sql stable security definer set search_path=public,pg_temp as $$ select * from members where account=auth.uid() and active $$;
create function cf.allowed(s int, staff boolean default false) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
select exists(select from subjects b join units u on u.id=b.section cross join cf.me() m where b.id=s and u.org=m.org and (m.role='admin' or ((not staff or m.role='teacher') and exists(select from roster where subject=s and member=m.id)))) $$;
create function cf.visible(i int) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
select exists(select from members a cross join cf.me() m where a.id=i and a.org=m.org and (m.role='admin' or i=m.id or exists(select from roster where member=i and cf.allowed(subject)))) $$;
create policy own on institutions for select using(id=(cf.me()).org);
create policy own on units for select using(org=(cf.me()).org);
create policy own on members for select using(cf.visible(id));
create policy own on subjects for select using(cf.allowed(id));
create policy own on roster for select using(cf.allowed(subject,true) or member=(cf.me()).id);
create policy own on audit for select using(org=(cf.me()).org and (cf.me()).role='admin');
create function cf.protect(names text) returns void language plpgsql as $$ declare n text; begin foreach n in array string_to_array(names,' ') loop
execute format('alter table public.%I enable row level security',n);
execute format('revoke all on public.%I from public, anon, authenticated',n);
execute format('grant select on public.%I to authenticated',n);
end loop; end $$;
revoke execute on function cf.protect from public;
select cf.protect('institutions units members subjects roster audit');
revoke select on members from authenticated;
grant select(id,name,org,title,role,active) on members to authenticated;
create function cf.guard(a text,s int,p jsonb) returns members language plpgsql security definer set search_path=public,pg_temp as $$
declare m members:=cf.me();
begin
if m.id is null or (s is not null and not cf.allowed(s)) or length(p::text)>16000 then raise exception 'Access denied'; end if;
perform pg_advisory_xact_lock(77,m.id);
if (select count(*) from audit where actor=m.id and at>now()-interval '1 minute')>=90 then raise exception 'Please slow down';end if;
insert into audit(org,actor,action,target,details) values(m.org,m.id,a,s,case when a in ('member','suspend','enroll','settings','unit','subject','restrict','delete','mode','mark','resolve') then p-'email' end);
return m;end $$;
revoke execute on function cf.guard from public;
create function public.manage(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare m members:=cf.guard(a,null,p); i int:=(p->>'id')::int; n text:=nullif(trim(p->>'name'),'');s int:=(p->>'subject')::int;
begin
if m.role<>'admin' then raise exception 'Admin required';end if;
if a='settings' then update institutions set name=n,logo=p->>'logo',threshold=(p->>'threshold')::int,late_counts=coalesce((p->>'late')::boolean,true),retention=(p->>'retention')::int where id=m.org;
elsif a='member' then insert into members(account,name,org,role,title) values((select id from auth.users where lower(email)=lower(p->>'email') and email_confirmed_at is not null),n,m.org,p->>'role',p->>'title');
elsif a='suspend' and i<>m.id then update members set active=not active where id=i and org=m.org;
elsif a='unit' and (i is null or exists(select from units where id=i and org=m.org)) then insert into units(org,parent,kind,name) values(m.org,i,p->>'kind',n);
elsif a='subject' and exists(select from units where org=m.org and id=i and kind='Section') then insert into subjects(section,name) values(i,n);
elsif a in ('enroll','remove') and cf.allowed(s) and cf.visible(i) then
if a='remove' then delete from roster where subject=s and member=i;else insert into roster(subject,member) values(s,i);end if;
else raise exception 'Invalid request';end if;end $$;
create function whoami() returns int language sql security definer stable as $$select (cf.me()).id$$;
