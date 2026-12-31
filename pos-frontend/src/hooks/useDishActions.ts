import { createElement } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import { deleteDish, updateDish } from "../https";
import { Button, useConfirm } from "../components/ui";
import { QK } from "../constants/queryKeys";
import { withPrice } from "../utils/dish";
import { rupees } from "../utils/money";
import { errorMessage } from "../utils/orderGuard";
import type { Dish } from "../types";

export type DishFlag = "isAvailable" | "isOnlineAvailable";

interface Change {
  id: string;
  patch: Partial<Dish>;
  /** Put back if the save fails. */
  previous: Partial<Dish>;
  /** Shown with an Undo button once saved. */
  saved?: { message: string; undo: () => void };
}

interface DishesResponse {
  data: { data: Dish[] };
}

export function useDishActions() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [QK.dishes] });
    queryClient.invalidateQueries({ queryKey: [QK.popularDishes] });
  };

  const show = (id: string, patch: Partial<Dish>) =>
    queryClient.setQueryData<DishesResponse>([QK.dishes], (old) =>
      old && { ...old, data: { ...old.data, data: old.data.data.map((d) => (d._id === id ? { ...d, ...patch } : d)) } });

  const change = useMutation({
    mutationFn: ({ id, patch }: Change) => updateDish(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: [QK.dishes] });
      show(id, patch);
    },
    onSuccess: (_, { saved }) => {
      if (!saved) return;
      enqueueSnackbar(saved.message, {
        variant: "success",
        action: (key) =>
          createElement(Button, {
            size: "sm",
            onClick: () => { closeSnackbar(key); saved.undo(); },
            children: "Undo",
          }),
      });
    },
    onError: (error, { id, previous }) => {
      show(id, previous);
      enqueueSnackbar(errorMessage(error, "Failed to update dish."), { variant: "error" });
    },
    onSettled: refresh,
  });

  const removal = useMutation({
    mutationFn: (id: string) => deleteDish(id),
    onSuccess: (res) => {
      enqueueSnackbar((res.data as { message?: string })?.message || "Dish deleted!", { variant: "success" });
      refresh();
    },
    onError: (error) => enqueueSnackbar(errorMessage(error, "Failed to delete dish."), { variant: "error" }),
  });

  /** Undo puts back this one size on the dish as it is then, so a later change to another size stays. */
  const undoPrice = (id: string, size: string, price: number) => {
    const dish = queryClient.getQueryData<DishesResponse>([QK.dishes])?.data.data.find((d) => d._id === id);
    if (dish) savePrice(dish, size, price, false);
  };

  const savePrice = (dish: Dish, size: string, price: number, canUndo = true) => {
    const result = withPrice(dish.variants, size, price);
    if ("error" in result) {
      enqueueSnackbar(result.error, { variant: "error" });
      return;
    }
    const old = dish.variants.find((v) => v.size === size)!.price;
    change.mutate({
      id: dish._id,
      patch: { variants: result.variants },
      previous: { variants: dish.variants },
      saved: canUndo
        ? { message: `${dish.name}: ${rupees(old)} → ${rupees(price)}`, undo: () => undoPrice(dish._id, size, old) }
        : undefined,
    });
  };

  const setFlag = (dish: Dish, flag: DishFlag, value: boolean) =>
    change.mutate({ id: dish._id, patch: { [flag]: value }, previous: { [flag]: !value } });

  const remove = async (dish: Dish) => {
    const yes = await confirm({
      title: `Delete ${dish.name}?`,
      message: "It also disappears from Quick Order.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (yes) removal.mutate(dish._id);
  };

  return { savePrice, setFlag, remove };
}
