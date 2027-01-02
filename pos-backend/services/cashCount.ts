// Counts the drawer against the money log. Everything logged since the last count belongs to this one.
import mongoose from "mongoose";
import { CashCount, MoneyEntry } from "../models";
import { runExclusive } from "../utils/runExclusive";
import { istDayKey } from "./roundRules";
import type { Source } from "./moneyLog";

const money = (n: number) => Math.round(n * 100) / 100;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

export interface CountInput {
  clientKey: string;
  counted: number;
  left: number;
  paidOut: number;
  paidOutFor: string;
  onlineReported: number | null;
  note: string;
}

/** The figures of one count, from the count before it and the entries in between. */
export function work(last: Doc | null, entries: Doc[], input: CountInput) {
  const lastDay = last ? istDayKey(new Date(last.at)) : "";
  // A sale from before the last count was in an earlier drawer. The owner sees it, but it is not expected now.
  const isLate = (e: Doc) => istDayKey(new Date(e.forDate)) < lastDay;
  const sum = (list: Doc[]) => money(list.reduce((s, e) => s + e.amount, 0));
  const current = entries.filter((e) => !isLate(e));
  const cash = current.filter((e) => e.method === "cash");
  const from = (source: Source) => sum(cash.filter((e) => e.source === source));

  const opening = last?.left ?? 0;
  const expected = last ? money(opening + sum(cash) - input.paidOut) : null;
  const onlineExpected = sum(current.filter((e) => e.method === "online"));
  const compareOnline = last !== null && input.onlineReported !== null;
  return {
    opening,
    cashIn: { order: from("order"), tea: from("tea"), dues: from("dues") },
    expected,
    difference: expected === null ? null : money(input.counted - expected),
    onlineExpected,
    onlineDifference: compareOnline ? money(input.onlineReported! - onlineExpected) : null,
    takenBack: -sum(entries.filter((e) => e.kind === "taken_back")) || 0,
    late: sum(entries.filter(isLate)),
  };
}

export const saveCount = (input: CountInput, countedBy: string) => runExclusive("cash-count", async () => {
  const stored = await CashCount.findOne({ clientKey: input.clientKey });
  if (stored) return stored;

  const last = await CashCount.findOne().sort({ at: -1 }).lean() as Doc | null;
  const at = new Date();
  const _id = new mongoose.Types.ObjectId();
  // Claimed first: a sale logged during the sum waits for the next count instead of falling between two.
  await MoneyEntry.updateMany({ countId: null, at: { $lte: at } }, { $set: { countId: _id } });
  try {
    const entries = await MoneyEntry.find({ countId: _id }).lean() as Doc[];
    return await CashCount.create({ _id, ...input, ...work(last, entries, input), at, from: last?.at ?? null, countedBy });
  } catch (error) {
    await MoneyEntry.updateMany({ countId: _id }, { $set: { countId: null } });
    throw error;
  }
});
