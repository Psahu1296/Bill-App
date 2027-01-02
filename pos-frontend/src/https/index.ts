import { axiosWrapper } from "./axiosWrapper";
import type { AddOrderPayload, AddDishPayload, AddExpensePayload, OrderStatus, PaymentStatus, AddConsumablePayload, AddStaffPayload, AddPaymentPayload, SendRoundPayload, KitchenTokenStatus, PaymentMethod, CashCountPayload, RefusalPayload } from "../types";

// Auth Endpoints
export const login = (data: { email: string; password: string }) =>
  axiosWrapper.post("/api/user/login", data);

export const register = (data: {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: string;
}) => axiosWrapper.post("/api/user/register", data);

export const getUserData = () => axiosWrapper.get("/api/user");

export const logout = () => axiosWrapper.post("/api/user/logout");

export const getAccounts = () => axiosWrapper.get("/api/user/accounts");

export const setAccountPassword = ({ id, password }: { id: string; password: string }) =>
  axiosWrapper.put(`/api/user/accounts/${id}/password`, { password });

export const deleteAccount = (id: string) => axiosWrapper.delete(`/api/user/accounts/${id}`);

// Table Endpoints
export const addTable = (data: { tableNo: string | number; seats: string | number }) =>
  axiosWrapper.post("/api/table/", data);

export const getTables = () => axiosWrapper.get("/api/table");

export const updateTable = ({
  tableId,
  ...tableData
}: {
  tableId: string;
  status: string;
  orderId: string | null;
}) => axiosWrapper.put(`/api/table/${tableId}`, tableData);

export const deleteTable = (tableId: string) => axiosWrapper.delete(`/api/table/${tableId}`);

// Payment Endpoints
// BE validates typeof amount !== 'number', so amount must be a number (not a string)
export const createOrderRazorpay = (data: { amount: number }) =>
  axiosWrapper.post("/api/payment/create-order", data);

export const initiatePhonePePayment = (data: {
  amount: number;
  orderId: string;
  customerPhone?: string;
  redirectUrl: string;
}) => axiosWrapper.post("/api/payment/phonepe/initiate", data);

export const getPhonePePaymentStatus = (txnId: string) =>
  axiosWrapper.get(`/api/payment/phonepe/status/${txnId}`);

export const verifyPaymentRazorpay = (data: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) => axiosWrapper.post("/api/payment/verify-payment", data);

// Kitchen Token Endpoints
export const sendRound = (data: SendRoundPayload) => axiosWrapper.post("/api/kitchen-tokens", data);

export const getKitchenTokens = () => axiosWrapper.get("/api/kitchen-tokens");

export const setKitchenTokenStatus = ({ id, status }: { id: string; status: KitchenTokenStatus }) =>
  axiosWrapper.patch(`/api/kitchen-tokens/${id}`, { status });

// Order Endpoints
export const addOrder = (data: AddOrderPayload) => axiosWrapper.post("/api/order/", data);

export const getOrderById = (id: string) => axiosWrapper.get(`/api/order/${id}`);

export const getOrders = (filters: Record<string, string> = {}) =>
  axiosWrapper.get("/api/order", { params: filters });

/** Orders still being served. */
export const getOpenOrders = () => getOrders({ excludeStatus: "Completed,Cancelled" });

// JSON drops undefined fields, so what is left out is not sent.
export const updateOrderStatus = ({
  orderId,
  ...body
}: {
  orderId: string;
  orderStatus: OrderStatus;
  paymentStatus?: PaymentStatus;
  expected?: { total?: number; amountPaid?: number; batch?: number };
}) => axiosWrapper.put(`/api/order/${orderId}`, body);

export const updateOrder = (data: { id: string; [key: string]: unknown }) => {
  const { id, ...body } = data;
  return axiosWrapper.put(`/api/order/${id}`, body);
};

export const deleteOrder = (id: string, password: string) =>
  axiosWrapper.delete(`/api/order/${id}`, { data: { password } });

// Dishes Endpoints
export const addDish = (data: AddDishPayload) => axiosWrapper.post("/api/dishes/", data);

export const getDishes = () => axiosWrapper.get("/api/dishes");

export const updateDish = (dishId: string, dishData: object) =>
  axiosWrapper.put(`/api/dishes/${dishId}`, dishData);

export const deleteDish = (dishId: string) =>
  axiosWrapper.delete(`/api/dishes/${dishId}`);

export const bulkAddDishes = (data: AddDishPayload[]) =>
  axiosWrapper.post("/api/dishes/bulk", data);

export const seedDefaultDishes = () =>
  axiosWrapper.post("/api/dishes/seed");

