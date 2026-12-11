-- ==============================================================================
-- No-Tech HVAC Admin Console — Initial PostgreSQL Schema & RLS Policies
-- ==============================================================================
-- Run this script in your Supabase Dashboard -> SQL Editor (or via Supabase CLI).
-- It creates core domain tables, audit triggers, auth profile sync, and RLS.
-- ==============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- ==============================================================================
-- 1. Shared Trigger Functions
-- ==============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
  
-- ==============================================================================
-- 2. Users (Linked 1:1 with auth.users)
-- ==============================================================================
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text unique not null,
  role text not null default 'Operator'
    check (role in ('Super Admin', 'Operations Manager', 'LM Reviewer', 'Contractor', 'Investor', 'Customer', 'Operator')),
  status text not null default 'Active'
    check (status in ('Active', 'Inactive')),
  phone text,
  avatar_url text,
  last_login timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- Helper for RLS policies: checks if current authenticated user is an admin/staff
create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users
    where id = auth.uid()
      and role in ('Super Admin', 'Operations Manager', 'LM Reviewer')
  );
$$;

-- Auto-create user row when a new user signs up in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
 
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Sync real last_sign_in_at from auth.users to public.users.last_login
create or replace function public.sync_user_last_login()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users
  set last_login = new.last_sign_in_at
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_last_login on auth.users;
create trigger on_auth_user_last_login
  after insert or update of last_sign_in_at on auth.users
  for each row
  when (new.last_sign_in_at is not null)
  execute function public.sync_user_last_login();

-- Cascade-delete auth.users when a public.users row is deleted
create or replace function public.handle_public_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  delete from auth.users where id = old.id;
  return old;
end;
$$;

drop trigger if exists on_public_user_deleted on public.users;
create trigger on_public_user_deleted
  after delete on public.users
  for each row execute function public.handle_public_user_deleted();

-- ==============================================================================
-- 3. Customers (Linked 1:1 with public.users via user_id)
-- ==============================================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references public.users(id) on delete cascade,
  customer_code text unique,
  address text,
  city text,
  state text,
  zip text,
  region text,
  property_sqft integer,
  tonnage text,
  configuration text,
  panel_color text default '#373A3C',
  panel_color_name text default 'Dark Gray (Default)',
  batch_number text,
  reservation_fee_paid boolean not null default false,
  estimated_fulfillment_date date,
  assigned_contractor_id uuid,
  assigned_contractor_name text,
  install_status text not null default 'Pending'
    check (install_status in ('Pending', 'In Production', 'Scheduled', 'Installed', 'Deactivated')),
  scheduled_date date,
  scheduled_slot text,
  unselect_history jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_user_id on public.customers(user_id);

create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- Auto-sync linked customer row whenever a user's role is 'Customer'
create or replace function public.sync_customer_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'Customer' then
    insert into public.customers (user_id, customer_code)
    values (
      new.id,
      'CUST-' || upper(substr(replace(new.id::text, '-', ''), 1, 6))
    )
    on conflict (user_id) do nothing;
  elsif tg_op = 'UPDATE' and old.role = 'Customer' and new.role <> 'Customer' then
    delete from public.customers where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_user_customer_role_sync on public.users;
create trigger on_user_customer_role_sync
  after insert or update of role on public.users
  for each row execute function public.sync_customer_user_role();

-- Cascade-delete public.users (and auth.users via on_public_user_deleted) when a customer row is deleted directly
create or replace function public.handle_customer_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.users
  where id = old.user_id
    and role = 'Customer';
  return old;
end;
$$;

drop trigger if exists on_customer_deleted on public.customers;
create trigger on_customer_deleted
  after delete on public.customers
  for each row execute function public.handle_customer_deleted();

-- ==============================================================================
-- 4. Contractors
-- ==============================================================================
create table if not exists public.contractors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.users(id) on delete cascade,
  external_ref text unique,
  company_name text not null,
  contact_name text not null,
  email text not null,
  phone text,
  region text,
  business_address text,
  shipping_address text,
  epa_license text,
  state_license text,
  experience_years integer not null default 0,
  distance_miles numeric(6, 1) not null default 0,
  insurance_carrier text,
  specialties text,
  epa_certified boolean not null default false,
  coi_verified boolean not null default false,
  questionnaire_score integer not null default 0,
  documents jsonb not null default '[]'::jsonb,
  rejection_reason text,
  approval_status text not null default 'Pending'
    check (approval_status in ('Pending', 'Approved', 'Rejected', 'Suspended')),
  availability_status text not null default 'Available',
  rating numeric(3, 2) default 0.00,
  review_count integer not null default 0,
  unselect_count integer not null default 0,
  completed_jobs integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contractors_user_id on public.contractors(user_id);
create index if not exists idx_contractors_status on public.contractors(approval_status);

create trigger trg_contractors_updated_at
  before update on public.contractors
  for each row execute function public.set_updated_at();

