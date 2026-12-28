export default function handler(
  _req: { method?: string },
  res: {
    statusCode?: number;
    setHeader: (name: string, value: string) => void;
    end: (body?: string) => void;
  },
) {
  const configured = {
    supabaseUrl: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
    supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    resendApiKey: Boolean(process.env.RESEND_API_KEY),
    notifyEmail: Boolean(process.env.NOTIFY_EMAIL),
  };
  const ready =
    configured.supabaseUrl &&
    configured.supabaseServiceRole &&
    configured.resendApiKey &&
    configured.notifyEmail;
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(
    JSON.stringify({
      ok: ready,
      service: "quantum-inquiry-api",
      configured,
    }),
  );
}
