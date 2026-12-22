ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON public.registrations TO anon;

DROP POLICY IF EXISTS "Allow public insert" ON public.registrations;

CREATE POLICY "Allow public insert"
ON public.registrations
FOR INSERT
TO anon
WITH CHECK (true);
