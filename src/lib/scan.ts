import type { Analysis, Severity } from "./types.ts";
import { highestSeverity } from "./types.ts";

const patterns: Array<[RegExp, number, string]> = [
  [/\b(otp|pin|cvv|password|passcode)\b/i, 28, "It asks for a secret code or password."],
  [/(one[\s-]?time\s?password|ek baar ka password)/i, 28, "It asks for a one-time password (OTP)."],
  [/\b(urgent|immediately|today|act now|last warning|turant|abhi)\b/i, 14, "It creates urgency to stop you from checking."],
  [/\b(blocked|block ho|suspend(?:ed)?|arrest(?:ed)?|giraftaar|legal action|police|warrant|court|adalat)\b/i, 18, "It uses a threat or frightening consequence."],
  [/\b(verify|kyc|re[\s-]?kyc|update|confirm|validate)\b.{0,45}\b(account|khata|details|identity|aadhaar|pan|bank)\b/i, 16, "It asks you to verify account information."],
  [/\b(install|download|apk)\b.{0,60}\b(app|apk|anydesk|teamviewer|quick\s?support|screen\s?share)\b/i, 24, "It asks you to install software or share access."],
  [/\b(lottery|prize|reward|cashback|refund|gift)\b.{0,40}\b(claim|won|winner|congratulation)\b/i, 16, "It promises a prize, refund, or reward you did not expect."],
  [/\b(google\s?pay|phonepe|paytm|upi)\b.{0,30}\b(request|collect|approve|pin)\b/i, 18, "It asks you to approve a payment request to 'receive' money."],
];

const SHORTENERS = /^(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd|goo\.gl|ow\.ly|shorturl\.at)$/i;
const IMPERSONATION_WORDS = /(?:kyc|verify|secure|update|login|signin|support|help|wallet|refund|account)/i;
const OFFICIAL_TLD = /(?:\.gov\.in|\.nic\.in)$/i;

const TLDS =
  "com|net|org|edu|gov|mil|io|co|in|info|biz|xyz|app|online|site|live|link|click|club|shop|store|me|tv|cc|tk|ml|ga|cf|gq|top|vip|pro|tech|fun|icu|ru|cn|uk|us|ws|ly|gl|gd|gy|at|sh|to|gg";
const URL_RE = new RegExp(
  `(?:https?:\\/\\/|www\\.)[^\\s<>"'\`]+` +
    `|\\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLDS})(?:\\.[a-z]{2,3})?(?:\\/[^\\s<>"'\`]*)?`,
  "gi",
);

export function extractUrls(text: string): string[] {
  const raw = text.match(URL_RE) ?? [];
  const cleaned = raw
    .map((u) => u.replace(/[.,;:!?)\]}'"]+$/, "").trim())
    .filter((u) => u.includes("."));
  return [...new Set(cleaned)];
}

export function analyseRules(text: string, inputType: string): Analysis {
  const flags: string[] = [];
  let score = 0;

  for (const [pattern, weight, message] of patterns) {
    if (pattern.test(text)) {
      score += weight;
      flags.push(message);
    }
  }

  const urls = extractUrls(text);
  for (const candidate of urls) {
    try {
      const host = new URL(candidate.startsWith("http") ? candidate : `https://${candidate}`).hostname.toLowerCase();
      if (SHORTENERS.test(host)) {
        score += 18;
        flags.push("The link is shortened, so its real destination is hidden.");
      }
      if (host.includes("xn--") || host.split(".").length > 4) {
        score += 16;
        flags.push("The website address has an unusual structure.");
      }
      if (IMPERSONATION_WORDS.test(host) && !OFFICIAL_TLD.test(host)) {
        score += 14;
        flags.push("The web address uses a common impersonation word.");
      }
    } catch {
      score += 8;
      flags.push("The message contains a link that is not a valid web address.");
    }
  }
  if (inputType === "link" && urls.length === 0) {
    score += 8;
    flags.push("No valid web address was found to check.");
  }

  score = Math.min(100, score);
  const severity: Severity = score >= 55 ? "red" : score >= 20 ? "amber" : "green";
  const dedupedFlags = [...new Set(flags)];

  return {
    severity,
    score,
    confidence: severity === "green" ? 0 : Math.min(93, 55 + dedupedFlags.length * 9),
    summary:
      severity === "red"
        ? "This has multiple patterns commonly used in phishing and scam attempts."
        : severity === "amber"
          ? "This has some warning signs. Verify it independently before taking any action."
          : "No strong scam patterns were found in the submitted content. This is not a guarantee of safety.",
    flags: dedupedFlags.length ? dedupedFlags.slice(0, 4) : ["No high-risk language or suspicious link pattern was detected."],
    actions:
      severity === "red"
        ? [
            "Do not click any links or reply to the sender.",
            "Do not share OTPs, PINs, passwords, or payment details.",
            "If you already sent money or details, call 1930 now.",
          ]
        : [
            "Pause before responding or clicking anything.",
            "Verify using the official app or a number you already have, not this message.",
            "Never share OTPs, PINs, or passwords with anyone.",
          ],
    source: "rules",
  };
}

function clampNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
}

export function parseAiAnalysis(content: string): Omit<Analysis, "source"> | null {
  try {
    const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    if (!["green", "amber", "red"].includes(String(parsed.severity))) return null;
    if (!Array.isArray(parsed.flags) || !Array.isArray(parsed.actions)) return null;
    return {
      severity: parsed.severity as Severity,
      score: clampNumber(parsed.score, 50),
      confidence: clampNumber(parsed.confidence, 50),
      summary: typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim() : "",
      flags: parsed.flags.filter((f): f is string => typeof f === "string").slice(0, 4),
      actions: parsed.actions.filter((a): a is string => typeof a === "string").slice(0, 3),
    };
  } catch {
    return null;
  }
}

/** Merge AI output onto the rule floor: severity/score can only go up. */
export function mergeAnalysis(rules: Analysis, ai: Omit<Analysis, "source"> | null): Analysis {
  if (!ai) return rules;
  const severity = highestSeverity(rules.severity, ai.severity);
  const flags = [...new Set([...ai.flags, ...rules.flags])].slice(0, 4);
  return {
    severity,
    score: Math.max(rules.score, ai.score),
    confidence: severity === "green" ? 0 : Math.max(rules.confidence, ai.confidence),
    summary: ai.summary || rules.summary,
    flags,
    actions: severity === "green" ? (ai.actions.length ? ai.actions : rules.actions) : rules.actions,
    source: "ai",
  };
}
