-- Stop assigning reservation queue positions while preserving legacy data for compatibility.
ALTER TABLE public.reservations
  ALTER COLUMN queue_position DROP DEFAULT;

DROP FUNCTION IF EXISTS public.get_next_queue_position();

DROP SEQUENCE IF EXISTS public.reservations_queue_seq;
