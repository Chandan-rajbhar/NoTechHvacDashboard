-- ==============================================================================
-- Daily Time-Slot Availability RPC & Booking Capacity Guard
-- Run this in Supabase Dashboard -> SQL Editor to share live per-date
-- slot availability across Admin Dashboard, Website, and Mobile App.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_slot_availability(
  p_date date,
  p_region text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  time_window text,
  start_time text,
  end_time text,
  region text,
  daily_capacity integer,
  booked_count bigint,
  remaining integer,
  base_status text,
  effective_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT
    s.id,
    s.time_window,
    s.start_time,
    s.end_time,
    s.region,
    COALESCE(s.capacity, 0)::integer AS daily_capacity,
    COUNT(r.id) AS booked_count,
    GREATEST(0, COALESCE(s.capacity, 0) - COUNT(r.id))::integer AS remaining,
    COALESCE(s.status, 'Open') AS base_status,
    CASE
      WHEN COALESCE(s.status, 'Open') = 'Disabled' THEN 'Disabled'
      WHEN COALESCE(s.capacity, 0) > 0 AND COUNT(r.id) >= s.capacity THEN 'Full'
      WHEN COALESCE(s.capacity, 0) > 0 AND (COUNT(r.id)::numeric / s.capacity) >= 0.8 THEN 'Almost Full'
      ELSE 'Open'
    END AS effective_status
  FROM public.scheduling_slots s
  LEFT JOIN public.reservations r
    ON r.scheduled_date = p_date
    AND LOWER(TRIM(COALESCE(r.installation_time_slot, ''))) = LOWER(TRIM(COALESCE(s.time_window, '')))
    AND COALESCE(r.status, '') <> 'Cancelled'
    AND (
      LOWER(TRIM(COALESCE(s.region, ''))) IN ('', 'all regions')
      OR LOWER(TRIM(COALESCE(r.region, ''))) = LOWER(TRIM(COALESCE(s.region, '')))
    )
  WHERE
    p_region IS NULL
    OR LOWER(TRIM(COALESCE(s.region, ''))) IN ('all regions', LOWER(TRIM(p_region)))
  GROUP BY s.id, s.time_window, s.start_time, s.end_time, s.region, s.capacity, s.status
  ORDER BY s.start_time ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_slot_availability(date, text) TO anon, authenticated;

-- ==============================================================================
-- Prevent overbooking / disabled-slot booking on reservations insert/update
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.check_slot_capacity_before_booking()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_capacity integer;
  v_status text;
  v_booked integer;
BEGIN
  IF NEW.scheduled_date IS NULL
     OR NEW.installation_time_slot IS NULL
     OR TRIM(NEW.installation_time_slot) = ''
     OR COALESCE(NEW.status, '') = 'Cancelled' THEN
    RETURN NEW;
  END IF;

  -- Skip check if date/slot/region did not change on update
  IF TG_OP = 'UPDATE'
     AND OLD.scheduled_date IS NOT DISTINCT FROM NEW.scheduled_date
     AND OLD.installation_time_slot IS NOT DISTINCT FROM NEW.installation_time_slot
     AND OLD.region IS NOT DISTINCT FROM NEW.region
     AND COALESCE(OLD.status, '') <> 'Cancelled' THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(capacity, 0), COALESCE(status, 'Open')
  INTO v_capacity, v_status
  FROM public.scheduling_slots
  WHERE LOWER(TRIM(time_window)) = LOWER(TRIM(NEW.installation_time_slot))
    AND (
      LOWER(TRIM(COALESCE(region, ''))) IN ('', 'all regions')
      OR LOWER(TRIM(COALESCE(region, ''))) = LOWER(TRIM(COALESCE(NEW.region, '')))
    )
  LIMIT 1;

  IF v_status = 'Disabled' THEN
    RAISE EXCEPTION 'Selected time slot (%) is currently disabled.', NEW.installation_time_slot;
  END IF;

  IF v_capacity IS NOT NULL AND v_capacity > 0 THEN
    SELECT COUNT(*)
    INTO v_booked
    FROM public.reservations
    WHERE scheduled_date = NEW.scheduled_date
      AND LOWER(TRIM(COALESCE(installation_time_slot, ''))) = LOWER(TRIM(NEW.installation_time_slot))
      AND LOWER(TRIM(COALESCE(region, ''))) = LOWER(TRIM(COALESCE(NEW.region, '')))
      AND COALESCE(status, '') <> 'Cancelled'
      AND id <> NEW.id;

    IF v_booked >= v_capacity THEN
      RAISE EXCEPTION 'Selected time slot (%) is full for %.', NEW.installation_time_slot, NEW.scheduled_date;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_slot_capacity ON public.reservations;
CREATE TRIGGER trg_check_slot_capacity
BEFORE INSERT OR UPDATE ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.check_slot_capacity_before_booking();
