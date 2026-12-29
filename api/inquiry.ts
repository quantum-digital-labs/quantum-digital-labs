declare const process: {
  env: Record<string, string | undefined>;
};

interface InquiryRequest {
  type?: "contact" | "quote" | "demo";
  prefix?: "QDLCT" | "QDLQT" | "QDLDM";
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  service?: string;
  message?: string;
  budget?: string;
  requirements?: string;
  timeline?: string;
  project?: string;
  preferredDate?: string;
}

function createReferenceNumber(prefix: string) {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${stamp}-${random}`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function corsHeaders(request: Request) {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = new Set([
    "https://quantumdigitallabs.com",
    "https://www.quantumdigitallabs.com",
  ]);
  return {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": allowed.has(origin) ? origin : "",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

async function sendResendEmail(input: {
  subject: string;
  html: string;
  text: string;
}) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const notifyEmail =
    process.env.NOTIFY_EMAIL || "quantumdigitallabsp@gmail.com";
  const resendFrom =
    process.env.RESEND_FROM ||
    "Quantum Digital Labs <onboarding@resend.dev>";

  if (!resendApiKey) {
    return { sent: false, error: "RESEND_API_KEY is not configured" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: resendFrom,
      to: [notifyEmail],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });
  const responseText = await response.text();
  if (!response.ok) {
    return {
      sent: false,
      error: `Resend ${response.status}: ${responseText}`,
    };
  }
  return { sent: true };
}

export default async function handler(request: Request): Promise<Response> {
  const headers = corsHeaders(request);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ ok: false, error: "Method not allowed" }),
      { status: 405, headers },
    );
  }

  let input: InquiryRequest;
  try {
    input = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Invalid JSON body" }),
      { status: 400, headers },
    );
  }

  const type = input.type;
  const name = input.name?.trim() ?? "";
  const email = input.email?.trim().toLowerCase() ?? "";
  const phone = input.phone?.trim() ?? "";

  if (!type || !["contact", "quote", "demo"].includes(type)) {
    return new Response(
      JSON.stringify({ ok: false, error: "Invalid inquiry type" }),
      { status: 400, headers },
    );
  }
  if (name.length < 2) {
    return new Response(
      JSON.stringify({ ok: false, error: "Please enter a valid name" }),
      { status: 400, headers },
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return new Response(
      JSON.stringify({ ok: false, error: "Please enter a valid email address" }),
      { status: 400, headers },
    );
  }
  if (phone.length < 7) {
    return new Response(
      JSON.stringify({ ok: false, error: "Please enter a valid phone number" }),
      { status: 400, headers },
    );
  }
  if (type === "quote" && (input.requirements?.trim().length ?? 0) < 20) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Requirements must be at least 20 characters",
      }),
      { status: 400, headers },
    );
  }

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Server inquiry configuration is missing",
      }),
      { status: 500, headers },
    );
  }

  const prefix =
    input.prefix ||
    (type === "quote" ? "QDLQT" : type === "demo" ? "QDLDM" : "QDLCT");
  const referenceNumber = createReferenceNumber(prefix);

  const insertResponse = await fetch(`${supabaseUrl}/rest/v1/inquiries`, {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      reference_number: referenceNumber,
      type,
      name,
      email,
      phone,
      company: input.company?.trim() || null,
      service: input.service?.trim() || null,
      message: input.message?.trim() || null,
      budget: input.budget?.trim() || null,
      requirements: input.requirements?.trim() || null,
      timeline: input.timeline?.trim() || null,
      project: input.project?.trim() || null,
      preferred_date: input.preferredDate?.trim() || null,
      user_id: null,
    }),
  });

  if (!insertResponse.ok) {
    const details = await insertResponse.text();
    console.error("[inquiry] Supabase insert failed", details);
    return new Response(
      JSON.stringify({
        ok: false,
        error: "We could not save your enquiry. Please try again.",
      }),
      { status: 502, headers },
    );
  }

  const inserted = (await insertResponse.json()) as Array<{ id: string }>;
  const id = inserted[0]?.id;

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phone);
  const safeCompany = escapeHtml(input.company?.trim() || "-");
  const safeService = escapeHtml(input.service?.trim() || "-");
  const safeMessage = escapeHtml(input.message?.trim() || "-");
  const safeRequirements = escapeHtml(input.requirements?.trim() || "-");
  const safeBudget = escapeHtml(input.budget?.trim() || "-");
  const safeTimeline = escapeHtml(input.timeline?.trim() || "-");

  const subject = `New ${type} enquiry — ${referenceNumber}`;
  const text = [
    `New ${type} enquiry`,
    "",
    `Reference: ${referenceNumber}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Company: ${input.company?.trim() || "-"}`,
    `Service: ${input.service?.trim() || "-"}`,
    `Message: ${input.message?.trim() || "-"}`,
    `Requirements: ${input.requirements?.trim() || "-"}`,
    `Budget: ${input.budget?.trim() || "-"}`,
    `Timeline: ${input.timeline?.trim() || "-"}`,
  ].join("\n");
  const html = `
    <h2>New ${type} enquiry</h2>
    <p><strong>Reference:</strong> ${escapeHtml(referenceNumber)}</p>
    <p><strong>Name:</strong> ${safeName}</p>
    <p><strong>Email:</strong> ${safeEmail}</p>
    <p><strong>Phone:</strong> ${safePhone}</p>
    <p><strong>Company:</strong> ${safeCompany}</p>
    <p><strong>Service:</strong> ${safeService}</p>
    <p><strong>Message:</strong> ${safeMessage}</p>
    <p><strong>Requirements:</strong> ${safeRequirements}</p>
    <p><strong>Budget:</strong> ${safeBudget}</p>
    <p><strong>Timeline:</strong> ${safeTimeline}</p>
  `;

  let notificationSent = false;
  let notificationError: string | undefined;
  try {
    const notification = await sendResendEmail({ subject, html, text });
    notificationSent = notification.sent;
    notificationError = notification.error;
  } catch (error) {
    notificationError =
      error instanceof Error ? error.message : "Unknown notification error";
  }

  if (!notificationSent) {
    console.error(
      `[inquiry] Saved ${referenceNumber} but notification failed`,
      notificationError,
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      id,
      referenceNumber,
      notificationSent,
      notificationError,
    }),
    { status: 200, headers },
  );
}
