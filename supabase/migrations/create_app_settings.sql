-- Seed and configure RLS for existing public.system_settings table + brand-assets Storage bucket

INSERT INTO public.system_settings (key, value, updated_at)
VALUES (
  'global',
  '{
    "brandName": "No-Tech HVAC Systems",
    "parentCompany": "Local Mechanical Systems",
    "brandLogoUrl": "",
    "faviconUrl": "",
    "streetAddress": "4820 Sierra Oaks Dr",
    "city": "Sacramento",
    "state": "CA",
    "zipCode": "95814",
    "country": "United States",
    "businessAddress": "4820 Sierra Oaks Dr, Sacramento, CA, 95814, United States",
    "supportEmail": "support@notechhvac.com",
    "supportPhone": "(800) 555-0199",
    "websiteUrl": "https://notechhvac.com",
    "termsUrl": "https://notechhvac.com/terms",
    "privacyUrl": "https://notechhvac.com/privacy",
    "minDeltaT": 15,
    "minProofPhotos": 2,
    "requireCoILocalMechanicalListed": true,
    "autoDisallowUnregisteredRFID": true,
    "rescheduleNoticeHours": 24,
    "warrantyYears": 10,
    "allowContractorReschedule": true,
    "adminAlertEmail": "ops@notechhvac.com",
    "notifyBookings": true,
    "notifyContractorApps": true,
    "notifyQcSubmissions": true,
    "maintenanceMode": false,
    "maintenanceMessage": "Scheduled system maintenance is underway. We will be back shortly.",
    "minAppVersion": "1.0.0",
    "enableAiChatbot": true,
    "enableInvestorPortal": true
  }'::jsonb,
  now()
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read system_settings" ON public.system_settings;
CREATE POLICY "Public read system_settings"
  ON public.system_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin write system_settings" ON public.system_settings;
CREATE POLICY "Admin write system_settings"
  ON public.system_settings
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id::text = auth.uid()::text
        AND lower(coalesce(u.role, '')) IN ('admin', 'super admin', 'superadmin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id::text = auth.uid()::text
        AND lower(coalesce(u.role, '')) IN ('admin', 'super admin', 'superadmin')
    )
  );

-- Public Storage bucket for Brand Logo & Favicon
INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-assets', 'brand-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read brand-assets" ON storage.objects;
CREATE POLICY "Public read brand-assets"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'brand-assets');

DROP POLICY IF EXISTS "Admin write brand-assets" ON storage.objects;
CREATE POLICY "Admin write brand-assets"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'brand-assets'
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id::text = auth.uid()::text
        AND lower(coalesce(u.role, '')) IN ('admin', 'super admin', 'superadmin')
    )
  )
  WITH CHECK (
    bucket_id = 'brand-assets'
    AND EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id::text = auth.uid()::text
        AND lower(coalesce(u.role, '')) IN ('admin', 'super admin', 'superadmin')
    )
  );
