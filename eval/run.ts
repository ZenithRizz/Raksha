/**
 * Scores the rule engine against the labeled messages in eval/dataset.jsonl.
 *
 *   npm run eval                 # both splits
 *   npm run eval -- --split test # held-out split only
 *   npm run eval -- --min-recall 0.8 --min-precision 0.85   # fail CI below these
 *
 * A message counts as "flagged" when the verdict is amber or red. The "dev"
 * split is used while tuning rules; the "test" split is held out and should
 * not be tuned against, so its numbers are the honest ones to report.
 */
import { readFileSync } from "node:fs";
import { analyseRules } from "../src/lib/scan.ts";

type Row = { id: string; split: "dev" | "test"; label: "scam" | "legit"; category: string; lang: string; text: string };

const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const splitFilter = arg("split");
const minRecall = Number(arg("min-recall") ?? 0);
const minPrecision = Number(arg("min-precision") ?? 0);
const verbose = args.includes("--verbose");

const rows: Row[] = readFileSync(new URL("./dataset.jsonl", import.meta.url), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => JSON.parse(line) as Row);

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
let failed = false;

for (const split of ["dev", "test"] as const) {
  if (splitFilter && splitFilter !== split) continue;
  const set = rows.filter((r) => r.split === split);
  let tp = 0, fp = 0, tn = 0, fn = 0, redScams = 0;
  const misses: string[] = [];
  const byCategory = new Map<string, { n: number; correct: number }>();

  for (const row of set) {
    const result = analyseRules(row.text, "text");
    const flagged = result.severity !== "green";
    const scam = row.label === "scam";
    if (scam && flagged) tp++;
    else if (scam) fn++;
    else if (flagged) fp++;
    else tn++;
    if (scam && result.severity === "red") redScams++;

    const correct = flagged === scam;
    const c = byCategory.get(row.category) ?? { n: 0, correct: 0 };
    c.n++;
    if (correct) c.correct++;
    byCategory.set(row.category, c);
    if (!correct) {
      misses.push(`  ${scam ? "MISSED SCAM " : "FALSE ALARM "} ${row.id} [${result.severity} ${result.score}] ${row.text.slice(0, 90)}`);
    }
  }

  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const fpr = fp + tn ? fp / (fp + tn) : 0;

  console.log(`\n=== ${split} split · ${set.length} messages (${tp + fn} scam, ${fp + tn} legit) ===`);
  console.log(`precision ${pct(precision)} · recall ${pct(recall)} · F1 ${pct(f1)} · false-alarm rate ${pct(fpr)}`);
  console.log(`scams marked RED: ${redScams}/${tp + fn} (${pct(redScams / Math.max(1, tp + fn))})`);
  console.log(`confusion: TP ${tp} · FN ${fn} · FP ${fp} · TN ${tn}`);
  if (verbose) {
    console.log("by category:");
    for (const [cat, c] of [...byCategory].sort()) console.log(`  ${cat.padEnd(18)} ${c.correct}/${c.n}`);
  }
  if (misses.length) console.log(misses.join("\n"));

  if (recall < minRecall || precision < minPrecision) failed = true;
}

if (failed) {
  console.error(`\nBelow threshold (min recall ${minRecall}, min precision ${minPrecision}).`);
  process.exit(1);
}
