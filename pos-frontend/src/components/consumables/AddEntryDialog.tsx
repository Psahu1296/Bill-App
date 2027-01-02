import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import CartList from "./CartList";
import ItemBuilder from "./ItemBuilder";
import type { CartItem } from "./cart";
import { CONSUMERS } from "../../constants/consumables";
import { PAYMENT_TABS } from "../../constants/payment";
import { QK, refreshOrders } from "../../constants/queryKeys";
import { addConsumableBatch } from "../../https";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";
import { isPhone } from "../../utils/phone";
import { Button, Dialog, Field, inputClass, Tabs } from "../ui";
import ChipPicker from "../home/ChipPicker";
import CustomerFields from "../shared/CustomerFields";
import { useActiveStaff } from "../expenses/useExpenses";
import type { ConsumerType, PaymentMethod } from "../../types";

const AddEntryDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const staff = useActiveStaff();

  const [consumerType, setConsumerType] = useState<ConsumerType>("customer");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [amountPaid, setAmountPaid] = useState<number | "">("");

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");

  const isSale = consumerType === "customer";
  const total = cart.reduce((sum, i) => sum + i.quantity * i.pricePerUnit, 0);
  const due = isSale && amountPaid !== "" ? Math.max(0, total - amountPaid) : 0;
  // Without a phone number there is no ledger to put the due in, and it would be lost.
  const canRecordDue = due === 0 || isPhone(phone);
  const canSubmit = cart.length > 0 && canRecordDue && (consumerType !== "staff" || staffIds.length > 0);

  const switchConsumer = (next: ConsumerType) => {
    setConsumerType(next);
    setName("");
    setPhone("");
    setStaffIds([]);
  };

  const toggleStaff = (id: string) =>
    setStaffIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const save = useMutation({
    mutationFn: () => {
      const consumerName = consumerType === "staff"
        ? staffIds.map((id) => staff.find((s) => s._id === id)?.name || "").filter(Boolean).join(", ")
        : name.trim() || (isSale ? "Walk-in" : "Owner");
      return addConsumableBatch({
        items: cart.map((i) => ({
          type: i.type,
          ...(i.itemName ? { itemName: i.itemName } : {}),
          quantity: i.quantity,
          pricePerUnit: i.pricePerUnit,
        })),
        consumerType,
        consumerName,
        ...(isSale && phone ? { consumerPhone: phone } : {}),
        ...(isSale && amountPaid !== "" ? { amountPaid } : {}),
        ...(isSale ? { paymentMethod } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.consumables] });
      refreshOrders(queryClient); // tea is part of the day's earnings
      onClose();
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to add entry."), { variant: "error" }),
  });

  const owners = staff.filter((s) => s.role === "owner");

  return (
    <Dialog
      open
      title="Add entry"
      onClose={onClose}
      closeOnOutside={false}
      busy={save.isPending}
      footer={
        <>
          <p className="mr-auto text-sm text-dhaba-muted">
            Total <span className="font-display text-lg font-extrabold tabular-nums text-dhaba-text">{rupees(total)}</span>
          </p>
          <Button onClick={onClose} disabled={save.isPending}>Cancel</Button>
          <Button variant="primary" onClick={() => save.mutate()} loading={save.isPending} disabled={!canSubmit}>
            {cart.length > 0 ? `Save ${cart.length} item${cart.length > 1 ? "s" : ""}` : "Save"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Tabs label="Who had it" items={CONSUMERS} value={consumerType} onChange={switchConsumer} />

        {isSale && (
          <CustomerFields
            value={{ name, phone }}
            onChange={(next) => { setName(next.name); setPhone(next.phone); }}
          />
        )}
        {consumerType === "staff" && (
          <ChipPicker
            label="Staff"
            options={staff.filter((s) => s.role !== "owner").map((s) => ({ id: s._id, name: s.name }))}
            isOn={(id) => staffIds.includes(id)}
            onToggle={({ id }) => toggleStaff(id)}
            empty="No active staff found"
          />
        )}
        {consumerType === "owner" && (
          <Field label="Owner">
            <select value={name} onChange={(e) => setName(e.target.value)} className={inputClass}>
              <option value="">Select owner</option>
              {owners.map((s) => <option key={s._id} value={s.name}>{s.name}</option>)}
            </select>
          </Field>
        )}

        <ItemBuilder onAdd={(item) => setCart((prev) => [...prev, item])} />

        {cart.length > 0 && <CartList items={cart} isSale={isSale} onRemove={(key) => setCart((prev) => prev.filter((i) => i.key !== key))} />}

        {isSale && cart.length > 0 && (
          <>
            <Tabs label="Payment method" items={PAYMENT_TABS} value={paymentMethod} onChange={setPaymentMethod} />
            <Field label="Amount paid" hint="Leave blank if fully paid">
              <input
                type="number"
                min={0}
                max={total}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder={rupees(total)}
                className={inputClass}
              />
            </Field>
            {due > 0 && (
              <p className={`text-xs font-semibold ${canRecordDue ? "text-dhaba-warning" : "text-dhaba-danger-text"}`}>
                {canRecordDue
                  ? `${rupees(due)} will be added to ${name || "customer"}'s ledger`
                  : "Enter a 10-digit phone number to record the due"}
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};

export default AddEntryDialog;
