ALTER TABLE public.registrations
  ALTER COLUMN status SET DEFAULT 'PENDING';

UPDATE public.registrations
SET status = 'PENDING'
WHERE status IS NULL OR BTRIM(status) = '';

GRANT SELECT ON public.registrations TO anon;

DROP POLICY IF EXISTS "Allow public tracking lookup" ON public.registrations;
CREATE POLICY "Allow public tracking lookup"
  ON public.registrations
  FOR SELECT
  TO anon
  USING (true);
