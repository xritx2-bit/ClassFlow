-- Only a server-confirmed, single-use object can be attached.
create table cf.uploads(
 path text primary key, owner_id int not null references members,
 bytes int not null default 10485760 check(bytes between 1 and 10485760),
 state text not null default 'pending' check(state in ('pending','scanning','clean','linked','purging')),
 changed timestamptz not null default now());
create index uploads_owner on cf.uploads(owner_id);
create index uploads_expiry on cf.uploads(changed) where state <> 'linked';
create function reserve_upload(kind text,ext text) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare m members:=cf.guard('upload',null,'{}'); k text;
begin
 if kind not in ('materials','tasks','messages','submissions','notices') or ext not in ('png','jpg','pdf','docx','pptx')
 or (kind='notices' and m.role<>'admin') or (m.role='student' and kind not in ('submissions','messages')) then raise exception 'Invalid upload';end if;
 if (select coalesce(sum(bytes),0) from cf.uploads where owner_id=m.id)>251658240
 or (select count(*) from cf.uploads where owner_id=m.id and state<>'linked')>=5 then raise exception 'Upload quota reached';end if;
 k:=m.id||'/'||kind||'/'||gen_random_uuid()||'.'||ext;
 insert into cf.uploads(path,owner_id) values(k,m.id);
 return k;
end $$;
create function upload_pending(k text) returns boolean language sql security definer stable set search_path=public,pg_temp as $$
select exists(select from cf.uploads where owner_id=(cf.me()).id and path=k and state='pending' and changed>now()-interval '15 minutes') $$;
create function scan_step(k text,owner_key int,step text,n int default null) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update cf.uploads set state=step,changed=now(),bytes=coalesce(n,bytes)
 where path=k and owner_id=owner_key and changed>now()-interval '30 minutes'
 and ((state='pending' and step='scanning') or (state='scanning' and step='clean' and n is not null));
 return found;
end $$;
create or replace function cf.validate_file() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.file is not null then
 update cf.uploads set state='linked',changed=now() where path=new.file and owner_id=(cf.me()).id and state='clean' and split_part(path,'/',2)=tg_table_name and changed>now()-interval '30 minutes';
 if not found then raise exception 'Attachment has not been approved';end if;
 end if;
 return new;
end $$;
create function cf.release_file() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update cf.uploads set state='purging',changed=now() where path=old.file;
 return null;
end $$;
do $$declare n text;begin foreach n in array array['messages','notices','tasks','submissions','materials'] loop
 execute format('create trigger release_delete after delete on %I for each row when (old.file is not null) execute function cf.release_file()',n);
 execute format('create index on %I(file) where file is not null',n);
end loop;end $$;
create trigger release_message after update on messages for each row when (old.file is not null and new.file is null) execute function cf.release_file();
create function collect_uploads() returns setof text language sql security definer set search_path=public,pg_temp as $$
 update cf.uploads set state='purging' where path in (select path from cf.uploads where state='purging' or (state<>'linked' and changed<now()-interval '1 hour') order by changed limit 100 for update skip locked) returning path $$;
create function forget_uploads(paths text[]) returns void language sql security definer set search_path=public,pg_temp as $$
 delete from cf.uploads where state='purging' and path=any(paths) $$;
revoke all on function scan_step,collect_uploads,forget_uploads from public,anon,authenticated;
grant execute on function scan_step,collect_uploads,forget_uploads to service_role;
revoke all on function reserve_upload,upload_pending from public,anon;
grant execute on function reserve_upload,upload_pending to authenticated;
create function approved_object(k text) returns boolean language sql security definer stable set search_path=public,pg_temp as $$
 select exists(select from cf.uploads where path=k and state='linked') $$;
revoke all on function approved_object from public,anon;
grant execute on function approved_object to authenticated;
-- Upgrade installations where hosted.sql was previously run.
do $$begin if to_regclass('storage.objects') is not null then
 execute 'drop policy if exists academic_upload on storage.objects';
 execute 'drop policy if exists academic_download on storage.objects';
 execute 'create policy academic_upload on storage.objects for insert to authenticated with check(bucket_id=''academic'' and public.upload_pending(name))';
 execute 'create policy academic_download on storage.objects for select to authenticated using(bucket_id=''academic'' and public.file_visible(name) and public.approved_object(name))';
end if;end $$;


