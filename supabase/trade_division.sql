-- supabase/trade_division.sql
-- One-time update for the "Amitek Supply & Manufacturing" division
-- (Quotation, Proforma Invoice, Tax Invoice, Export Proforma and
-- Third-party Manufacturing Quote, for Amitek Infra and APP Paints).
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
