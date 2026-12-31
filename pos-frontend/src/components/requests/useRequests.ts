import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import {
  deleteDishRequest, deletePreOrder, getDishRequests, getPreOrders, updateDishRequest, updatePreOrder,
} from "../../https";
import { QK } from "../../constants/queryKeys";
import type { DishRequest, PreOrder } from "../../types";

const STALE_MS = 2 * 60_000;

export type PreOrderUpdate = Parameters<typeof updatePreOrder>[1];

// Every request, whatever its status: Home and the Requests tabs count the waiting ones from the same list.
export const useDishRequests = () => useQuery({
  queryKey: [QK.dishRequests],
  queryFn: () => getDishRequests().then((r) => (r.data as { data?: DishRequest[] }).data ?? []),
  staleTime: STALE_MS,
});

export const usePreOrders = () => useQuery({
  queryKey: [QK.preOrders],
  queryFn: () => getPreOrders().then((r) => (r.data as { data?: PreOrder[] }).data ?? []),
  staleTime: STALE_MS,
});

export const isWaiting = (request: { status: string }) => request.status === "pending";

/** A change to one request: says how it went and reloads the list. */
function useRequestChange<Vars>(key: string, send: (vars: Vars) => Promise<unknown>, done: string, failed: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => {
      enqueueSnackbar(done, { variant: "success" });
      return queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: () => enqueueSnackbar(failed, { variant: "error" }),
  });
}

export const useUpdateDishRequest = () => useRequestChange(
  QK.dishRequests,
  ({ id, status, adminNote }: { id: string; status: string; adminNote: string }) => updateDishRequest(id, { status, adminNote }),
  "Dish request updated successfully",
  "Failed to update dish request",
);

export const useDeleteDishRequest = () => useRequestChange(
  QK.dishRequests, (id: string) => deleteDishRequest(id), "Dish request deleted", "Failed to delete dish request",
);

export const useUpdatePreOrder = () => useRequestChange(
  QK.preOrders,
  ({ id, data }: { id: string; data: PreOrderUpdate }) => updatePreOrder(id, data),
  "Pre-order updated successfully",
  "Failed to update pre-order",
);

export const useDeletePreOrder = () => useRequestChange(
  QK.preOrders, (id: string) => deletePreOrder(id), "Pre-order deleted", "Failed to delete pre-order",
);
