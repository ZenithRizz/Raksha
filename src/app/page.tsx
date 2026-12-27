"use client";

import Link from "next/link";
import { ChangeEvent, useEffect, useRef, useState } from "react";
import { Profile, supabase } from "@/lib/supabase";
import type { Analysis, InputType } from "@/lib/types";
import { detectContact, type ParsedContact } from "@/lib/contact";
import { useAuthProfile } from "@/lib/useAuthProfile";
import { DOJO_LEVELS } from "@/lib/dojo";
import { buildAlertText, shareNotice, shareWithFamily, type AlertContext } from "@/lib/share";

type View = "home" | "check" | "call" | "dojo" | "recover" | "family";

const MAX_IMAGE_BYTES = 5_000_000;

function greeting(date: Date): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const { ready: authReady, configured, user, profile, setProfile } = useAuthProfile();

  const [view, setView] = useState<View>("home");
  const [message, setMessage] = useState("");
  const [inputType, setInputType] = useState<InputType>("text");
  const [image, setImage] = useState("");
  const [imageName, setImageName] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [callStep, setCallStep] = useState(0);
  const [checkedRecovery, setCheckedRecovery] = useState<number[]>([]);
  const [authError, setAuthError] = useState("");
  const [notice, setNotice] = useState("");
  const contentRef = useRef<HTMLDivElement>(null);

  // Move focus to the main content region when the view changes (SPA a11y).
  useEffect(() => {
    contentRef.current?.focus();
  }, [view]);

  const clearInputs = () => {
    setImage("");
    setImageName("");
    setCheckError("");
  };
  const switchInputType = (next: InputType) => {
    setInputType(next);
    clearInputs();
  };

  const signInWithGoogle = async () => {
    if (!supabase) {
      setAuthError("Supabase is not connected yet. Add its URL and publishable key to .env.local.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(error.message);
  };

  const saveProfile = async (values: Omit<Profile, "id">) => {
    if (!supabase || !user) return;
    const next = { ...values, id: user.id };
    const { error } = await supabase.from("profiles").upsert(next);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setProfile(next);
  };

  const recordUsage = async (eventType: string, eventData: Record<string, unknown>) => {
    if (!supabase || !user || !profile?.storage_consent) return;
    // Store only outcome metadata, never the message body, link, image, or file.
    try {
      await supabase.from("usage_events").insert({ user_id: user.id, event_type: eventType, event_data: eventData });
    } catch {
      /* usage logging is best-effort and must never block a safety check */
    }
  };

  const showNotice = (msg: string) => {
    if (!msg) return;
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 6000);
  };

  // The person sends the note themselves; we never claim someone was notified.
  const alertFamily = async (context: AlertContext) => {
    const outcome = await shareWithFamily(buildAlertText(context));
    if (outcome !== "cancelled") void recordUsage("family_alert", { context: context.kind, outcome });
    showNotice(shareNotice(outcome));
  };

  const goHome = () => setView("home");

  const runCheck = async () => {
    setChecking(true);
    setCheckError("");
    try {
      const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ text: message, inputType, image }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We could not check that right now.");
      setAnalysis(result as Analysis);
      void recordUsage("suspicion_check", {
        input_type: inputType,
        severity: (result as Analysis).severity,
        score: (result as Analysis).score,
      });
    } catch (error) {
      setCheckError(error instanceof Error ? error.message : "We could not check that right now.");
    } finally {
      setChecking(false);
    }
  };

  const onImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCheckError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setCheckError("Please choose an image under 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImage(String(reader.result));
      setImageName(file.name);
      setCheckError("");
    };
    reader.readAsDataURL(file);
  };

  const answerCall = (level: "yes" | "no" | "unsure") => {
    if (level === "yes") {
      setCallStep(4);
    } else {
      setCallStep((step) => Math.min(step + 1, 3));
    }
  };

  const navItems: { id: View; label: string; icon: string }[] = [
    { id: "home", label: "Home", icon: "⌂" },
    { id: "dojo", label: "Dojo", icon: "✦" },
    { id: "family", label: "Family", icon: "◉" },
  ];

  if (!authReady) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <span className="brand-mark" aria-hidden="true">R</span>
          <h1>Getting Raksha ready…</h1>
        </div>
      </main>
    );
  }

  if (!user || !profile?.onboarding_complete) {
    return (
      <AuthScreen
        key={profile?.id ?? "new-user"}
        profile={profile}
        signedIn={Boolean(user)}
        configured={configured}
        error={authError}
        onGoogle={signInWithGoogle}
        onSave={saveProfile}
      />
    );
  }

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <header className="topbar">
        <button className="brand" onClick={goHome} aria-label="Raksha home">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span><strong>raksha</strong><small>your calm in the chaos</small></span>
        </button>
        <div className="top-actions">
          <Link href="/profile" className="avatar-link" aria-label="Open profile">
            <span className="avatar">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
              ) : profile.display_name ? profile.display_name.trim().charAt(0).toUpperCase() : "P"}
            </span>
          </Link>
        </div>
      </header>

      {notice && <div className="app-notice" role="status">{notice}</div>}

      <div className="content-wrap" ref={contentRef} tabIndex={-1}>
        {view === "home" && <HomeView setView={setView} name={profile.display_name} />}
        {view === "check" && (
          <section className="page-view fade-in">
            <button className="back-link" onClick={goHome}>← Back to home</button>
            {!analysis ? (
              <>
                <div className="eyebrow">CHECK IT <span>• private by design</span></div>
                <h1>Bring me anything<br /><em>that feels off.</em></h1>
                <p className="lede">Paste a message, link, or the words from a call. Raksha checks the patterns so you don&apos;t have to.</p>
                <div className="check-panel">
                  <div className="input-tabs">
                    {(["text", "screenshot", "link"] as InputType[]).map((tab) => (
                      <button key={tab} type="button" className={inputType === tab ? "active" : ""} onClick={() => switchInputType(tab)}>
                        {tab === "text" ? "Paste text" : tab === "screenshot" ? "Screenshot" : "Link"}
                      </button>
                    ))}
                  </div>
                  {inputType === "screenshot" ? (
                    <label className="upload-zone">
                      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onImageChange} />
                      {imageName ? <><strong>{imageName}</strong><span>Ready to check</span></> : <><strong>Choose a screenshot</strong><span>PNG, JPG, or WebP · up to 5 MB</span></>}
                    </label>
                  ) : (
                    <textarea
                      value={message}
                      maxLength={5000}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={inputType === "link" ? "Paste a link, such as https://..." : "Paste a suspicious message or email here..."}
                      aria-label="Suspicious content"
                    />
                  )}
                  <div className="input-foot"><span>Only what you submit is checked</span><span>{message.length}/5,000</span></div>
                  {checkError && <p className="check-error">{checkError}</p>}
                  <button className="primary-action" onClick={runCheck} disabled={checking || (!message.trim() && !image)}>
                    {checking ? "Checking safely..." : "Check this for me"} <span aria-hidden="true">→</span>
                  </button>
                </div>
                <div className="try-example">
                  <span>Try a safe demo</span>
                  <button onClick={() => { switchInputType("text"); setMessage("SBI KYC Alert: Your account will be blocked today. Verify now: sbi-kyc-update.co.in"); }}>
                    Use the SBI KYC message →
                  </button>
                </div>
              </>
            ) : (
              <Verdict analysis={analysis} onBack={() => setAnalysis(null)} onRecover={() => setView("recover")} onAlert={() => void alertFamily({ kind: "verdict", severity: analysis.severity })} />
            )}
          </section>
        )}
        {view === "call" && <CallCoach step={callStep} onAnswer={answerCall} onBack={goHome} onRecover={() => setView("recover")} onAlert={() => void alertFamily({ kind: "call" })} />}
        {view === "dojo" && <Dojo onBack={goHome} />}
        {view === "recover" && <Recovery done={checkedRecovery} setDone={setCheckedRecovery} onBack={goHome} onAlert={() => void alertFamily({ kind: "recover" })} />}
        {view === "family" && <Family onBack={goHome} onInvited={(contact) => showNotice(`Invite created for ${contact}.`)} />}
      </div>

      <nav className="bottom-nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <button key={item.id} className={view === item.id ? "selected" : ""} aria-current={view === item.id ? "page" : undefined} onClick={() => setView(item.id)}>
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </button>
        ))}
        <Link href="/profile" className="settings-link" aria-label="Open profile settings"><span aria-hidden="true">⚙</span>Settings</Link>
      </nav>
    </main>
  );
}

