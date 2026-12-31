import React, { useId, useState } from "react";
import { Button, Dialog, Field, inputClass } from "../ui";
import { placeOf } from "../../utils/order";
import type { Order } from "../../types";

interface DeleteOrderModalProps {
  order: Order;
  busy: boolean;
  onConfirm: (password: string) => void;
  onClose: () => void;
}

const DeleteOrderModal: React.FC<DeleteOrderModalProps> = ({ order, busy, onConfirm, onClose }) => {
  const formId = useId();
  const [password, setPassword] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password && !busy) onConfirm(password);
  };

  return (
    <Dialog
      open
      size="sm"
      onClose={onClose}
      closeOnOutside={false}
      busy={busy}
      title="Delete order"
      subtitle={`${placeOf(order)} · ${order.customerDetails.name}`}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form={formId} variant="danger" loading={busy} disabled={!password}>Delete order</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-3">
        <p className="text-sm leading-relaxed text-dhaba-muted">
          This permanently deletes the order and reverses its dues and earnings.
        </p>
        <Field label="Your password">
          <input data-autofocus type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default DeleteOrderModal;
