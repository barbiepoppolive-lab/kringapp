-- m288 (3 Dec): Deals for travellers. FILE ONLY, NOT APPLIED. Apply after the founder says go.
--  1) kr8_coupons: current free codes per service (read by everyone; written only by kr8_coupons_upsert, service role).
--  2) kr8_cashback: split C (decision 146, see m294): one third of the commission to the traveller, one third to the inviter, one third kept by Kring (rows are imported later; no payouts yet).
begin;

-- ---------- coupons ----------
create table if not exists public.kr8_coupons (
  id uuid primary key default gen_random_uuid(),
  service_key text not null,              -- airalo | welcomepickups | klook | radicalstorage | tagthai_bkk | ...
  provider text not null default '',      -- who issued it (partner or "Kring")
  code text,                              -- null = a deal / price without a code
  deal_en text not null default '',
  deal_th text not null default '',
  saving_text_en text not null default '', -- the tile line, e.g. "Unlimited 7 days US$20"
  conditions_en text not null default '',
  source_url text,
  verified_at timestamptz,
  expires_on date,
  status text not null default 'active' check (status in ('active', 'paused', 'expired')),
  created_at timestamptz not null default now(),
  constraint kr8_coupons_len check (char_length(service_key) between 1 and 60 and char_length(coalesce(code, '')) <= 60
    and char_length(deal_en) <= 300 and char_length(deal_th) <= 300 and char_length(saving_text_en) <= 120 and char_length(conditions_en) <= 400),
  constraint kr8_coupons_src check (source_url is null or source_url ~* '^https://')
);
create unique index if not exists kr8_coupons_uq on public.kr8_coupons (service_key, provider, coalesce(code, ''));
create index if not exists kr8_coupons_active_ix on public.kr8_coupons (service_key) where status = 'active';

alter table public.kr8_coupons enable row level security;
drop policy if exists kr8_coupons_read on public.kr8_coupons;
create policy kr8_coupons_read on public.kr8_coupons for select to anon, authenticated using (true);   -- read-only for everyone
revoke all on public.kr8_coupons from public, anon, authenticated;
grant select on public.kr8_coupons to anon, authenticated;
-- no insert/update/delete policy and no write grant: the only write path is kr8_coupons_upsert below

-- active and not expired (read-only, runs as the caller so the policy above applies)
create or replace view public.kr8_coupons_active with (security_invoker = true) as
  select id, service_key, provider, code, deal_en, deal_th, saving_text_en, conditions_en, source_url, verified_at, expires_on
    from public.kr8_coupons
   where status = 'active' and (expires_on is null or expires_on >= (now() at time zone 'Asia/Bangkok')::date);
grant select on public.kr8_coupons_active to anon, authenticated;

-- same list as one JSON array, for the app (SECURITY INVOKER: no elevated rights, anon may read public coupons)
create or replace function public.kr8_coupons_active()
 returns jsonb language sql stable security invoker set search_path to 'public', 'pg_temp'
as $$ select coalesce(jsonb_agg(to_jsonb(v) order by v.service_key, v.verified_at desc nulls last), '[]'::jsonb) from public.kr8_coupons_active v $$;
grant execute on function public.kr8_coupons_active() to anon, authenticated;

-- write path: SERVICE ROLE ONLY. Takes one object or an array of objects; upserts on (service_key, provider, code).
-- (auth.uid() is null for the service role, so the guard is the role check, not the usual "unauthenticated" check.)
create or replace function public.kr8_coupons_upsert(p jsonb)
 returns integer language plpgsql security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb; n integer := 0;
begin
  if coalesce(auth.role(), current_setting('request.jwt.claim.role', true), '') is distinct from 'service_role' then raise exception 'KR8_FORBIDDEN'; end if;
  if p is null or jsonb_typeof(p) not in ('object', 'array') then raise exception 'KR8_BAD_INPUT'; end if;
  for r in select * from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else jsonb_build_array(p) end) loop
    if coalesce(btrim(r->>'service_key'), '') = '' then raise exception 'KR8_BAD_INPUT'; end if;
    insert into public.kr8_coupons as c (service_key, provider, code, deal_en, deal_th, saving_text_en, conditions_en, source_url, verified_at, expires_on, status)
    values (btrim(r->>'service_key'), coalesce(btrim(r->>'provider'), ''), nullif(btrim(coalesce(r->>'code', '')), ''),
            coalesce(r->>'deal_en', ''), coalesce(r->>'deal_th', ''), coalesce(r->>'saving_text_en', ''), coalesce(r->>'conditions_en', ''),
            nullif(r->>'source_url', ''), nullif(r->>'verified_at', '')::timestamptz, nullif(r->>'expires_on', '')::date,
            coalesce(nullif(r->>'status', ''), 'active'))
    on conflict (service_key, provider, coalesce(code, '')) do update set
      deal_en = excluded.deal_en, deal_th = excluded.deal_th, saving_text_en = excluded.saving_text_en, conditions_en = excluded.conditions_en,
      source_url = excluded.source_url, verified_at = excluded.verified_at, expires_on = excluded.expires_on, status = excluded.status;
    n := n + 1;
  end loop;
  return n;
end $function$;
revoke execute on function public.kr8_coupons_upsert(jsonb) from public, anon, authenticated;
grant execute on function public.kr8_coupons_upsert(jsonb) to service_role;

-- ---------- cashback ----------
create table if not exists public.kr8_cashback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  member_no integer,
  provider text not null,
  booking_ref text not null,
  commission_thb numeric(12, 2) not null check (commission_thb >= 0),    -- what Kring earned on the booking
  cashback_thb numeric(12, 2) generated always as (round(commission_thb * 0.5, 2)) stored,   -- m294 replaces this with the traveller's third
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'paid')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  paid_at timestamptz,
  unique (provider, booking_ref)
);
create index if not exists kr8_cashback_user_ix on public.kr8_cashback (user_id, status);
alter table public.kr8_cashback enable row level security;
drop policy if exists kr8_cashback_own on public.kr8_cashback;
create policy kr8_cashback_own on public.kr8_cashback for select to authenticated using (user_id = auth.uid());
revoke all on public.kr8_cashback from public, anon, authenticated;
grant select on public.kr8_cashback to authenticated;
-- rows are written by the service role (a later import of partner conversions; none are imported now). Payouts are not built.

create or replace function public.kr8_my_cashback()
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select jsonb_build_object(
    'pending_thb',   coalesce(sum(cashback_thb) filter (where status = 'pending'), 0),
    'confirmed_thb', coalesce(sum(cashback_thb) filter (where status = 'confirmed'), 0),
    'paid_thb',      coalesce(sum(cashback_thb) filter (where status = 'paid'), 0),
    'bookings',      count(*))
    into r from public.kr8_cashback where user_id is not distinct from auth.uid();
  return r;
end $function$;
revoke execute on function public.kr8_my_cashback() from public, anon;
grant execute on function public.kr8_my_cashback() to authenticated;

commit;
