import type { Severity } from "./types";

/**
 * "Tell my family" — the person sends a short note themselves, through the
 * phone's share sheet or WhatsApp. Raksha never claims to have notified
 * anyone on their behalf, and the note never includes the suspicious
 * message, link, or screenshot.
 */
export type AlertContext =
  | { kind: "verdict"; severity: Severity }
  | { kind: "call" }
  | { kind: "recover" };

export type ShareOutcome = "shared" | "whatsapp" | "copied" | "cancelled" | "failed";

export function buildAlertText(context: AlertContext): string {
  switch (context.kind) {
    case "verdict":
      return context.severity === "red"
        ? "Raksha says a message I got looks like a scam. I haven't clicked anything or shared any codes. Can you call me?"
        : context.severity === "amber"
          ? "I got a message that might be a scam and I'd like a second opinion before I do anything. Can you call me?"
          : "I checked a message with Raksha and would like to talk it through with you. Can you call me?";
    case "call":
      return "I'm getting a suspicious call that matches a scam pattern, so I'm hanging up. Please call me when you can.";
    case "recover":
      return "I think I've been scammed and I'm following the recovery steps (bank, 1930, cybercrime.gov.in). Please call me as soon as you can.";
  }
}

export async function shareWithFamily(text: string): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
      // Fall through to WhatsApp / clipboard.
    }
  }
  const win = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  if (win) {
    win.opener = null;
    return "whatsapp";
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

export function shareNotice(outcome: ShareOutcome): string {
  switch (outcome) {
    case "shared":
      return "Sent. Only a short note was shared, never the message itself.";
    case "whatsapp":
      return "WhatsApp opened with a short note. Choose who to send it to.";
    case "copied":
      return "A short note is copied. Paste it to someone you trust.";
    case "failed":
      return "We couldn't open sharing on this device. Please call someone you trust.";
    case "cancelled":
      return "";
  }
}
