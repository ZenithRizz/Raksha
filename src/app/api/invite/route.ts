import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { detectContact, type ParsedContact } from "@/lib/contact";

export const runtime = "nodejs";

type Delivery = "sent" | "not_configured" | "failed";

// ---------------------------------------------------------------------------
// Per-IP rate limiting (best-effort, single instance)
// ---------------------------------------------------------------------------

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  return recent.length > RATE_LIMIT;
}

// ---------------------------------------------------------------------------
// Delivery providers (all optional, all env-gated)
// ---------------------------------------------------------------------------

// Email via Brevo (brevo.com) — free transactional tier, ~300 emails/day.
async function sendEmail(to: string, link: string, inviterName: string): Promise<Delivery> {
  const key = process.env.BREVO_API_KEY;
  const fromEmail = process.env.INVITE_EMAIL_FROM;
  const fromName = process.env.INVITE_EMAIL_FROM_NAME || "Raksha";
  if (!key || !fromEmail) return "not_configured";
  const who = inviterName || "A family member";
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject: `${who} added you to their Raksha safety circle`,
        textContent: `${who} wants you in their Raksha safety circle so you can look out for them.\n\nOpen this link and sign in to accept:\n${link}\n\nYou will only ever see the safety alerts they choose to share — never their messages, photos, or browsing.`,
      }),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

// SMS via an open-source Android SMS gateway — https://github.com/capcom6/android-sms-gateway
// Runs on a spare Android phone and sends through its own SIM (no paid gateway).
// The same request shape works against a self-hosted instance; point SMS_GATEWAY_URL at it.
// Other OSS options if you have a GSM modem: Gammu SMSD, Kannel, Jasmin.
async function sendSms(to: string, link: string, inviterName: string): Promise<Delivery> {
  const url = process.env.SMS_GATEWAY_URL || "https://api.sms-gate.app/3rdparty/v1/message";
  const user = process.env.SMS_GATEWAY_USERNAME;
  const pass = process.env.SMS_GATEWAY_PASSWORD;
  if (!user || !pass) return "not_configured";
  const who = inviterName || "A family member";
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: `${who} added you to their Raksha safety circle. Open and sign in to accept: ${link}`,
        phoneNumbers: [to],
      }),
    });
    return res.ok ? "sent" : "failed"; // 202 Accepted on success
  } catch {
    return "failed";
  }
}

// ---------------------------------------------------------------------------

function inviteOrigin(request: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return request.headers.get("origin") || request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many invites in a short time. Please wait a minute." }, { status: 429 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Invites need Supabase to be configured." }, { status: 503 });
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  // User-scoped client: the JWT rides along so row-level security still applies.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) {
    return NextResponse.json({ error: "Your session has expired. Sign in again." }, { status: 401 });
  }

  let body: { contact?: string; relationship?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "The request could not be read." }, { status: 400 });
  }

  const parsed: ParsedContact | null = detectContact(body.contact ?? "");
  if (!parsed) {
    return NextResponse.json({ error: "Enter a valid email address or Indian mobile number." }, { status: 400 });
  }
  const relationship = body.relationship?.trim().slice(0, 60) || null;

  const inviteToken = `${crypto.randomUUID()}${Date.now().toString(36)}`;
  const { error: insertError } = await supabase.from("family_invites").insert({
    inviter_id: userData.user.id,
    contact: parsed.value,
    contact_type: parsed.type,
    relationship,
    token: inviteToken,
  });
  if (insertError) {
    // Keep database details out of the browser; log them server-side instead.
    console.error("[invite] insert failed:", insertError.code, insertError.message);
    return NextResponse.json({ error: "We could not create that invite. Please try again." }, { status: 500 });
  }

  const link = `${inviteOrigin(request)}/?invite=${inviteToken}`;
  const inviterName =
    typeof userData.user.user_metadata?.full_name === "string" ? userData.user.user_metadata.full_name : "";
  const delivery: Delivery =
    parsed.type === "email"
      ? await sendEmail(parsed.value, link, inviterName)
      : await sendSms(parsed.value, link, inviterName);

  return NextResponse.json({ link, channel: parsed.type, delivery, contact: parsed.display });
}
