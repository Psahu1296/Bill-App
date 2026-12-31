import type { ConsumableType, ConsumerType, Dish } from "../types";

interface SizeVariant {
  label: string;
  price: number;
}

export interface TypeConfig {
  id: ConsumableType;
  label: string;
  unit: string;
  variants: SizeVariant[];
}

export const DEFAULT_TYPES: TypeConfig[] = [
  {
    id: "tea",
    label: "Tea / Chai",
    unit: "cup",
    variants: [
      { label: "Regular", price: 10 },
      { label: "Large",   price: 20 },
    ],
  },
  {
    id: "cigarette",
    label: "Cigarette",
    unit: "stick",
    variants: [{ label: "Stick", price: 20 }],
  },
  {
    id: "gutka",
    label: "Gutka",
    unit: "pouch",
    variants: [
      { label: "Regular", price: 5 },
      { label: "Large",   price: 10 },
    ],
  },
];

export const dishToType = (dish: Dish): ConsumableType | null => {
  const n = dish.name.toLowerCase();
  if (n.includes("tea") || n.includes("chai")) return "tea";
  if (n.includes("gutka")) return "gutka";
  if (n.includes("cigarette") || n.includes("cig")) return "cigarette";
  return null;
};

/** The Tea & Gutka page also sells snacks; their sizes and prices come from the dish itself. */
export const PAGE_TYPES: TypeConfig[] = [...DEFAULT_TYPES, { id: "snack", label: "Snacks", unit: "item", variants: [] }];

/** The default sizes, replaced by the menu's where a dish of that name has its own. */
export const withDishPrices = (types: TypeConfig[], dishes: Dish[]): TypeConfig[] =>
  types.map((config) => {
    const match = dishes.find((dish) => dishToType(dish) === config.id);
    return match && match.variants.length > 0
      ? { ...config, variants: match.variants.map((v) => ({ label: v.size, price: v.price })) }
      : config;
  });

export const CONSUMERS: readonly { id: ConsumerType; label: string }[] = [
  { id: "customer", label: "Customer" },
  { id: "staff",    label: "Staff"    },
  { id: "owner",    label: "Owner"    },
];
