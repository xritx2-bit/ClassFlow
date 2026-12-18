-- Maintain per-month counters atomically with each attendance edit.
create table cf.monthly(
 subject int references subjects,student int references members,period date,
 present int not null, late int not null,total int not null,primary key(subject,period,student));
create index attendance_by_student on cf.monthly(student,period);
create index sessions_by_date on sessions(day desc,id desc);
create index audit_pages on audit(org,id desc);
create index alert_pages on alerts(member,id desc);
create index chat_pages on messages(subject,id desc) where not removed;
create index correction_record on corrections(record);
insert into cf.monthly
select subject,student,date_trunc('month',day)::date,
 count(*) filter(where status='Present'),count(*) filter(where status='Late'),count(*) filter(where status not in ('Cancelled','Excused'))
from records join sessions on session=sessions.id group by 1,2,3;
create function cf.rollup() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare previous text:=coalesce(old.status,'Cancelled'); following text:=coalesce(new.status,'Cancelled');
begin
 if tg_op='UPDATE' and (new.session<>old.session or new.student<>old.student) then raise exception 'Record identity is immutable';end if;
 insert into cf.monthly select subject,coalesce(new.student,old.student),date_trunc('month',day)::date,
 (following='Present')::int-(previous='Present')::int,
 (following='Late')::int-(previous='Late')::int,
 (following not in ('Cancelled','Excused'))::int-(previous not in ('Cancelled','Excused'))::int
 from sessions where id=coalesce(new.session,old.session)
 on conflict(subject,period,student) do update set present=monthly.present+excluded.present,late=monthly.late+excluded.late,total=monthly.total+excluded.total;
 return null;
end $$;
create trigger rollup after insert or delete or update on records for each row execute function cf.rollup();
create function cf.scope() returns table(sid int,staff boolean) language sql stable security definer set search_path=public,pg_temp as $$
 select b.id,m.role<>'student' from cf.me() m join units u on m.org=u.org join subjects b on b.section=u.id
 where m.role='admin' or exists(select from roster where subject=b.id and member=m.id) $$;
create function attendance_report(options jsonb) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare m members:=cf.me(); ids int[]; first_day date:=(options->>'month')::date; section_id int:=(options->>'subject')::int;
 marking date:=(options->>'day')::date; selected_slot int:=(options->>'slot')::int;
 n int:=greatest(0,(options->>'offset')::int); res jsonb:='{}'; sid int;
begin
 if m.id is null then raise exception 'Approval required';end if;
 with recursive tree as (select id from units where org=m.org and id=(options->>'semester')::int union select u.id from units u join tree on u.parent=tree.id)
 select array_agg(b.id) into ids from cf.scope() q join subjects b on q.sid=b.id where coalesce((options->>'semester')::int,0)=0 or b.section in (select id from tree);
 if options->>'view' is distinct from 'export' then
 select jsonb_build_object('totals',coalesce(jsonb_agg(t),'[]')) into res from (
 select subject,student,sum(present+case when h.late_counts then late else 0 end)::int attended,sum(total)::int conducted
 from cf.monthly a join institutions h on h.id=m.org
 where subject=any(ids) and (m.role<>'student' or student=m.id) and (first_day is null or period=first_day)
 group by grouping sets ((subject),(student)) ) t;
 if options->>'view'='home' then return res;end if;
 select y.id into sid from sessions y where y.subject=section_id and y.subject=any(array(select q.sid from cf.scope() q)) and y.day=marking and slot=selected_slot;
 res:=res||jsonb_build_object('sessions',coalesce((select jsonb_agg(y) from sessions y where y.id=sid),'[]'::jsonb),
 'register',coalesce((select jsonb_agg(x) from records x where session=sid and m.role<>'student'),'[]'::jsonb),
 'corrections',coalesce((select jsonb_agg(t) from (select c.*,x.student,x.status,y.day,y.subject from corrections c join records x on x.id=c.record join sessions y on y.id=x.session where y.subject=any(ids) and (m.role<>'student' or x.student=m.id) order by c.decision nulls first,c.id desc limit 100)t),'[]'::jsonb));
 end if;
 return res||jsonb_build_object('history',coalesce((select jsonb_agg(t) from (
 select x.id,x.student,x.status,x.session,y.subject,y.day,y.slot from sessions y join records x on x.session=y.id where y.subject=any(ids) and (m.role<>'student' or x.student=m.id) and (first_day is null or (day>=first_day and day<first_day+interval '1 month'))
 order by day desc,y.id desc,x.id desc offset n limit case when options->>'view'='export' then 500 else 51 end)t),'[]'::jsonb));
end $$;
revoke all on function attendance_report from public,anon;
grant execute on function attendance_report to authenticated;
create function activity(options jsonb) returns jsonb language plpgsql stable security invoker set search_path=public,pg_temp as $$
declare n int:=greatest(0,(options->>'offset')::int); s int:=(options->>'subject')::int; term text:=left(coalesce(options->>'search',''),120);
begin
 case options->>'feed'
 when 'messages' then return jsonb_build_object('messages',coalesce((select jsonb_agg(x) from (select * from messages where subject=s and not removed and position(lower(term) in lower(body))>0 order by id desc offset n limit 51)x),'[]'::jsonb),
 'unread',(select count(*) from messages x join roster r using(subject) where x.subject=s and r.member=whoami() and x.author<>r.member and not x.removed and (r.seen is null or x.at>r.seen)));
 when 'alerts' then return jsonb_build_object('alerts',coalesce((select jsonb_agg(x) from (select * from alerts order by id desc offset n limit 51)x),'[]'::jsonb));
 when 'audit' then return jsonb_build_object('audit',coalesce((select jsonb_agg(x) from (select * from audit order by id desc offset n limit 51)x),'[]'::jsonb));
 else raise exception 'Unknown feed';
 end case;
end $$;
revoke all on function activity from public,anon;
grant execute on function activity to authenticated;

