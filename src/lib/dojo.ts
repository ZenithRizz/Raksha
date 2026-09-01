export type DojoQuestion = { content: string; scam: boolean; lesson: string };
export type DojoLevel = { title: string; kind: string; questions: DojoQuestion[] };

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
    title: "Can you spot AI deception?",
    kind: "LEVEL 3 · DEEPFAKES",
    questions: [
      {
        content: "A video call from your son is choppy. He says he is stranded, asks you to keep it secret, and needs money within 10 minutes.",
        scam: true,
        lesson:
          "Why it is risky: a face and voice can now be copied by AI. What to notice: poor lip matching, odd blinking, a frozen background, urgency, secrecy, and refusing a normal callback. Any one clue may be harmless; several together are a warning. Hang up, then call your son on the number already saved in your phone. Never use a number the caller gives you.",
      },
      {
        content: "A bank’s official app shows a notice: ‘We will never ask for your OTP over a call.’",
        scam: false,
        lesson:
          "Why this looks safer: it appears inside the official bank app you opened yourself and does not ask you to do anything. What to remember: banks do not need your OTP over a call. If a caller later asks for one, end the call and check inside this same official app.",
      },
      {
        content: "A voice note from a relative asks for an urgent transfer. The voice sounds right, but the wording is unusual and they refuse a callback.",
        scam: true,
        lesson:
          "Why it is risky: AI can copy a short sample of someone’s voice. What to notice: unusual words, a money request, urgency, and avoiding a live callback. Do not argue or send money. Call the relative on their known number, or ask a family-only question that an impostor cannot easily answer.",
      },
    ],
  },
];
