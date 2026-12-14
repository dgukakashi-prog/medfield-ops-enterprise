-- Role audit for the database functions (SECURITY DEFINER, callable by signed-in users).
--
-- What it does: creates two throwaway accounts (a zz member, and a zz supervisor with no team),
-- calls every callable public function as one of them, with real ids of other people's rows
-- where it can, and reports every call that was NOT clearly refused.
-- Safety: everything runs in one block that always ends with an error, so the whole run is
-- rolled back: no accounts, rows or notifications are kept or sent.
--
-- How to run: in the Supabase SQL editor (or the Supabase MCP execute_sql), run this file once
-- with actor_label := 'member' and once with 'supervisor'. The result arrives as the error text
-- "ZZRESULT {...}": each key is a function that let the call through or failed for another reason,
-- plus "victims" = the target ids used (null means that table was empty, so "not found" proves nothing).
-- For each function listed, read its code (pg_get_functiondef) and confirm it checks role/ownership.
-- Expected: admin_* and fin_* functions never appear; helpers like is_*/can_* may return false.
do $zz$
declare
  actor_label text := 'member';  -- 'member' or 'supervisor'
  m uuid := gen_random_uuid(); s uuid := gen_random_uuid();
  victims jsonb := '{}'; t text; vid uuid; k text;
  f record; i int; nm text; ty oid; lit text; args text; sql text; res text; outcome text;
  actor record; results jsonb := '{}'; per jsonb;
  tabs text[] := array['daily_reports','visits','tasks','member_day_exceptions','permission_grants','visit_plan_items','distributors',
    'fin_periods','supervisor_team_assignments','doctor_assignments','gift_requests','day_off_requests','late_entry_requests',
    'doctor_edit_requests','member_registration_requests','announcements','member_assessments','national_holidays','exceptional_offers',
    'doctor_classifications','locations','sample_products','doctors','teams'];
