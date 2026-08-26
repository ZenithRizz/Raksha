"use client";

import { ChangeEvent, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Profile, supabase } from "@/lib/supabase";

type View = "home" | "check" | "call" | "dojo" | "recover" | "family";
type InputType = "text" | "screenshot" | "link";
type Analysis = { severity: "green" | "amber" | "red"; score: number; confidence: number; summary: string; flags: string[]; actions: string[]; source: "rules" | "ai" };

const redFlags = [
  "Urgency: asks you to act before you can verify",
  "Impersonation: real banks never send KYC links by SMS",
  "Unsafe link: the web address does not belong to SBI",
];

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [language, setLanguage] = useState("EN");
  const [message, setMessage] = useState("");
  const [inputType, setInputType] = useState<InputType>("text");
  const [image, setImage] = useState("");
  const [imageName, setImageName] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [callStep, setCallStep] = useState(0);
  const [checkedRecovery, setCheckedRecovery] = useState<number[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const client = supabase;
    if (!client) { setAuthReady(true); return; }
    const loadProfile = async (nextUser: User | null) => {
      setUser(nextUser);
      if (!nextUser) { setProfile(null); setAuthReady(true); return; }
      const { data } = await client.from("profiles").select("id, display_name, gender, age, storage_consent, onboarding_complete").eq("id", nextUser.id).maybeSingle();
      setProfile(data ?? { id: nextUser.id, display_name: nextUser.user_metadata.full_name || "", gender: null, age: null, storage_consent: true, onboarding_complete: false });
      setAuthReady(true);
    };
    client.auth.getSession().then(({ data }) => loadProfile(data.session?.user ?? null));
    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => loadProfile(session?.user ?? null));
    return () => subscription.subscription.unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    if (!supabase) { setAuthError("Supabase is not connected yet. Add its URL and publishable key to .env.local."); return; }
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) setAuthError(error.message);
  };
  const saveProfile = async (values: Omit<Profile, "id">) => {
    if (!supabase || !user) return;
    const next = { ...values, id: user.id };
    const { error } = await supabase.from("profiles").upsert(next);
    if (error) { setAuthError(error.message); return; }
    setProfile(next);
  };
  const recordUsage = async (eventType: string, eventData: Record<string, unknown>) => {
    if (!supabase || !user || !profile?.storage_consent) return;
    // Store only outcome metadata, never the message body, link, image, or uploaded file.
    await supabase.from("usage_events").insert({ user_id: user.id, event_type: eventType, event_data: eventData });
  };

  const goHome = () => setView("home");
  const runCheck = async () => {
    setChecking(true); setCheckError("");
    try {
      const response = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: message, inputType, image }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We could not check that right now.");
      setAnalysis(result);
      void recordUsage("suspicion_check", { input_type: inputType, severity: result.severity, score: result.score });
    } catch (error) { setCheckError(error instanceof Error ? error.message : "We could not check that right now."); }
    finally { setChecking(false); }
  };
  const onImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { setCheckError("Please choose an image file."); return; }
    const reader = new FileReader(); reader.onload = () => { setImage(String(reader.result)); setImageName(file.name); setCheckError(""); }; reader.readAsDataURL(file);
  };
  const answerCall = (critical: boolean) => {
    if (critical) setCallStep(4);
    else setCallStep(Math.min(callStep + 1, 3));
  };

  const navItems: { id: View; label: string; icon: string }[] = [
    { id: "home", label: "Home", icon: "⌂" },
    { id: "dojo", label: "Dojo", icon: "✦" },
    { id: "family", label: "Family", icon: "◉" },
  ];

  if (!authReady) return <main className="auth-shell"><div className="auth-card"><span className="brand-mark">R</span><h1>Getting Raksha ready…</h1></div></main>;
  if (!user || !profile?.onboarding_complete) return <AuthScreen profile={profile} signedIn={Boolean(user)} error={authError} onGoogle={signInWithGoogle} onSave={saveProfile} />;

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <header className="topbar">
        <button className="brand" onClick={goHome} aria-label="Raksha home">
          <span className="brand-mark">R</span>
          <span><strong>raksha</strong><small>your calm in the chaos</small></span>
        </button>
        <div className="top-actions">
          <button className="language" onClick={() => setLanguage(language === "EN" ? "हि" : "EN")} aria-label="Change language">{language}</button>
          <button className="avatar" aria-label="Sarala profile">S</button>
        </div>
      </header>

      <div className="content-wrap">
        {view === "home" && <HomeView setView={setView} name={profile.display_name} />}
        {view === "check" && (
          <section className="page-view fade-in">
            <button className="back-link" onClick={goHome}>← Back to home</button>
            {!analysis ? <>
              <div className="eyebrow">CHECK IT <span>• private by design</span></div>
              <h1>Bring me anything<br /><em>that feels off.</em></h1>
              <p className="lede">Paste a message, link, or the words from a call. Raksha checks the patterns so you don&apos;t have to.</p>
              <div className="check-panel">
                <div className="input-tabs">{(["text", "screenshot", "link"] as InputType[]).map((tab) => <button key={tab} type="button" className={inputType === tab ? "active" : ""} onClick={() => setInputType(tab)}>{tab === "text" ? "Paste text" : tab === "screenshot" ? "Screenshot" : "Link"}</button>)}</div>
                {inputType === "screenshot" ? <label className="upload-zone"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={onImageChange} />{imageName ? <><strong>{imageName}</strong><span>Ready to check</span></> : <><strong>Choose a screenshot</strong><span>PNG, JPG, or WebP · up to 5 MB</span></>}</label> : <textarea value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} placeholder={inputType === "link" ? "Paste a link, such as https://..." : "Paste a suspicious message or email here..."} aria-label="Suspicious content" />}
                <div className="input-foot"><span>Only what you submit is checked</span><span>{message.length}/5,000</span></div>
                {checkError && <p className="check-error">{checkError}</p>}
                <button className="primary-action" onClick={runCheck} disabled={checking || (!message.trim() && !image)}>{checking ? "Checking safely..." : "Check this for me"} <span>→</span></button>
              </div>
              <div className="try-example"><span>Try a safe demo</span><button onClick={() => { setInputType("text"); setImage(""); setImageName(""); setMessage("SBI KYC Alert: Your account will be blocked today. Verify now: sbi-kyc-update.co.in"); }}>Use the SBI KYC message →</button></div>
            </> : <Verdict analysis={analysis} onBack={() => setAnalysis(null)} onRecover={() => setView("recover")} />}
          </section>
        )}
        {view === "call" && <CallCoach step={callStep} onAnswer={answerCall} onBack={goHome} onRecover={() => setView("recover")} />}
        {view === "dojo" && <Dojo onBack={goHome} />}
        {view === "recover" && <Recovery done={checkedRecovery} setDone={setCheckedRecovery} onBack={goHome} />}
        {view === "family" && <Family onBack={goHome} />}
      </div>

      <nav className="bottom-nav" aria-label="Main navigation">
        {navItems.map((item) => <button key={item.id} className={view === item.id ? "selected" : ""} onClick={() => setView(item.id)}><span>{item.icon}</span>{item.label}</button>)}
        <button onClick={async () => { if (!supabase || !profile) return; await saveProfile({ ...profile, storage_consent: !profile.storage_consent }); }}><span>⚙</span>{profile.storage_consent ? "Storage on" : "Storage off"}</button>
      </nav>
    </main>
  );
}

