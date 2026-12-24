ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS admin_reason text,
  ADD COLUMN IF NOT EXISTS admin_message text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid;

ALTER TABLE public.registrations
  ALTER COLUMN status SET DEFAULT 'Pending';

UPDATE public.registrations
SET status = CASE
  WHEN LOWER(BTRIM(status)) = 'pending' THEN 'Pending'
  WHEN LOWER(BTRIM(status)) = 'processing' THEN 'Processing'
  WHEN LOWER(BTRIM(status)) IN ('approved', 'ready for collection') THEN 'Approved'
  WHEN LOWER(BTRIM(status)) IN ('denied', 'rejected') THEN 'Denied'
  WHEN LOWER(BTRIM(status)) IN ('more information needed', 'more info') THEN 'More Information Needed'
  ELSE 'Pending'
END
WHERE true;

REVOKE SELECT ON public.registrations FROM anon;
REVOKE ALL ON public.registrations FROM PUBLIC;
GRANT INSERT ON public.registrations TO anon;
GRANT SELECT ON public.registrations TO authenticated;
GRANT UPDATE (status, admin_reason, admin_message, reviewed_at, reviewed_by)
ON public.registrations TO authenticated;

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public tracking lookup" ON public.registrations;
DROP POLICY IF EXISTS "Allow authenticated admin select" ON public.registrations;
CREATE POLICY "Allow authenticated admin select"
  ON public.registrations
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated admin update" ON public.registrations;
CREATE POLICY "Allow authenticated admin update"
  ON public.registrations
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP FUNCTION IF EXISTS public.lookup_registration(text);
CREATE OR REPLACE FUNCTION public.lookup_registration(p_tracking_code text)
RETURNS TABLE (
  surname text,
  other_names text,
  tracking_code text,
  created_at timestamptz,
  status text,
  admin_reason text,
  admin_message text,
  residence_district text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.surname,
    r.other_names,
    r.tracking_code,
    r.created_at,
    r.status,
    r.admin_reason,
    r.admin_message,
    r.residence_district
  FROM public.registrations r
  WHERE r.tracking_code = p_tracking_code
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.lookup_registration(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_registration(text) TO anon, authenticated;
