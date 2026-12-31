import React from "react";
import { Button } from "../ui";
import { ORDER_STATUS } from "../../constants/orderStatus";
import type { OrderStatus } from "../../types";

interface OrderStatusSwitcherProps {
  currentStatus: OrderStatus;
  savingStatus: OrderStatus | null;
  onStatusChange: (status: OrderStatus) => void;
}

const STEPS: OrderStatus[] = ["Cooking", "Ready", "Completed"];

const OrderStatusSwitcher: React.FC<OrderStatusSwitcherProps> = ({ currentStatus, savingStatus, onStatusChange }) => {
  const saving = savingStatus !== null;

  if (currentStatus === "Pending") {
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button variant="success" loading={savingStatus === "Cooking"} disabled={saving} onClick={() => onStatusChange("Cooking")}>
          Accept
        </Button>
        <Button variant="danger" loading={savingStatus === "Cancelled"} disabled={saving} onClick={() => onStatusChange("Cancelled")}>
          Reject
        </Button>
      </div>
    );
  }

  // An older order says "In Progress"; pressing its own step must not rewrite it.
  const steps = currentStatus === "In Progress" ? STEPS.map((s) => (s === "Cooking" ? currentStatus : s)) : STEPS;

  return (
    <div role="group" aria-label="Order status" className="grid grid-cols-3 gap-2">
      {steps.map((step) => (
        <Button
          key={step}
          variant={step === currentStatus ? "success" : "secondary"}
          aria-pressed={step === currentStatus}
          loading={savingStatus === step}
          disabled={saving}
          onClick={() => onStatusChange(step)}
        >
          {ORDER_STATUS[step].label}
        </Button>
      ))}
    </div>
  );
};

export default OrderStatusSwitcher;