function AuthScreen({ profile, signedIn, error, onGoogle, onSave }: { profile: Profile | null; signedIn: boolean; error: string; onGoogle: () => void; onSave: (values: Omit<Profile, "id">) => Promise<void> }) {
  const [name, setName] = useState(profile?.display_name ?? "");
  const [gender, setGender] = useState(profile?.gender ?? "");
  const [age, setAge] = useState(profile?.age?.toString() ?? "");
  const [storeUsage, setStoreUsage] = useState(profile?.storage_consent ?? true);
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    const ageNumber = Number(age);
    if (!name.trim() || !Number.isInteger(ageNumber) || ageNumber < 13 || ageNumber > 120) return;
    setSaving(true); await onSave({ display_name: name.trim(), gender: gender || null, age: ageNumber, storage_consent: storeUsage, onboarding_complete: true }); setSaving(false);
  };
  return <main className="auth-shell"><section className="auth-card fade-in"><div className="brand-lockup"><span className="brand-mark">R</span><span><strong>raksha</strong><small>your calm in the chaos</small></span></div>{!signedIn ? <><div className="eyebrow">PRIVATE SAFETY, YOUR WAY</div><h1>Start with a<br /><em>safe space.</em></h1><p>Sign in so your safety preferences can follow you securely across your devices.</p><button className="google-button" onClick={onGoogle}><b>G</b> Continue with Google</button><small>We never post or message anyone from your account.</small></> : <><div className="eyebrow">A FEW DETAILS</div><h1>Make Raksha<br /><em>yours.</em></h1><p>These details help us make guidance clearer. You can change or remove them later.</p><div className="profile-form"><label>Your name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" /></label><label>Gender <span>(optional)</span><select value={gender} onChange={(event) => setGender(event.target.value)}><option value="">Prefer not to say</option><option value="woman">Woman</option><option value="man">Man</option><option value="nonbinary">Non-binary</option><option value="other">Other</option></select></label><label>Age<input value={age} onChange={(event) => setAge(event.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Age" /></label><label className="consent-row"><input type="checkbox" checked={storeUsage} onChange={(event) => setStoreUsage(event.target.checked)} /><span><strong>Remember my progress and checks</strong><small>Turn this off to keep future usage only on this device.</small></span></label></div><button className="primary-action" disabled={!name.trim() || !age || saving} onClick={submit}>{saving ? "Saving…" : "Continue safely"} <span>→</span></button></>}{error && <p className="auth-error">{error}</p>}</section></main>;
}

