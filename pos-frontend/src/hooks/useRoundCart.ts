import { useCallback, useState } from "react";
import type { Dish, DishVariant, RoundLine } from "../types";

export interface CartLine {
  key: string;
  dishId?: string;
  name: string;
  variantSize?: string;
  price: number;
  quantity: number;
}

const MAX_QUANTITY = 200;
const cap = (quantity: number) => Math.min(MAX_QUANTITY, quantity);
const dishKey = (dishId: string, size: string) => `${dishId}|${size}`;

export function useRoundCart(initialLines: CartLine[] = []) {
  const [lines, setLines] = useState<CartLine[]>(initialLines);

  const add = useCallback((dish: Dish, variant: DishVariant, qty: number) => {
    const key = dishKey(dish._id, variant.size);
    setLines((prev) =>
      prev.some((l) => l.key === key)
        ? prev.map((l) => (l.key === key ? { ...l, quantity: cap(l.quantity + qty) } : l))
        : [...prev, { key, dishId: dish._id, name: dish.name, variantSize: variant.size, price: variant.price, quantity: cap(qty) }]
    );
  }, []);

  const addCustom = useCallback((name: string, price: number) => {
    setLines((prev) => [...prev, { key: `custom|${crypto.randomUUID()}`, name, price, quantity: 1 }]);
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.key !== key)
        : prev.map((l) => (l.key === key ? { ...l, quantity: cap(quantity) } : l))
    );
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const count = (dishId: string, size: string) =>
    lines.find((l) => l.key === dishKey(dishId, size))?.quantity ?? 0;
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const totalQty = lines.reduce((sum, l) => sum + l.quantity, 0);

  const toPayloadLines = (): RoundLine[] =>
    lines.map((l) =>
      l.dishId
        ? { dishId: l.dishId, variantSize: l.variantSize ?? "", quantity: l.quantity }
        : { name: l.name, price: l.price, quantity: l.quantity }
    );

  return { lines, add, addCustom, setQuantity, clear, count, total, totalQty, toPayloadLines };
}
