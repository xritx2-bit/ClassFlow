create table sessions(id serial primary key,subject int references subjects not null,day date not null,slot int default 1 check(slot>0),unique(subject,day,slot));
create table records(id serial primary key,session int references sessions not null,student int references members not null,status text not null check(status in ('Present','Absent','Excused','Cancelled','Late')),unique(session,student));
create index student_history on records(student);
create table corrections(id serial primary key,record int references records not null,reason text not null,decision text check(decision in ('Approved','Rejected')));
create unique index pending on corrections(record) where decision is null;
create table tasks(id serial primary key,subject int references subjects not null,title text not null,body text,file text,publish timestamptz default now() not null,due timestamptz not null,priority text default 'Normal',marks int check(marks>0),online boolean default true,check(due>publish));
create index deadlines on tasks(subject,due);
create table completed(task int references tasks,student int references members,primary key(task,student));
create table submissions(id serial primary key,task int references tasks not null,student int references members not null,body text,file text,at timestamptz default now(),unique(task,student),check(body is not null or file is not null));
create table grades(submission int primary key references submissions,score numeric not null check(score>=0),feedback text);
select cf.protect('sessions records corrections tasks completed submissions grades');
create policy own on sessions for select using(cf.allowed(subject));
create policy own on records for select using(exists(select from sessions where id=session and (student=(cf.me()).id or cf.allowed(subject,true))));
create policy own on corrections for select using(exists(select from records where id=record));
create policy own on tasks for select using(cf.allowed(subject,publish>now()));
create policy own on completed for select using(student=(cf.me()).id);
create policy own on submissions for select using(exists(select from tasks where id=task and (student=(cf.me()).id or cf.allowed(subject,true))));
create policy own on grades for select using(exists(select from submissions where id=submission));
create function academic(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s int:=(p->>'subject')::int;m members:=cf.guard(a,s,p);staff boolean:=cf.allowed(s,true);i int:=(p->>'id')::int;t int;r record;b text:=nullif(trim(p->>'body'),'');
begin
if not cf.allowed(s) then raise exception 'Select a subject';end if;
if a='mark' and staff then
insert into sessions(subject,day,slot) values(s,(p->>'day')::date,coalesce((p->>'slot')::int,1)) on conflict(subject,day,slot) do update set day=excluded.day returning id into t;
for r in select * from jsonb_each_text(p->'rows') loop
if not exists(select from roster join members on member=id where subject=s and member=r.key::int and role='student') then raise exception 'Invalid roster';end if;
insert into records(session,student,status) values(t,r.key::int,r.value) on conflict(session,student) do update set status=excluded.status;
end loop;
elsif a='correct' and exists(select from records x join sessions y on x.session=y.id where x.id=i and student=m.id and y.subject=s) then insert into corrections(record,reason) values(i,b);
elsif a='resolve' and staff then
update corrections c set decision=p->>'decision' from records x,sessions y where c.id=i and x.id=c.record and x.session=y.id and y.subject=s and decision is null returning x.id into t;
if p->>'decision'='Approved' then update records set status=p->>'status' where id=t;end if;
elsif a='task' and staff then insert into tasks(subject,title,body,file,publish,due,priority,marks,online) values(s,nullif(trim(p->>'title'),''),b,p->>'file',coalesce((p->>'publish')::timestamptz,now()),(p->>'due')::timestamptz,p->>'priority',(p->>'marks')::int,coalesce((p->>'online')::boolean,true));
elsif a='grade' and staff and exists(select from submissions x join tasks y on x.task=y.id where x.id=i and y.subject=s and (y.marks is null or (p->>'score')::numeric<=y.marks)) then insert into grades values(i,(p->>'score')::numeric,b) on conflict(submission) do update set score=excluded.score,feedback=b;
elsif m.role='student' and exists(select from tasks where id=i and subject=s and publish<=now()) then
if a='done' then insert into completed values(i,m.id) on conflict do nothing;
elsif a='undo' then delete from completed where task=i and student=m.id;
elsif a='submit' and (select online from tasks where id=i) then insert into submissions(task,student,body,file) values(i,m.id,b,p->>'file');
else raise exception 'Invalid action';end if;
else raise exception 'Not permitted';end if;end $$;
