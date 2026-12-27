import assert from "node:assert/strict";
import { test } from "node:test";
import { analyseRules, extractUrls, markIncomplete, mergeAnalysis, parseAiAnalysis } from "./scan.ts";
import { impersonatedBrand, skeleton } from "./brands.ts";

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

// --- Look-alike domains ------------------------------------------------------

test("skeleton treats look-alike characters as equal", () => {
  assert.equal(skeleton("paypai"), skeleton("paypal"));
  assert.equal(skeleton("amaz0n"), skeleton("amazon"));
  assert.equal(skeleton("netfiix"), skeleton("netflix"));
});

test("official domains are not flagged as impersonation", () => {
  for (const host of ["paypal.com", "www.amazon.in", "onlinesbi.sbi", "netbanking.hdfcbank.com", "uidai.gov.in"]) {
    assert.equal(impersonatedBrand(host), null, host);
  }
});

test("look-alike and brand-stuffed domains are flagged", () => {
  assert.equal(impersonatedBrand("paypai.com")?.label, "PayPal");
  assert.equal(impersonatedBrand("amaz0n-security.co")?.label, "Amazon");
  assert.equal(impersonatedBrand("sbi-kyc-update.co.in")?.label, "SBI");
});

test("short brand names only match a whole part of the address", () => {
  assert.equal(impersonatedBrand("pineapple-recipes.com"), null);
  assert.equal(impersonatedBrand("busbiker.com"), null);
});

test("capital-I look-alike in the original text is caught", () => {
  const r = analyseRules("Your account at paypaI.com is locked. Login to restore access: paypaI.com", "text");
  assert.equal(r.severity, "red");
  assert.ok(r.flags.some((f) => /capital I|imitates PayPal/.test(f)));
});

// --- Scam types the original rules missed ------------------------------------

const scams: Array<[string, string]> = [
  ["digital arrest", "This is FedEx. A parcel in your name contains drugs. Customs officer will connect you on Skype."],
  ["family impostor (Hinglish)", "Mummy mera phone kho gaya, ye naya number hai. 15000 bhej do jaldi, baad mein bataunga"],
  ["electricity disconnection", "Your electricity connection will be disconnected tonight at 9.30 pm. Contact officer 9876543210"],
  ["task job", "Congrats! You are selected for part time job, earn 5000/day liking YouTube videos. WhatsApp: wa.me/919999999999"],
];
for (const [name, text] of scams) {
  test(`flags ${name} as red`, () => {
    assert.equal(analyseRules(text, "text").severity, "red");
  });
}

// --- Genuine messages that used to raise false alarms ------------------------

const genuine: Array<[string, string]> = [
  ["postal PIN code", "Please update the PIN code on your address so the courier can find you."],
  ["passport police verification", "Hi beta, police verification for your passport is done, collect it today."],
  ["bank OTP notice", "482913 is your OTP for login to your HDFC Bank NetBanking. Do not share this with anyone. -HDFC Bank"],
  ["safety tip", "SBI never asks for your OTP, PIN or password over calls or SMS. Stay alert."],
];
for (const [name, text] of genuine) {
  test(`does not flag ${name}`, () => {
    assert.equal(analyseRules(text, "text").severity, "green");
  });
}

test("an OTP warning that also asks you to hand it over is still flagged", () => {
  const r = analyseRules("Do not share this OTP with anyone except me. Tell me the OTP you just got.", "text");
  assert.notEqual(r.severity, "green");
});

// --- Incomplete checks -------------------------------------------------------

test("a rules-only green becomes amber when the AI check fails", () => {
  const rules = analyseRules("Hello friend, how are you?", "text");
  const r = markIncomplete(rules);
  assert.equal(r.severity, "amber");
  assert.equal(r.partial, true);
  assert.ok(/incomplete/i.test(r.flags[0]));
});

test("markIncomplete keeps an existing warning as it is", () => {
  const rules = analyseRules("SBI KYC Alert: Your account will be blocked today. Verify now: sbi-kyc-update.co.in", "text");
  const r = markIncomplete(rules);
  assert.equal(r.severity, rules.severity);
  assert.equal(r.partial, true);
});
