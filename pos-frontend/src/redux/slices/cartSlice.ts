import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { CartItem } from "../../types";
import type { RootState } from "../store";

type CartState = CartItem[];

const initialState: CartState = [];

// One dish can sit on several lines (Half and Full, or two rounds), so `id` alone does not name a line.
export const cartLineKey = (item: Pick<CartItem, "id" | "variantSize" | "batch">): string =>
  `${item.id}|${item.variantSize ?? ""}|${item.batch ?? ""}`;

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    addItems: (
      state,
      action: PayloadAction<{
        id: string;
        quantity: number;
        name: string;
        pricePerQuantity: number;
        markedPricePerQuantity?: number;
        variantSize?: string;
        price?: number;
      }>
    ) => {
      const { id, quantity: quantityChange, name, pricePerQuantity, markedPricePerQuantity, variantSize } = action.payload;
      const existingItem = state.find((item) => item.id === id);

      if (existingItem) {
        existingItem.quantity += quantityChange;
        existingItem.price = existingItem.quantity * existingItem.pricePerQuantity;
        if (existingItem.quantity <= 0) {
          return state.filter((item) => item.id !== id);
        }
      } else {
        if (quantityChange > 0) {
          state.push({
            id,
            name,
            pricePerQuantity,
            ...(variantSize ? { variantSize } : {}),
            ...(markedPricePerQuantity != null && markedPricePerQuantity > pricePerQuantity
              ? { markedPricePerQuantity }
              : {}),
            quantity: quantityChange,
            price: quantityChange * pricePerQuantity,
          });
        }
      }
    },

    updateList: (_state, action: PayloadAction<CartItem[]>) => {
      return action.payload;
    },

    updateItem: (
      state,
      action: PayloadAction<{ key: string; quantity: number }>
    ) => {
      const { key, quantity: quantityChange } = action.payload;
      const index = state.findIndex((item) => cartLineKey(item) === key);
      if (index === -1) return;
      const newQty = state[index].quantity + quantityChange;
      if (newQty <= 0) {
        state.splice(index, 1);
      } else {
        state[index].quantity = newQty;
        state[index].price = newQty * state[index].pricePerQuantity;
      }
    },

    removeItem: (state, action: PayloadAction<string>) => {
      return state.filter((item) => cartLineKey(item) !== action.payload);
    },

    removeAllItems: () => {
      return [];
    },
  },
});

export const getTotalPrice = (state: RootState): number =>
  state.cart.reduce((total, item) => total + item.price, 0);

export const { addItems, removeItem, removeAllItems, updateList, updateItem } =
  cartSlice.actions;

export default cartSlice.reducer;
