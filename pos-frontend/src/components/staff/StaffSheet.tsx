import React from "react";
import { FaTrash } from "react-icons/fa";
import { roleLabel } from "./constants";
import { netPaid } from "./pay";
import { PAYMENT_TYPES } from "./StaffPaymentModal";
import { Button, Sheet, useConfirm } from "../ui";
import { rupees } from "../../utils/money";
import { dateLabel } from "../../utils/order";
import type { StaffMember, StaffPayment } from "../../types";

interface StaffSheetProps {
  staff: StaffMember;
  onClose: () => void;
  onPay: () => void;
  /** Left out for those who may not delete. */
  onDeletePayment?: (ids: { staffId: string; paymentId: string }) => void;
}

/** One person's payment history. */
const StaffSheet: React.FC<StaffSheetProps> = ({ staff, onClose, onPay, onDeletePayment }) => {
  const confirm = useConfirm();

  const askDelete = async (payment: StaffPayment) => {
    const yes = await confirm({ title: `Delete ${rupees(payment.amount)} payment?`, confirmLabel: "Delete payment", danger: true });
    if (yes) onDeletePayment?.({ staffId: staff._id, paymentId: payment._id });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={staff.name}
      subtitle={`${roleLabel(staff.role)} · joined ${dateLabel(staff.joinDate)}`}
      footer={<Button variant="primary" onClick={onPay}>Pay</Button>}
    >
      <p className="mb-2 text-sm text-dhaba-muted">Paid in all: <span className="font-bold text-dhaba-text">{rupees(netPaid(staff.payments))}</span></p>
      {staff.payments.length === 0 ? (
        <p className="text-sm text-dhaba-muted">No payments recorded</p>
      ) : (
        <ul className="divide-y divide-dhaba-border/30">
          {staff.payments.map((p) => (
            <li key={p._id} className="flex items-center gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate text-dhaba-text">{PAYMENT_TYPES[p.type]}{p.note && p.note !== p.type && `: ${p.note}`}</p>
                <p className="text-xs text-dhaba-muted">{dateLabel(p.date)}</p>
              </div>
              <span className={`font-bold tabular-nums ${p.type === "deduction" ? "text-dhaba-danger-text" : "text-dhaba-success"}`}>
                {rupees(p.type === "deduction" ? -p.amount : p.amount)}
              </span>
              {onDeletePayment && <button type="button" aria-label="Delete payment" onClick={() => askDelete(p)} className="icon-btn"><FaTrash /></button>}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
};

export default StaffSheet;
