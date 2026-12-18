-- Require verified applicant participation. Keep claims outside the exposed schema.
create table cf.applicants(account uuid primary key references auth.users on delete cascade, proof uuid unique not null default gen_random_uuid(), expires timestamptz not null default now()+interval '1 day');
create function access_state() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare m members; code uuid;
begin
 select * into m from members where account=auth.uid();
 if m.id is null then
 if not exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null) then return jsonb_build_object('state','verify');end if;
 insert into cf.applicants(account) values(auth.uid()) on conflict(account) do update set proof=case when applicants.expires<=now() then excluded.proof else applicants.proof end, expires=case when applicants.expires<=now() then excluded.expires else applicants.expires end returning proof into code;
 return jsonb_build_object('state','approval','code',code);
 end if;
 if not m.active then return jsonb_build_object('state','suspended');end if;
 if m.role<>'student' and coalesce(auth.jwt()->>'aal','')<>'aal2' then return jsonb_build_object('state','mfa');end if;
 return jsonb_build_object('state','ready','id',m.id);
end $$;
create or replace function cf.me() returns members language sql stable security definer set search_path=public,pg_temp as $$
 select * from members where account=auth.uid() and active and (role='student' or auth.jwt()->>'aal'='aal2') $$;
alter function manage(text,jsonb) rename to manage_core;
revoke all on function manage_core from public,anon,authenticated;
create function manage(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if a='member' then
 if (cf.me()).role is distinct from 'admin' then raise exception 'Admin required';end if;
 delete from cf.applicants c using auth.users u where c.account=u.id and c.proof=(p->>'proof')::uuid and expires>now() and lower(u.email)=lower(p->>'email') and u.email_confirmed_at is not null;
 if not found then raise exception 'Verified email and current approval code required';end if;
 end if;
 perform manage_core(a,p-'proof');
end $$;
alter table sessions add column revision int default 0 not null;
alter function academic(text,jsonb) rename to academic_core;
revoke all on function academic_core from public,anon,authenticated;
create function academic(a text,p jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s int:=(p->>'subject')::int; d date; k int; v int; sid int;
begin
 if a in ('mark','resolve') then
 if not cf.allowed(s,true) then raise exception 'Staff required';end if;
 if a='mark' then
 d:=(p->>'day')::date;k:=coalesce((p->>'slot')::int,1);
 perform pg_advisory_xact_lock(78,s);
 select revision into v from sessions where subject=s and day=d and slot=k for update;
 if (p->>'revision')::int is distinct from coalesce(v,0) then raise exception 'Register changed. Reload and review before saving.';end if;
 else
 select session into sid from corrections c join records r on c.record=r.id join sessions y on r.session=y.id where c.id=(p->>'id')::int and y.subject=s and c.decision is null for update of y,c;
 if not found then raise exception 'Request already processed or unavailable';end if;
 end if;
 end if;
 perform academic_core(a,p);
 if a='mark' then update sessions set revision=revision+1 where subject=s and day=d and slot=k;
 elsif a='resolve' then update sessions set revision=revision+1 where id=sid;end if;
end $$;
revoke all on function manage,academic,access_state from public,anon;
grant execute on function manage,academic,access_state to authenticated;
-- College staff and students can only read visible rows through an active session.
create function cf.log_edit() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare m members:=cf.me();
begin
 if m.id is not null then insert into audit(org,actor,action,target,details) select m.org,m.id,'attendance_change',subject,jsonb_build_object('record',old.id,'from',old.status,'to',new.status) from sessions where id=old.session;end if;
 return null;end $$;
create trigger history after update of status on records for each row when (new.status<>old.status) execute function cf.log_edit();
