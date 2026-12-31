import React, { useState } from "react";
import { MdDeleteOutline, MdEventAvailable, MdEventBusy, MdQrCode2 } from "react-icons/md";
import { RowMenu } from "../ui";
import StatusPill from "../orders/StatusPill";
import TableQr from "./TableQr";
import { useTableActions } from "./useTableActions";
import { agoLabel, balanceOf, isPartPaid, itemLines } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { Order, Table } from "../../types";

const LINES_SHOWN = 2;

interface TableCardProps {
  table: Table;
  /** The open order on this table, when there is one. */
  order?: Order;
  now: number;
  isAdmin: boolean;
  onOpen: () => void;
}

const TableCard: React.FC<TableCardProps> = ({ table, order, now, isAdmin, onOpen }) => {
  const [showQr, setShowQr] = useState(false);
  const { toggleBooked, remove } = useTableActions(table, order);
  const parcel = Boolean(table.isVirtual);
  const busy = !parcel && table.status === "Booked";
  const lines = order ? itemLines(order.items) : [];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onOpen}
        className={`surface press flex h-full min-h-[132px] w-full flex-col items-start gap-1.5 rounded-xl p-3 text-left hover:!border-dhaba-accent/60 ${busy ? "!border-l-4 !border-l-dhaba-accent" : ""}`}
      >
        <span className="pr-9 font-display text-lg font-bold text-dhaba-text">
          {parcel ? "Parcel" : `Table ${table.tableNo}`}
        </span>
        {busy && order ? (
          <>
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-extrabold tabular-nums text-dhaba-text">{rupees(order.bills.totalWithTax)}</span>
              <span className="text-xs text-dhaba-muted">{agoLabel(order.orderDate, now)}</span>
            </span>
            {isPartPaid(order) && <span className="text-sm font-bold text-dhaba-danger-text">{rupees(balanceOf(order))} due</span>}
            <span className="block w-full text-sm text-dhaba-muted">
              {lines.slice(0, LINES_SHOWN).map((line) => <span key={line} className="block truncate">{line}</span>)}
              {lines.length > LINES_SHOWN && <span className="block">+{lines.length - LINES_SHOWN}</span>}
            </span>
            <span className="mt-auto"><StatusPill status={order.orderStatus} /></span>
          </>
        ) : (
          !parcel && <span className="text-sm text-dhaba-muted">{table.seats} seats</span>
        )}
      </button>

      {!parcel && (
        <div className="absolute right-1 top-1">
          <RowMenu
            label={`Actions for table ${table.tableNo}`}
            actions={[
              { label: busy ? "Free up" : "Reserve", icon: busy ? <MdEventAvailable /> : <MdEventBusy />, onSelect: toggleBooked },
              { label: "QR code", icon: <MdQrCode2 />, onSelect: () => setShowQr(true) },
              ...(isAdmin && !busy ? [{ label: "Delete table", icon: <MdDeleteOutline />, onSelect: remove, danger: true }] : []),
            ]}
          />
        </div>
      )}
      {showQr && <TableQr tableNo={table.tableNo} onClose={() => setShowQr(false)} />}
    </div>
  );
};

export default TableCard;
