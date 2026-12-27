"use client";

import { useState } from "react";
import { DEEPFAKE_CASES, DEEPFAKE_RULES, KIND_LABEL, embedUrl, type DeepfakeCase } from "@/lib/deepfakes";

/**
 * Nothing loads from YouTube until the person taps play, so opening the Dojo
 * never contacts a third party. The embed uses YouTube's privacy-enhanced
 * (no-cookie) domain.
 */
function VideoFacade({ item }: { item: DeepfakeCase }) {
  const [loaded, setLoaded] = useState(false);
  if (loaded) {
    return (
      <div className="df-video">
        <iframe
          src={embedUrl(item)}
          title={`${item.title} (video from ${item.video.channel})`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          // The app's default is no-referrer, but YouTube embeds won't play without one.
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  return (
    <button className="df-video df-facade" onClick={() => setLoaded(true)}>
      <span className="df-play" aria-hidden="true">▶</span>
      <strong>Watch the clip</strong>
      <small>{item.video.channel} · {item.video.length}</small>
      <em>Loads from YouTube only when you tap. The title may already say it&apos;s fake. That&apos;s fine: the question is about how it works.</em>
    </button>
  );
}

export function DeepfakeLab({ onComplete, finishLabel }: { onComplete: () => void; finishLabel: string }) {
  const cases = DEEPFAKE_CASES;
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const item = cases[index];
  const correct = item.options.find((o) => o.correct);
  const gotIt = picked !== null && picked === correct?.id;

  const choose = (id: string) => {
    if (picked !== null) return;
    setPicked(id);
    if (id === correct?.id) setScore((s) => s + 1);
  };
  const next = () => {
    if (index < cases.length - 1) {
      setIndex(index + 1);
      setPicked(null);
    } else {
      setShowRules(true);
    }
  };

  if (showRules) {
    return (
      <div className="df-rules">
        <div className="game-meta"><span>LEVEL 3 · DEEPFAKE LAB</span><b>{score} / {cases.length} CORRECT</b></div>
        <h2>Three habits that beat any deepfake</h2>
        <p className="df-rules-lede">You can&apos;t always spot a good fake. You can always check before you act.</p>
        <ol>
          {DEEPFAKE_RULES.map((rule) => (
            <li key={rule.title}><strong>{rule.title}</strong><span>{rule.detail}</span></li>
          ))}
        </ol>
        <div className="dojo-feedback correct"><button onClick={onComplete}>{finishLabel} →</button></div>
      </div>
    );
  }

  return (
    <div className="df-case">
      <div className="game-meta"><span>{KIND_LABEL[item.kind]}</span><b>CASE {index + 1} / {cases.length}</b></div>
      <h2>{item.title}</h2>
      <p className="df-context"><span>Where you might see it</span>{item.context}</p>
      <VideoFacade key={item.id} item={item} />
      <h3 className="df-question">{item.question}</h3>
      <div className="df-options" role="group" aria-label="Answer options">
        {item.options.map((option) => {
          const state =
            picked === null ? "" : option.correct ? "is-correct" : option.id === picked ? "is-wrong" : "is-dim";
          return (
            <button
              key={option.id}
              className={state}
              onClick={() => choose(option.id)}
              disabled={picked !== null}
              aria-pressed={picked === option.id}
            >
              {option.text}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className={`dojo-feedback ${gotIt ? "correct" : "learn"}`} aria-live="polite">
          <strong>{gotIt ? "Spot on." : "Not quite. Fakes like this are made to fool you."}</strong>
          <p>{item.explanation}</p>
          <p className="df-clue"><b>Next time:</b> {item.clue}</p>
          <p className="df-sources">
            Source{item.sources.length > 1 ? "s" : ""}:{" "}
            {item.sources.map((s, i) => (
              <span key={s.url}>
                {i > 0 && " · "}
                <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>
              </span>
            ))}
          </p>
          <button onClick={next}>{index === cases.length - 1 ? "See the three habits" : "Next case"} →</button>
        </div>
      )}
    </div>
  );
}
