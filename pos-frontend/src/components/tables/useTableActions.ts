import { useMutation, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { deleteTable, updateTable } from "../../https";
import { useConfirm } from "../ui";
import { QK } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";
import { rupees } from "../../utils/money";
import type { Order, Table } from "../../types";

/** Reserve, free up and delete, asking first where something could be lost. */
export function useTableActions(table: Table, order: Order | undefined) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const isBooked = table.status === "Booked";
  const orderId = table.currentOrder?._id;

  const update = useMutation({
    mutationFn: (reqData: { tableId: string; status: string; orderId: string | null }) => updateTable(reqData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to update table."), { variant: "error" });
    },
  });

  const removal = useMutation({
    mutationFn: () => deleteTable(table._id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
    },
    onError: (error) => {
      enqueueSnackbar(errorMessage(error, "Failed to delete table."), { variant: "error" });
    },
  });

  const toggleBooked = async () => {
    if (isBooked && orderId) {
      const bill = order ? `Its bill of ${rupees(order.bills.totalWithTax)}` : "Its bill";
      const yes = await confirm({
        title: `Free table ${table.tableNo}?`,
        message: `${bill} stays open in Orders.`,
        confirmLabel: "Free table",
        danger: true,
      });
      if (yes) update.mutate({ tableId: table._id, status: "Available", orderId: null });
      return;
    }
    update.mutate({ tableId: table._id, status: isBooked ? "Available" : "Booked", orderId: isBooked ? null : (orderId ?? null) });
  };

  const remove = async () => {
    if (await confirm({ title: `Delete table ${table.tableNo}?`, confirmLabel: "Delete table", danger: true })) removal.mutate();
  };

  return { toggleBooked, remove };
}
