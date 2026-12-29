declare const process: {
  env: Record<string, string | undefined>;
};

export default function handler(request: Request): Response {
  if (request.method !== "GET") {
    return new Response(
      JSON.stringify({ ok: false, error: "Method not allowed" }),
      { status: 405, headers: { "Content-Type": "application/json" } },
    );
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
  return new Response(
    JSON.stringify({
      ok: ready,
      service: "quantum-inquiry-api",
      handlerVersion: "2026-12-29-web-handler-v1",
      configured,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}
