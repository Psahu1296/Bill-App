import type { StaffRole } from "../../types";

export const ROLE_CONFIG: Record<StaffRole, { label: string; emoji: string }> = {
  cook:     { label: "Cook",     emoji: "👨‍🍳" },
  waiter:   { label: "Waiter",   emoji: "🍽️" },
  supplier: { label: "Supplier", emoji: "🚚" },
  owner:    { label: "Owner",    emoji: "👑" },
  manager:  { label: "Manager",  emoji: "📋" },
  delivery: { label: "Delivery", emoji: "🏍️" },
  other:    { label: "Other",    emoji: "👤" },
};

export const ROLES: StaffRole[] = ["cook", "waiter", "supplier", "owner", "manager", "delivery", "other"];

export const roleLabel = (role: StaffRole) => (ROLE_CONFIG[role] ?? ROLE_CONFIG.other).label;
