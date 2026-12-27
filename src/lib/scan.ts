import type { Analysis, Severity } from "./types.ts";
import { highestSeverity } from "./types.ts";
import { brandsMentioned, impersonatedBrand, isOfficialHost } from "./brands.ts";

type Rule = { id: string; pattern: RegExp; weight: number; message: string };

// Each rule adds weight once. Messages are written for the person reading the
// verdict, so they say what the message does, not how the rule works.
const RULES: Rule[] = [
  // Secrets. "PIN code" (postal code) is deliberately excluded.
  { id: "secret", pattern: /\b(otp|cvv|password|passcode|m-?pin|upi\s?pin|atm\s?pin)\b|\bpin\b(?!\s*-?\s*code)/i, weight: 28, message: "It asks for a secret code or password." },
  { id: "otp", pattern: /(one[\s-]?time\s?password|ek baar ka password)/i, weight: 28, message: "It asks for a one-time password (OTP)." },
  { id: "urgency", pattern: /\b(urgent(ly)?|immediately|act now|last warning|final notice|turant|abhi ke abhi|jaldi|tonight|within \d+\s?(min(ute)?s?|hours?|hrs?)|in 24 hours)\b/i, weight: 14, message: "It creates urgency to stop you from checking." },
  { id: "threat", pattern: /\b(blocked|locked|block ho|suspend(ed)?|deactivat(e|ed)|arrest(ed)?|giraftaar|legal action|warrant|fir\b|disconnect(ed|ion)?|kat jayega|band ho jayega)\b/i, weight: 18, message: "It uses a threat or frightening consequence." },
  { id: "authority", pattern: /\b(cbi|customs|narcotics|ncb|enforcement directorate|trai|cyber ?cell|crime branch|rbi officer|income tax officer)\b/i, weight: 12, message: "It claims to come from police, customs, or a government agency." },
  { id: "verify", pattern: /\b(verify|kyc|re[\s-]?kyc|update|confirm|validate)\b.{0,45}\b(account|khata|details|identity|aadhaar|pan|bank)\b/i, weight: 16, message: "It asks you to verify account information." },
  { id: "remote", pattern: /\b(install|download|apk)\b.{0,60}\b(app|apk|anydesk|teamviewer|quick\s?support|screen\s?share)\b|\b(anydesk|teamviewer|rustdesk|screen\s?share)\b/i, weight: 24, message: "It asks you to install software or share your screen." },
  { id: "prize", pattern: /\b(lottery|prize|reward|cashback|refund|gift|kbc)\b.{0,40}\b(claim|won|winner|congratulation|selected)\b|\b(congratulations?|you have won)\b.{0,40}\b(lottery|prize|reward|cashback|gift|lakh|crore)\b/i, weight: 16, message: "It promises a prize, refund, or reward you did not expect." },
  { id: "big_win", pattern: /\b(won|winner|jeet|lucky draw)\b.{0,40}(\b\d+\s?(lakh|crore)\b|(₹|rs\.?)\s?[\d,]{6,})/i, weight: 22, message: "It says you won a large amount of money." },
  { id: "advance_fee", pattern: /\b(loan|credit|funds?|prize|refund)\b.{0,80}\b(processing|insurance|registration|advance|release|gst|clearance)\s(fee|charges?)\b/i, weight: 26, message: "It asks for a fee before releasing a loan, prize, or refund. Real lenders don't do this." },
  { id: "upi_collect", pattern: /\b(google\s?pay|gpay|phonepe|paytm|upi)\b.{0,30}\b(request|collect|approve|pin)\b|\b(scan|enter pin).{0,30}\b(receive|get)\b.{0,20}\b(money|payment|amount)\b/i, weight: 18, message: "It asks you to approve a payment or scan a code to 'receive' money." },

  // Digital arrest / fake police.
  { id: "parcel_contraband", pattern: /\b(parcel|package|courier|shipment)\b.{0,80}\b(drugs?|narcotics|mdma|illegal|contraband|fake passports?|seized)\b/i, weight: 30, message: "It claims a parcel in your name contains illegal items — a common 'digital arrest' script." },
  { id: "video_interrogation", pattern: /\b(digital arrest|video (call|statement)|skype)\b.{0,80}\b(officer|police|cbi|customs|investigation|statement|verification)\b|\b(officer|police|cbi|customs|inspector)\b.{0,80}\b(skype|video call|whatsapp video)\b|\bdigital arrest\b|\bmoney laundering\b/i, weight: 30, message: "It pushes an 'investigation' over video call. Real police never do this." },

  // Jobs, tasks and investment.
  { id: "job", pattern: /\b(part[\s-]?time|work from home|ghar baithe|online job|daily income)\b.{0,80}\b(job|earn|income|kamai|salary|payment)\b/i, weight: 22, message: "It offers easy money for simple online work — a common task scam." },
  { id: "earn_rate", pattern: /\b(earn|income|kamao|get paid)\b.{0,25}(₹|rs\.?|inr)?\s?\d[\d,]{2,}\s?(\/|per|a|daily|roz)\s?(day|din|hour|task)?/i, weight: 18, message: "It promises a high daily income." },
  { id: "task", pattern: /\b(like|subscribe|rate|review|follow)\b.{0,40}\b(videos?|youtube|channels?|hotels?|products?|posts?)\b.{0,60}\b(earn|paid|₹|rs\.?|commission)\b/i, weight: 18, message: "It pays you to like, rate, or review things online." },
  { id: "invest", pattern: /\b(guaranteed|assured|fixed|double)\b.{0,30}\b(returns?|profit|income|money)\b|\b(stock|crypto|ipo|trading)\b.{0,40}\b(tips|group|vip|guaranteed)\b/i, weight: 20, message: "It promises guaranteed returns on an investment." },
  { id: "chat_move", pattern: /\b(wa\.me|t\.me|telegram)\b/i, weight: 10, message: "It moves you to WhatsApp or Telegram to continue." },

  // Utility disconnection.
  { id: "utility", pattern: /\b(electricity|bijli|power|light|gas|connection)\b.{0,60}\b(disconnect(ed|ion)?|cut|kat|band)\b/i, weight: 24, message: "It threatens to cut your electricity or gas — a common bill-payment scam." },
  { id: "call_mobile", pattern: /\b(call|contact|whatsapp|sampark)\b.{0,40}(\+?91[\s-]?)?[6-9]\d{4}\s?\d{5}\b/i, weight: 12, message: "It asks you to call a personal mobile number instead of an official helpline." },

  // Someone pretending to be family or a friend.
  { id: "new_number", pattern: /\b(new number|naya number|lost my phone|phone (kho|kho gaya|lost|broke|toot|kharab)|this is my new)\b/i, weight: 20, message: "Someone says they have a new number. Impostors often start this way." },
  { id: "money_ask", pattern: /\b(bhej(o| do| dijiye)?|send( me)?|transfer|pay)\b.{0,30}(₹|rs\.?|inr|\b\d{3,}\b|\bmoney\b|\bpaise\b|\bpaisa\b)|(₹|rs\.?)?\s?\b\d{3,}\b.{0,20}\b(bhej|send|transfer)/i, weight: 14, message: "It asks you to send money." },
  { id: "secrecy", pattern: /\b(don'?t tell|do not tell|kisi ko (mat|na) (batana|bolna)|keep (this|it) (a )?secret|stay on the (line|call))\b/i, weight: 16, message: "It asks you to keep it secret or stay on the line." },
];

// Combinations that are much stronger together than apart.
const COMBOS: Array<{ ids: string[]; weight: number; message: string }> = [
  { ids: ["new_number", "money_ask"], weight: 22, message: "A 'new number' plus a money request is a classic impostor scam." },
  { ids: ["authority", "money_ask"], weight: 18, message: "An 'official' asking for money is a scam. Officials never collect money over messages or calls." },
  { ids: ["utility", "call_mobile"], weight: 14, message: "Real electricity boards don't ask you to call an officer's mobile." },
  { ids: ["job", "chat_move"], weight: 12, message: "Job offers that move to WhatsApp or Telegram are usually task scams." },
];

const SHORTENERS = /^(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd|goo\.gl|ow\.ly|shorturl\.at|tiny\.cc)$/i;
const IMPERSONATION_WORDS = /(?:kyc|verify|secure|update|login|signin|support|help|wallet|refund|account|reward|claim|bonus)/i;
const OFFICIAL_TLD = /(?:\.gov\.in|\.nic\.in)$/i;
const RISKY_TLD = /\.(?:top|xyz|tk|ml|ga|cf|gq|icu|vip|live|click|shop|buzz|rest|sbs|cfd|monster|loan|work)$/i;

const TLDS =
  "com|net|org|edu|gov|mil|io|co|in|info|biz|xyz|app|online|site|live|link|click|club|shop|store|me|tv|cc|tk|ml|ga|cf|gq|top|vip|pro|tech|fun|icu|ru|cn|uk|us|ws|ly|gl|gd|gy|at|sh|to|gg|buzz|sbs|cfd|sbi|it";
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

function hostOf(candidate: string): { host: string; rawHost: string } | null {
  try {
    const withScheme = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
    const rawHost = withScheme.replace(/^https?:\/\//i, "").split(/[/?#:]/)[0];
    return { host: new URL(withScheme).hostname.toLowerCase(), rawHost };
  } catch {
    return null;
  }
}

export function analyseRules(text: string, inputType: string): Analysis {
  const flags: string[] = [];
  const hit = new Set<string>();
  let score = 0;
  const add = (weight: number, message: string) => {
    score += weight;
    flags.push(message);
  };

  // Genuine OTP messages and safety tips mention OTPs while telling you NOT to
  // share them. Don't count that as a request for a secret, unless the
  // message also asks you to hand one over.
  const warnsAgainstSharing = /\b(do not|don'?t|never)\s+(share|disclose|ask)/i.test(text) || /\bnever asks?\b/i.test(text);
  const asksToHandOver = /\b(tell|give|send|share|forward)\b.{0,25}\b(me|us|it with)\b|\bjust (got|received)\b/i.test(text);
  const skip = warnsAgainstSharing && !asksToHandOver ? new Set(["secret", "otp"]) : new Set<string>();

  for (const rule of RULES) {
    if (skip.has(rule.id)) continue;
    if (rule.pattern.test(text)) {
      hit.add(rule.id);
      add(rule.weight, rule.message);
    }
  }
  for (const combo of COMBOS) {
    if (combo.ids.every((id) => hit.has(id))) add(combo.weight, combo.message);
  }

  const urls = extractUrls(text);
  const hosts: string[] = [];
  for (const candidate of urls) {
    const parsed = hostOf(candidate);
    if (!parsed) {
      add(8, "The message contains a link that is not a valid web address.");
      continue;
    }
    const { host, rawHost } = parsed;
    hosts.push(host);

    // Browsers lowercase addresses, so check the original text for a capital I
    // standing in for a lowercase l (paypaI.com).
    if (/[a-z]I|I[a-z]{2}/.test(rawHost) && rawHost !== rawHost.toUpperCase()) {
      add(22, "The web address uses a capital I that looks like a lowercase l.");
    }
    const brand = impersonatedBrand(host);
    if (brand) {
      add(30, `The web address imitates ${brand.label} but is not an official ${brand.label} website.`);
    }
    if (SHORTENERS.test(host)) {
      add(18, "The link is shortened, so its real destination is hidden.");
    }
    if (host.includes("xn--") || host.split(".").length > 4) {
      add(16, "The website address has an unusual structure.");
    }
    if (IMPERSONATION_WORDS.test(host) && !OFFICIAL_TLD.test(host)) {
      add(14, "The web address uses a common impersonation word.");
    }
    if (RISKY_TLD.test(host)) {
      add(10, "The web address ends in a domain type that scammers use often.");
    }
  }

  // "Your SBI account…" with a link that isn't SBI's.
  if (hosts.length) {
    for (const brand of brandsMentioned(text)) {
      if (!hosts.some((h) => isOfficialHost(h, brand))) {
        add(16, `It mentions ${brand.label}, but the link does not go to ${brand.label}'s website.`);
        break;
      }
    }
  }

  if (inputType === "link" && urls.length === 0) {
    add(8, "No valid web address was found to check.");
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

/**
 * The AI check was supposed to run but didn't answer (timeout, error, bad
 * JSON). The rules alone miss many scams, so a rules-only "green" must not be
 * shown as safe: downgrade our certainty to "couldn't fully check".
 */
export function markIncomplete(rules: Analysis): Analysis {
  const base = { ...rules, partial: true };
  if (rules.severity !== "green") return base;
  return {
    ...base,
    severity: "amber",
    score: Math.max(rules.score, 20),
    confidence: 30,
    summary:
      "We could only run a basic check this time, so we can't say this is safe. Treat it with care until you have verified it another way.",
    flags: [
      "Our full check didn't respond, so this result is incomplete.",
      ...rules.flags.filter((f) => !/^No high-risk/.test(f)),
    ].slice(0, 4),
    actions: [
      "Don't click links or share codes until you have verified it.",
      "Contact the person or company using a number you already have.",
      "Try the check again in a minute.",
    ],
  };
}
