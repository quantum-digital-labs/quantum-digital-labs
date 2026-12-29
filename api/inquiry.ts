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

type InquiryResponse = {
  ok: boolean;
  referenceNumber?: string;
  id?: string;
  notificationSent?: boolean;
  notificationError?: string;
  error?: string;
};

type NodeResponse = {
  statusCode?: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
  status?: (status: number) => NodeResponse;
  json?: (body: InquiryResponse) => NodeResponse;
};

function json(res: NodeResponse, status: number, body: InquiryResponse) {
  if (typeof res.status === "function" && typeof res.json === "function") {
    const statusResponse = res.status(status);
    if (typeof statusResponse.json === "function") {
      statusResponse.json(body);
    }
    return;
    return;
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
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

async function sendResendEmail(input: {
  subject: string;
  html: string;
  text: string;
}) {
  const resendApiKey = process.env.RESEND_API_KEY;
  const notifyEmail =
    process.env.NOTIFY_EMAIL || "quantumdigitallabsp@gmail.com";
  const configuredFrom = process.env.RESEND_FROM;
  const senderOptions =
    configuredFrom && !configuredFrom.includes("onboarding@resend.dev")
      ? [
          configuredFrom,
          "Quantum Digital Labs <onboarding@resend.dev>",
        ]
      : ["Quantum Digital Labs <onboarding@resend.dev>"];

  if (!resendApiKey) {
    return { sent: false, error: "RESEND_API_KEY is not configured" };
  }

  let lastError = "Unknown Resend error";
  for (const from of senderOptions) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [notifyEmail],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
    });
    const responseText = await response.text();
    if (response.ok) {
      return { sent: true };
    }
    lastError = `Resend ${response.status}: ${responseText}`;
    if (!/domain.*not verified|validation_error/i.test(responseText)) {
      break;
    }
  }
  return { sent: false, error: lastError };
}

export default async function handler(
  req: {
    method?: string;
    headers: Record<string, string | string[] | undefined>;
    body?: InquiryRequest | string;
  },
  res: NodeResponse,
) {
  try {
  const headersInput = req.headers ?? {};
  const origin =
    typeof headersInput.origin === "string"
      ? headersInput.origin
      : Array.isArray(headersInput.origin)
        ? headersInput.origin[0]
        : "";
  const allowedOrigins = new Set([
    "https://quantumdigitallabs.com",
    "https://www.quantumdigitallabs.com",
  ]);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    json(res, 405, { ok: false, error: "Method not allowed" });
    return;
  }

  let input: InquiryRequest = {};
  if (typeof req.body === "string") {
    try {
      input = JSON.parse(req.body);
    } catch {
      json(res, 400, { ok: false, error: "Invalid JSON body" });
      return;
    }
  } else if (req.body && typeof req.body === "object") {
    input = req.body;
  }

  const type = input.type;
  const name = input.name?.trim() ?? "";
  const email = input.email?.trim().toLowerCase() ?? "";
  const phone = input.phone?.trim() ?? "";

  if (!type || !["contact", "quote", "demo"].includes(type)) {
    json(res, 400, { ok: false, error: "Invalid inquiry type" });
    return;
  }
  if (name.length < 2) {
    json(res, 400, { ok: false, error: "Please enter a valid name" });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    json(res, 400, { ok: false, error: "Please enter a valid email address" });
    return;
  }
  if (phone.length < 7) {
    json(res, 400, { ok: false, error: "Please enter a valid phone number" });
    return;
  }
  if (type === "quote" && (input.requirements?.trim().length ?? 0) < 20) {
    json(res, 400, {
      ok: false,
      error: "Requirements must be at least 20 characters",
    });
    return;
  }

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    json(res, 500, {
      ok: false,
      error: "Server inquiry configuration is missing",
    });
    return;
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
    json(res, 502, {
      ok: false,
      error: "We could not save your enquiry. Please try again.",
    });
    return;
  }

  const inserted = (await insertResponse.json()) as Array<{ id: string }>;
  const id = inserted[0]?.id;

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
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
    <p><strong>Company:</strong> ${escapeHtml(input.company?.trim() || "-")}</p>
    <p><strong>Service:</strong> ${escapeHtml(input.service?.trim() || "-")}</p>
    <p><strong>Message:</strong> ${escapeHtml(input.message?.trim() || "-")}</p>
    <p><strong>Requirements:</strong> ${escapeHtml(input.requirements?.trim() || "-")}</p>
    <p><strong>Budget:</strong> ${escapeHtml(input.budget?.trim() || "-")}</p>
    <p><strong>Timeline:</strong> ${escapeHtml(input.timeline?.trim() || "-")}</p>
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

  json(res, 200, {
    ok: true,
    id,
    referenceNumber,
    notificationSent,
    notificationError,
  });
  } catch (error) {
    json(res, 500, {
      ok: false,
      error: error instanceof Error ? error.message : "Inquiry API failed",
    });
  }
}
