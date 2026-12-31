export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export function fmtScheduled(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export const DISH_STATUSES = ["pending", "noted", "added", "rejected"] as const;
export const PREORDER_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;

export const dishStatusCfg: Record<string, { badge: string; label: string }> = {
  pending:  { badge: "bg-dhaba-warning/15 text-dhaba-warning border border-dhaba-warning/20",   label: "Pending" },
  noted:    { badge: "bg-dhaba-accent/15 text-dhaba-accent border border-dhaba-accent/20",                 label: "Noted" },
  added:    { badge: "bg-dhaba-success/15 text-dhaba-success border border-dhaba-success/20",  label: "Added" },
  rejected: { badge: "bg-dhaba-danger/15 text-dhaba-danger-text border border-dhaba-danger/20",     label: "Rejected" },
};

export const preOrderStatusCfg: Record<string, { badge: string; label: string }> = {
  pending:   { badge: "bg-dhaba-warning/15 text-dhaba-warning border border-dhaba-warning/20",   label: "Pending" },
  confirmed: { badge: "bg-dhaba-success/15 text-dhaba-success border border-dhaba-success/20",  label: "Confirmed" },
  cancelled: { badge: "bg-dhaba-danger/15 text-dhaba-danger-text border border-dhaba-danger/20",     label: "Cancelled" },
  completed: { badge: "bg-dhaba-muted/15 text-dhaba-muted border border-dhaba-muted/20",                 label: "Completed" },
};