-- Auto-sync linked contractor row whenever a user's role is 'Contractor'
create or replace function public.sync_contractor_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'Contractor' then
    insert into public.contractors (user_id, contact_name, company_name, email, phone, availability_status)
    values (
      new.id,
      coalesce(nullif(trim(new.full_name), ''), split_part(new.email, '@', 1)),
      coalesce(nullif(trim(new.full_name), ''), split_part(new.email, '@', 1)),
      new.email,
      new.phone,
      case when new.status = 'Inactive' then 'Inactive' else 'Available' end
    )
    on conflict (user_id) do update
      set contact_name = excluded.contact_name,
          email = excluded.email,
          phone = coalesce(excluded.phone, public.contractors.phone),
          availability_status = case
            when new.status = 'Inactive' then 'Inactive'
            when public.contractors.availability_status = 'Inactive' then 'Available'
            else public.contractors.availability_status
          end;
  elsif tg_op = 'UPDATE' and old.role = 'Contractor' and new.role <> 'Contractor' then
    delete from public.contractors where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_user_contractor_role_sync on public.users;
create trigger on_user_contractor_role_sync
  after insert or update of role, full_name, email, phone, status on public.users
  for each row execute function public.sync_contractor_user_role();

-- Cascade-delete public.users (and auth.users via on_public_user_deleted) when a contractor row is deleted directly
create or replace function public.handle_contractor_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.user_id is not null then
    delete from public.users
    where id = old.user_id
      and role = 'Contractor';
  end if;
  return old;
end;
$$;

drop trigger if exists on_contractor_deleted on public.contractors;
create trigger on_contractor_deleted
  after delete on public.contractors
  for each row execute function public.handle_contractor_deleted();

-- ==============================================================================
-- 5. Reservations & Batch Tracking
-- ==============================================================================
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  batch_code text unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_email text,
  customer_phone text,
  address text,
  region text not null default 'Northern California Regional Hub',
  tonnage text not null,
  configuration text not null,
  color_code text default '#373A3C',
  color_name text default 'Dark Gray (Default)',
  information_source text default 'Homeowner',
  installation_environment text default 'Closet',
  production_stage text not null default 'Reservation',
  production_progress integer not null default 0,
  fee_status text not null default 'Pending',
  status text not null default 'Queued'
    check (status in (
      'Queued', 'In Production', 'Scheduled', 'Completed', 'On Hold', 'Cancelled'
    )),
  total_amount numeric(12, 2) not null default 0,
  deposit_paid numeric(12, 2) not null default 0,
  estimated_fulfillment date,
  scheduled_date date,
  installation_time_slot text,
  assigned_contractor_id uuid references public.contractors(id) on delete set null,
  assigned_contractor_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reservations_status on public.reservations(status);
create index if not exists idx_reservations_customer on public.reservations(customer_id);

