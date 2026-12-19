-- One reviewed set of skills per piece of evidence. Never expose raw rows.
create table cf.skills(
 submission int primary key references submissions on delete cascade,
 proposal text, skills text, reviewer int references members, reviewed date,
 token uuid unique, requested timestamptz
);
revoke all on cf.skills from public,anon,authenticated;
create index student_work on submissions(student,id desc);

create function portfolio(a text,p jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 m members:=cf.me();
 i int:=(p->>'id')::int;
 labels text:=nullif(btrim(p->>'skills'),'');
 owner_id int; course int; answer text; rec cf.skills;
begin
 if m.id is null then raise exception 'Sign in first'; end if;
 if a='list' and m.role='student' then
  return (select coalesce(jsonb_agg(v order by v.id desc),'[]') from (
    select s.id,t.title,k.skills,k.reviewed,k.token,k.proposal
    from submissions s join tasks t on t.id=s.task join cf.skills k on k.submission=s.id
    where s.student=m.id and (k.skills is not null or k.proposal is not null)
    and s.id<coalesce((p->>'before')::int,2147483647)
    order by s.id desc limit 21
  ) v);
 end if;
 select s.student,t.subject,s.body into owner_id,course,answer
 from submissions s join tasks t on t.id=s.task where s.id=i for update of s;
 if not found or not ((m.role='student' and owner_id=m.id) or
    (m.role='teacher' and cf.allowed(course,true))) then
    raise exception 'Submission unavailable';
 end if;
 select * into rec from cf.skills where submission=i;
 if a in ('verify','propose') and (labels is null or length(labels)>150 or labels ~ '[[:cntrl:]]') then
   raise exception 'Enter up to 150 characters of skill names';
 end if;
 if a='read' then null;
 elsif a='verify' and m.role='teacher' then
  insert into cf.skills(submission,skills,reviewer,reviewed) values(i,labels,m.id,current_date)
  on conflict(submission) do update set skills=labels,reviewer=m.id,reviewed=current_date,token=null,proposal=null;
 elsif a='withdraw' and m.role='teacher' and rec.reviewer=m.id then
  update cf.skills set skills=null,reviewer=null,reviewed=null,token=null where submission=i;
 elsif a='propose' and m.role='student' and rec.skills is null then
  insert into cf.skills(submission,proposal) values(i,labels)
  on conflict(submission) do update set proposal=labels;
 elsif a='analyze' and m.role='student' and rec.skills is null and nullif(trim(answer),'') is not null and rec.requested is null then
  insert into cf.skills(submission,requested) values(i,now())
  on conflict(submission) do update set requested=now();
  return to_jsonb(left(answer,3000));
 elsif a in ('share','hide') and m.role='student' and rec.skills is not null then
  update cf.skills set token=case when a='share' then coalesce(token,gen_random_uuid()) end where submission=i;
 else raise exception 'Action unavailable. You can still enter skills manually.';
 end if;
 select * into rec from cf.skills where submission=i;
 return jsonb_build_object('skills',rec.skills,'proposal',rec.proposal,'mine',rec.reviewer=m.id,
 'token',case when m.role='student' then rec.token end);
end $$;
revoke all on function portfolio from public,anon;
grant execute on function portfolio to authenticated;

create function verify_skill(code uuid) returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('skills',k.skills,'date',k.reviewed,'institution',o.name)
 from cf.skills k join submissions s on s.id=k.submission
 join members m on m.id=s.student join institutions o on o.id=m.org
 join members r on r.id=k.reviewer and r.org=m.org
 where k.token=code and k.skills is not null and m.active and r.active and r.role='teacher'
$$;
revoke all on function verify_skill from public;
grant execute on function verify_skill to anon,authenticated;
