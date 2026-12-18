create role authenticated;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid',true)::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid,'user'||i||'@example.test',now() from generate_series(1,6)i;
create role anon;
create role service_role;

create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal',coalesce(nullif(current_setting('app.aal',true),''),'aal2')) $$;

create schema storage;
create table storage.objects(bucket_id text, name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated;
grant insert,select on storage.objects to authenticated;
