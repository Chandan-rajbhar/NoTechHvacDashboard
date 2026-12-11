-- ==============================================================================
-- Stripe Payments Schema Upgrade for public.payments
-- Safe & idempotent migration for No-Tech HVAC (App, Website & Admin Dashboard)
-- ==============================================================================

alter table public.payments
  add column if not exists customer_id uuid,
  add column if not exists currency text not null default 'USD',
  add column if not exists payment_method text default 'Credit Card',
  add column if not exists receipt_number text,
  add column if not exists transaction_reference text,
  add column if not exists transaction_id text,
  add column if not exists failure_reason text,
  add column if not exists gateway_response jsonb,
  add column if not exists payment_date timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- Ensure unique lookup on transaction_ref for webhook idempotency
create unique index if not exists idx_payments_transaction_ref_unique
  on public.payments (transaction_ref);

create index if not exists idx_payments_reservation_id
  on public.payments (reservation_id);

create index if not exists idx_payments_customer_id
  on public.payments (customer_id);

-- Normalize status constraint to accept both legacy ('Confirmed'/'Completed') and normalized ('Paid') values
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments
  add constraint payments_status_check
  check (status in ('Pending', 'Processing', 'Confirmed', 'Paid', 'Completed', 'Failed', 'Refunded'));

-- Allow authenticated customers to read their own payment records
drop policy if exists "Customers can view own payments" on public.payments;
create policy "Customers can view own payments"
  on public.payments for select
  using (
    auth.uid() = customer_id
    or exists (
      select 1
      from public.reservations r
      left join public.customers c on c.id = r.customer_id
      where r.id = payments.reservation_id
        and (c.user_id = auth.uid() or r.customer_id = auth.uid())
    )
  );