create trigger trg_reservations_updated_at
  before update on public.reservations
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 6. Installations & Quality Control (QC)
-- ==============================================================================
create table if not exists public.installations_qc (
  id uuid primary key default gen_random_uuid(),
  job_code text unique not null,
  reservation_id uuid references public.reservations(id) on delete set null,
  contractor_id uuid references public.contractors(id) on delete set null,
  contractor_name text,
  customer_name text not null,
  location text,
  scheduled_date date,
  time_slot text,
  delta_t numeric(5, 2),
  airflow_cfm numeric(7, 2),
  return_temp numeric(5, 2),
  supply_temp numeric(5, 2),
  rfid_logs jsonb not null default '[]'::jsonb,
  completion_photos jsonb not null default '[]'::jsonb,
  qc_cert_id text,
  flag_reason text,
  qc_status text not null default 'Pending Review'
    check (qc_status in ('Pending Review', 'Passed', 'Flagged', 'Correction Submitted')),
  notes text,
  inspected_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_installations_qc_status on public.installations_qc(qc_status);

create trigger trg_installations_qc_updated_at
  before update on public.installations_qc
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 7. Payments
-- ==============================================================================
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  transaction_ref text unique not null,
  reservation_id uuid references public.reservations(id) on delete set null,
  payer_name text not null,
  amount numeric(12, 2) not null,
  payment_type text not null default 'Deposit',
  status text not null default 'Completed'
    check (status in ('Pending', 'Completed', 'Failed', 'Refunded')),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ==============================================================================
-- 8. Investors & Allocation Requests
-- ==============================================================================
create table if not exists public.investors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.users(id) on delete cascade,
  name text not null,
  firm text,
  investor_type text default 'Angel',
  email text not null,
  location text,
  tier text,
  committed_amount numeric(14, 2) not null default 0,
  accreditation text not null default 'Pending'
    check (accreditation in ('Verified', 'Pending', 'Rejected')),
  status text not null default 'Active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_investors_user_id on public.investors(user_id);

create trigger trg_investors_updated_at
  before update on public.investors
  for each row execute function public.set_updated_at();

-- Auto-sync linked investor row whenever a user's role is 'Investor'
create or replace function public.sync_investor_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'Investor' then
    insert into public.investors (user_id, name, email, status)
    values (
      new.id,
      coalesce(nullif(trim(new.full_name), ''), split_part(new.email, '@', 1)),
      new.email,
      coalesce(new.status, 'Active')
    )
    on conflict (user_id) do update
      set name = excluded.name,
          email = excluded.email,
          status = excluded.status;
  elsif tg_op = 'UPDATE' and old.role = 'Investor' and new.role <> 'Investor' then
    delete from public.investors where user_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_user_investor_role_sync on public.users;
create trigger on_user_investor_role_sync
  after insert or update of role, full_name, email, status on public.users
  for each row execute function public.sync_investor_user_role();

-- Cascade-delete public.users (and auth.users via on_public_user_deleted) when an investor row is deleted directly
create or replace function public.handle_investor_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.user_id is not null then
    delete from public.users
    where id = old.user_id
      and role = 'Investor';
  end if;
  return old;
end;
$$;

drop trigger if exists on_investor_deleted on public.investors;
create trigger on_investor_deleted
  after delete on public.investors
  for each row execute function public.handle_investor_deleted();

create table if not exists public.allocation_requests (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid references public.investors(id) on delete cascade,
  round_name text not null,
  requested_amount numeric(14, 2) not null,
  status text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_allocation_requests_updated_at
  before update on public.allocation_requests
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 9. System Settings (Key/Value JSONB)
-- ==============================================================================
create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger trg_system_settings_updated_at
  before update on public.system_settings
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 10. Row Level Security (RLS)
-- ==============================================================================
alter table public.users enable row level security;
alter table public.customers enable row level security;
alter table public.contractors enable row level security;
alter table public.reservations enable row level security;
alter table public.installations_qc enable row level security;
alter table public.payments enable row level security;
alter table public.investors enable row level security;
alter table public.allocation_requests enable row level security;
alter table public.system_settings enable row level security;

-- Users: users can view/update their own row; admins can manage all users
create policy "Users can view own row"
  on public.users for select
  using (auth.uid() = id or public.is_admin_user());

create policy "Users can update own row"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Admins can manage all users"
  on public.users for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- Admin-managed domain tables
create policy "Admins full access on customers"
  on public.customers for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Customers can view own record"
  on public.customers for select
  using (auth.uid() = user_id);

create policy "Admins full access on contractors"
  on public.contractors for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on reservations"
  on public.reservations for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on installations_qc"
  on public.installations_qc for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on payments"
  on public.payments for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on investors"
  on public.investors for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on allocation_requests"
  on public.allocation_requests for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

create policy "Admins full access on system_settings"
  on public.system_settings for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- ==============================================================================
-- Service Regions (Hubs for Checkout & Contractor Matching)
-- ==============================================================================
create table if not exists public.regions (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  code text not null,
  state text not null,
  country text not null default 'United States',
  timezone text,
  cities text[] not null default '{}',
  zip_codes text[] not null default '{}',
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_regions_updated_at
  before update on public.regions
  for each row execute function public.set_updated_at();

alter table public.regions enable row level security;

create policy "Anyone can view active regions"
  on public.regions for select
  using (is_active = true);

create policy "Admins full access on regions"
  on public.regions for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- ==============================================================================
-- Scheduling Time Slots (3-Hour Dispatch Windows)
-- ==============================================================================
create table if not exists public.scheduling_slots (
  id uuid primary key default gen_random_uuid(),
  time_window text not null,
  region text not null default 'All Regions',
  capacity integer not null default 100,
  booked_jobs integer not null default 0,
  status text not null default 'Open'
    check (status in ('Open', 'Almost Full', 'Full', 'Disabled')),
  start_time text,
  end_time text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_scheduling_slots_updated_at
  before update on public.scheduling_slots
  for each row execute function public.set_updated_at();

alter table public.scheduling_slots enable row level security;

create policy "Anyone can view open scheduling slots"
  on public.scheduling_slots for select
  using (status <> 'Disabled');

create policy "Admins full access on scheduling_slots"
  on public.scheduling_slots for all
  using (public.is_admin_user())
  with check (public.is_admin_user());

-- Safe incremental column additions for existing databases
alter table public.contractors
  add column if not exists questionnaire_score integer not null default 0,
  add column if not exists documents jsonb not null default '[]'::jsonb,
  add column if not exists rejection_reason text;

alter table public.reservations
  add column if not exists assigned_contractor_id uuid references public.contractors(id) on delete set null,
  add column if not exists assigned_contractor_name text;

alter table public.installations_qc
  add column if not exists reservation_id uuid references public.reservations(id) on delete set null,
  add column if not exists contractor_name text,
  add column if not exists scheduled_date date,
  add column if not exists time_slot text,
  add column if not exists airflow_cfm numeric(7, 2),
  add column if not exists return_temp numeric(5, 2),
  add column if not exists supply_temp numeric(5, 2),
  add column if not exists rfid_logs jsonb not null default '[]'::jsonb,
  add column if not exists completion_photos jsonb not null default '[]'::jsonb,
  add column if not exists qc_cert_id text,
  add column if not exists flag_reason text;

create index if not exists idx_installations_qc_reservation_id
  on public.installations_qc(reservation_id);
