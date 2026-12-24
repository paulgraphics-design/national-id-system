ALTER TABLE public.registrations
  ADD COLUMN IF NOT EXISTS birth_district text,
  ADD COLUMN IF NOT EXISTS birth_county text,
  ADD COLUMN IF NOT EXISTS birth_subcounty text,
  ADD COLUMN IF NOT EXISTS birth_village text,
  ADD COLUMN IF NOT EXISTS residence_district text,
  ADD COLUMN IF NOT EXISTS residence_county text,
  ADD COLUMN IF NOT EXISTS residence_subcounty text,
  ADD COLUMN IF NOT EXISTS residence_village text,
  ADD COLUMN IF NOT EXISTS physical_address text;