function HomeView({ setView, name }: { setView: (view: View) => void; name: string }) {
  return <section className="home-view fade-in">
    <div className="welcome-row"><div><div className="eyebrow">THURSDAY, 24 AUGUST</div><h1>Good morning, <em>{name}.</em></h1></div><div className="streak"><span>✦</span><strong>4</strong><small>day streak</small></div></div>
    <div className="privacy-note"><span className="lock">⌑</span><span><strong>You are in control.</strong> Raksha never reads your phone. Check only what you choose.</span><span className="status-dot" /></div>
    <div className="hero-grid">
      <button className="feature-card check-card" onClick={() => setView("check")}><span className="card-icon">⌕</span><span className="card-copy"><small>WHEN SOMETHING FEELS WRONG</small><strong>Check something<br />suspicious</strong><span>Message · link · screenshot <b>↗</b></span></span></button>
      <button className="feature-card call-card" onClick={() => setView("call")}><span className="card-icon">◉</span><span className="card-copy"><small>HAPPENING RIGHT NOW?</small><strong>I&apos;m on a<br />suspicious call</strong><span>Get calm, one-step help <b>↗</b></span></span><i>Most urgent</i></button>
    </div>
    <div className="secondary-grid">
      <button className="small-card dojo-card" onClick={() => setView("dojo")}><span className="mini-icon">✦</span><span><small>BUILD YOUR INSTINCTS</small><strong>Practice in the Dojo</strong><span>Yellow belt · 68 / 100</span></span><b>→</b></button>
      <button className="small-card recovery-card" onClick={() => setView("recover")}><span className="mini-icon">↗</span><span><small>NEED TO ACT?</small><strong>I&apos;ve been scammed</strong><span>Start your recovery plan</span></span><b>→</b></button>
    </div>
    <div className="section-heading"><span>YOUR SAFETY CIRCLE</span><button onClick={() => setView("family")}>See family →</button></div>
    <div className="family-strip"><div className="family-avatars"><span className="avatar arjun">A</span><span className="avatar me">S</span><span className="add">+</span></div><span><strong>Arjun is connected</strong><small>He sees only alerts you choose to share.</small></span><span className="connected">● Connected</span></div>
  </section>;
}

