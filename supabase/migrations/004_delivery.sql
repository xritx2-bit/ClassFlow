create table events(id serial primary key,subject int references subjects not null,teacher int references members not null,room text not null,start_at timestamptz not null,end_at timestamptz not null,kind text not null,updated timestamptz default now(),check(end_at>start_at));
create index timetable on events(subject,start_at);
create table materials(id serial primary key,subject int references subjects not null,title text not null,chapter text,topic text,file text,link text check(link ~ '^https://'),check(file is not null or link is not null));
create table preferences(member int primary key references members,hours int[] default '{24,3,1}',push boolean default false);
create table devices(member int references members,endpoint text primary key,keys jsonb not null);
create table alerts(id serial primary key,member int references members not null,key text not null,body text not null,at timestamptz default now(),seen boolean default false,sent boolean default false,unique(member,key));
select cf.protect('events materials preferences devices alerts');
create policy own on materials for select using(cf.allowed(subject));
create policy own on events for select using(cf.allowed(subject));
create policy own on alerts for select using(member=(cf.me()).id);
create policy own on preferences for select using(member=(cf.me()).id);
create function resources(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s int:=(p->>'subject')::int;m members:=cf.guard(a,s,p);i int:=(p->>'id')::int; t int:=(p->>'teacher')::int;
begin
if a='read' then update alerts set seen=true where member=m.id and (id=i or i is null);
elsif a='preferences' then insert into preferences values(m.id,array(select distinct value::int from jsonb_array_elements_text(p->'hours') where value in ('24','3','1')),(p->>'push')::boolean) on conflict(member) do update set hours=excluded.hours,push=excluded.push;
elsif a='device' and length(p->>'endpoint')<2048 then insert into devices values(m.id,p->>'endpoint',p->'keys') on conflict(endpoint) do update set keys=excluded.keys where devices.member=m.id;
elsif cf.allowed(s,true) and a='material' then insert into materials(subject,title,chapter,topic,file,link) values(s,p->>'title',p->>'chapter',p->>'topic',p->>'file',p->>'link');
elsif cf.allowed(s,true) and a='event' and exists(select from members where id=t and org=m.org and role='teacher') then
if i is null then insert into events(subject,teacher,room,start_at,end_at,kind) values(s,t,p->>'room',(p->>'start_at')::timestamptz,(p->>'end_at')::timestamptz,p->>'kind');
else update events set teacher=t,room=p->>'room',start_at=(p->>'start_at')::timestamptz,end_at=(p->>'end_at')::timestamptz,kind=p->>'kind',updated=clock_timestamp() where id=i and subject=s;end if;
else raise exception 'Not permitted';end if;end $$;
create function deliver() returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
perform pg_advisory_xact_lock(778812);
insert into alerts(member,key,body)
select m.id,'task'||t.id||':'||k,k||' · '||t.title from tasks t join roster r on t.subject=r.subject join members m on m.id=r.member left join preferences p on m.id=p.member
cross join lateral (select case when due<=now() then 'Overdue'
when due<=now()+interval '1 hour' and 1=any(coalesce(hours,'{24,3,1}')) then 'Due within 1 hour'
when due<=now()+interval '3 hours' and 3=any(coalesce(hours,'{24,3,1}')) then 'Due within 3 hours'
when (due at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date then 'Due today'
when due<=now()+interval '24 hours' and 24=any(coalesce(hours,'{24,3,1}')) then 'Due within 24 hours' end k) q
where k is not null and publish<=now() and due>now()-interval '1 day' and m.active and role='student' and not exists(select from submissions where task=t.id and student=m.id)
union all select m.id,'notice'||n.id,case when emergency then 'Emergency' else 'Official' end||' · '||n.title from notices n join members m using(org) where m.active and cf.audience(m.id,n.unit) and publish between now()-interval '7 days' and now() and (expires is null or expires>now())
union all select member,'message'||x.id,'Announcement · '||left(body,100) from messages x join roster using(subject) where announcement and not removed and at>now()-interval '7 days'
union all select member,'event'||e.id||':'||updated::text,'Timetable · '||kind||' · '||b.name from events e join subjects b on b.id=e.subject join roster r on r.subject=e.subject where end_at>now() and updated>now()-interval '7 days'
union all select student,'low'||b.id||':'||current_date,'Attendance below '||threshold||'% · '||b.name from records x join sessions y on y.id=session join roster r on r.subject=y.subject and member=student join subjects b on b.id=y.subject join members m on m.id=student join institutions h on h.id=m.org where status not in ('Cancelled','Excused') group by student,b.id,h.id having count(*) filter(where status='Present' or (status='Late' and late_counts))*100<count(*)*threshold
on conflict do nothing;
delete from alerts a using members m,institutions i where a.member=m.id and m.org=i.id and a.at<now()-make_interval(days=>i.retention);
delete from audit a using institutions i where a.org=i.id and a.at<now()-make_interval(days=>i.retention);
end $$;
revoke execute on function deliver from public,anon,authenticated;
grant execute on function deliver to service_role;
grant select,update on alerts to service_role;
grant select,delete on devices to service_role;
grant select on members,preferences to service_role;
create function file_visible(path text) returns boolean language sql stable security invoker as $$
select exists(select from public.tasks where file=path) or exists(select from public.messages where file=path and not removed) or exists(select from public.submissions where file=path) or exists(select from public.materials where file=path) or exists(select from public.notices where file=path) $$;