function AuthScreen({
  profile,
  signedIn,
  configured,
  error,
  onGoogle,
  onSave,
}: {
  profile: Profile | null;
  signedIn: boolean;
  configured: boolean;
  error: string;
  onGoogle: () => void;
  onSave: (values: Omit<Profile, "id">) => Promise<void>;
}) {
  const [name, setName] = useState(profile?.display_name ?? "");
  const [gender, setGender] = useState(profile?.gender ?? "");
  const [age, setAge] = useState(profile?.age?.toString() ?? "");
  const [storeUsage, setStoreUsage] = useState(profile?.storage_consent ?? true);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState("");

  // This component is keyed on profile.id, so it remounts (and these initial
  // values re-read) once the profile row arrives after the OAuth round-trip.

  const submit = async () => {
    const ageNumber = Number(age);
    if (!name.trim()) {
      setLocalError("Please add your name.");
      return;
    }
    if (!Number.isInteger(ageNumber) || ageNumber < 13 || ageNumber > 120) {
      setLocalError("Please enter an age between 13 and 120.");
      return;
    }
    setLocalError("");
    setSaving(true);
    await onSave({
      display_name: name.trim(),
      gender: gender || null,
      age: ageNumber,
      storage_consent: storeUsage,
      onboarding_complete: true,
      avatar_url: profile?.avatar_url ?? null,
    });
    setSaving(false);
  };

  return (
    <main className="auth-shell">
      <section className="auth-card fade-in">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span><strong>raksha</strong><small>your calm in the chaos</small></span>
        </div>
        {!signedIn ? (
          <>
            <div className="eyebrow">PRIVATE SAFETY, YOUR WAY</div>
            <h1>Start with a<br /><em>safe space.</em></h1>
            <p>Sign in so your safety preferences can follow you securely across your devices.</p>
            <button className="google-button" onClick={onGoogle}><b aria-hidden="true">G</b> Continue with Google</button>
            {!configured && <small>Supabase is not connected yet. Add its URL and key to <code>.env.local</code>.</small>}
            <small>We never post or message anyone from your account.</small>
          </>
        ) : (
          <>
            <div className="eyebrow">A FEW DETAILS</div>
            <h1>Make Raksha<br /><em>yours.</em></h1>
            <p>These details help us make guidance clearer. You can change or remove them later.</p>
            <div className="profile-form">
              <label>Your name
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
              </label>
              <label>Gender <span>(optional)</span>
                <select value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="">Prefer not to say</option>
                  <option value="woman">Woman</option>
                  <option value="man">Man</option>
                  <option value="nonbinary">Non-binary</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>Age
                <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Age" />
              </label>
              <label className="consent-row">
                <input type="checkbox" checked={storeUsage} onChange={(e) => setStoreUsage(e.target.checked)} />
                <span>
                  <strong>Keep my check history for 24 hours</strong>
                  <small>It is removed automatically after 24 hours. You can delete it sooner from your profile.</small>
                </span>
              </label>
            </div>
            <button className="primary-action" disabled={!name.trim() || !age || saving} onClick={submit}>
              {saving ? "Saving…" : "Continue safely"} <span aria-hidden="true">→</span>
            </button>
          </>
        )}
        {(localError || error) && <p className="auth-error">{localError || error}</p>}
      </section>
    </main>
  );
}