function Verdict({ analysis, onBack, onRecover }: { analysis: Analysis; onBack: () => void; onRecover: () => void }) {
  const labels = { red: "Danger", amber: "Caution", green: "No strong warning" };
  return <div className={`verdict-wrap fade-in verdict-${analysis.severity}`}><div className="verdict-head"><button className="back-link" onClick={onBack}>← Check another</button><span className="quick-badge">{analysis.source === "ai" ? "AI CHECK" : "PATTERN CHECK"} · {analysis.confidence}% confidence</span></div><div className="verdict-banner"><span className="danger-symbol">{analysis.severity === "green" ? "✓" : "!"}</span><div><small>RAKSHA SAYS</small><h2>{analysis.severity.toUpperCase()} <span>· {labels[analysis.severity]}</span></h2></div><span className="confidence">Risk score<br /><small>{analysis.score} / 100</small></span></div><p className="verdict-lede">{analysis.summary}</p><div className="flags"><h3>What we noticed</h3>{analysis.flags.map((flag, i) => <div className="flag" key={flag}><span>0{i + 1}</span>{flag}</div>)}</div><div className="next-steps"><h3>What to do now</h3>{analysis.actions.map((action, i) => <p key={action}><b>{i + 1}</b>{action}</p>)}</div><div className="verdict-actions"><button className="outline-action" onClick={() => alert("Arjun has been notified. No message content was shared.")}>Alert Arjun</button></div>{analysis.severity !== "green" && <button className="recover-link" onClick={onRecover}>Did this already happen? Start recovery →</button>}</div>;
}

function CallCoach({ step, onAnswer, onBack, onRecover }: { step: number; onAnswer: (critical: boolean) => void; onBack: () => void; onRecover: () => void }) {
  if (step === 4) return <section className="page-view call-danger fade-in"><button className="back-link" onClick={onBack}>← Exit coach</button><div className="danger-ring">!</div><div className="eyebrow">THIS MATCHES A SCAM PATTERN</div><h1>Hang up <em>now.</em></h1><p className="lede">You are not in trouble. Real police, banks, and courts never ask for money or OTPs on a call.</p><button className="primary-action full" onClick={() => alert("Arjun has been alerted.")}>Alert Arjun <span>→</span></button><button className="outline-action full" onClick={onRecover}>I already sent money</button><a className="help-link" href="tel:1930">Call 1930 · National Cyber Crime Helpline</a></section>;
  const questions = ["Are they saying you will be arrested?", "Are they asking for an OTP, PIN, or password?", "Are they asking you to install an app or share your screen?", "Are they telling you to stay on the line and tell no one?"];
  return <section className="page-view call-page fade-in"><button className="back-link" onClick={onBack}>← Back to home</button><div className="live-tag"><span /> LIVE CALL COACH <b>{step + 1} / 4</b></div><h1>Let&apos;s figure this<br /><em>out together.</em></h1><div className="risk-line"><span>CALM</span><div><i style={{ width: `${Math.max(12, step * 25)}%` }} /></div><span className={step > 1 ? "risk-high" : ""}>{step > 1 ? "RISK" : "LOW RISK"}</span></div><div className="question-box"><small>QUESTION {step + 1}</small><h2>{questions[step]}</h2><p>It&apos;s okay not to be sure.</p><div className="answer-grid"><button onClick={() => onAnswer(true)} className="yes">Yes</button><button onClick={() => onAnswer(false)}>No</button><button onClick={() => onAnswer(true)}>Not sure</button></div></div><button className="hangup-footer" onClick={() => onAnswer(true)}>◉ HANG UP IS ALWAYS OKAY</button></section>;
}

