import { NextRequest, NextResponse } from "next/server";

type Severity = "green" | "amber" | "red";
type Analysis = { severity: Severity; score: number; confidence: number; summary: string; flags: string[]; actions: string[]; source: "rules" | "ai" };

const patterns: Array<[RegExp, number, string]> = [
  [/\b(otp|pin|cvv|password|passcode)\b/i, 28, "It asks for a secret code or password."],
  [/\b(urgent|immediately|today|act now|last warning)\b/i, 14, "It creates urgency to stop you from checking."],
  [/\b(blocked|suspend(?:ed)?|arrest(?:ed)?|legal action|police|warrant)\b/i, 18, "It uses a threat or frightening consequence."],
  [/\b(verify|kyc|update|confirm)\b.{0,45}\b(account|details|identity|bank)\b/i, 16, "It asks you to verify account information."],
  [/\b(install|download)\b.{0,60}\b(app|apk|anydesk|teamviewer|screen)\b/i, 24, "It asks you to install software or share access."],
];

function analyse(text: string, inputType: string): Analysis {
  const flags: string[] = []; let score = 0;
  for (const [pattern, weight, message] of patterns) if (pattern.test(text)) { score += weight; flags.push(message); }
  const urls = text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) ?? [];
  for (const raw of urls) try {
    const host = new URL(raw.startsWith("http") ? raw : `https://${raw}`).hostname.toLowerCase();
    if (/(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly)/.test(host)) { score += 18; flags.push("The link is shortened or hides its final destination."); }
    if (host.includes("xn--") || host.split(".").length > 4) { score += 16; flags.push("The website address has an unusual structure."); }
    if (/\b(?:kyc|verify|secure|update|login|support)\b/i.test(host) && !/(?:\.gov\.in|\.nic\.in)$/.test(host)) { score += 14; flags.push("The web address uses a common impersonation word."); }
  } catch { score += 8; flags.push("The supplied link is not a valid web address."); }
  if (inputType === "link" && !urls.length) { score += 8; flags.push("The supplied link is not a valid web address."); }
  score = Math.min(100, score); const severity: Severity = score >= 55 ? "red" : score >= 20 ? "amber" : "green";
  return { severity, score, confidence: Math.min(93, 60 + flags.length * 8), summary: severity === "red" ? "This has multiple patterns commonly used in phishing and scam attempts." : severity === "amber" ? "This has some warning signs. Verify it independently before taking action." : "No strong scam patterns were found in the submitted content.", flags: flags.length ? flags.slice(0, 4) : ["No high-risk language or suspicious link pattern was detected."], actions: severity === "red" ? ["Do not click links or reply.", "Do not share OTPs, PINs, passwords, or payment details.", "If you already sent money or details, call 1930 now."] : ["Pause before responding or clicking.", "Verify using the official app or number, not this message.", "Never share OTPs, PINs, or passwords."], source: "rules" };
}

function asAnalysis(content: string): Analysis | null {
  try {
    const parsed = JSON.parse(content.replace(/^```json\s*|\s*```$/g, "")) as Omit<Analysis, "source">;
    if (!["green", "amber", "red"].includes(parsed.severity) || !Array.isArray(parsed.flags) || !Array.isArray(parsed.actions)) return null;
    return { ...parsed, score: Math.max(0, Math.min(100, Number(parsed.score))), confidence: Math.max(0, Math.min(100, Number(parsed.confidence))), flags: parsed.flags.slice(0, 4), actions: parsed.actions.slice(0, 3), source: "ai" };
  } catch { return null; }
}

async function analyseWithOpenRouter(text: string, inputType: string, image?: string): Promise<Analysis | null> {
  const key = process.env.OPENROUTER_API_KEY;
  // The configured Nemotron free model accepts text only. Keep screenshot data local
  // until a vision-capable OpenRouter model is intentionally configured.
  if (!key || image) return null;
  const content: Array<Record<string, unknown>> = [{ type: "text", text: `Classify this ${inputType} as phishing/scam risk. Return ONLY JSON: {"severity":"green|amber|red","score":0-100,"confidence":0-100,"summary":"plain-language explanation","flags":["up to 4 reasons"],"actions":["3 safe next steps"]}. Be cautious: do not claim certainty. Content: ${text || "[screenshot attached]"}` }];
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENROUTER_MODEL ?? "nvidia/nemotron-3-ultra-550b-a55b:free", messages: [{ role: "system", content: "You are Raksha, a careful consumer anti-scam assistant." }, { role: "user", content }] }),
    });
    if (!response.ok) return null;
    const result = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return asAnalysis(result.choices?.[0]?.message?.content ?? "");
  } catch { return null; }
}

export async function POST(request: NextRequest) {
  const body = await request.json() as { text?: string; inputType?: string; image?: string };
  const text = body.text?.trim() ?? ""; const inputType = body.inputType ?? "text";
  if (!text && !body.image) return NextResponse.json({ error: "Add text, a link, or an image first." }, { status: 400 });
  if (text.length > 5000 || (body.image?.length ?? 0) > 7_000_000) return NextResponse.json({ error: "That submission is too large." }, { status: 413 });
  const aiAnalysis = await analyseWithOpenRouter(text, inputType, body.image);
  if (aiAnalysis) return NextResponse.json(aiAnalysis);
  if (body.image && !text) return NextResponse.json({ severity: "amber", score: 25, confidence: 45, summary: "The screenshot was received, but image reading needs an AI key to inspect its text and links.", flags: ["No image analysis provider is configured yet, or the selected model could not process the image."], actions: ["Do not act on the screenshot until it is checked.", "Paste any visible message or link for an immediate check.", "Ask a trusted person to verify it independently."], source: "rules" } satisfies Analysis);
  return NextResponse.json(analyse(text, inputType));
}
