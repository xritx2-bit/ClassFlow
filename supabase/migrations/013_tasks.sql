create index submissions_owner on submissions(student,task);
create index grades_lookup on grades(submission) include(score);
create function workload(options jsonb) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
with personal as materialized (
 select t.id,t.due,c.task is not null done,s.id submitted,g.submission graded
 from tasks t left join completed c on c.task=t.id and c.student=(select whoami())
 left join submissions s on s.task=t.id and s.student=(select whoami())
 left join grades g on g.submission=s.id
), pending as materialized (
 select s.task,count(*) n from submissions s left join grades g on g.submission=s.id
 where g.submission is null and (select (cf.me()).role)<>'student' group by s.task
), matches as (
 select p.id,p.due from personal p where case options->>'tab'
 when 'Completed' then done
 when 'To grade' then exists(select from pending where task=p.id)
 when 'Submitted' then submitted is not null and graded is null
 when 'Graded' then graded is not null
 when 'Today' then submitted is null and due>=(options->>'start')::timestamptz and due<(options->>'end')::timestamptz
 when 'Upcoming' then submitted is null and due>=(options->>'end')::timestamptz
 when 'Overdue' then submitted is null and due<now()
 else not done and submitted is null end
), batch as materialized (
 select id from matches order by due,id offset greatest(0,(options->>'offset')::int) limit case when options->>'page'='2' then 20 else 4 end
), work as materialized (
 select * from submissions where options->>'page'='2' and task in (select id from batch)
)
select jsonb_build_object(
 'tasks',coalesce((select jsonb_agg(t) from tasks t join batch using(id)),'[]'::jsonb),
 'completed',coalesce((select jsonb_agg(c) from completed c where task in (select id from batch)),'[]'::jsonb),
 'submissions',coalesce((select jsonb_agg(w) from work w),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(g) from grades g where submission in (select id from work)),'[]'::jsonb),
 'pinned',coalesce((select jsonb_agg(t) from (select t.id,t.title,p.due from personal p join tasks t using(id) where p.done and p.submitted is null and p.due>now() order by p.due)t),'[]'::jsonb),
 'counts',jsonb_build_array(jsonb_build_object('all',(select count(*) from personal),'active',(select count(*) from personal where not done and submitted is null),'pending',coalesce((select sum(n) from pending),0),'matches',(select count(*) from matches))))
$$;
revoke all on function workload from public,anon;
grant execute on function workload to authenticated;
