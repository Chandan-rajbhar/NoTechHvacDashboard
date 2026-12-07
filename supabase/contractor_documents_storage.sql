-- ==============================================================================
-- Supabase Storage Bucket & Policies for Contractor Compliance Documents
-- Folder convention:
--   contractor-documents/contractors/<contractor_id_or_slug>/<doc_type>/<file>
-- Run this in Supabase Dashboard -> SQL Editor
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('contractor-documents', 'contractor-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Authenticated users can upload contractor documents" ON storage.objects;
CREATE POLICY "Authenticated users can upload contractor documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'contractor-documents');

DROP POLICY IF EXISTS "Authenticated users can update contractor documents" ON storage.objects;
CREATE POLICY "Authenticated users can update contractor documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'contractor-documents');

DROP POLICY IF EXISTS "Authenticated users can read contractor documents" ON storage.objects;
CREATE POLICY "Authenticated users can read contractor documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'contractor-documents');

DROP POLICY IF EXISTS "Authenticated users can delete contractor documents" ON storage.objects;
CREATE POLICY "Authenticated users can delete contractor documents"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'contractor-documents');
