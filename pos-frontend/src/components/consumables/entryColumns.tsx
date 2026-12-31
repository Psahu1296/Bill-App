import { FaTrash } from "react-icons/fa";
import { CONSUMERS, PAGE_TYPES } from "../../constants/consumables";
import { rupees } from "../../utils/money";
import { RowMenu, type Column } from "../ui";
import type { ConsumableEntry } from "../../types";

export const entryItem = (entry: ConsumableEntry) =>
  entry.itemName || PAGE_TYPES.find((t) => t.id === entry.type)?.label || entry.type;

const consumerLabel = (entry: ConsumableEntry) => CONSUMERS.find((c) => c.id === entry.consumerType)?.label ?? entry.consumerType;

const when = (entry: ConsumableEntry, withDay: boolean) =>
  new Date(entry.timestamp).toLocaleString("en-IN", {
    ...(withDay ? { day: "numeric", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
  });

export const entryColumns = (withDay: boolean, onDelete: (entry: ConsumableEntry) => void): Column<ConsumableEntry>[] => [
  { id: "time", header: "Time", width: "110px", desktopOnly: true, sortBy: (e) => e.timestamp, cell: (e) => <span className="text-dhaba-muted">{when(e, withDay)}</span> },
  {
    id: "who",
    header: "Who",
    width: "minmax(0,2fr)",
    sortBy: (e) => e.consumerName,
    cell: (e) => <span className="font-semibold text-dhaba-text">{e.itemName ? `${e.itemName} · ` : ""}{e.consumerName}</span>,
  },
  { id: "consumer", header: "Type", desktopOnly: true, cell: (e) => <span className="text-dhaba-muted">{consumerLabel(e)}</span> },
  { id: "qty", header: "Qty", align: "right", cell: (e) => `${e.quantity} × ${rupees(e.pricePerUnit)}` },
  {
    id: "amount",
    header: "Amount",
    width: "90px",
    align: "right",
    sortBy: (e) => e.quantity * e.pricePerUnit,
    cell: (e) => (
      <span className={`font-bold ${e.consumerType === "customer" ? "text-dhaba-success" : "text-dhaba-danger-text"}`}>
        {e.consumerType === "customer" ? "+" : "-"}{rupees(e.quantity * e.pricePerUnit)}
      </span>
    ),
  },
  {
    id: "actions",
    header: "",
    width: "40px",
    cell: (e) => <RowMenu actions={[{ label: "Delete entry", icon: <FaTrash />, danger: true, onSelect: () => onDelete(e) }]} />,
  },
];
