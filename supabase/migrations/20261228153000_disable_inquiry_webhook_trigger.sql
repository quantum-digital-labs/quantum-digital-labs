-- The public form flow invokes send-notification directly after a successful
-- RPC insert. Disable the legacy pg_net inquiry trigger to avoid a duplicate
-- and remove its broken webhook-secret dependency.

DROP TRIGGER IF EXISTS trg_inquiries_notify ON public.inquiries;