function Dojo({ onBack }: { onBack: () => void }) {
  const levels = [
    { title: "Spot the scam message", kind: "LEVEL 1 · SMS & CHAT", questions: [
      { content: "Your SBI account will be BLOCKED today. Verify your KYC now at sbi-safe-update.in", scam: true, lesson: "Why it is risky: it tries to make you afraid with ‘BLOCKED today’ so you act quickly. What to notice: the link is not SBI’s official website and it asks you to verify KYC through a message. A real bank will not ask you to open a random SMS link. Open your usual bank app instead." },
      { content: "Hi, your appointment is confirmed for Tuesday at 11:30 AM. Reply HELP for support.", scam: false, lesson: "Why this looks safer: it simply gives information you may expect. What to notice: there is no pressure, no scary warning, no link, and no request for money or a secret code. Even so, if you did not book an appointment, contact the sender through their official number before replying." },
      { content: "Your parcel is held. Pay ₹25 now to avoid return: bit.ly/parcel-fast", scam: true, lesson: "Why it is risky: scammers often use a tiny payment to make the request feel harmless. What to notice: ‘held’ and ‘avoid return’ create urgency, and bit.ly hides where the link really goes. Do not open it. Check your delivery in the shop or courier app you normally use." },
    ] },
    { title: "Read the phishing email", kind: "LEVEL 2 · EMAIL", questions: [
      { content: "From: accounts@paypaI-security.com\nSubject: Unusual sign-in\nConfirm your password immediately to avoid suspension.", scam: true, lesson: "Why it is risky: the sender name looks like PayPal, but the ‘l’ in the address is actually an ‘I’. That small change is meant to fool your eyes. What to do: never enter a password from an email link. Open the real app or type the official website address yourself." },
      { content: "From: newsletter@yourlibrary.org\nSubject: New books this month\nBrowse the library catalogue at your usual website.", scam: false, lesson: "Why this looks safer: it gives general news and tells you to use the website you already know. What to notice: it does not ask for a password, payment, OTP, or urgent action. Still check the sender address if an email is unexpected." },
      { content: "From: hr@company-payroll.net\nYour salary record needs updating. Open the attachment and sign in with your work email.", scam: true, lesson: "Why it is risky: an unexpected attachment can install harmful software, and a sign-in page can steal your work password. What to do: do not open the file. Call or message HR using a contact you already have and ask whether they sent it." },
    ] },
    { title: "Can you spot AI deception?", kind: "LEVEL 3 · DEEPFAKES", questions: [
      { content: "A video call from your son is choppy. He says he is stranded, asks you to keep it secret, and needs money within 10 minutes.", scam: true, lesson: "Why it is risky: a face and voice can now be copied by AI. What to notice: poor lip matching, odd blinking, a frozen background, urgency, secrecy, and refusing a normal callback. Any one clue may be harmless; several together are a warning. Hang up, then call your son on the number already saved in your phone. Never use a number the caller gives you." },
      { content: "A bank’s official app shows a notice: ‘We will never ask for your OTP over a call.’", scam: false, lesson: "Why this looks safer: it appears inside the official bank app you opened yourself and does not ask you to do anything. What to remember: banks do not need your OTP over a call. If a caller later asks for one, end the call and check inside this same official app." },
      { content: "A voice note from a relative asks for an urgent transfer. The voice sounds right, but the wording is unusual and they refuse a callback.", scam: true, lesson: "Why it is risky: AI can copy a short sample of someone’s voice. What to notice: unusual words, a money request, urgency, and avoiding a live callback. Do not argue or send money. Call the relative on their known number, or ask a family-only question that an impostor cannot easily answer." },
    ] },
  ];
  const [level, setLevel] = useState(0); const [question, setQuestion] = useState(0); const [answer, setAnswer] = useState<boolean | null>(null); const [completed, setCompleted] = useState<number[]>([]); const [playingDemo, setPlayingDemo] = useState(false);
  const active = levels[level]; const current = active.questions[question]; const unlocked = completed.includes(level - 1) || level === 0;
  const choose = (guess: boolean) => { if (answer === null) setAnswer(guess); };
  const next = () => { if (question < active.questions.length - 1) { setQuestion(question + 1); setAnswer(null); } else { setCompleted((items) => items.includes(level) ? items : [...items, level]); setAnswer(null); setQuestion(0); if (level < levels.length - 1) setLevel(level + 1); } };
  return <section className="page-view dojo-page fade-in"><button className="back-link" onClick={onBack}>← Back to home</button><div className="dojo-title"><div><div className="eyebrow">SCAM DOJO <span>· practice, never panic</span></div><h1>Train your <em>instinct.</em></h1></div><div className="belt"><span>{completed.length === 3 ? "G" : "Y"}</span><small>{completed.length === 3 ? "GUARDIAN" : "YELLOW BELT"}</small><strong>{68 + completed.length * 10}<small> / 100</small></strong></div></div><div className="practice-banner">✦ <strong>PRACTICE MODE</strong> This is a simulation. You are safe.</div><div className="level-track">{levels.map((item, index) => <button key={item.title} disabled={index > 0 && !completed.includes(index - 1)} onClick={() => { setLevel(index); setQuestion(0); setAnswer(null); setPlayingDemo(false); }} className={level === index ? "current" : completed.includes(index) ? "complete" : ""}><b>{completed.includes(index) ? "✓" : index + 1}</b><span>{item.title}</span></button>)}</div>{unlocked && <div className="game-card"><div className="game-meta"><span>{active.kind}</span><b>QUESTION {question + 1} / {active.questions.length}</b></div><h2>{active.title}</h2>{level === 2 && <div className={`deepfake-demo ${playingDemo ? "is-playing" : ""}`}><span className="deepfake-label">TRAINING SIMULATION · AI-ALTERED VIDEO CLUES</span><div className="deepfake-face"><i /><i /><b /></div><p>{playingDemo ? "Playing: watch the mouth, eyes, and face edge." : "Paused: press play and look for the clues."}</p><button onClick={() => setPlayingDemo(!playingDemo)}>{playingDemo ? "❚❚ Pause simulation" : "▶ Play simulation"}</button></div>}<div className="scenario-message">{current.content}</div>{answer === null ? <div className="guess-actions"><button onClick={() => choose(true)}>This is a scam</button><button onClick={() => choose(false)}>Seems safe</button></div> : <div className={`dojo-feedback ${answer === current.scam ? "correct" : "learn"}`}><strong>{answer === current.scam ? "Nice catch!" : "Not quite — and that is okay."}</strong><p>{current.lesson}</p><button onClick={next}>{question === active.questions.length - 1 ? (level === levels.length - 1 ? "Finish Dojo" : "Unlock next level") : "Next message"} →</button></div>}</div>}<div className="dojo-section-title">YOUR PROGRESS <span>{completed.length} of 3 levels complete</span></div></section>;
}

