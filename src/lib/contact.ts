export type ContactType = "email" | "phone";
export type ParsedContact = { type: ContactType; value: string; display: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Normalise an Indian mobile number to +91XXXXXXXXXX, or null if it isn't one. */
export function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  const match = digits.match(/^(?:\+?91)?([6-9]\d{9})$/);
  return match ? `+91${match[1]}` : null;
}

/** Decide whether a free-text value is a usable email or phone number. */
export function detectContact(raw: string): ParsedContact | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (EMAIL_RE.test(trimmed)) {
    const value = trimmed.toLowerCase();
    return { type: "email", value, display: value };
  }
  const phone = normalisePhone(trimmed);
  if (phone) return { type: "phone", value: phone, display: `${phone.slice(0, 3)} ${phone.slice(3, 8)} ${phone.slice(8)}` };
  return null;
}
