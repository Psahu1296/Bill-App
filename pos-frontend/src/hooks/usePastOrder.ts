import { useReducer, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { addOrder, getTables } from "../https";
import { QK, refreshOrders } from "../constants/queryKeys";
import { useSubmitKey } from "./useSubmitKey";
import { editReducer, EMPTY_DRAFT } from "../utils/orderEdit";
import { errorMessage } from "../utils/orderGuard";
import { getTodayISO } from "../utils/dates";
import { DRIVER, pastOrderBill, pastOrderPayload, pastOrderProblem, type PastOrderForm, type PastOrderType } from "../utils/pastOrder";
import type { Dish, DishVariant, OrderStatus, PaymentMethod, Table } from "../types";

/** An old order being typed in: the form, its bill and the submit. */
export function usePastOrder() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [guests, setGuests] = useState(1);
  const [tableId, setTableId] = useState("");
  const [orderType, setType] = useState<PastOrderType>("takeaway");
  const [isDriver, setIsDriver] = useState(false);
  const [orderDate, setOrderDate] = useState(getTodayISO);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [orderStatus, setOrderStatus] = useState<OrderStatus>("Completed");
  const [amountPaid, setAmountPaid] = useState<number | null>(null);
  const [{ lines }, dispatch] = useReducer(editReducer, EMPTY_DRAFT);

  const { data: tablesRes, isLoading: tablesLoading } = useQuery({ queryKey: [QK.tables], queryFn: getTables, staleTime: 60_000 });
  const allTables: Table[] = tablesRes?.data?.data ?? [];

  const form: PastOrderForm = {
    ...customer,
    guests,
    orderType,
    orderStatus,
    paymentMethod,
    tableId,
    fallbackTableId: allTables.find((t) => t.isVirtual)?._id,
    discount,
    lines,
    amountPaid,
    orderDate,
  };

  const setOrderType = (type: PastOrderType, table = "") => {
    setType(type);
    setTableId(table);
    if (type !== "delivery") setIsDriver(false);
  };

  const toggleDriver = () => {
    const next = !isDriver;
    setIsDriver(next);
    setCustomer(next ? DRIVER : { name: "", phone: "" });
    if (next) setTableId("");
  };

  const submitKey = useSubmitKey();
  const { mutate, isPending } = useMutation({
    mutationFn: addOrder,
    onSuccess: () => {
      enqueueSnackbar("Past order added successfully!", { variant: "success" });
      refreshOrders(queryClient);
      navigate("/orders");
    },
    onError: (err) => {
      enqueueSnackbar(errorMessage(err, "Failed to add order."), { variant: "error" });
    },
  });

  const submit = () => {
    const problem = pastOrderProblem(form);
    if (problem) {
      enqueueSnackbar(problem, { variant: "warning" });
      return;
    }
    const payload = pastOrderPayload(form);
    mutate({ ...payload, idempotencyKey: submitKey(payload) });
  };

  return {
    ...form,
    ...pastOrderBill(form),
    customer,
    setCustomer,
    setGuests,
    setOrderType,
    isDriver,
    toggleDriver,
    setOrderDate,
    setDiscount,
    setPaymentMethod,
    setOrderStatus,
    setAmountPaid,
    tables: allTables.filter((t) => !t.isVirtual),
    tablesLoading,
    add: (dish: Dish, variant: DishVariant, qty: number) => dispatch({ type: "add", dish, variant, qty }),
    addCustom: (name: string, price: number) => dispatch({ type: "addCustom", id: `custom-${Date.now()}`, name, price }),
    setQuantity: (index: number, quantity: number) => dispatch({ type: "setQuantity", index, quantity }),
    submit,
    isPending,
  };
}

export type PastOrder = ReturnType<typeof usePastOrder>;
