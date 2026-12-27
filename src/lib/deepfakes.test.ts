import { test } from "node:test";
import assert from "node:assert/strict";
import { DEEPFAKE_CASES, DEEPFAKE_RULES, embedUrl } from "./deepfakes.ts";

test("every case has a unique id and a valid YouTube video id", () => {
  const ids = new Set<string>();
  for (const c of DEEPFAKE_CASES) {
    assert.ok(!ids.has(c.id), `duplicate case id ${c.id}`);
    ids.add(c.id);
    assert.match(c.video.youtubeId, /^[A-Za-z0-9_-]{11}$/, c.id);
  }
});

test("every case has exactly one correct option and at least three options", () => {
  for (const c of DEEPFAKE_CASES) {
    assert.ok(c.options.length >= 3, c.id);
    assert.equal(c.options.filter((o) => o.correct).length, 1, c.id);
    assert.equal(new Set(c.options.map((o) => o.id)).size, c.options.length, `${c.id}: duplicate option ids`);
  }
});

test("every lesson cites at least one https source", () => {
  for (const c of DEEPFAKE_CASES) {
    assert.ok(c.sources.length >= 1, c.id);
    for (const s of c.sources) assert.match(s.url, /^https:\/\//, `${c.id}: ${s.url}`);
  }
});

test("the correct answer isn't always in the same position", () => {
  const positions = new Set(DEEPFAKE_CASES.map((c) => c.options.findIndex((o) => o.correct)));
  assert.ok(positions.size > 1);
});

test("embeds use YouTube's privacy-enhanced domain", () => {
  for (const c of DEEPFAKE_CASES) {
    const url = new URL(embedUrl(c));
    assert.equal(url.origin, "https://www.youtube-nocookie.com");
    assert.equal(url.pathname, `/embed/${c.video.youtubeId}`);
  }
});

test("the closing rules are present", () => {
  assert.equal(DEEPFAKE_RULES.length, 3);
});
