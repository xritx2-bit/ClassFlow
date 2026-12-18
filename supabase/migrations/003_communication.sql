create table messages(id serial primary key,subject int references subjects not null,author int references members not null,body text,file text,reply int references messages,pinned boolean default false,announcement boolean default false,at timestamptz default now(),removed boolean default false);
create index conversation on messages(subject,at desc);
create table reports(id serial primary key,message int references messages not null,reporter int references members not null,reason text not null,unique(message,reporter));
create table notices(id serial primary key,org int references institutions not null,author int references members not null,unit int references units,title text not null,body text not null,file text,pinned boolean default false,emergency boolean default false,publish timestamptz default now() not null,expires timestamptz,check(expires>publish));
create table receipts(notice int references notices,member int references members,at timestamptz default now(),primary key(notice,member));
select cf.protect('messages reports notices receipts');
create function cf.audience(i int,u int) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
with recursive path(id) as (select section from roster join subjects on subject=id where member=i union select parent from units join path using(id) where parent is not null)
select u is null or exists(select from path where id=u) $$;
create policy own on messages for select using(cf.allowed(subject,removed));
create policy own on reports for select using(exists(select from messages where id=message and cf.allowed(subject,true)));
create policy own on notices for select using(org=(cf.me()).org and ((cf.me()).role='admin' or (publish<=now() and (expires is null or expires>now()) and cf.audience((cf.me()).id,unit))));
create policy own on receipts for select using(member=(cf.me()).id or ((cf.me()).role='admin' and exists(select from notices where id=notice)));
drop policy own on audit;
create policy own on audit for select using(org=(cf.me()).org and (cf.me()).role='admin' and action not in ('done','undo','seen'));
create function communicate(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s int:=(p->>'subject')::int;m members:=cf.guard(a,s,p);staff boolean:=cf.allowed(s,true);i int:=(p->>'id')::int;b text:=nullif(trim(p->>'body'),'');g subjects;
begin
if a='notice' and m.role='admin' and (i is null or exists(select from units where id=i and org=m.org)) then
insert into notices(org,author,unit,title,body,file,pinned,emergency,publish,expires) values(m.org,m.id,i,nullif(p->>'title',''),b,p->>'file',coalesce((p->>'pinned')::boolean,false),coalesce((p->>'emergency')::boolean,false),coalesce((p->>'publish')::timestamptz,now()),(p->>'expires')::timestamptz);
elsif a='ack' and exists(select from notices where id=i and org=m.org and publish<=now() and (expires is null or expires>now()) and cf.audience(m.id,unit)) then insert into receipts(notice,member) values(i,m.id) on conflict do nothing;
elsif not cf.allowed(s) then raise exception 'Access denied';
elsif a='seen' then update roster set seen=now() where subject=s and member=m.id;
elsif a='mode' and staff then update subjects set locked=(p->>'locked')::boolean,slow=(p->>'slow')::int where id=s;
elsif a='restrict' and staff then update roster set muted=(p->>'until')::timestamptz where member=i and subject=s and exists(select from members where id=i and role='student');
elsif a='post' and b is not null then
select * into g from subjects where id=s;
if not staff and (g.locked or exists(select from roster where subject=s and member=m.id and muted>now()) or exists(select from messages where subject=s and author=m.id and at>now()-make_interval(secs=>g.slow))) then raise exception 'Posting restricted or slow mode active';end if;
if i is not null and not exists(select from messages where id=i and subject=s and not removed) then raise exception 'Reply unavailable';end if;
insert into messages(subject,author,body,reply,file,announcement) values(s,m.id,b,i,p->>'file',staff and coalesce((p->>'announcement')::boolean,false));
elsif exists(select from messages where id=i and subject=s and not removed) then
if a='report' then insert into reports(message,reporter,reason) values(i,m.id,b);
elsif a='delete' and staff then update messages set removed=true,body=null,file=null where id=i;
elsif a='pin' and staff then update messages set pinned=not pinned where id=i;
else raise exception 'Not permitted';end if;
else raise exception 'Not permitted';end if;end $$;
