import type { Dish } from "../../types";

export interface CatalogEntry {
  name: string;
  image: string;
  type: string;
  category: string;
  variants: { size: string; price: number }[];
  description: string;
  descriptionHi: string;
  isAvailable: boolean;
  isFrequent: boolean;
}

export const nameKey = (name: string) => name.trim().toLowerCase();

export const toEntry = (d: Dish): CatalogEntry => ({
  name: d.name, image: d.image ?? "", type: d.type, category: d.category,
  variants: d.variants ?? [], description: d.description ?? "",
  descriptionHi: d.descriptionHi ?? "",
  isAvailable: d.isAvailable !== false, isFrequent: d.isFrequent === true,
});

/** A copy of the set with the name added, or removed if it was there. */
export const toggled = (set: Set<string>, name: string) => {
  const next = new Set(set);
  if (!next.delete(name)) next.add(name);
  return next;
};
