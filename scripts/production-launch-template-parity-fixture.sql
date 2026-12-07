-- Disposable PostgreSQL 17 only, after baseline 001-005 and template proposal replay.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('f1111111-1111-4111-8111-111111111111','launch-a@example.invalid','{"display_name":"Launch A"}'),
 ('f2222222-2222-4222-8222-222222222222','launch-b@example.invalid','{"display_name":"Launch B"}');
set local role authenticated;
select set_config('request.jwt.claim.sub','f1111111-1111-4111-8111-111111111111',true);
do $test$
declare pkg text; d uuid; rev bigint; ids uuid[]:='{}';
begin
 if (select count(*) from public.site_package_releases where is_active)<>4 then raise exception 'not four active releases'; end if;
 foreach pkg in array array['tpl_dimw_universal_business_v1','tpl_leadflow_digital_agency_v1','tpl_skillbridge_education_v1','tpl_biostudio_v1'] loop
  select site_draft_id into d from public.create_site_draft('Launch fixture',pkg,'1.0.0',1,'{}');
  if d is null then raise exception 'draft creation failed'; end if;
  ids:=array_append(ids,d);
  if not exists(select 1 from public.load_site_draft(d) where package_id=pkg and revision=1) then raise exception 'draft load mismatch'; end if;
  rev:=public.save_site_draft(d,1,pkg,'1.0.0',1,'{"fixture":true}');
  if rev is distinct from 2 then raise exception 'revision mismatch'; end if;
  begin
   perform public.save_site_draft(d,1,pkg,'1.0.0',1,'{}');
   raise exception 'stale revision accepted';
  exception when serialization_failure then null; end;
  begin
   perform public.save_site_draft(d,2,'tpl_other_v1','1.0.0',1,'{}');
   raise exception 'package change accepted';
  exception when serialization_failure then null; end;
 end loop;
 perform set_config('request.jwt.claim.sub','f2222222-2222-4222-8222-222222222222',true);
 foreach d in array ids loop
  if exists(select 1 from public.load_site_draft(d)) then raise exception 'foreign draft exposed'; end if;
  begin
   perform public.save_site_draft(d,2,'tpl_biostudio_v1','1.0.0',1,'{}');
   raise exception 'foreign write allowed';
  exception when insufficient_privilege then null; end;
 end loop;
 begin
  perform public.create_site_draft('Unavailable','tpl_retired_v1','1.0.0',1,'{}');
  raise exception 'unknown release accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.create_site_draft('Wrong version','tpl_biostudio_v1','2.0.0',1,'{}');
  raise exception 'wrong version accepted';
 exception when invalid_parameter_value then null; end;
end $test$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $test$
begin
 if (select count(*) from public.site_package_releases where is_active)<>4 then raise exception 'catalog read mismatch'; end if;
 begin
  perform public.create_site_draft('Anonymous','tpl_biostudio_v1','1.0.0',1,'{}');
  raise exception 'anonymous creation allowed';
 exception when insufficient_privilege then null; end;
end $test$;
reset role;
rollback;
