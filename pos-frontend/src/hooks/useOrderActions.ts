import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { deleteOrder, updateOrderStatus } from "../https";
import { QK, refreshOrders } from "../constants/queryKeys";
import { ORDER_STATUS } from "../constants/orderStatus";
import { errorMessage, seen } from "../utils/orderGuard";
import { isPaid } from "../utils/order";
import type { Order, OrderStatus } from "../types";

export const REJECT_CONFIRM = { title: "Reject this order?", confirmLabel: "Reject order", danger: true };

interface Options {
  /** Called when the order is rejected or deleted. */
  onDone?: () => void;
  /** An order with money due cannot be completed until the payment pop-up is answered. */
  onNeedsPayment: () => void;
}

export function useOrderActions(order: Order, { onDone, onNeedsPayment }: Options) {
  const queryClient = useQueryClient();

  const status = useMutation({
    mutationFn: (next: OrderStatus) =>
      updateOrderStatus({
        orderId: order._id,
        orderStatus: next,
        expected: next === "Completed" || next === "Cancelled" ? seen(order) : undefined,
      }),
    onSuccess: (_, next) => {
      const cancelled = next === "Cancelled";
      enqueueSnackbar(cancelled ? "Order rejected." : `Marked ${ORDER_STATUS[next].label}`, {
        variant: cancelled ? "error" : "success",
      });
      refreshOrders(queryClient);
      if (cancelled) onDone?.();
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to update status."), { variant: "error" });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
    },
  });

  const removal = useMutation({
    mutationFn: (password: string) => deleteOrder(order._id, password),
    onSuccess: () => {
      enqueueSnackbar("Order deleted.", { variant: "success" });
      refreshOrders(queryClient);
      onDone?.();
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to delete order."), { variant: "error" });
    },
  });

  const setStatus = (next: OrderStatus) => {
    if (next === order.orderStatus || status.isPending) return;
    if (next === "Completed" && !isPaid(order)) {
      onNeedsPayment();
      return;
    }
    status.mutate(next);
  };

  return {
    setStatus,
    savingStatus: status.isPending ? status.variables : null,
    remove: removal.mutate,
    removing: removal.isPending,
  };
}
