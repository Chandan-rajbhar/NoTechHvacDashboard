-- Add contractor reschedule proposal fields to public.reservations
-- Allows contractors to propose a new installation date/slot for customer approval
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS proposed_installation_date TEXT,
  ADD COLUMN IF NOT EXISTS proposed_time_slot TEXT,
  ADD COLUMN IF NOT EXISTS reschedule_status TEXT,
  ADD COLUMN IF NOT EXISTS reschedule_requested_by TEXT,
  ADD COLUMN IF NOT EXISTS reschedule_requested_at TIMESTAMPTZ;
