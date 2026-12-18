create or replace function deliver() returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
perform pg_advisory_xact_lock(778812);
insert into alerts(member,key,body)
select m.id,'task'||t.id||':'||k,k||' · '||t.title from tasks t join roster r on t.subject=r.subject join members m on m.id=r.member join institutions z on z.id=m.org left join preferences p on m.id=p.member
cross join lateral (select case when due<=now() then 'Overdue'
when due<=now()+interval '1 hour' and 1=any(coalesce(hours,'{24,3,1}')) then 'Due within 1 hour'
when due<=now()+interval '3 hours' and 3=any(coalesce(hours,'{24,3,1}')) then 'Due within 3 hours'
when (due at time zone z.timezone)::date=(now() at time zone z.timezone)::date then 'Due today'
when due<=now()+interval '24 hours' and 24=any(coalesce(hours,'{24,3,1}')) then 'Due within 24 hours' end k) q
where k is not null and publish<=now() and due>now()-interval '1 day' and due<=now()+interval '24 hours' and m.active and role='student' and not exists(select from submissions where task=t.id and student=m.id)
union all select m.id,'notice'||n.id,case when emergency then 'Emergency' else 'Official' end||' · '||n.title from notices n join members m using(org) where m.active and cf.audience(m.id,n.unit) and publish between now()-interval '7 days' and now() and (expires is null or expires>now())
union all select member,'message'||x.id,'Announcement · '||left(body,100) from messages x join roster using(subject) where announcement and not removed and at>now()-interval '7 days'
union all select member,'event'||e.id||':'||updated::text,'Timetable · '||kind||' · '||b.name from events e join subjects b on b.id=e.subject join roster r on r.subject=e.subject where end_at>now() and updated>now()-interval '7 days'
union all select student,'low'||b.id||':'||(now() at time zone h.timezone)::date,'Attendance below '||threshold||'% · '||b.name from cf.monthly x join roster r on r.subject=x.subject and member=student join subjects b on b.id=x.subject join members m on m.id=student join institutions h on h.id=m.org where m.active group by student,b.id,h.id having sum(total)>0 and sum(present+case when late_counts then late else 0 end)*100<sum(total)*threshold
on conflict do nothing;
delete from alerts a using members m,institutions i where a.member=m.id and m.org=i.id and a.at<now()-make_interval(days=>i.retention);
delete from audit a using institutions i where a.org=i.id and a.at<now()-make_interval(days=>i.retention);
end $$;
