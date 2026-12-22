-- ==============================================================================
-- Units, Compartments, Installed Units & Post-Install Maintenance Schema
-- Idempotent migration for No-Tech HVAC (Dashboard & App)
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. Compartments Catalog (replaces MockService static compartments)
create table if not exists public.compartments (
  id text primary key,
  name text not null,
  category text not null default 'Mechanical Subsystem',
  replacement_cycle text not null default '5-7 Years',
  health integer not null default 100,
  stock_count integer not null default 20,
  price numeric(10, 2) not null default 850,
  status text not null default 'Active',
  icon_name text not null default 'Box',
  description text not null default '',
  specs text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.compartments drop column if exists rfid_tag;
alter table public.compartments drop column if exists short_name;

drop trigger if exists trg_compartments_updated_at on public.compartments;
create trigger trg_compartments_updated_at
  before update on public.compartments
  for each row execute function public.set_updated_at();

-- Seed standard 4 modular compartments (idempotent)
insert into public.compartments (
  id, name, category, replacement_cycle, health, stock_count, price, status, icon_name, description, specs
) values
  (
    'comp-blower',
    'Blower Compartment',
    'Mechanical Subsystem',
    '7-10 Years',
    100,
    42,
    850.00,
    'Active',
    'Wind',
    'Tool-free slide-out high-efficiency ECM blower bay with auto-balancing airflow.',
    '208/230V · 400–2000 CFM · <15 min swap'
  ),
  (
    'comp-heating',
    'Heating Compartment',
    'Combustion & Thermal',
    '8-10 Years',
    100,
    31,
    920.00,
    'Active',
    'Flame',
    'Plug-and-play staged heating module supporting upflow, downflow, and horizontal configurations.',
    '5–20 kW Staged · Thermal Cutout · Auto-Detect'
  ),
  (
    'comp-coil',
    'Evaporator Coil Compartment',
    'Thermal & Refrigerant',
    '10-12 Years',
    100,
    28,
    1250.00,
    'Active',
    'Snowflake',
    'Factory-sealed zero-braze evaporator coil bay with quick-latch refrigerant couplings.',
    '2.0–5.0 Ton · R-454B / R-410A · Zero Brazing'
  ),
  (
    'comp-filter',
    'Filtration Compartment',
    'Filtration & Airflow',
    '3-6 Months',
    100,
    120,
    145.00,
    'Active',
    'ShieldCheck',
    'Quick-latch MERV-13 media bay with differential pressure monitoring for timely filter swaps.',
    'MERV-13 · Low Static Drop · 2 min swap'
  )
on conflict (id) do update set
  name = excluded.name;

-- 2. Installed & Assembled Units (Step 2 Assembly -> Step 5 Installed Registry)
create table if not exists public.installed_units (
  id uuid primary key default gen_random_uuid(),
  unit_serial text unique not null,
  reservation_id uuid unique references public.reservations(id) on delete set null,
  customer_id uuid,
  customer_name text not null default '',
  customer_email text not null default '',
  install_address text not null default '',
  region text not null default '',
  contractor_id uuid references public.contractors(id) on delete set null,
  contractor_name text not null default '',
  tonnage text not null default '3.0 Ton',
  airflow_config text not null default 'Upflow',
  assembly_status text not null default 'Assembling'
    check (assembly_status in ('Queued', 'Assembling', 'Tagged', 'Shipped', 'At Depot', 'Installed')),
  bay_rfids jsonb not null default '[]'::jsonb,
  installed_at timestamptz,
  warranty_expires_at timestamptz,
  last_service_at timestamptz,
  next_service_due timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_installed_units_customer on public.installed_units(customer_id);
create index if not exists idx_installed_units_contractor on public.installed_units(contractor_id);
create index if not exists idx_installed_units_status on public.installed_units(assembly_status);

drop trigger if exists trg_installed_units_updated_at on public.installed_units;
create trigger trg_installed_units_updated_at
  before update on public.installed_units
  for each row execute function public.set_updated_at();

-- 3. Post-Install Maintenance & Modular Bay Swaps (Step 6)
create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text unique not null default ('MNT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  unit_id uuid references public.installed_units(id) on delete cascade,
  unit_serial text not null default '',
  customer_id uuid,
  customer_name text not null default '',
  install_address text not null default '',
  contractor_id uuid references public.contractors(id) on delete set null,
  contractor_name text not null default '',
  request_type text not null default 'Preventive'
    check (request_type in ('Preventive', 'Bay Swap')),
  bay_type text not null default 'MERV-13 Filtration',
  issue_notes text not null default '',
  status text not null default 'Requested'
    check (status in ('Requested', 'Scheduled', 'In Progress', 'Completed', 'Cancelled')),
  scheduled_date text,
  time_slot text,
  old_rfid_tag text not null default '',
  new_rfid_tag text not null default '',
  delta_t numeric(5, 2),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_maintenance_requests_unit on public.maintenance_requests(unit_id);
create index if not exists idx_maintenance_requests_customer on public.maintenance_requests(customer_id);
create index if not exists idx_maintenance_requests_contractor on public.maintenance_requests(contractor_id);
create index if not exists idx_maintenance_requests_status on public.maintenance_requests(status);

drop trigger if exists trg_maintenance_requests_updated_at on public.maintenance_requests;
create trigger trg_maintenance_requests_updated_at
  before update on public.maintenance_requests
  for each row execute function public.set_updated_at();

-- 4. RLS Policies
alter table public.compartments enable row level security;
alter table public.installed_units enable row level security;
alter table public.maintenance_requests enable row level security;

drop policy if exists "Authenticated read compartments" on public.compartments;
create policy "Authenticated read compartments"
  on public.compartments for select to authenticated using (true);

drop policy if exists "Authenticated write compartments" on public.compartments;
create policy "Authenticated write compartments"
  on public.compartments for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated read installed_units" on public.installed_units;
create policy "Authenticated read installed_units"
  on public.installed_units for select to authenticated using (true);

drop policy if exists "Authenticated write installed_units" on public.installed_units;
create policy "Authenticated write installed_units"
  on public.installed_units for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated read maintenance_requests" on public.maintenance_requests;
create policy "Authenticated read maintenance_requests"
  on public.maintenance_requests for select to authenticated using (true);

drop policy if exists "Authenticated write maintenance_requests" on public.maintenance_requests;
create policy "Authenticated write maintenance_requests"
  on public.maintenance_requests for all to authenticated using (true) with check (true);

-- 5. Auto-Sync Installed / Assembled Units from Reservations
create or replace function public.sync_installed_unit_from_reservation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stage text;
  v_serial text;
  v_rfids jsonb;
  v_suffix text;
begin
  if new.production_stage = 'Reservation' and new.status = 'Queued' then
    return new;
  end if;

  v_stage := case
    when new.production_stage = 'Installed' or new.status = 'Completed' then 'Installed'
    when new.production_stage = 'Ready' or new.status = 'Scheduled' then 'At Depot'
    when new.production_stage = 'Quality Check' then 'Tagged'
    else 'Assembling'
  end;

  v_suffix := upper(substr(replace(new.id::text, '-', ''), 1, 6));
  v_serial := 'NT-' || v_suffix;
  v_rfids := jsonb_build_array(
    jsonb_build_object('bay', 'Blower Compartment', 'rfidTag', case when v_stage = 'Assembling' then 'Pending' else 'RFID-NT-BLW-' || substr(v_suffix, 1, 4) end, 'verified', v_stage = 'Installed'),
    jsonb_build_object('bay', 'Heating Compartment', 'rfidTag', case when v_stage = 'Assembling' then 'Pending' else 'RFID-NT-HEAT-' || substr(v_suffix, 1, 4) end, 'verified', v_stage = 'Installed'),
    jsonb_build_object('bay', 'Evaporator Coil Compartment', 'rfidTag', case when v_stage = 'Assembling' then 'Pending' else 'RFID-NT-COIL-' || substr(v_suffix, 1, 4) end, 'verified', v_stage = 'Installed'),
    jsonb_build_object('bay', 'Filtration Compartment', 'rfidTag', case when v_stage = 'Assembling' then 'Pending' else 'RFID-NT-FILT-' || substr(v_suffix, 1, 4) end, 'verified', v_stage = 'Installed')
  );

  insert into public.installed_units (
    unit_serial,
    reservation_id,
    customer_id,
    customer_name,
    customer_email,
    install_address,
    region,
    contractor_id,
    contractor_name,
    tonnage,
    airflow_config,
    assembly_status,
    bay_rfids,
    installed_at,
    warranty_expires_at,
    last_service_at,
    next_service_due
  ) values (
    v_serial,
    new.id,
    new.customer_id,
    coalesce(new.customer_name, 'Customer'),
    coalesce(new.customer_email, ''),
    coalesce(new.address, ''),
    coalesce(new.region, ''),
    new.assigned_contractor_id,
    coalesce(new.assigned_contractor_name, ''),
    coalesce(new.tonnage, '3.0 Ton'),
    coalesce(new.configuration, 'Upflow'),
    v_stage,
    v_rfids,
    case when v_stage = 'Installed' then coalesce(new.updated_at, now()) else null end,
    case when v_stage = 'Installed' then coalesce(new.updated_at, now()) + interval '10 years' else null end,
    case when v_stage = 'Installed' then coalesce(new.updated_at, now()) else null end,
    case when v_stage = 'Installed' then coalesce(new.updated_at, now()) + interval '6 months' else null end
  )
  on conflict (reservation_id) do update set
    customer_id = coalesce(excluded.customer_id, public.installed_units.customer_id),
    customer_name = excluded.customer_name,
    customer_email = coalesce(nullif(excluded.customer_email, ''), public.installed_units.customer_email),
    install_address = coalesce(nullif(excluded.install_address, ''), public.installed_units.install_address),
    region = coalesce(nullif(excluded.region, ''), public.installed_units.region),
    contractor_id = coalesce(excluded.contractor_id, public.installed_units.contractor_id),
    contractor_name = coalesce(nullif(excluded.contractor_name, ''), public.installed_units.contractor_name),
    tonnage = excluded.tonnage,
    airflow_config = excluded.airflow_config,
    assembly_status = case
      when public.installed_units.assembly_status = 'Installed' then 'Installed'
      else excluded.assembly_status
    end,
    installed_at = coalesce(public.installed_units.installed_at, excluded.installed_at),
    warranty_expires_at = coalesce(public.installed_units.warranty_expires_at, excluded.warranty_expires_at),
    last_service_at = coalesce(public.installed_units.last_service_at, excluded.last_service_at),
    next_service_due = coalesce(public.installed_units.next_service_due, excluded.next_service_due),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists trg_sync_installed_unit_from_reservation on public.reservations;
create trigger trg_sync_installed_unit_from_reservation
  after insert or update of production_stage, status, assigned_contractor_id, assigned_contractor_name, address, region, tonnage, configuration
  on public.reservations
  for each row execute function public.sync_installed_unit_from_reservation();

-- Backfill existing reservations already past 'Reservation' stage
insert into public.installed_units (
  unit_serial,
  reservation_id,
  customer_id,
  customer_name,
  customer_email,
  install_address,
  region,
  contractor_id,
  contractor_name,
  tonnage,
  airflow_config,
  assembly_status,
  bay_rfids,
  installed_at,
  warranty_expires_at,
  last_service_at,
  next_service_due
)
select
  'NT-' || upper(substr(replace(r.id::text, '-', ''), 1, 6)),
  r.id,
  r.customer_id,
  coalesce(r.customer_name, 'Customer'),
  coalesce(r.customer_email, ''),
  coalesce(r.address, ''),
  coalesce(r.region, ''),
  r.assigned_contractor_id,
  coalesce(r.assigned_contractor_name, ''),
  coalesce(r.tonnage, '3.0 Ton'),
  coalesce(r.configuration, 'Upflow'),
  case
    when r.production_stage = 'Installed' or r.status = 'Completed' then 'Installed'
    when r.production_stage = 'Ready' or r.status = 'Scheduled' then 'At Depot'
    when r.production_stage = 'Quality Check' then 'Tagged'
    else 'Assembling'
  end,
  jsonb_build_array(
    jsonb_build_object('bay', 'Blower Compartment', 'rfidTag', 'RFID-NT-BLW-' || upper(substr(replace(r.id::text, '-', ''), 1, 4)), 'verified', r.status = 'Completed'),
    jsonb_build_object('bay', 'Heating Compartment', 'rfidTag', 'RFID-NT-HEAT-' || upper(substr(replace(r.id::text, '-', ''), 1, 4)), 'verified', r.status = 'Completed'),
    jsonb_build_object('bay', 'Evaporator Coil Compartment', 'rfidTag', 'RFID-NT-COIL-' || upper(substr(replace(r.id::text, '-', ''), 1, 4)), 'verified', r.status = 'Completed'),
    jsonb_build_object('bay', 'Filtration Compartment', 'rfidTag', 'RFID-NT-FILT-' || upper(substr(replace(r.id::text, '-', ''), 1, 4)), 'verified', r.status = 'Completed')
  ),
  case when r.status = 'Completed' then coalesce(r.updated_at, now()) else null end,
  case when r.status = 'Completed' then coalesce(r.updated_at, now()) + interval '10 years' else null end,
  case when r.status = 'Completed' then coalesce(r.updated_at, now()) else null end,
  case when r.status = 'Completed' then coalesce(r.updated_at, now()) + interval '6 months' else null end
from public.reservations r
where r.production_stage <> 'Reservation' or r.status in ('In Production', 'Scheduled', 'Completed')
on conflict (reservation_id) do nothing;

-- 7. Auto-deduct warehouse stock (-1) when a unit enters Assembly or completes a Bay Swap
create or replace function public.deduct_compartment_stock_on_unit_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.compartments
  set stock_count = greatest(0, stock_count - 1),
      updated_at = now()
  where id in ('comp-blower', 'comp-heating', 'comp-coil', 'comp-filter');
  return new;
end;
$$;

drop trigger if exists trg_deduct_compartment_stock_on_unit_insert on public.installed_units;
create trigger trg_deduct_compartment_stock_on_unit_insert
  after insert on public.installed_units
  for each row execute function public.deduct_compartment_stock_on_unit_insert();

create or replace function public.deduct_compartment_stock_on_bay_swap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bay text := lower(coalesce(new.bay_type, ''));
  v_comp_id text;
begin
  if new.request_type = 'Bay Swap'
     and new.status = 'Completed'
     and old.status is distinct from 'Completed' then
    v_comp_id := case
      when v_bay like '%blower%' then 'comp-blower'
      when v_bay like '%heat%' then 'comp-heating'
      when v_bay like '%coil%' or v_bay like '%evap%' then 'comp-coil'
      when v_bay like '%filt%' or v_bay like '%merv%' then 'comp-filter'
      else null
    end;

    if v_comp_id is not null then
      update public.compartments
      set stock_count = greatest(0, stock_count - 1),
          updated_at = now()
      where id = v_comp_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_deduct_compartment_stock_on_bay_swap on public.maintenance_requests;
create trigger trg_deduct_compartment_stock_on_bay_swap
  after update on public.maintenance_requests
  for each row execute function public.deduct_compartment_stock_on_bay_swap();
