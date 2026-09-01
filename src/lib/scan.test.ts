import assert from "node:assert/strict";
import { test } from "node:test";
import { analyseRules, extractUrls, mergeAnalysis, parseAiAnalysis } from "./scan.ts";

test("clean, friendly message is green", () => {
  const r = analyseRules("Hi, see you at 6pm for dinner.", "text");
  assert.equal(r.severity, "green");
  assert.equal(r.confidence, 0);
});

test("classic SBI KYC smishing is red", () => {
  const r = analyseRules(
    "SBI KYC Alert: Your account will be blocked today. Verify now: sbi-kyc-update.co.in",
    "text",
  );
  assert.equal(r.severity, "red");
  assert.ok(r.score >= 55);
});

test("single OTP mention is a warning, not a full alarm", () => {
  const r = analyseRules("Please share the OTP you just received.", "text");
  assert.equal(r.severity, "amber");
});

test("shortened links are flagged", () => {
  const r = analyseRules("Your parcel is held, pay now: bit.ly/x", "text");
  assert.ok(r.flags.some((f) => /shortened/i.test(f)));
});

test("extractUrls trims trailing punctuation", () => {
  assert.deepEqual(extractUrls("go to https://example.com/page)."), ["https://example.com/page"]);
});

test("link input type with no URL is nudged upward", () => {
  const r = analyseRules("just some words", "link");
  assert.ok(r.score >= 8);
});

test("parseAiAnalysis rejects junk and clamps numbers", () => {
  assert.equal(parseAiAnalysis("not json"), null);
  assert.equal(parseAiAnalysis('{"severity":"blue","flags":[],"actions":[]}'), null);
  const ok = parseAiAnalysis('{"severity":"amber","score":999,"confidence":"x","summary":"s","flags":["a"],"actions":["b"]}');
  assert.equal(ok?.score, 100);
  assert.equal(ok?.confidence, 50); // non-finite falls back
});

test("merge never lets AI downgrade the rule floor", () => {
  const rules = analyseRules(
    "SBI KYC Alert: Your account will be blocked today. Verify now: sbi-kyc-update.co.in",
    "text",
  );
  const merged = mergeAnalysis(rules, {
    severity: "green",
    score: 0,
    confidence: 99,
    summary: "looks fine to me",
    flags: [],
    actions: ["relax"],
  });
  assert.equal(merged.severity, "red");
  assert.ok(merged.score >= rules.score);
  assert.ok(merged.actions.join(" ").includes("1930"));
});

test("merge lets AI escalate", () => {
  const rules = analyseRules("Hello friend, how are you?", "text");
  assert.equal(rules.severity, "green");
  const merged = mergeAnalysis(rules, {
    severity: "red",
    score: 80,
    confidence: 70,
    summary: "impersonation detected",
    flags: ["Impersonates a known contact"],
    actions: ["Do not reply", "Call them back", "Report it"],
  });
  assert.equal(merged.severity, "red");
});
