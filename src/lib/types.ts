export type Severity = "green" | "amber" | "red";

export type Analysis = {
  severity: Severity;
  score: number;
  confidence: number;
  summary: string;
  flags: string[];
  actions: string[];
  source: "rules" | "ai";
  /** True when the full (AI) check was expected but did not complete. */
  partial?: boolean;
};

export type InputType = "text" | "screenshot" | "link";

export const SEVERITY_RANK: Record<Severity, number> = { green: 0, amber: 1, red: 2 };

export function highestSeverity(a: Severity, b: Severity): Severity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}
