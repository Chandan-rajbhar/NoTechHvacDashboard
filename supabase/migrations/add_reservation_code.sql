-- Add human-readable reservation_code (e.g. NT-RES-2026-0068) to public.reservations
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS reservation_code TEXT;

-- Backfill existing reservations
UPDATE public.reservations
SET reservation_code =
  'NT-RES-' ||
  EXTRACT(YEAR FROM COALESCE(created_at, NOW()))::INT::TEXT ||
  '-' ||
  UPPER(REPLACE(SUBSTR(id::TEXT, 1, 8), '-', ''))
WHERE reservation_code IS NULL OR TRIM(reservation_code) = '';

CREATE INDEX IF NOT EXISTS idx_reservations_reservation_code
  ON public.reservations (reservation_code);

-- Auto-populate reservation_code on future inserts if not provided
CREATE OR REPLACE FUNCTION public.set_reservation_code_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.reservation_code IS NULL OR TRIM(NEW.reservation_code) = '' THEN
    NEW.reservation_code :=
      'NT-RES-' ||
      EXTRACT(YEAR FROM COALESCE(NEW.created_at, NOW()))::INT::TEXT ||
      '-' ||
      UPPER(REPLACE(SUBSTR(NEW.id::TEXT, 1, 8), '-', ''))
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_reservation_code ON public.reservations;
CREATE TRIGGER trg_set_reservation_code
  BEFORE INSERT ON public.reservations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_reservation_code_on_insert();
