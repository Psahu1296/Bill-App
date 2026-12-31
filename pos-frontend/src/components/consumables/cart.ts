import type { ConsumableType } from "../../types";

export interface CartItem {
  key: string;
  type: ConsumableType;
  itemName?: string;
  variantLabel: string;
  pricePerUnit: number;
  quantity: number;
}
