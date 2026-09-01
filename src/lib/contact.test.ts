import assert from "node:assert/strict";
import { test } from "node:test";
import { detectContact, normalisePhone } from "./contact.ts";

test("detects a plain email", () => {
  assert.deepEqual(detectContact("  Arjun@Example.COM "), { type: "email", value: "arjun@example.com", display: "arjun@example.com" });
});

test("rejects a broken email", () => {
  assert.equal(detectContact("arjun@localhost"), null);
  assert.equal(detectContact("not an email"), null);
});

test("normalises Indian mobile numbers", () => {
  assert.equal(normalisePhone("9876543210"), "+919876543210");
  assert.equal(normalisePhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalisePhone("91-98765-43210"), "+919876543210");
});

test("rejects non-Indian-mobile numbers", () => {
  assert.equal(normalisePhone("12345"), null);
  assert.equal(normalisePhone("1234567890"), null); // must start 6-9
  assert.equal(normalisePhone("+1 415 555 0100"), null);
});

test("detectContact routes phone vs email", () => {
  assert.equal(detectContact("9876543210")?.type, "phone");
  assert.equal(detectContact("a@b.co")?.type, "email");
  assert.equal(detectContact(""), null);
});
