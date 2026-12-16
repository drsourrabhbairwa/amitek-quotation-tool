-- supabase/trade_division.sql
-- One-time update for the "Amitek Supply & Manufacturing" division
-- (Quotation, Proforma Invoice, Tax Invoice, Export Proforma and
-- Third-party Manufacturing Quote, for Amitek Infra and APP Paints).
-- Also adds payment tracking (money received against a Proforma or
-- invoice, saved without making a new revision).
-- Safe to run more than once. Nothing in the two existing divisions
-- changes.

-- 1. Allow the new division key 'tr'.
alter table division_data drop constraint if exists division_data_division_key_check;
alter table division_data add constraint division_data_division_key_check
  check (division_key in ('sf', 'wp', 'tr'));

alter table counters drop constraint if exists counters_division_key_check;
alter table counters add constraint counters_division_key_check
  check (division_key in ('sf', 'wp', 'tr'));

alter table quotation_revisions drop constraint if exists quotation_revisions_division_key_check;
alter table quotation_revisions add constraint quotation_revisions_division_key_check
  check (division_key in ('sf', 'wp', 'tr'));

-- 2. Numbering runs separately for each document type and each company
--    (each GSTIN), e.g. 'invoice:aipl_mun', as GST invoices must. So the
--    document type is no longer only 'quotation' or 'proforma'.
alter table counters drop constraint if exists counters_doc_type_check;
alter table counters add constraint counters_doc_type_check
  check (char_length(doc_type) between 1 and 60);

-- 3. The new division's row.
insert into division_data (division_key, systems, quotations, settings)
values ('tr', '[]'::jsonb, '[]'::jsonb, '{}'::jsonb)
on conflict (division_key) do nothing;

-- 4. Payments are saved like the sales status: never overwritten by an
--    editor save, and recording one is not a new revision.
create or replace function upsert_quotation(p_division_key text, p_quotation jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old  jsonb;
  v_new  jsonb;
  v_rev  int;
  v_user text := coalesce(auth.jwt() ->> 'email', auth.jwt() ->> 'sub', 'unknown');
  v_meta text[] := array['revision', 'updatedAt', 'updatedBy', 'createdBy', 'savedAt',
                          'status', 'followUpDate', 'statusNote', 'statusLog', 'payments', 'collectionClosed'];
  -- Sales-tracking fields (status, follow-up) belong to the server copy:
  -- they are changed only through set_quotation_tracking, never by an
  -- editor save that may have been opened before someone changed them.
  -- Payments received are kept the same way (Supply & Manufacturing division).
  v_track text[] := array['status', 'followUpDate', 'statusNote', 'statusLog', 'payments', 'collectionClosed'];
  v_kept  jsonb;
begin
  -- Row lock first, so two people saving the same division at once are
  -- serialized and each one compares against the other's committed save.
  perform 1 from division_data where division_key = p_division_key for update;

  select elem into v_old
  from division_data d, jsonb_array_elements(d.quotations) elem
  where d.division_key = p_division_key and elem ->> 'id' = p_quotation ->> 'id'
  limit 1;

  if v_old is null then
    v_new := p_quotation || jsonb_build_object(
      'revision', 0, 'createdBy', v_user, 'updatedBy', v_user, 'savedAt', now(),
      'status', coalesce(p_quotation ->> 'status', 'sent'));
  elsif (v_old - v_meta) is not distinct from (p_quotation - v_meta) then
    return v_old; -- nothing actually changed
  else
    v_rev := coalesce((v_old ->> 'revision')::int, 0);
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_kept
    from jsonb_each(v_old) where key = any(v_track);
    insert into quotation_revisions (division_key, quotation_id, revision, snapshot, saved_by, saved_at)
    values (p_division_key, p_quotation ->> 'id', v_rev, v_old,
            v_old ->> 'updatedBy', coalesce((v_old ->> 'savedAt')::timestamptz, now()));
    v_new := (p_quotation - v_track) || v_kept || jsonb_build_object(
      'revision', v_rev + 1,
      'createdBy', coalesce(v_old -> 'createdBy', to_jsonb(v_old ->> 'updatedBy'), 'null'::jsonb),
      'updatedBy', v_user,
      'savedAt', now());
  end if;

  update division_data
  set quotations = (
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        from jsonb_array_elements(quotations) elem
        where elem ->> 'id' <> (p_quotation ->> 'id')
      ) || jsonb_build_array(v_new),
      updated_at = now()
  where division_key = p_division_key;

  return v_new;
end;
$$;

create or replace function set_quotation_tracking(p_division_key text, p_quotation_id text, p_patch jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old   jsonb;
  v_new   jsonb;
  v_patch jsonb;
  v_user  text := coalesce(auth.jwt() ->> 'email', auth.jwt() ->> 'sub', 'unknown');
begin
  perform 1 from division_data where division_key = p_division_key for update;

  select elem into v_old
  from division_data d, jsonb_array_elements(d.quotations) elem
  where d.division_key = p_division_key and elem ->> 'id' = p_quotation_id
  limit 1;
  if v_old is null then
    return null;
  end if;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_patch
  from jsonb_each(p_patch) where key in ('status', 'followUpDate', 'statusNote', 'payments', 'collectionClosed');
  if v_patch ? 'status' and (v_patch ->> 'status') not in ('draft', 'sent', 'followup', 'won', 'lost') then
    raise exception 'Unknown status %', v_patch ->> 'status';
  end if;
  if v_patch ? 'payments' then
    if jsonb_typeof(v_patch -> 'payments') <> 'array' then
      raise exception 'payments must be a list';
    end if;
    -- Stamp who recorded each new payment, and when.
    v_patch := v_patch || jsonb_build_object('payments', (
      select coalesce(jsonb_agg(case when e ? 'by' then e else e || jsonb_build_object('by', v_user, 'at', now()) end), '[]'::jsonb)
      from jsonb_array_elements(v_patch -> 'payments') e));
  end if;
  if v_patch ? 'collectionClosed' and jsonb_typeof(v_patch -> 'collectionClosed') <> 'boolean' then
    raise exception 'collectionClosed must be true or false';
  end if;

  v_new := v_old || v_patch;
  if (v_new ->> 'status') is distinct from coalesce(v_old ->> 'status', 'sent') then
    v_new := v_new || jsonb_build_object('statusLog',
      coalesce(v_old -> 'statusLog', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
        'status', v_new ->> 'status', 'by', v_user, 'at', now(), 'note', v_new ->> 'statusNote')));
  end if;

  update division_data
  set quotations = (
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        from jsonb_array_elements(quotations) elem
        where elem ->> 'id' <> p_quotation_id
      ) || jsonb_build_array(v_new),
      updated_at = now()
  where division_key = p_division_key;

  return v_new;
end;
$$;
