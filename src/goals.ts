import { totals, optimise } from "./decisions.ts";
import type { Trip } from "./model.ts";
export function requestGoal(t: Trip, prompt: string) {
  const total = totals(t).total;
  const cleaned = prompt.toLowerCase().replaceAll(",", "");
  const amount = cleaned.match(/(\d+(?:\.\d+)?)\s*(k\b|%)?/);
  if (!amount) return Math.min(t.q.budget, Math.floor(total * 0.9));
  const value =
    Number(amount[1]) *
    (amount[2] === "k" ? 1000 : amount[2] === "%" ? total / 100 : 1);
  return Math.max(
    0,
    Math.floor(
      /\b(to|under|within|below)\b/.test(cleaned) ? value : total - value,
    ),
  );
}
export function savings(t: Trip, goal: number) {
  const p = totals(t);
  const choices: { label: string; trip: Trip }[] = [];
  const add = (label: string, v: Trip) => {
    if (totals(v).total < p.total) choices.push({ label, trip: v });
  };
  if (goal >= p.total) return choices;
  add("Keep dates", optimise(t, goal));
  if (!t.q.back || !t.r.home) return choices;
  // Search backwards so the first fit preserves the longest possible stay.
  const day = 86400000;
  let shortest: Trip | undefined;
  for (
    let d = Date.parse(t.q.back) - day;
    d >= Date.parse(t.q.date);
    d -= day
  ) {
    const v = {
      ...t,
      q: { ...t.q, back: new Date(d).toISOString().slice(0, 10) },
    };
    const next = totals(v);
    if (next.warnings.some((s) => /too early|Outside opening/.test(s)))
      continue;
    if (!shortest || next.total < totals(shortest).total) shortest = v;
    if (next.total <= goal) break;
  }
  if (shortest) {
    add("Return earlier", shortest);
    if (totals(shortest).total > goal) {
      const combined = optimise(shortest, goal);
      if (totals(combined).total < totals(shortest).total)
        add("Adjust both", combined);
    }
  }
  return choices;
}
