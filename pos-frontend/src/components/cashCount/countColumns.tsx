import type { Column } from "../ui";
import { differenceLabel, differenceTone } from "../../utils/cashCount";
import { rupees } from "../../utils/money";
import { clockLabel } from "../../utils/order";
import { TONE_TEXT } from "./tones";
import type { CashCount } from "../../types";

const Difference = ({ value }: { value: number | null }) => (
  <span className={`font-bold ${TONE_TEXT[differenceTone(value)]}`}>{differenceLabel(value)}</span>
);

export const countColumns: Column<CashCount>[] = [
  { id: "at", header: "When", width: "minmax(0,1.4fr)", sortBy: (c) => c.at, cell: (c) => clockLabel(c.at) },
  { id: "by", header: "Counted by", desktopOnly: true, sortBy: (c) => c.countedBy, cell: (c) => c.countedBy },
  { id: "expected", header: "Should be", desktopOnly: true, align: "right", cell: (c) => (c.expected === null ? "–" : rupees(c.expected)) },
  { id: "counted", header: "Counted", align: "right", sortBy: (c) => c.counted, cell: (c) => rupees(c.counted) },
  { id: "difference", header: "Cash", align: "right", sortBy: (c) => c.difference ?? 0, cell: (c) => <Difference value={c.difference} /> },
  { id: "online", header: "Online", desktopOnly: true, align: "right", sortBy: (c) => c.onlineDifference ?? 0, cell: (c) => <Difference value={c.onlineDifference} /> },
  {
    id: "takenBack", header: "Cancelled after paying", desktopOnly: true, align: "right", sortBy: (c) => c.takenBack,
    cell: (c) => <span className={c.takenBack ? `font-bold ${TONE_TEXT.bad}` : ""}>{c.takenBack ? rupees(c.takenBack) : "–"}</span>,
  },
];
