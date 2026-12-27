import { test } from "node:test";
import assert from "node:assert/strict";
import { DOJO_LEVELS, type DojoQuestion } from "./dojo.ts";

const [smsLevel, emailLevel] = DOJO_LEVELS;

function visibleText(q: DojoQuestion): string {
  if (q.sms) return [q.sms.sender, q.sms.body].join("\n");
  if (q.email) {
    const e = q.email;
    return [e.fromName, e.fromAddress, e.subject, e.body, e.button ?? "", e.attachment?.name ?? ""].join("\n");
  }
  return q.content;
}

test("level 1 is all SMS screens and level 2 is all email screens", () => {
  assert.ok(smsLevel.questions.every((q) => q.sms && !q.email));
  assert.ok(emailLevel.questions.every((q) => q.email && !q.sms));
});

test("each level mixes scams and genuine messages", () => {
  for (const level of [smsLevel, emailLevel]) {
    assert.ok(level.questions.some((q) => q.scam), level.title);
    assert.ok(level.questions.some((q) => !q.scam), level.title);
  }
});

test("every highlighted flag actually appears on the screen", () => {
  for (const level of [smsLevel, emailLevel]) {
    for (const q of level.questions) {
      for (const flag of q.flags ?? []) {
        assert.ok(visibleText(q).includes(flag), `"${flag}" not found in: ${q.content.slice(0, 60)}`);
      }
    }
  }
});

test("every scam has at least two highlighted warning signs", () => {
  for (const level of [smsLevel, emailLevel]) {
    for (const q of level.questions.filter((x) => x.scam)) {
      assert.ok((q.flags?.length ?? 0) >= 2, q.content.slice(0, 60));
    }
  }
});

test("mobile-number senders look like Indian mobile numbers and headers carry a TRAI suffix", () => {
  for (const q of smsLevel.questions) {
    if (q.sms!.senderKind === "mobile") assert.match(q.sms!.sender, /^\+91 [6-9]\d{4} \d{5}$/);
    else assert.match(q.sms!.sender, /^[A-Z]{2}-[A-Z]{6}-[PSTG]$/);
  }
});

test("the plain-text version used by screen readers includes the sender", () => {
  for (const q of [...smsLevel.questions, ...emailLevel.questions]) {
    const sender = q.sms?.sender ?? q.email!.fromAddress;
    assert.ok(q.content.includes(sender));
  }
});
