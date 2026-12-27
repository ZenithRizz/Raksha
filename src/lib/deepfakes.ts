/**
 * Scam Dojo · Level 3 — Deepfake Lab.
 *
 * Every case is a real, publicly documented deepfake (or a news report that
 * shows one), embedded from YouTube. YouTube shows each video's title, so the
 * questions are not "real or fake?" guesses. Each asks how the fake was made,
 * what gives it away, or what to do, and links to the source the facts in
 * the lesson come from.
 *
 * To add a case: confirm the video allows embedding, keep every factual claim
 * traceable to `source`, and give exactly one correct option.
 */
export type DeepfakeKind = "face-swap" | "full-synthetic" | "voice-clone" | "live-call";

export type DeepfakeOption = { id: string; text: string; correct?: boolean };

export type DeepfakeCase = {
  id: string;
  kind: DeepfakeKind;
  title: string;
  /** Where someone might run into something like this. */
  context: string;
  video: {
    youtubeId: string;
    channel: string;
    /** Seconds to start from. */
    start?: number;
    /** Human-readable length, as YouTube lists it. */
    length: string;
  };
  question: string;
  options: DeepfakeOption[];
  /** Shown after answering: what actually happened. */
  explanation: string;
  /** One thing to look or listen for next time. */
  clue: string;
  /** Where the facts in `explanation` come from. */
  sources: Array<{ label: string; url: string }>;
};

export const KIND_LABEL: Record<DeepfakeKind, string> = {
  "face-swap": "FACE & LIP-SYNC FAKE",
  "full-synthetic": "AI FACE + VOICE ACTOR",
  "voice-clone": "CLONED VOICE",
  "live-call": "LIVE VIDEO-CALL FAKE",
};

