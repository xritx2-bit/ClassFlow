alter table institutions alter column threshold set not null,alter column retention set not null,alter column late_counts set not null,add check(logo is null or logo ~ '^https://');
alter table subjects alter column locked set not null,alter column slow set not null;
alter table units alter column kind set not null;
alter table events add check(kind in ('Lecture','Exam','Cancelled','Lab','Substitute','Rescheduled'));
alter table sessions alter column slot set not null;
alter table tasks add check(priority in ('Normal','Low','High'));
create index records_session_student on records(student,session);
create index alerts_unprocessed on alerts(id) where not sent;
create index reports_by_message on reports(message);
create index notices_by_org on notices(org,publish);
create index subjects_section on subjects(section);
create index members_org on members(org,role);
create index units_org on units(org);
create index materials_subject on materials(subject);
create index messages_sender on messages(subject,author,at desc);
create index receipts_member on receipts(member);
do $$declare f regprocedure; begin
foreach f in array array['public.manage(text,jsonb)'::regprocedure,'public.communicate(text,jsonb)'::regprocedure,'public.academic(text,jsonb)'::regprocedure,'public.resources(text,jsonb)'::regprocedure,'public.whoami()'::regprocedure,'public.file_visible(text)'::regprocedure] loop
execute format('revoke all on function %s from public,anon',f);
execute format('grant execute on function %s to authenticated',f);
end loop;end $$;
