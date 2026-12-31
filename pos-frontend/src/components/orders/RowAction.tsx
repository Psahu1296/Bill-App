import React from "react";
import { Button } from "../ui";
import { NEXT_STEP } from "../../constants/orderStatus";
import { useOrderActions } from "../../hooks/useOrderActions";
import type { Order } from "../../types";

/** The one common step, on the row. */
const RowAction: React.FC<{ order: Order; onNeedsPayment: () => void }> = ({ order, onNeedsPayment }) => {
  const { setStatus, savingStatus } = useOrderActions(order, { onNeedsPayment });
  const step = NEXT_STEP[order.orderStatus];
  if (!step) return null;

  return (
    <Button
      size="sm"
      loading={savingStatus !== null}
      onClick={(e) => { e.stopPropagation(); setStatus(step.next); }}
    >
      {step.label}
    </Button>
  );
};

export default RowAction;
