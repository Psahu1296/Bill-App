import type { Refusal, RefusalReason } from "../types";

export const REFUSAL_REASONS: { id: RefusalReason; name: string }[] = [
  { id: "dish_finished", name: "Dish finished" },
  { id: "kitchen_closed", name: "Kitchen closed" },
  { id: "no_cook", name: "No cook" },
  { id: "too_busy", name: "Too busy" },
  { id: "price", name: "Price too high" },
  { id: "other", name: "Other" },
];

export const reasonLabel = (reason: RefusalReason) => REFUSAL_REASONS.find((r) => r.id === reason)?.name ?? reason;

/** What still has to be filled in, or null when it can be saved. */
export const refusalProblem = (form: { reason: RefusalReason | null; wanted: string; note: string }): string | null => {
  if (!form.reason) return "Choose a reason";
  if (form.reason === "dish_finished" && !form.wanted.trim()) return "Write which dish was finished";
  if (form.reason === "other" && !form.note.trim()) return "Write the reason";
  return null;
};

/** The value that comes up most, ignoring capitals and empty ones; null when there is none. */
export const mostCommon = (values: string[]): string | null => {
  const counts = new Map<string, { shown: string; count: number }>();
  for (const value of values) {
    const key = value.trim().toLowerCase();
    if (key) counts.set(key, { shown: counts.get(key)?.shown ?? value.trim(), count: (counts.get(key)?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.shown ?? null;
};

export const peopleLost = (refusals: Pick<Refusal, "people">[]) => refusals.reduce((sum, r) => sum + r.people, 0);
