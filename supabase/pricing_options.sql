-- ==============================================================================
-- Pricing & Options Table (Single-table store for Dashboard, Website & App)
-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor:
-- https://supabase.com/dashboard/project/ufbaeboabhtzybcuhnag/sql/new
-- ==============================================================================

create table if not exists public.pricing_options (
  key text primary key,
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_pricing_options_updated_at on public.pricing_options;
create trigger trg_pricing_options_updated_at
  before update on public.pricing_options
  for each row execute function public.set_updated_at();

alter table public.pricing_options enable row level security;

-- Public read access so Website & Mobile App can fetch live pricing & options
drop policy if exists "Anyone can view pricing options" on public.pricing_options;
create policy "Anyone can view pricing options"
  on public.pricing_options for select
  using (true);

-- Admin write access for Dashboard CRUD
drop policy if exists "Admins full access on pricing_options" on public.pricing_options;
create policy "Admins full access on pricing_options"
  on public.pricing_options for all
  using (public.is_admin_user())
  with check (public.is_admin_user());
