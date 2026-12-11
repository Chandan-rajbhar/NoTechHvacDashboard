ALTER TABLE public.installations_qc
  ADD COLUMN IF NOT EXISTS reservation_id UUID
    REFERENCES public.reservations(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_installations_qc_reservation_id
  ON public.installations_qc(reservation_id);
