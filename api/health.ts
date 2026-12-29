declare const process: {
  env: Record<string, string | undefined>;
};

export default function handler(
  req: { method?: string },
  res: {
    statusCode?: number;
    setHeader: (name: string, value: string) => void;
    end: (body?: string) => void;
  },
) {
  try {
    if (req.method && req.method !== "GET") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
      return;
    }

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
      handlerVersion: "2026-12-29-node-handler-v2",
      configured,
    }),
  );
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      ok: false,
      error: error instanceof Error ? error.message : "Health handler failed",
    }));
  }
}
