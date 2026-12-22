ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS surname text,
  ADD COLUMN IF NOT EXISTS other_names text,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS place_of_birth text,
  ADD COLUMN IF NOT EXISTS photo_url text,
  ADD COLUMN IF NOT EXISTS tracking_code text,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'Pending';

CREATE UNIQUE INDEX IF NOT EXISTS registrations_tracking_code_key
  ON public.registrations (tracking_code);

ALTER TABLE public.registrations
  ALTER COLUMN status SET DEFAULT 'Pending';

GRANT INSERT ON public.registrations TO anon;

DROP POLICY IF EXISTS "Allow public insert" ON public.registrations;
CREATE POLICY "Allow public insert"
  ON public.registrations
  FOR INSERT
  TO anon
  WITH CHECK (true);

INSERT INTO storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
VALUES ('registration-photos', 'registration-photos', true, ARRAY['image/jpeg','image/png','image/webp'], 5242880)
ON CONFLICT (id) DO UPDATE
SET public = true,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'],
    file_size_limit = 5242880;

GRANT INSERT ON storage.objects TO anon;

DROP POLICY IF EXISTS "Allow public registration photo upload" ON storage.objects;
CREATE POLICY "Allow public registration photo upload"
  ON storage.objects
  FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'registration-photos');
