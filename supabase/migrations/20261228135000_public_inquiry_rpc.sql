CREATE OR REPLACE FUNCTION public.submit_public_inquiry(
  p_reference_number text,
  p_type public.inquiry_type,
  p_name text,
  p_email text,
  p_phone text,
  p_company text DEFAULT NULL,
  p_service text DEFAULT NULL,
  p_message text DEFAULT NULL,
  p_budget text DEFAULT NULL,
  p_requirements text DEFAULT NULL,
  p_timeline text DEFAULT NULL,
  p_project text DEFAULT NULL,
  p_preferred_date text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF length(trim(p_reference_number)) = 0
    OR length(trim(p_name)) < 2
    OR length(trim(p_email)) = 0
    OR length(trim(p_phone)) < 7 THEN
    RAISE EXCEPTION 'Invalid inquiry data';
  END IF;

  INSERT INTO public.inquiries (
    reference_number,
    type,
    name,
    email,
    phone,
    company,
    service,
    message,
    budget,
    requirements,
    timeline,
    project,
    preferred_date,
    user_id
  )
  VALUES (
    trim(p_reference_number),
    p_type,
    trim(p_name),
    lower(trim(p_email)),
    trim(p_phone),
    nullif(trim(p_company), ''),
    nullif(trim(p_service), ''),
    nullif(trim(p_message), ''),
    nullif(trim(p_budget), ''),
    nullif(trim(p_requirements), ''),
    nullif(trim(p_timeline), ''),
    nullif(trim(p_project), ''),
    nullif(p_preferred_date, ''),
    NULL
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_inquiry(
  text,
  public.inquiry_type,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.submit_public_inquiry(
  text,
  public.inquiry_type,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text,
  text
) TO anon, authenticated;

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

REVOKE INSERT ON TABLE public.inquiries FROM anon, authenticated;
