import type { Period } from "../../utils/dates";

export const EXPENSE_TYPES = [
  "food_raw_material", "labor_salary", "utility_bill",
  "rent", "marketing", "maintenance", "other",
];

export const RAW_MATERIAL_TYPE = "food_raw_material";
export const ALL_TYPES = "all";

export const typeLabel = (type: string) => type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export const TYPE_COLORS: Record<string, string> = {
  food_raw_material: "bg-dhaba-success/15 text-dhaba-success",
  labor_salary: "bg-dhaba-accent/15 text-dhaba-accent",
  utility_bill: "bg-dhaba-warning/15 text-dhaba-warning",
  rent: "bg-dhaba-orange/15 text-dhaba-orange",
  marketing: "bg-dhaba-orange/15 text-dhaba-orange",
  maintenance: "bg-dhaba-danger/15 text-dhaba-danger-text",
  other: "bg-dhaba-muted/15 text-dhaba-muted",
};

export const CHART_COLORS = [
  "hsl(var(--dhaba-accent))", "hsl(var(--dhaba-orange))", "hsl(var(--dhaba-success))",
  "hsl(var(--dhaba-danger))", "hsl(var(--dhaba-warning))", "hsl(var(--dhaba-text))",
  "hsl(var(--dhaba-accent) / 0.55)", "hsl(var(--dhaba-success) / 0.55)", "hsl(var(--dhaba-muted))",
];

export const PERIODS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "all", label: "All" },
];

export const UNIT_OPTIONS = ["kg", "gram", "Ltr", "ml", "packet", "piece", "box"];

const UNIT_MAPPING: Record<string, string> = {
  fish: "kg", chicken: "kg", meat: "kg", paneer: "kg",
  milk: "Ltr", oil: "Ltr",
  gutka: "packet", masala: "packet", bread: "packet",
  egg: "piece", eggs: "piece",
};

export const guessUnit = (name: string): string => {
  const lowerName = name.toLowerCase();
  for (const [key, unit] of Object.entries(UNIT_MAPPING)) {
    if (lowerName.includes(key)) return unit;
  }
  return "";
};

export const PRESET_CATEGORIES = ["Raw Material", "Staff", "Utilities", "Other"];

export const CATEGORY_TO_TYPE: Record<string, string> = {
  "Raw Material": RAW_MATERIAL_TYPE,
  "Staff": "labor_salary",
  "Utilities": "utility_bill",
  "Other": "other",
};

/** The preset group a hand-typed expense goes under. Staff presets are linked to a person, so never that one. */
export const presetCategory = (type: string) =>
  PRESET_CATEGORIES.find((category) => category !== "Staff" && CATEGORY_TO_TYPE[category] === type) ?? "Other";