export const DEEPFAKE_CASES: DeepfakeCase[] = [
  {
    id: "obama-peele",
    kind: "face-swap",
    title: "The president who never said it",
    context: "A video that looks like a former US president giving a serious address.",
    video: { youtubeId: "cQ54GDm1eL0", channel: "BuzzFeedVideo", length: "1:13" },
    question: "Whose voice are you really hearing?",
    options: [
      { id: "real", text: "Barack Obama's. The video is genuine." },
      { id: "actor", text: "A comedian's voice, with Obama's mouth edited by AI to match", correct: true },
      { id: "robot", text: "A computer voice reading a script" },
    ],
    explanation:
      "Director Jordan Peele did the voice. BuzzFeed made the video in 2018 with Adobe After Effects and FakeApp, an off-the-shelf face-swap app, to warn people about fake videos. If ordinary software could do this in 2018, today's tools make it far easier.",
    clue: "Watch the mouth. In many fakes, the lips and teeth look softer or blurrier than the rest of the face.",
    sources: [{ label: "ACMI: Jordan Peele's fake news PSA", url: "https://www.acmi.net.au/works/60888--jordan-peeles-fake-news-psa-with-barack-obama/" }],
  },
  {
    id: "morgan-freeman",
    kind: "full-synthetic",
    title: "This is not Morgan Freeman",
    context: "A famous actor speaking straight to the camera in a calm, familiar voice.",
    video: { youtubeId: "oxXpB9pSETo", channel: "Diep Nep", length: "1:04" },
    question: "How much of this is the real Morgan Freeman?",
    options: [
      { id: "all", text: "All of it" },
      { id: "face", text: "The face is real, only the voice is fake" },
      { id: "none", text: "None of it: an AI face and a voice actor", correct: true },
    ],
    explanation:
      "It was made by the Dutch channel Diep Nep. Bob de Jong came up with the idea and voice actor Boet Schouwink did the voice. It went viral because so many people found it convincing. A good fake may have no visible glitch at all, so 'it looked real' is never proof.",
    clue: "Don't rely on spotting glitches. Ask where the video came from and whether a trusted source has it too.",
    sources: [{ label: "Creative Bloq: the Morgan Freeman deepfake", url: "https://creativebloq.com/news/morgan-freeman-deepfake" }],
  },
  {
    id: "nixon-moon",
    kind: "face-swap",
    title: "The speech that was never given",
    context: "Old TV footage of a president announcing a national tragedy.",
    video: { youtubeId: "yaq4sWFvnAY", channel: "Halsey Burgund (co-director)", length: "0:47" },
    question: "MIT showed this to the public. About how many viewers believed Nixon's face was real?",
    options: [
      { id: "tenth", text: "About 1 in 10" },
      { id: "quarter", text: "About 1 in 4" },
      { id: "half", text: "About half", correct: true },
    ],
    explanation:
      "In MIT's online quiz, 49% of visitors thought Nixon's altered face was real, and 65% thought his voice was. MIT's Center for Advanced Virtuality made it from his real resignation speech. An actor read the lines, and AI companies rebuilt his voice and mouth movements. Voices fool people even more than faces, which is why scam calls work.",
    clue: "If a voice alone is asking you to act, treat it as unverified, however familiar it sounds.",
    sources: [{ label: "MIT Center for Advanced Virtuality", url: "https://deepfakes.virtuality.mit.edu/?p=7935" }],
  },
  {
    id: "sachin-gaming-ad",
    kind: "face-swap",
    title: "Sachin's fake gaming-app ad",
    context: "A social media ad in Hindi where Sachin Tendulkar says his daughter earns money from a game.",
    video: { youtubeId: "VtjJKrr4dOY", channel: "Times Now", length: "3:02" },
    question: "Where did the scammers get this footage of Sachin?",
    options: [
      { id: "hack", text: "They hacked his phone" },
      { id: "interview", text: "From a real, public interview he gave months earlier", correct: true },
      { id: "lookalike", text: "They hired a lookalike actor" },
    ],
    explanation:
      "Fact-checkers at BOOM traced the visuals to an April 2023 interview on the Curly Tales YouTube channel. The voice was an AI clone. On 15 January 2024 Sachin posted that the videos were fake and asked people to report them. Any public video of a famous person can be turned into a fake ad.",
    clue: "Celebrities pushing a 'money-making' app in a random ad is a scam pattern. Check their official accounts instead.",
    sources: [{ label: "BOOM fact check", url: "https://www.boomlive.in/fact-check/fact-check-viral-video-sachin-tendulkar-skyward-aviator-quest-gaming-app-fake-ad-voice-cloning-fake-news-24115" }],
  },
  {
    id: "murthy-quantum-ai",
    kind: "face-swap",
    title: "Narayana Murthy's 'Quantum AI' pitch",
    context: "A Facebook video where the Infosys founder appears to back a trading platform.",
    video: { youtubeId: "OKC_1lk9ehQ", channel: "moneycontrol", length: "3:15" },
    question: "Even if the video looked perfect, what is the biggest giveaway?",
    options: [
      { id: "quality", text: "The video quality is low" },
      { id: "promise", text: "A famous person promising you lakhs a day from a trading app", correct: true },
      { id: "english", text: "He is speaking in English" },
    ],
    explanation:
      "The fake videos of Narayana Murthy claimed a platform called Quantum AI could earn users about ₹2.5 lakh a day. The lips were out of sync with the audio and the accent didn't match his. He publicly denied any link. People have lost real money to fakes like this: two Bengaluru residents lost nearly ₹80 lakh to deepfake investment ads of Murthy and Mukesh Ambani.",
    clue: "Guaranteed or huge daily returns mean scam, whoever seems to be saying it.",
    sources: [
      { label: "The News Minute", url: "https://www.thenewsminute.com/news/narayana-murthys-new-deepfake-video-promises-people-can-earn-rs-25l-in-a-day" },
      { label: "DNA: ₹80 lakh lost in Bengaluru", url: "https://dnaindia.com/viral/report-two-fall-prey-to-narayana-murthy-and-mukesh-ambani-deepfake-videos-in-bengaluru-lose-rs-80-lakh-report-3116384/amp" },
    ],
  },
  {
    id: "voice-clone-family",
    kind: "voice-clone",
    title: "A crying call from 'your son'",
    context: "A phone call where a loved one sounds scared and asks for money right now.",
    video: { youtubeId: "pJZYd_65xs4", channel: "CBS News", length: "3:00" },
    question: "The voice sounds exactly like your son. What is the safest move?",
    options: [
      { id: "small", text: "Send a small amount first, just in case" },
      { id: "verify", text: "Ask something only he would know, then hang up and call his saved number", correct: true },
      { id: "stay", text: "Stay on the line and transfer while he talks" },
    ],
    explanation:
      "Scammers can copy a voice from a few seconds of audio taken from reels, voice notes or videos. In Ludhiana, a 70-year-old woman was fooled by an AI clone of her son's crying voice. She learned the truth only when she called him directly. A family safe word, agreed in advance, makes this scam much harder to pull off.",
    clue: "Urgency, secrecy and money together mean stop. Hang up and call back on a number you already have.",
    sources: [{ label: "The Quint: AI voice clone scams", url: "https://www.thequint.com/news/webqoof/ai-voice-cloning-scam-fraud-safety-and-awareness" }],
  },
  {
    id: "live-video-call",
    kind: "live-call",
    title: "The boss on the video call",
    context: "A live video meeting where your manager asks for an urgent, confidential payment.",
    video: { youtubeId: "5MxghuGOhfY", channel: "Reality Defender", length: "1:10" },
    question: "You can see your boss's face and hear their voice live. What should you do?",
    options: [
      { id: "trust", text: "Go ahead. It's a live call, so it must be them." },
      { id: "wave", text: "Ask them to wave a hand in front of their face, and pay if it looks fine" },
      { id: "verify", text: "End the call and confirm through a number or channel you already trust", correct: true },
    ],
    explanation:
      "In 2024, an employee at the engineering firm Arup in Hong Kong joined a video call where the CFO and every colleague were deepfakes. He made 15 transfers worth about US$25 million before checking with head office. Tricks like a hand wave can expose some cheap live fakes but not good ones. Checking through a channel you already trust always works.",
    clue: "A live face is not proof. Confirm any money request through a separate, known contact.",
    sources: [{ label: "CFO Dive: the Arup deepfake", url: "https://www.cfodive.com/news/scammers-siphon-25m-engineering-firm-arup-via-ai-deepfake-cfo/716501/" }],
  },
];

/** The habits that work even when a fake is perfect. Shown at the end. */
export const DEEPFAKE_RULES = [
  { title: "A face or voice is not proof", detail: "Good fakes have no visible glitches. Judge the request, not the video." },
  { title: "Money + urgency + secrecy = stop", detail: "Real family, banks, police and bosses can wait while you check." },
  { title: "Verify on a channel you already have", detail: "Hang up and call the saved number. Agree a family safe word in advance." },
];

export function embedUrl(c: DeepfakeCase): string {
  const params = new URLSearchParams({ autoplay: "1", rel: "0", playsinline: "1", modestbranding: "1" });
  if (c.video.start) params.set("start", String(c.video.start));
  return `https://www.youtube-nocookie.com/embed/${c.video.youtubeId}?${params}`;
}
