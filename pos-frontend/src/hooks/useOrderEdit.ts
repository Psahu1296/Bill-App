import { useCallback, useEffect, useReducer } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { getOrderById, updateOrder } from "../https";
import { QK, refreshOrders } from "../constants/queryKeys";
import { errorMessage, isStaleOrder } from "../utils/orderGuard";
import { buildOrderEdit, editReducer, EMPTY_DRAFT, isDirty } from "../utils/orderEdit";
import type { Dish, DishVariant, Order } from "../types";

/** One saved order open for changes. It follows the server only while nothing has been changed. */
export function useOrderEdit(orderId: string) {
  const queryClient = useQueryClient();
  const [draft, dispatch] = useReducer(editReducer, EMPTY_DRAFT);
  const queryKey = [QK.orders, "one", orderId];
  const query = useQuery({ queryKey, queryFn: () => getOrderById(orderId), refetchOnMount: "always" });
  // A cached copy from an earlier visit is not good enough to edit.
  const live = query.isFetchedAfterMount && !query.isError ? (query.data?.data?.data as Order | undefined) : undefined;
  const dirty = isDirty(draft);

  useEffect(() => {
    if (live && !dirty) dispatch({ type: "load", order: live });
  }, [live, dirty]);

  const reload = async () => {
    const result = await query.refetch();
    const fresh = result.data?.data?.data as Order | undefined;
    if (fresh && !result.isError) dispatch({ type: "load", order: fresh });
  };

  const mutation = useMutation({
    mutationFn: (saved: Order) => updateOrder({ id: saved._id, ...buildOrderEdit(saved, draft) }),
    onSuccess: (response, saved) => {
      // The reply does not carry the table's number, so keep the one already loaded.
      const order: Order = { ...(response.data.data as Order), table: saved.table };
      queryClient.setQueryData(queryKey, { data: { data: order } });
      dispatch({ type: "load", order });
      refreshOrders(queryClient);
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to save the order."), { variant: "error" });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
      // Never save over someone else's change: show theirs.
      if (isStaleOrder(error)) void reload();
    },
  });

  const save = (onSaved: (order: Order) => void) => {
    const saved = draft.saved;
    if (!saved || mutation.isPending) return;
    mutation.mutate(saved, {
      onSuccess: (response) => onSaved({ ...(response.data.data as Order), table: saved.table }),
    });
  };

  const add = useCallback((dish: Dish, variant: DishVariant, qty: number) => dispatch({ type: "add", dish, variant, qty }), []);
  const addCustom = useCallback(
    (name: string, price: number) => dispatch({ type: "addCustom", id: `custom-${Date.now()}`, name, price }),
    [],
  );
  const setQuantity = useCallback((index: number, quantity: number) => dispatch({ type: "setQuantity", index, quantity }), []);
  const setDiscount = useCallback((value: number) => dispatch({ type: "discount", value }), []);
  const setRoundToTen = useCallback((value: boolean) => dispatch({ type: "roundToTen", value }), []);

  return {
    draft,
    dirty,
    live,
    failed: query.isError && !draft.saved,
    error: query.error,
    retry: () => { void query.refetch(); },
    add,
    addCustom,
    setQuantity,
    setDiscount,
    setRoundToTen,
    save,
    saving: mutation.isPending,
  };
}
