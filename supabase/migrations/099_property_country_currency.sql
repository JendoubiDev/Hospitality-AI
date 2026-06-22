-- 099_property_country_currency.sql
-- Swiss market support (spec 2026-06-06): first-class country + currency on properties.
-- currency drives the whole money chain (checkout, widget, manager UI, emails, stats).
-- country will later gate compliance modules (Alloggiati vs Meldewesen) — sub-project 4.

alter table properties
  add column if not exists country text,
  add column if not exists currency text not null default 'EUR'
    check (currency in ('EUR', 'CHF'));

comment on column properties.country is
  'ISO-2 country code (IT, CH, DE, FR, ...). Drives compliance-module gating and currency default. NULL = not yet confirmed by host.';
comment on column properties.currency is
  'Booking currency for this property. EUR or CHF. Changing it does NOT convert existing prices.';

-- Backfill: the legacy signal is settings->>''currency'' (written ad-hoc, read by checkout).
update properties
  set currency = 'CHF', country = coalesce(country, 'CH')
  where lower(coalesce(settings->>'currency', '')) = 'chf';
