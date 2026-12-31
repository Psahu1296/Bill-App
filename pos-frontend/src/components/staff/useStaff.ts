import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import {
  addStaff, addStaffPayment, deleteStaff, deleteStaffPayment, getAllStaff, toggleStaffActive, updateStaff,
} from "../../https";
import { QK } from "../../constants/queryKeys";
import { getErrorMessage } from "../../utils";
import type { AddPaymentPayload, AddStaffPayload, StaffMember } from "../../types";

const KEY = [QK.staff, "all"];
const NONE: StaffMember[] = [];

const showError = (error: unknown, fallback: string) =>
  enqueueSnackbar(getErrorMessage(error, fallback), { variant: "error" });

export function useStaff() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => getAllStaff().then((r) => (r.data?.data ?? []) as StaffMember[]),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: [QK.staff] });

  /** Shows the change at once; a refused one is fetched back and said out loud. */
  const optimistic = <Vars,>(send: (vars: Vars) => Promise<unknown>, apply: (list: StaffMember[], vars: Vars) => StaffMember[], failed: string) => ({
    mutationFn: send,
    onMutate: async (vars: Vars) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      queryClient.setQueryData<StaffMember[]>(KEY, (list) => list && apply(list, vars));
    },
    onError: (error: unknown) => {
      showError(error, failed);
      return refresh();
    },
  });

  const remove = useMutation(optimistic(
    (id: string) => deleteStaff(id),
    (list, id) => list.filter((s) => s._id !== id),
    "Failed to delete staff.",
  ));
  const toggle = useMutation(optimistic(
    (id: string) => toggleStaffActive(id),
    (list, id) => list.map((s) => (s._id === id ? { ...s, isActive: !s.isActive } : s)),
    "Failed to change the staff status.",
  ));
  const removePayment = useMutation(optimistic(
    ({ staffId, paymentId }: { staffId: string; paymentId: string }) => deleteStaffPayment(staffId, paymentId),
    (list, { staffId, paymentId }) => list.map((s) => (
      s._id === staffId ? { ...s, payments: s.payments.filter((p) => p._id !== paymentId) } : s
    )),
    "Failed to delete payment.",
  ));

  return {
    staff: query.data ?? NONE,
    isLoading: query.isLoading,
    error: query.error,
    remove: remove.mutate,
    toggle: toggle.mutate,
    removePayment: removePayment.mutate,
  };
}

export function useSaveStaff(id: string | undefined, onSaved: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddStaffPayload) => (id ? updateStaff(id, payload) : addStaff(payload)),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [QK.staff] }); onSaved(); },
    onError: (error) => showError(error, "Failed to save staff."),
  });
}

export function usePayStaff(id: string, onPaid: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddPaymentPayload) => addStaffPayment(id, payload),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [QK.staff] }); onPaid(); },
    onError: (error) => showError(error, "Failed to record payment."),
  });
}