function Recovery({ done, setDone, onBack }: { done: number[]; setDone: (done: number[]) => void; onBack: () => void }) {
  const steps = [{ title: "Call your bank's fraud helpline", detail: "Ask them to freeze the transaction", action: "tel:18001201740", label: "Call bank" }, { title: "Call 1930", detail: "National Cyber Crime Helpline", action: "tel:1930", label: "Call 1930" }, { title: "File a report online", detail: "Use the National Cyber Crime Portal", action: "https://cybercrime.gov.in", label: "Open portal" }, { title: "Block cards & change passwords", detail: "Your account safety comes next", action: "#", label: "Mark done" }];
  return <section className="page-view recovery-page fade-in"><button className="back-link" onClick={onBack}>← Back to home</button><div className="eyebrow">GOLDEN HOUR <span>• recovery assistant</span></div><h1>There is still time<br /><em>to take action.</em></h1><p className="lede">Fast reporting can improve the chance of stopping funds. It is never a guarantee, and it is never too late to protect yourself.</p><div className="recovery-clock"><span>TIME SINCE INCIDENT</span><strong>Not sure? That&apos;s okay.</strong><small>We&apos;ll keep the steps ready either way.</small></div><div className="checklist">{steps.map((step, i) => <div className={`recovery-step ${done.includes(i) ? "is-done" : ""}`} key={step.title}><button className="step-check" onClick={() => setDone(done.includes(i) ? done.filter((x) => x !== i) : [...done, i])}>{done.includes(i) ? "✓" : i + 1}</button><div><h3>{step.title}</h3><p>{step.detail}</p></div>{i < 3 ? <a href={step.action}>{step.label} ↗</a> : null}</div>)}</div><button className="family-alert" onClick={() => alert("Arjun has been notified that you need help.")}>◎ Alert my family</button><small className="offline-note">⌁ These steps and phone numbers work offline.</small></section>;
}

function Family({ onBack }: { onBack: () => void }) { return <section className="page-view family-page fade-in"><button className="back-link" onClick={onBack}>← Back to home</button><div className="eyebrow">FAMILY CIRCLE <span>• transparent by default</span></div><h1>You don&apos;t have to<br /><em>face it alone.</em></h1><div className="family-profile"><span className="avatar arjun">A</span><div><strong>Arjun</strong><small>Your son · Guardian</small></div><span className="connected">● Connected</span></div><div className="sees-card"><h3>What Arjun sees</h3><p>Only the safety events you choose to share. Never your messages, photos, or browsing.</p><div className="event-example"><span>!</span><div><strong>RED verdict</strong><small>Today, 10:42 AM · SBI KYC message</small></div><b>Shared</b></div></div><button className="outline-action full" onClick={() => alert("Invite link copied.")}>＋ Add a family member</button></section>; }
