-- Allow anonymous and authenticated visitors to submit inquiries while keeping
-- all existing row-level security enabled.

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public inquiry submissions" ON public.inquiries;
DROP POLICY IF EXISTS inquiries_insert_public ON public.inquiries;

CREATE POLICY inquiries_insert_public
ON public.inquiries
FOR INSERT
TO anon, authenticated
WITH CHECK (
  user_id IS NULL
  OR (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
  )
);

GRANT INSERT ON TABLE public.inquiries TO anon, authenticated;