begin
  -- throwaway zz accounts (rolled back at the end)
  insert into auth.users (id, email, aud, role, instance_id) values
    (m, 'zz-member@zz.invalid', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
    (s, 'zz-super@zz.invalid', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000');
  insert into public.profiles (id, role, status, full_name, email, member_code) values
    (m, 'member', 'active', 'zz member', 'zz-member@zz.invalid', 'ZZ-AUDIT-1'),
    (s, 'supervisor', 'active', 'zz supervisor', 'zz-super@zz.invalid', null);
  -- one real row id per table, used as "someone else's" target
  foreach t in array tabs loop
    if to_regclass('public.'||t) is not null then
      execute format('select id from public.%I limit 1', t) into vid;
      victims := victims || jsonb_build_object(t, vid);
    end if;
  end loop;
  victims := victims || jsonb_build_object(
    'member', (select id from public.profiles where role='member' and status='active' and id<>m limit 1),
    'supervisor', (select id from public.profiles where role='supervisor' and status='active' and id<>s limit 1));

  for actor in select * from (values ('member', m), ('supervisor', s)) a(label, uid) where a.label = actor_label loop
    per := '{}';
    for f in
      select p.oid, p.proname, p.proretset, p.proargnames, p.proargtypes, p.pronargs
      from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef
        and has_function_privilege('authenticated', p.oid, 'execute') and p.prorettype <> 'trigger'::regtype
        and (p.proargmodes is null or p.proargmodes <@ array['i','t']::"char"[])
      order by p.proname
    loop
      args := '';
      for i in 0 .. f.pronargs-1 loop
        nm := coalesce(f.proargnames[i+1], ''); ty := f.proargtypes[i];
        lit := null;
        if ty = 'uuid'::regtype then
          k := case
            when nm in ('p_member_id','p_member','target_member_id','p_other_member_id','p_profile_id','p_user_id','p_auth_user_id') then 'member'
            when nm = 'p_supervisor_id' then 'supervisor'
            when nm in ('p_team_id','p_team','target_team_id') then 'teams'
            when nm in ('p_doctor_id','p_doctor') then 'doctors'
            when nm = 'p_location_id' then 'locations'
            when nm = 'p_product_id' then 'sample_products'
            when nm = 'p_classification_id' then 'doctor_classifications'
            when nm in ('p_daily_report_id','p_report_id') then 'daily_reports'
            when nm = 'p_visit_id' then 'visits'
            when nm in ('p_task_id','p_task') then 'tasks'
            when nm = 'p_exception_id' then 'member_day_exceptions'
            when nm = 'p_grant_id' then 'permission_grants'
            when nm = 'p_item_id' then 'visit_plan_items'
            when nm = 'p_distributor_id' then 'distributors'
            when nm in ('p_period','p') then 'fin_periods'
            when nm = 'p_assignment_id' and f.proname like '%supervisor%' then 'supervisor_team_assignments'
            when nm = 'p_assignment_id' then 'doctor_assignments'
            when nm = 'p_request_id' and f.proname like '%gift%' then 'gift_requests'
            when nm = 'p_request_id' and f.proname like '%day_off%' then 'day_off_requests'
            when nm = 'p_request_id' and f.proname like '%late%' then 'late_entry_requests'
            when nm = 'p_request_id' and f.proname like '%doctor_edit%' then 'doctor_edit_requests'
            when nm = 'p_request_id' and f.proname like '%registration%' then 'member_registration_requests'
            when nm = 'p_id' and f.proname like '%announcement%' then 'announcements'
            when nm = 'p_id' and f.proname like '%assessment%' and f.proname <> 'save_assessment' then 'member_assessments'
            when nm = 'p_id' and f.proname like '%holiday%' then 'national_holidays'
            when nm = 'p_id' and f.proname like '%offer%' and f.proname <> 'admin_save_offer' then 'exceptional_offers'
            when nm = 'p_id' and f.proname = 'person_info' then 'member'
            else null end;
          lit := case when k is null then 'null' else quote_nullable(victims->>k) end || '::uuid';
        elsif ty = 'uuid[]'::regtype then lit := '''{}''::uuid[]';
        elsif ty = 'date'::regtype then lit := 'current_date';
        elsif ty in ('integer'::regtype, 'smallint'::regtype, 'numeric'::regtype) then lit := '1::'||format_type(ty, null);
        elsif ty = 'boolean'::regtype then lit := 'true';
        elsif ty = 'jsonb'::regtype then lit := case when nm in ('p_info','p_scores','p_audience') then '''{}''::jsonb' else '''[]''::jsonb' end;
        elsif ty = 'timestamptz'::regtype then lit := 'now()';
        elsif ty = 'time'::regtype then lit := '''09:00''::time';
        elsif exists (select 1 from pg_enum where enumtypid = ty) then
          lit := quote_literal(case when ty='app_role'::regtype then 'member' when ty='account_status'::regtype then 'active'
                  else (select enumlabel from pg_enum where enumtypid=ty order by enumsortorder limit 1) end) || '::' || format_type(ty, null);
        else lit := '''zz''::'||format_type(ty, null);
        end if;
        args := args || case when i>0 then ', ' else '' end || lit;
      end loop;
      sql := case when f.proretset then format('select count(*)::text from public.%I(%s)', f.proname, args)
                  else format('select left(coalesce(x::text,''NULL''),120) from (select public.%I(%s) as x) q', f.proname, args) end;
      begin
        perform set_config('request.jwt.claims', json_build_object('sub', actor.uid, 'role', 'authenticated')::text, true);
        perform set_config('role', 'authenticated', true);
        execute sql into res;
        perform set_config('role', 'none', true);
        raise exception using errcode = 'ZZ001', message = 'OK ' || coalesce(res,'');
      exception when others then
        perform set_config('role', 'none', true);
        outcome := case when sqlstate = 'ZZ001' then sqlerrm else 'ERR ' || sqlstate || ' ' || left(sqlerrm, 110) end;
      end;
      if not (outcome ~ '^ERR 42501' or outcome ~* '(only (the |a )?(platform )?admin|only active members|not authori[sz]ed|not assigned|members cannot|only admins|you can only|not in your|only the team supervisor)') then
        per := per || jsonb_build_object(f.proname, outcome);
      end if;
    end loop;
    results := results || jsonb_build_object(actor.label, per);
  end loop;
  raise exception 'ZZRESULT %', (results || jsonb_build_object('victims', victims))::text;
end $zz$;