function HomeView({ setView, name }: { setView: (view: View) => void; name: string }) {
  const now = new Date();
  const dateLabel = now
    .toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
    .toUpperCase();
  return (
    <section className="home-view fade-in">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">{dateLabel}</div>
          <h1>{greeting(now)}, <em>{name}.</em></h1>
        </div>
      </div>
      <div className="privacy-note">
        <span className="lock" aria-hidden="true">⌑</span>
        <span><strong>You are in control.</strong> Raksha never reads your phone. Check only what you choose.</span>
        <span className="status-dot" aria-hidden="true" />
      </div>
      <div className="hero-grid">
        <button className="feature-card check-card" onClick={() => setView("check")}>
          <span className="card-icon" aria-hidden="true">⌕</span>
          <span className="card-copy"><small>WHEN SOMETHING FEELS WRONG</small><strong>Check something<br />suspicious</strong><span>Message · link · screenshot <b aria-hidden="true">↗</b></span></span>
        </button>
        <button className="feature-card call-card" onClick={() => setView("call")}>
          <span className="card-icon" aria-hidden="true">◉</span>
          <span className="card-copy"><small>HAPPENING RIGHT NOW?</small><strong>I&apos;m on a<br />suspicious call</strong><span>Get calm, one-step help <b aria-hidden="true">↗</b></span></span>
          <i>Most urgent</i>
        </button>
      </div>
      <div className="secondary-grid">
        <button className="small-card dojo-card" onClick={() => setView("dojo")}>
          <span className="mini-icon" aria-hidden="true">✦</span>
          <span><small>BUILD YOUR INSTINCTS</small><strong>Practice in the Dojo</strong><span>Short, calm drills</span></span>
          <b aria-hidden="true">→</b>
        </button>
        <button className="small-card recovery-card" onClick={() => setView("recover")}>
          <span className="mini-icon" aria-hidden="true">↗</span>
          <span><small>NEED TO ACT?</small><strong>I&apos;ve been scammed</strong><span>Start your recovery plan</span></span>
          <b aria-hidden="true">→</b>
        </button>
      </div>
      <div className="section-heading"><span>YOUR SAFETY CIRCLE</span><button type="button" onClick={() => setView("family")}>See family →</button></div>
      <button type="button" className="family-strip family-strip-button" onClick={() => setView("family")} aria-label="Open your safety circle">
        <div className="family-avatars"><span className="avatar me" aria-hidden="true">{(name.trim()[0] ?? "Y").toUpperCase()}</span><span className="add" aria-hidden="true">+</span></div>
        <span><strong>Add someone you trust</strong><small>Invite family so you can reach them quickly when something feels wrong.</small></span>
      </button>
    </section>
  );
}

