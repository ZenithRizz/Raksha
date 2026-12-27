"use client";

import { Fragment, useState, type ReactNode } from "react";
import type { DojoQuestion, EmailMock, SmsMock } from "@/lib/dojo";

/** Wrap every occurrence of a flag in <mark> once the answer is revealed. */
export function highlight(text: string, flags: string[] | undefined, on: boolean): ReactNode {
  if (!on || !flags?.length) return text;
  const escaped = flags
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(${escaped.join("|")})`, "g"));
  return parts.map((part, i) =>
    flags.includes(part) ? <mark key={i} className="pm-flag">{part}</mark> : <Fragment key={i}>{part}</Fragment>,
  );
}

const LINK_RE = /((?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:top|in|ly|com|net|org|info|xyz|co)(?:\/[\w-]*)?)/gi;

/** Show links the way phones do (blue, underlined) without making them clickable. */
function withFakeLinks(text: string, flags: string[] | undefined, on: boolean): ReactNode {
  return text.split(LINK_RE).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="pm-link" title="Practice only: links here are not real">{highlight(part, flags, on)}</span>
    ) : (
      <Fragment key={i}>{highlight(part, flags, on)}</Fragment>
    ),
  );
}

function StatusBar({ time }: { time: string }) {
  return (
    <div className="pm-status" aria-hidden="true">
      <span>{time}</span>
      <span className="pm-status-icons">
        <svg viewBox="0 0 16 12" width="15" height="11"><path d="M1 11h2V8H1zm4 0h2V6H5zm4 0h2V3H9zm4 0h2V0h-2z" fill="currentColor" /></svg>
        <svg viewBox="0 0 16 12" width="15" height="11"><path d="M8 11.5 1 4.2a10 10 0 0 1 14 0z" fill="currentColor" /></svg>
        <svg viewBox="0 0 24 12" width="22" height="11"><rect x=".5" y=".5" width="20" height="11" rx="2.5" fill="none" stroke="currentColor" /><rect x="2.5" y="2.5" width="13" height="7" rx="1" fill="currentColor" /><rect x="21.5" y="4" width="2" height="4" rx="1" fill="currentColor" /></svg>
      </span>
    </div>
  );
}

function SmsScreen({ sms, flags, revealed }: { sms: SmsMock; flags?: string[]; revealed: boolean }) {
  const unknown = sms.senderKind === "mobile";
  return (
    <>
      <div className="pm-appbar">
        <span className="pm-back" aria-hidden="true">←</span>
        <span className={`pm-avatar ${unknown ? "is-unknown" : ""}`} aria-hidden="true">{unknown ? "?" : sms.sender.split("-")[1]?.[0] ?? "B"}</span>
        <span className="pm-who">
          <strong>{highlight(sms.sender, flags, revealed)}</strong>
          <small>{unknown ? "Not in your contacts" : "Business · Text message"}</small>
        </span>
        <span className="pm-dots" aria-hidden="true">⋮</span>
      </div>
      {unknown && (
        <div className="pm-spam-bar" aria-hidden="true">
          <span>Unknown sender</span><b>Report spam</b>
        </div>
      )}
      <div className="pm-thread">
        <div className="pm-day">{/^\d/.test(sms.time) ? "Today" : sms.time}</div>
        <div className="pm-bubble">{withFakeLinks(sms.body, flags, revealed)}</div>
        <div className="pm-meta">{/^\d/.test(sms.time) ? sms.time : ""} · SMS</div>
      </div>
      <div className="pm-composer" aria-hidden="true">
        <span>＋</span><div>Text message</div><span>➤</span>
      </div>
    </>
  );
}

function EmailScreen({ email, flags, revealed }: { email: EmailMock; flags?: string[]; revealed: boolean }) {
  const [details, setDetails] = useState(false);
  const show = details || revealed;
  const initial = email.fromName.trim()[0]?.toUpperCase() ?? "?";
  return (
    <>
      <div className="pm-appbar pm-mailbar">
        <span className="pm-back" aria-hidden="true">←</span>
        <span className="pm-mail-actions" aria-hidden="true"><i>▣</i><i>🗑</i><i>✉</i><i>⋮</i></span>
      </div>
      <div className="pm-mail">
        <h4 className="pm-subject">{highlight(email.subject, flags, revealed)} <span className="pm-label">Inbox</span></h4>
        <div className="pm-sender">
          <span className="pm-avatar pm-mail-avatar" aria-hidden="true">{initial}</span>
          <span className="pm-who">
            <strong>{email.fromName} <small>{email.time}</small></strong>
            <button type="button" className="pm-to" onClick={() => setDetails((d) => !d)} aria-expanded={show}>
              to me {show ? "▴" : "▾"}
            </button>
          </span>
        </div>
        {show && (
          <div className="pm-details">
            <span>From</span><b>{email.fromName} &lt;<span className={revealed ? "pm-addr is-revealed" : "pm-addr"}>{highlight(email.fromAddress, flags, revealed)}</span>&gt;</b>
            <span>To</span><b>you@example.com</b>
          </div>
        )}
        {!show && <p className="pm-tip">Tip: tap “to me” to see who really sent it.</p>}
        <div className="pm-body">
          {email.body.split("\n").map((line, i) => (line ? <p key={i}>{highlight(line, flags, revealed)}</p> : null))}
        </div>
        {email.button && <span className="pm-cta" role="presentation">{highlight(email.button, flags, revealed)}</span>}
        {email.attachment && (
          <div className="pm-attachment">
            <span aria-hidden="true">📄</span>
            <b>{highlight(email.attachment.name, flags, revealed)}</b>
            <small>{email.attachment.size}</small>
          </div>
        )}
        <div className="pm-replies" aria-hidden="true"><span>↩ Reply</span><span>↪ Forward</span></div>
      </div>
    </>
  );
}

export function PhoneMock({ question, revealed }: { question: DojoQuestion; revealed: boolean }) {
  if (!question.sms && !question.email) {
    return <div className="scenario-message">{question.content}</div>;
  }
  return (
    <figure className="pm-phone" aria-label={question.content}>
      <div className="pm-screen">
        <StatusBar time={question.sms?.time && /^\d/.test(question.sms.time) ? question.sms.time.replace(/ (AM|PM)/, "") : "9:41"} />
        {question.sms ? (
          <SmsScreen sms={question.sms} flags={question.flags} revealed={revealed} />
        ) : (
          <EmailScreen email={question.email!} flags={question.flags} revealed={revealed} />
        )}
      </div>
      <figcaption className="pm-caption">
        {revealed && question.flags?.length
          ? <><mark className="pm-flag">Highlighted</mark> parts are the warning signs.</>
          : "Practice screen · links and buttons here don't work"}
      </figcaption>
    </figure>
  );
}
