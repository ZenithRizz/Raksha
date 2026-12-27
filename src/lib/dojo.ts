export type DojoQuestion = { content: string; scam: boolean; lesson: string };
export type DojoLevel = {
  title: string;
  kind: string;
  questions: DojoQuestion[];
  /** Levels with their own interactive format instead of scam/safe questions. */
  lab?: "deepfake";
};

export const DOJO_LEVELS: DojoLevel[] = [
  {
    title: "Spot the scam message",
    kind: "LEVEL 1 · SMS & CHAT",
    questions: [
      {
        content: "Your SBI account will be BLOCKED today. Verify your KYC now at sbi-safe-update.in",
        scam: true,
        lesson:
          "Why it is risky: it tries to make you afraid with ‘BLOCKED today’ so you act quickly. What to notice: the link is not SBI’s official website and it asks you to verify KYC through a message. A real bank will not ask you to open a random SMS link. Open your usual bank app instead.",
      },
      {
        content: "Hi, your appointment is confirmed for Tuesday at 11:30 AM. Reply HELP for support.",
        scam: false,
        lesson:
          "Why this looks safer: it simply gives information you may expect. What to notice: there is no pressure, no scary warning, no link, and no request for money or a secret code. Even so, if you did not book an appointment, contact the sender through their official number before replying.",
      },
      {
        content: "Your parcel is held. Pay ₹25 now to avoid return: bit.ly/parcel-fast",
        scam: true,
        lesson:
          "Why it is risky: scammers often use a tiny payment to make the request feel harmless. What to notice: ‘held’ and ‘avoid return’ create urgency, and bit.ly hides where the link really goes. Do not open it. Check your delivery in the shop or courier app you normally use.",
      },
    ],
  },
  {
    title: "Read the phishing email",
    kind: "LEVEL 2 · EMAIL",
    questions: [
      {
        content: "From: accounts@paypaI-security.com\nSubject: Unusual sign-in\nConfirm your password immediately to avoid suspension.",
        scam: true,
        lesson:
          "Why it is risky: the sender name looks like PayPal, but the ‘l’ in the address is actually an ‘I’. That small change is meant to fool your eyes. What to do: never enter a password from an email link. Open the real app or type the official website address yourself.",
      },
      {
        content: "From: newsletter@yourlibrary.org\nSubject: New books this month\nBrowse the library catalogue at your usual website.",
        scam: false,
        lesson:
          "Why this looks safer: it gives general news and tells you to use the website you already know. What to notice: it does not ask for a password, payment, OTP, or urgent action. Still check the sender address if an email is unexpected.",
      },
      {
        content: "From: hr@company-payroll.net\nYour salary record needs updating. Open the attachment and sign in with your work email.",
        scam: true,
        lesson:
          "Why it is risky: an unexpected attachment can install harmful software, and a sign-in page can steal your work password. What to do: do not open the file. Call or message HR using a contact you already have and ask whether they sent it.",
      },
    ],
  },
  {
    // Real, documented deepfakes. Content lives in deepfakes.ts.
    title: "Can you spot AI deception?",
    kind: "LEVEL 3 · DEEPFAKE LAB",
    questions: [],
    lab: "deepfake",
  },
];
