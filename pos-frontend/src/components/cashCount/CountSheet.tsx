import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Sheet } from "../ui";
import { getTakenBack } from "../../https";
import { QK } from "../../constants/queryKeys";
import { differenceLabel, differenceTone } from "../../utils/cashCount";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";
import { clockLabel } from "../../utils/order";
import { TONE_TEXT } from "./tones";
import type { CashCount, MoneyEntry } from "../../types";

interface Line {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
  tone?: keyof typeof TONE_TEXT;
}

const Lines: React.FC<{ title: string; lines: Line[] }> = ({ title, lines }) => (
  <section>
    <h3 className="mb-1 text-sm font-bold text-dhaba-text">{title}</h3>
    <dl className="surface divide-y divide-dhaba-border/40 rounded-xl px-4">
      {lines.map(({ label, value, strong, tone = "default" }) => (
        <div key={label} className="flex justify-between gap-4 py-2 text-sm">
          <dt className="min-w-0 break-words text-dhaba-muted">{label}</dt>
          <dd className={`shrink-0 tabular-nums ${strong ? "font-bold" : ""} ${TONE_TEXT[tone]}`}>{value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const cashLines = (c: CashCount): Line[] => [
  { label: "In the drawer after the last count", value: rupees(c.opening) },
  { label: "Orders", value: rupees(c.cashIn.order) },
  { label: "Tea & Gutka", value: rupees(c.cashIn.tea) },
  { label: "Dues paid", value: rupees(c.cashIn.dues) },
  ...(c.paidOut ? [{ label: `Paid out: ${c.paidOutFor}`, value: rupees(-c.paidOut) }] : []),
  { label: "Should be", value: c.expected === null ? "–" : rupees(c.expected), strong: true },
  { label: "Counted", value: rupees(c.counted), strong: true },
  { label: "Difference", value: differenceLabel(c.difference), strong: true, tone: differenceTone(c.difference) },
  { label: "Left in the drawer", value: rupees(c.left) },
];

const onlineLines = (c: CashCount): Line[] => [
  { label: "Entered in the app", value: rupees(c.onlineExpected) },
  { label: "PhonePe total", value: c.onlineReported === null ? "Not checked" : rupees(c.onlineReported) },
  { label: "Difference", value: differenceLabel(c.onlineDifference), strong: true, tone: differenceTone(c.onlineDifference) },
];

/** Paid money that was deleted, cancelled or reduced later. */
const TakenBack: React.FC<{ countId: string }> = ({ countId }) => {
  const { data, error } = useQuery({
    queryKey: [QK.cashCountTakenBack, countId],
    queryFn: () => getTakenBack(countId).then((r) => r.data.data as MoneyEntry[]),
  });
  if (error) return <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{errorMessage(error, "Failed to load.")}</p>;
  if (!data) return <p className="text-sm text-dhaba-muted">Loading…</p>;
  return (
    <Lines
      title="Paid, then cancelled, deleted or reduced"
      lines={data.map((e) => ({ label: `${e.label} · ${e.by} · ${clockLabel(e.at)}`, value: rupees(e.amount), tone: "bad" }))}
    />
  );
};

const CountSheet: React.FC<{ count: CashCount | null; onClose: () => void }> = ({ count, onClose }) => (
  <Sheet
    open={count !== null}
    onClose={onClose}
    title={count ? clockLabel(count.at) : ""}
    subtitle={count && `Counted by ${count.countedBy}`}
  >
    {count && (
      <div className="space-y-5">
        {count.expected === null && <p className="text-sm text-dhaba-muted">First count. The next one is checked against it.</p>}
        <Lines title="Cash" lines={cashLines(count)} />
        <Lines title="Online" lines={onlineLines(count)} />
        {count.takenBack > 0 && <TakenBack countId={count._id} />}
        {count.late !== 0 && (
          <p className="text-sm text-dhaba-warning">{rupees(count.late)} was entered for earlier days, so it is not expected in this drawer.</p>
        )}
        {count.note && <p className="break-words text-sm text-dhaba-text">{count.note}</p>}
      </div>
    )}
  </Sheet>
);

export default CountSheet;