function Verdict({
  analysis,
  onBack,
  onRecover,
  onAlert,
}: {
  analysis: Analysis;
  onBack: () => void;
  onRecover: () => void;
  onAlert: () => void;
}) {
  const labels = { red: "Danger", amber: "Caution", green: "No strong warning" };
  return (
    <div className={`verdict-wrap fade-in verdict-${analysis.severity}`}>
      <div className="verdict-head">
        <button className="back-link" onClick={onBack}>← Check another</button>
        <span className="quick-badge">
          {analysis.partial ? "INCOMPLETE CHECK" : analysis.source === "ai" ? "AI CHECK" : "PATTERN CHECK"}
          {analysis.severity !== "green" && ` · ${analysis.confidence}% confidence`}
        </span>
      </div>
      <div className="verdict-banner">
        <span className="danger-symbol" aria-hidden="true">{analysis.severity === "green" ? "✓" : "!"}</span>
        <div><small>RAKSHA SAYS</small><h2>{analysis.severity.toUpperCase()} <span>· {labels[analysis.severity]}</span></h2></div>
        <span className="confidence">Risk score<br /><small>{analysis.score} / 100</small></span>
      </div>
      <p className="verdict-lede">{analysis.summary}</p>
      <div className="flags">
        <h3>What we noticed</h3>
        {analysis.flags.map((flag, i) => <div className="flag" key={flag}><span aria-hidden="true">0{i + 1}</span>{flag}</div>)}
      </div>
      <div className="next-steps">
        <h3>What to do now</h3>
        {analysis.actions.map((action, i) => <p key={action}><b aria-hidden="true">{i + 1}</b>{action}</p>)}
      </div>
      <div className="verdict-actions">
        <button className="outline-action" onClick={onAlert}>Tell someone I trust</button>
      </div>
      {analysis.severity !== "green" && <button className="recover-link" onClick={onRecover}>Did this already happen? Start recovery →</button>}
    </div>
  );
}

