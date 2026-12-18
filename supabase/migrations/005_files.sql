create function cf.validate_file() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
if new.file is not null and (cf.me()).id is not null and new.file !~ ('^'||(cf.me()).id||'/'||tg_table_name||'/[a-f0-9-]{36}\.(pdf|pptx|docx|png|jpg)$') then raise exception 'Invalid attachment';end if;
return new;end $$;
do $$declare n text;begin foreach n in array array['messages','notices','tasks','submissions','materials'] loop execute format('create trigger attachment before insert on %I for each row execute function cf.validate_file()',n);end loop;end $$;