export const voiceParseDishes = (audio: Blob) => {
  const form = new FormData();
  form.append("audio", audio, "voice.webm");
  return axiosWrapper.post("/api/dishes/voice-parse", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Earnings
export const getDailyEarnings = () =>
  axiosWrapper.get("/api/earnings/daywise");

export const getDashboardEarningsSummary = () =>
  axiosWrapper.get("/api/earnings/dashboard");

export const getDashboardChartData = (period: string) =>
  axiosWrapper.get("/api/earnings/chart", { params: { period } });

export const getTopRevenueDishes = (params: { limit?: number; from?: string; to?: string } = {}) =>
  axiosWrapper.get("/api/dishes/top-revenue", { params });

export const getDailySummary = (date: string) =>
  axiosWrapper.get(`/api/daily-summary/${date}`);

export const getDailySummaryRange = (from: string, to: string) =>
  axiosWrapper.get("/api/daily-summary/range", { params: { from, to } });

// Expenses
export const addExpense = (expenseData: AddExpensePayload) =>
  axiosWrapper.post("/api/expenses", expenseData);

// Expense Presets
export const getExpensePresets = () =>
  axiosWrapper.get("/api/expense-presets");

export const createExpensePreset = (data: { name: string; category: string; type: string; isStaffLinked?: boolean }) =>
  axiosWrapper.post("/api/expense-presets", data);

export const updateExpensePreset = (id: string, data: object) =>
  axiosWrapper.put(`/api/expense-presets/${id}`, data);

export const deleteExpensePreset = (id: string) =>
  axiosWrapper.delete(`/api/expense-presets/${id}`);

export const getAllExpenses = (filters: Record<string, string> = {}) => {
  const params = new URLSearchParams(filters).toString();
  return axiosWrapper.get(`/api/expenses${params ? "?" + params : ""}`);
};

export const getExpensesByPeriod = (periodType: string, date: string | null = null) => {
  const params = date ? `?date=${date}` : "";
  return axiosWrapper.get(`/api/expenses/summary/${periodType}${params}`);
};

export const updateExpense = (id: string, updates: object) =>
  axiosWrapper.put(`/api/expenses/${id}`, updates);

export const deleteExpense = (id: string) =>
  axiosWrapper.delete(`/api/expenses/${id}`);

// Customer Profiles (POS — protected)
export const searchCustomerProfiles = (params: { name?: string; phone?: string }) =>
  axiosWrapper.get("/api/profiles/search", { params });

// Customer Ledger API
export const getCustomerLedger = (phone: string) =>
  axiosWrapper.get(`/api/ledger/${phone}`);

export const recordCustomerPayment = (
  phone: string,
  paymentData: { amountPaid: number; orderId?: string; notes?: string; date?: string; method?: string }
) => axiosWrapper.post(`/api/ledger/${phone}/pay`, paymentData);

export const addDebtToLedger = (
  phone: string,
  data: { amountDue: number; orderId?: string; customerName?: string; notes?: string; date?: string }
) => axiosWrapper.post(`/api/ledger/${phone}/add-debt`, data);

export const updateLedgerEntry = (
  phone: string,
  data: { customerName?: string; customerPhone?: string }
) => axiosWrapper.patch(`/api/ledger/${phone}`, data);

export const setCreditLimit = (phone: string, data: { limit: number | null; customerName?: string }) =>
  axiosWrapper.put(`/api/ledger/${phone}/credit-limit`, data);

// Customers who left unserved
export const addRefusal = (data: RefusalPayload) => axiosWrapper.post("/api/refusals", data);

export const getRefusals = (dates: Record<string, string>) => axiosWrapper.get("/api/refusals", { params: dates });

// Cash count
export const getCashCounts = () => axiosWrapper.get("/api/cash-counts");

export const addCashCount = (data: CashCountPayload) => axiosWrapper.post("/api/cash-counts", data);

export const getTakenBack = (countId: string) => axiosWrapper.get(`/api/cash-counts/${countId}/taken-back`);

// Consumables
export const addConsumable = (data: AddConsumablePayload) =>
  axiosWrapper.post("/api/consumables", data);

export const addConsumableBatch = (data: {
  items: { type: string; itemName?: string; quantity: number; pricePerUnit: number }[];
  consumerType: string; consumerName: string; consumerPhone?: string;
  amountPaid?: number; timestamp?: string; paymentMethod?: PaymentMethod;
}) => axiosWrapper.post("/api/consumables/batch", data);

export const getAllConsumables = (filters: Record<string, string> = {}) =>
  axiosWrapper.get("/api/consumables", { params: filters });

export const getConsumableDailySummary = (date?: string) =>
  axiosWrapper.get("/api/consumables/summary/day", {
    params: date ? { date } : {},
  });

export const updateConsumable = (id: string, updates: object) =>
  axiosWrapper.put(`/api/consumables/${id}`, updates);

export const deleteConsumable = (id: string) =>
  axiosWrapper.delete(`/api/consumables/${id}`);

// Staff
export const getAllStaff = (filters: Record<string, string> = {}) =>
  axiosWrapper.get("/api/staff", { params: filters });

export const addStaff = (data: AddStaffPayload) =>
  axiosWrapper.post("/api/staff", data);

export const updateStaff = (id: string, data: Partial<AddStaffPayload>) =>
  axiosWrapper.put(`/api/staff/${id}`, data);

export const deleteStaff = (id: string) =>
  axiosWrapper.delete(`/api/staff/${id}`);

export const toggleStaffActive = (id: string) =>
  axiosWrapper.patch(`/api/staff/${id}/toggle-active`);

export const addStaffPayment = (id: string, data: AddPaymentPayload) =>
  axiosWrapper.post(`/api/staff/${id}/payments`, data);

export const deleteStaffPayment = (staffId: string, paymentId: string) =>
  axiosWrapper.delete(`/api/staff/${staffId}/payments/${paymentId}`);

// Reminders
export const getReminders = () => axiosWrapper.get("/api/reminders/check");

// Settings
export const getCreditSettings = () => axiosWrapper.get("/api/settings/credit");

export const saveCreditSettings = (defaultLimit: number | null) =>
  axiosWrapper.put("/api/settings/credit", { defaultLimit });

export const getOnlineOrdersStatus = () =>
  axiosWrapper.get("/api/settings/online-orders");

export const setOnlineOrdersStatus = (isOnline: boolean) =>
  axiosWrapper.put("/api/settings/online-orders", { isOnline });

export const getSavedDishCatalog = () =>
  axiosWrapper.get("/api/settings/dish-catalog");

export const saveCurrentDishesAsCatalog = () =>
  axiosWrapper.post("/api/settings/dish-catalog");

export const patchDishCatalog = (data: {
  add?: { name: string; image: string; type: string; category: string; variants: { size: string; price: number }[]; description: string; isAvailable: boolean; isFrequent: boolean }[];
  remove?: string[];
}) => axiosWrapper.patch("/api/settings/dish-catalog", data);

// Online Config
export const getOnlineConfigFlags = () =>
  axiosWrapper.get("/api/online-config/flags");

export const updateOnlineConfigFlags = (data: {
  isOnline?: boolean;
  deliveryEnabled?: boolean;
  availableTimeStart?: string;
  availableTimeEnd?: string;
}) => axiosWrapper.put("/api/online-config/flags", data);

export const getDeliveryAreas = (all = true) =>
  axiosWrapper.get(`/api/online-config/delivery-areas${all ? "?all=true" : ""}`);

export const addDeliveryArea = (name: string, deliveryFee = 0, minOrderAmount = 0) =>
  axiosWrapper.post("/api/online-config/delivery-areas", { name, deliveryFee, minOrderAmount });

export const deleteDeliveryArea = (id: string) =>
  axiosWrapper.delete(`/api/online-config/delivery-areas/${id}`);

export const toggleDeliveryArea = (id: string, data: { isActive?: boolean; deliveryFee?: number; minOrderAmount?: number }) =>
  axiosWrapper.patch(`/api/online-config/delivery-areas/${id}`, data);

// ── Requests ──────────────────────────────────────────────────────────────────
export const getDishRequests = (filters?: { status?: string }) =>
  axiosWrapper.get("/api/requests/dish", { params: filters });

export const updateDishRequest = (id: string, data: { status?: string; adminNote?: string }) =>
  axiosWrapper.patch(`/api/requests/dish/${id}`, data);

export const deleteDishRequest = (id: string) =>
  axiosWrapper.delete(`/api/requests/dish/${id}`);

export const getPreOrders = (filters?: { status?: string; date?: string }) =>
  axiosWrapper.get("/api/requests/preorder", { params: filters });

export const updatePreOrder = (
  id: string,
  data: {
    status?: string;
    adminNote?: string;
    estimatedAmount?: number;
    depositAmount?: number;
    depositPaid?: boolean;
    depositPaidAt?: string | null;
  }
) => axiosWrapper.patch(`/api/requests/preorder/${id}`, data);

export const deletePreOrder = (id: string) =>
  axiosWrapper.delete(`/api/requests/preorder/${id}`);

// ── Inventory ─────────────────────────────────────────────────────────────────
export const getInventoryDashboard = () =>
  axiosWrapper.get("/api/inventory");

export const getInventoryVariants = (rawMaterial: string) =>
  axiosWrapper.get(`/api/inventory/variants/${encodeURIComponent(rawMaterial)}`);

export const getInventoryLinkedDishes = (rawMaterial: string) =>
  axiosWrapper.get(`/api/inventory/linked-dishes/${encodeURIComponent(rawMaterial)}`);

export const getInventoryCycleHistory = (rawMaterial: string) =>
  axiosWrapper.get(`/api/inventory/cycles/${encodeURIComponent(rawMaterial)}`);

export const updateInventoryCycle = (id: string, data: { isEarlyRestock: boolean }) =>
  axiosWrapper.patch(`/api/inventory/cycles/${id}`, data);

export const updateExpensePresetPieceMap = (id: string, variantPieceMap: Record<string, number> | null) =>
  axiosWrapper.patch(`/api/expense-presets/${id}/piece-map`, { variantPieceMap });

export const updateInventoryConfig = (
  id: string,
  config: {
    trackingMode: string;
    stockUnit: string;
    consumptionUnit: string;
    stockToConsumptionFactor: number;
    aliases: string[];
  }
) => axiosWrapper.put(`/api/expense-presets/${id}`, config);