function CallCoach({
  step,
  onAnswer,
  onBack,
  onRecover,
  onAlert,
}: {
  step: number;
  onAnswer: (level: "yes" | "no" | "unsure") => void;
  onBack: () => void;
  onRecover: () => void;
  onAlert: () => void;
}) {
  if (step === 4) {
    return (
      <section className="page-view call-danger fade-in">
        <button className="back-link" onClick={onBack}>← Exit coach</button>
        <div className="danger-ring" aria-hidden="true">!</div>
        <div className="eyebrow">THIS MATCHES A SCAM PATTERN</div>
        <h1>Hang up <em>now.</em></h1>
        <p className="lede">You are not in trouble. Real police, banks, and courts never ask for money or OTPs on a call.</p>
        <button className="primary-action full" onClick={onAlert}>Tell my family <span aria-hidden="true">→</span></button>
        <button className="outline-action full" onClick={onRecover}>I already sent money</button>
        <a className="help-link" href="tel:1930">Call 1930 · National Cyber Crime Helpline</a>
      </section>
    );
  }
  const questions = [
    "Are they saying you will be arrested?",
    "Are they asking for an OTP, PIN, or password?",
    "Are they asking you to install an app or share your screen?",
    "Are they telling you to stay on the line and tell no one?",
  ];
  return (
    <section className="page-view call-page fade-in">
      <button className="back-link" onClick={onBack}>← Back to home</button>
      <div className="live-tag"><span aria-hidden="true" /> LIVE CALL COACH <b>{step + 1} / 4</b></div>
      <h1>Let&apos;s figure this<br /><em>out together.</em></h1>
      <div className="risk-line">
        <span>CALM</span>
        <div><i style={{ width: `${Math.max(12, step * 25)}%` }} /></div>
        <span className={step > 1 ? "risk-high" : ""}>{step > 1 ? "RISK" : "LOW RISK"}</span>
      </div>
      <div className="question-box">
        <small>QUESTION {step + 1}</small>
        <h2>{questions[step]}</h2>
        <p>It&apos;s okay not to be sure.</p>
        <div className="answer-grid">
          <button onClick={() => onAnswer("yes")} className="yes">Yes</button>
          <button onClick={() => onAnswer("no")}>No</button>
          <button onClick={() => onAnswer("unsure")}>Not sure</button>
        </div>
      </div>
      <button className="hangup-footer" onClick={() => onAnswer("yes")}>◉ HANG UP IS ALWAYS OKAY</button>
    </section>
  );
}

function Dojo({ onBack }: { onBack: () => void }) {
  const levels = DOJO_LEVELS;
  const [level, setLevel] = useState(0);
  const [question, setQuestion] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const [completed, setCompleted] = useState<number[]>([]);
  const [playingDemo, setPlayingDemo] = useState(false);
  const active = levels[level];
  const current = active.questions[question];
  const unlocked = completed.includes(level - 1) || level === 0;
  const choose = (guess: boolean) => {
    if (answer === null) setAnswer(guess);
  };
  const next = () => {
    if (question < active.questions.length - 1) {
      setQuestion(question + 1);
      setAnswer(null);
    } else {
      setCompleted((items) => (items.includes(level) ? items : [...items, level]));
      setAnswer(null);
      setQuestion(0);
      if (level < levels.length - 1) setLevel(level + 1);
    }
  };
  return (
    <section className="page-view dojo-page fade-in">
      <button className="back-link" onClick={onBack}>← Back to home</button>
      <div className="dojo-title">
        <div>
          <div className="eyebrow">SCAM DOJO <span>· practice, never panic</span></div>
          <h1>Train your <em>instinct.</em></h1>
        </div>
        <div className="belt">
          <span aria-hidden="true">{completed.length === 3 ? "G" : "Y"}</span>
          <small>{completed.length === 3 ? "GUARDIAN" : "YELLOW BELT"}</small>
          <strong>{completed.length} / 3 levels</strong>
        </div>
      </div>
      <div className="practice-banner">✦ <strong>PRACTICE MODE</strong> This is a simulation. You are safe.</div>
      <div className="level-track">
        {levels.map((item, index) => (
          <button
            key={item.title}
            disabled={index > 0 && !completed.includes(index - 1)}
            onClick={() => { setLevel(index); setQuestion(0); setAnswer(null); setPlayingDemo(false); }}
            className={level === index ? "current" : completed.includes(index) ? "complete" : ""}
          >
            <b aria-hidden="true">{completed.includes(index) ? "✓" : index + 1}</b>
            <span>{item.title}</span>
          </button>
        ))}
      </div>
      {unlocked && (
        <div className="game-card">
          <div className="game-meta"><span>{active.kind}</span><b>QUESTION {question + 1} / {active.questions.length}</b></div>
          <h2>{active.title}</h2>
          {level === 2 && (
            <div className={`deepfake-demo ${playingDemo ? "is-playing" : ""}`}>
              <span className="deepfake-label">TRAINING SIMULATION · AI-ALTERED VIDEO CLUES</span>
              <div className="deepfake-face" aria-hidden="true"><i /><i /><b /></div>
              <p>{playingDemo ? "Playing: watch the mouth, eyes, and face edge." : "Paused: press play and look for the clues."}</p>
              <button onClick={() => setPlayingDemo(!playingDemo)}>{playingDemo ? "❚❚ Pause simulation" : "▶ Play simulation"}</button>
            </div>
          )}
          <div className="scenario-message">{current.content}</div>
          {answer === null ? (
            <div className="guess-actions">
              <button onClick={() => choose(true)}>This is a scam</button>
              <button onClick={() => choose(false)}>Seems safe</button>
            </div>
          ) : (
            <div className={`dojo-feedback ${answer === current.scam ? "correct" : "learn"}`}>
              <strong>{answer === current.scam ? "Nice catch!" : "Not quite — and that is okay."}</strong>
              <p>{current.lesson}</p>
              <button onClick={next}>
                {question === active.questions.length - 1
                  ? level === levels.length - 1
                    ? "Finish Dojo"
                    : "Unlock next level"
                  : "Next message"} →
              </button>
            </div>
          )}
        </div>
      )}
      <div className="dojo-section-title">YOUR PROGRESS <span>{completed.length} of 3 levels complete</span></div>
    </section>
  );
}

