import React, { useState } from "react";
import { FaTrash } from "react-icons/fa";
import PreOrderPaymentModal from "./PreOrderPaymentModal";
import { fmtScheduled } from "./RequestsHelpers";
import { useDeletePreOrder, useUpdatePreOrder } from "./useRequests";
import { Button, Field, inputClass, useConfirm } from "../ui";
import { rupees } from "../../utils/money";
import type { PreOrder } from "../../types";

const PreOrderDetails: React.FC<{ item: PreOrder }> = ({ item }) => {
  const confirm = useConfirm();
  const [adminNote, setAdminNote] = useState(item.adminNote || "");
  const [estimatedAmount, setEstimatedAmount] = useState<number>(item.estimatedAmount || 0);
  const [depositAmount, setDepositAmount] = useState<number>(item.depositAmount || 0);
  const [completing, setCompleting] = useState(false);
  const update = useUpdatePreOrder();
  const remove = useDeletePreOrder();
  const balance = Math.max(0, estimatedAmount - depositAmount);
  const open = item.status === "pending" || item.status === "confirmed";

  const details = {
    adminNote,
    estimatedAmount: Number(estimatedAmount),
    depositAmount: Number(depositAmount),
    depositPaid: Number(depositAmount) > 0,
  };
  const saveDetails = () => update.mutate({ id: item._id, data: details });
  // Sends what is typed as well: the panel reloads after a status change.
  const setStatus = (status: string) => update.mutate({ id: item._id, data: { ...details, status } });

  const complete = async (amountPaid: number, method: string) => {
    const newDeposit = depositAmount + amountPaid;
    const paymentNote = amountPaid > 0
      ? `[Completed: ₹${amountPaid} via ${method}]`
      : `[Completed without payment]`;
    const newNote = adminNote ? `${adminNote}\n${paymentNote}` : paymentNote;

    // A refusal is already said by the mutation; the pop-up closes either way.
    await update.mutateAsync({
      id: item._id,
      data: {
        status: "completed",
        estimatedAmount: estimatedAmount,
        depositAmount: newDeposit,
        depositPaid: newDeposit > 0,
        depositPaidAt: newDeposit > 0 ? new Date().toISOString() : null,
        adminNote: newNote,
      },
    }).catch(() => undefined);
    setCompleting(false);
  };

  const askDelete = async () => {
    const yes = await confirm({ title: `Delete pre-order from ${item.customerName}?`, confirmLabel: "Delete pre-order", danger: true });
    if (yes) remove.mutate(item._id);
  };

  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-dhaba-muted">{item.customerPhone}</p>
        <p className="font-bold text-dhaba-accent">{fmtScheduled(item.scheduledFor)}</p>
        <p className="text-dhaba-muted"><span className="capitalize">{item.orderType}</span> · {item.guestCount} {item.guestCount === 1 ? "guest" : "guests"}</p>
        {item.orderType === "delivery" && item.deliveryAddress && <p className="text-dhaba-muted">{item.deliveryAddress}</p>}
      </div>
      <ul className="surface divide-y divide-dhaba-border/30 rounded-xl px-4">
        {item.items.map((line, i) => (
          <li key={`${line.name}-${i}`} className="flex justify-between gap-3 py-2 text-dhaba-text">
            <span>{line.name}</span><span className="tabular-nums">× {line.quantity}</span>
          </li>
        ))}
      </ul>
      {item.specialInstructions && <p className="text-dhaba-warning">{item.specialInstructions}</p>}

      <p className="text-dhaba-muted">Customer's estimate: <span className="font-bold text-dhaba-text">{rupees(item.estimatedTotal || 0)}</span></p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Our estimate (₹)">
          <input type="number" min={0} value={estimatedAmount || ""} onChange={(e) => setEstimatedAmount(Number(e.target.value))} className={inputClass} />
        </Field>
        <Field label="Deposit received (₹)">
          <input type="number" min={0} value={depositAmount || ""} onChange={(e) => setDepositAmount(Number(e.target.value))} className={inputClass} />
        </Field>
      </div>
      {estimatedAmount > 0 && (
        <p className="text-dhaba-muted">Balance due: <span className={`font-bold ${balance > 0 ? "text-dhaba-warning" : "text-dhaba-success"}`}>{rupees(balance)}</span></p>
      )}
      <Field label="Internal note">
        <textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} className={`${inputClass} !h-auto py-2`} />
      </Field>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" icon={<FaTrash />} loading={remove.isPending} onClick={askDelete}>Delete</Button>
        <span className="mr-auto" />
        {open && <Button variant="danger" disabled={update.isPending} onClick={() => setStatus("cancelled")}>Cancel order</Button>}
        <Button loading={update.isPending} onClick={saveDetails}>Save</Button>
        {item.status === "pending" && <Button variant="primary" disabled={update.isPending} onClick={() => setStatus("confirmed")}>Confirm</Button>}
        {item.status === "confirmed" && <Button variant="primary" disabled={update.isPending} onClick={() => setCompleting(true)}>Complete</Button>}
      </div>

      {completing && (
        <PreOrderPaymentModal
          item={{ ...item, estimatedAmount: estimatedAmount, depositAmount: depositAmount }}
          onClose={() => setCompleting(false)}
          onConfirm={complete}
        />
      )}
    </div>
  );
};

export default PreOrderDetails;
