import React from "react";
import { ORDER_STATUS } from "../../constants/orderStatus";
import type { OrderStatus } from "../../types";

const TONES = {
  warning: "bg-dhaba-warning/15 text-dhaba-warning",
  accent: "bg-dhaba-accent/15 text-dhaba-accent",
  success: "bg-dhaba-success/15 text-dhaba-success",
  muted: "bg-dhaba-surface-hover text-dhaba-muted",
  danger: "bg-dhaba-danger/15 text-dhaba-danger-text",
} as const;

const StatusPill: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const { label, tone } = ORDER_STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${TONES[tone]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
};

export default StatusPill;
