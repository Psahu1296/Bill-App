export interface DishFormData {
  image: string;
  name: string;
  type: string;
  category: string;
  variants: { size: string; price: number | string; markedPrice?: number | string; onlinePrice?: number | string }[];
  description: string;
  descriptionHi: string;
  isAvailable: boolean;
  isFrequent: boolean;
  isOnlineAvailable: boolean;
  excludeFromPopular: boolean;
}

export const EMPTY_VARIANT = { size: "", price: "", markedPrice: "", onlinePrice: "" };