function Recovery({
  done,
  setDone,
  onBack,
  onAlert,
}: {
  done: number[];
  setDone: (done: number[]) => void;
  onBack: () => void;
  onAlert: () => void;
}) {
  const steps = [
    { title: "Call your bank's fraud helpline", detail: "Ask them to freeze the transaction", action: "tel:18001201740", label: "Call bank" },
    { title: "Call 1930", detail: "National Cyber Crime Helpline", action: "tel:1930", label: "Call 1930" },
    { title: "File a report online", detail: "Use the National Cyber Crime Portal", action: "https://cybercrime.gov.in", label: "Open portal" },
    { title: "Block cards & change passwords", detail: "Your account safety comes next" },
  ];
  return (
    <section className="page-view recovery-page fade-in">
      <button className="back-link" onClick={onBack}>← Back to home</button>
      <div className="eyebrow">GOLDEN HOUR <span>• recovery assistant</span></div>
      <h1>There is still time<br /><em>to take action.</em></h1>
      <p className="lede">Fast reporting can improve the chance of stopping funds. It is never a guarantee, and it is never too late to protect yourself.</p>
      <div className="recovery-clock">
        <span>TIME SINCE INCIDENT</span>
        <strong>Not sure? That&apos;s okay.</strong>
        <small>We&apos;ll keep the steps ready either way.</small>
      </div>
      <div className="checklist">
        {steps.map((step, i) => (
          <div className={`recovery-step ${done.includes(i) ? "is-done" : ""}`} key={step.title}>
            <button
              className="step-check"
              aria-pressed={done.includes(i)}
              aria-label={done.includes(i) ? `Mark "${step.title}" not done` : `Mark "${step.title}" done`}
              onClick={() => setDone(done.includes(i) ? done.filter((x) => x !== i) : [...done, i])}
            >
              {done.includes(i) ? "✓" : i + 1}
            </button>
            <div><h3>{step.title}</h3><p>{step.detail}</p></div>
            {step.action ? (
              <a href={step.action} {...(step.action.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{step.label} ↗</a>
            ) : null}
          </div>
        ))}
      </div>
      <button className="family-alert" onClick={onAlert}>◎ Tell my family</button>
      <small className="offline-note">⌁ Once the app has loaded, these steps and phone numbers work offline.</small>
    </section>
  );
}

type InviteResult = { link: string; parsed: ParsedContact; delivery: "sent" | "not_configured" | "failed" };

function Family({ onBack, onInvited }: { onBack: () => void; onInvited: (contact: string) => void }) {
  const [contact, setContact] = useState("");
  const [relationship, setRelationship] = useState("");
  const [invite, setInvite] = useState<InviteResult | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const parsed = detectContact(contact);

  const createInvite = async () => {
    if (!parsed) {
      setError("Enter a valid email address or 10-digit Indian mobile number.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      if (!supabase) {
        // Local dev without Supabase: generate a link, nothing to send.
        const localToken = `${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2))}${Date.now().toString(36)}`;
        setInvite({ link: `${window.location.origin}/?invite=${localToken}`, parsed, delivery: "not_configured" });
        onInvited(parsed.display);
        return;
      }
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const response = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ contact, relationship }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "We could not create that invite.");
      setInvite({ link: data.link, parsed, delivery: data.delivery });
      setCopied(false);
      onInvited(parsed.display);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not create that invite.");
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setError("Could not copy automatically — select the link above and copy it.");
    }
  };

  const reset = () => {
    setInvite(null);
    setContact("");
    setRelationship("");
    setError("");
    setCopied(false);
  };

  const channelWord = invite?.parsed.type === "email" ? "email" : "text message";
  const deliveryNote =
    invite?.delivery === "sent"
      ? `Sent to ${invite.parsed.display} by ${invite.parsed.type === "email" ? "email" : "SMS"}. Share the link too in case it is missed.`
      : invite?.delivery === "failed"
        ? `We could not send the ${channelWord} automatically. Copy the link and send it to them directly.`
        : "Automatic sending is not set up on this deployment yet. Copy the link and send it to them.";

  return (
    <section className="page-view family-page fade-in">
      <button className="back-link" onClick={onBack}>← Back to home</button>
      <div className="eyebrow">FAMILY CIRCLE <span>• transparent by default</span></div>
      <h1>You don&apos;t have to<br /><em>face it alone.</em></h1>
      <div className="sees-card">
        <h3>What your family sees</h3>
        <p>Only what you choose to send. When you tap &ldquo;Tell my family&rdquo;, you pick who gets a short note, like the one below. Raksha never sends your messages, photos, or browsing.</p>
        <div className="event-example">
          <span aria-hidden="true">!</span>
          <div><strong>Example note</strong><small>&ldquo;A message I got looks like a scam. Can you call me?&rdquo;</small></div>
          <b>You send it</b>
        </div>
      </div>

      <div className="invite-block">
        <h3>Add a family member</h3>
        {!invite ? (
          <>
            <p className="invite-intro">Enter their email or mobile number. We&apos;ll send them a private invite link straight away, and give you a copy of it too. They join your circle after opening it and signing in.</p>
            <div className="invite-form">
              <label>
                Email or mobile number
                <input
                  value={contact}
                  onChange={(event) => { setContact(event.target.value); setError(""); }}
                  placeholder="name@example.com or 98765 43210"
                  inputMode="email"
                  autoComplete="off"
                  aria-invalid={Boolean(contact) && !parsed}
                />
                <span className="invite-hint">
                  {contact
                    ? parsed
                      ? parsed.type === "email"
                        ? `Invite by email · ${parsed.display}`
                        : `Invite by SMS · ${parsed.display}`
                      : "Not a valid email or Indian mobile number yet"
                    : "We never contact them without your action."}
                </span>
              </label>
              <label>
                Relationship <span>(optional)</span>
                <input
                  value={relationship}
                  onChange={(event) => setRelationship(event.target.value)}
                  placeholder="e.g. Daughter, Son, Neighbour"
                  autoComplete="off"
                />
              </label>
            </div>
            {error && <p className="invite-error" role="alert">{error}</p>}
            <button className="primary-action full" onClick={createInvite} disabled={saving || !parsed}>
              {saving ? "Creating invite…" : "Create invite link"} <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <div className={`invite-ready ${invite.delivery === "sent" ? "is-sent" : ""}`}>
            <strong>
              {invite.delivery === "sent" ? "✓ " : ""}Invite {invite.delivery === "sent" ? "sent to" : "ready for"} {invite.parsed.display}
            </strong>
            <p role="status">{deliveryNote}</p>
            <code>{invite.link}</code>
            <div className="invite-actions">
              <button className="primary-action" onClick={copyLink}>
                {copied ? "Copied ✓" : "Copy link"}
              </button>
              <button className="outline-action" onClick={reset}>Add another</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
