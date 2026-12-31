import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { deleteExpense, getAllExpenses, getAllStaff, getExpensePresets } from "../../https";
import { QK } from "../../constants/queryKeys";
import { periodDates, type Period } from "../../utils/dates";
import { errorMessage } from "../../utils/orderGuard";
import type { Expense, ExpensePreset, StaffMember } from "../../types";

const NO_EXPENSES: Expense[] = [];

export function useExpenses(period: Period) {
  const queryClient = useQueryClient();
  const dates = periodDates(period);
  const query = useQuery({
    queryKey: [QK.expenses, "list", dates.startDate ?? "", dates.endDate ?? ""],
    queryFn: () => getAllExpenses(dates).then((r) => (r.data?.data ?? []) as Expense[]),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: () => {
      enqueueSnackbar("Expense deleted.", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.expenses] });
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to delete."), { variant: "error" }),
  });

  return { expenses: query.data ?? NO_EXPENSES, isLoading: query.isLoading, error: query.error, remove: remove.mutate };
}

/** Presets and staff only speed up entry: without them an expense can still be added by hand. */
const optional = <T,>(what: string, load: Promise<T>) =>
  load.catch((err) => {
    console.error(`Could not load ${what}`, err);
    throw err;
  });

export function useExpensePresets() {
  const { data } = useQuery({
    queryKey: [QK.expenses, "presets"],
    queryFn: () => optional("expense presets", getExpensePresets().then((r) => (r.data?.data ?? []) as ExpensePreset[])),
    staleTime: 0,
  });
  return data ?? [];
}

export function useActiveStaff() {
  const { data } = useQuery({
    queryKey: [QK.staff, "active"],
    queryFn: () => optional("staff", getAllStaff({ isActive: "true" }).then((r) => (r.data?.data ?? []) as StaffMember[])),
    staleTime: 0,
  });
  return data ?? [];
}
