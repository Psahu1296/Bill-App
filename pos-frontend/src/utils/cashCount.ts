import { rupees } from "./money";
import type { CashCountPayload } from "../types";

/** What was typed, as text: an empty box is not the same as ₹0. */
export interface CountForm {
  counted: string;
  left: string;
  paidOut: string;
  paidOutFor: string;
  onlineReported: string;
  note: string;
}

export const EMPTY_COUNT: CountForm = { counted: "", left: "", paidOut: "", paidOutFor: "", onlineReported: "", note: "" };

/** An amount as typed: null when empty, NaN when it is not one. */
export const typedAmount = (text: string): number | null => {
  if (text.trim() === "") return null;
  const value = Number(text);
  return value >= 0 && Number.isFinite(value) ? value : NaN;
};

type Problems = Partial<Record<keyof CountForm, string>>;

/** What is wrong with the count, field by field. Empty when it can be saved. */
export function countProblems(form: CountForm): Problems {
  const problems: Problems = {};
  const counted = typedAmount(form.counted);
  const left = typedAmount(form.left);
  const paidOut = typedAmount(form.paidOut);
  for (const field of ["counted", "left", "paidOut", "onlineReported"] as const) {
    if (Number.isNaN(typedAmount(form[field]))) problems[field] = "Enter an amount";
  }
  if (counted === null) problems.counted = "Enter the cash you counted";
  if (left === null) problems.left = "Enter how much stays in the drawer";
  else if (counted !== null && left > counted) problems.left = "More than the cash counted";
  if (paidOut && !form.paidOutFor.trim()) problems.paidOutFor = "Write what it was for";
  return problems;
}

/** The request body. Call only when countProblems finds nothing. */
export const countPayload = (form: CountForm): Omit<CashCountPayload, "clientKey"> => ({
  counted: typedAmount(form.counted) ?? 0,
  left: typedAmount(form.left) ?? 0,
  paidOut: typedAmount(form.paidOut) ?? 0,
  paidOutFor: form.paidOutFor.trim(),
  onlineReported: typedAmount(form.onlineReported),
  note: form.note.trim(),
});

/** "₹70 short", "₹20 extra", "Matches"; a dash when there is nothing to compare with. */
export const differenceLabel = (difference: number | null) => {
  if (difference === null) return "–";
  if (difference === 0) return "Matches";
  return `${rupees(Math.abs(difference))} ${difference < 0 ? "short" : "extra"}`;
};

export const differenceTone = (difference: number | null): "default" | "good" | "bad" =>
  difference === null ? "default" : difference === 0 ? "good" : "bad";
