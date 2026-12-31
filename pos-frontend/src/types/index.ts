// ── Domain types ──────────────────────────────────────────────────────────────

export interface DishVariant {
  size: string;
  price: number;
  markedPrice?: number;         // optional MRP / fake original price for strikethrough display
  onlinePrice?: number;         // optional price override for online orders
  // dishModel sets _id: false — Mongoose does not generate _id for variant subdocs
}

export interface Dish {
  _id: string;
  name: string;
  image: string;
  type: string;
  category: string;
  variants: DishVariant[];
  description?: string;
  descriptionHi?: string;
  isAvailable: boolean;
  isFrequent: boolean;
  isOnlineAvailable: boolean;
  numberOfOrders: number;
  excludeFromPopular?: boolean;
  rawMaterial?: string;
}

export interface TableInfo {
  tableId: string;
  tableNo: number | string;
}

export interface Table {
  _id: string;
  tableNo: number | string;
  seats: number;
  status: 'Available' | 'Booked';
  isVirtual?: boolean;
  currentOrder?: {
    _id: string;
    customerDetails: { name: string };
  };
}

export interface CartItem {
  id: string;
  name: string;
  variantSize?: string;
  pricePerQuantity: number;
  markedPricePerQuantity?: number;  // optional MRP per unit — purely for display/savings on invoice
  quantity: number;
  price: number;
  batch?: number;
}

export interface OrderCustomerDetails {
  name: string;
  phone: string;
  guests: number;
}

export interface OrderBills {
  total: number;
  subtotal?: number;
  tax?: number;
  discount?: number;
  roundOff?: number;
  totalWithTax: number;
}

export type OrderStatus = 'Pending' | 'Cooking' | 'In Progress' | 'Ready' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded';
export type PaymentMethod = 'Cash' | 'Online';

// Populated table shape returned by GET /api/order (Order.find().populate("table"))
export interface PopulatedOrderTable {
  _id: string;
  tableNo: number | string;
  seats: number;
  status: 'Available' | 'Booked';
}

export interface Order {
  _id: string;
  customerDetails: OrderCustomerDetails;
  // getOrders populates table; getOrderById returns raw ObjectId string
  // table is null for online orders (takeaway/delivery)
  table: PopulatedOrderTable | null;
  orderType?: 'dine-in' | 'takeaway' | 'delivery';
  deliveryAddress?: string;
  items: CartItem[];
  bills: OrderBills;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  balanceDueOnOrder: number;
  orderDate: string;
  paymentData?: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    /** Online orders: what PhonePe has said about the payment. */
    state?: "CONFIRMED" | "UNCONFIRMED" | "FAILED";
    /** Saved at the customer's own prices, because a dish could not be priced. */
    checkBill?: boolean;
  };
}

export interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

// ── Redux state types ─────────────────────────────────────────────────────────

export interface CustomerState {
  orderId: string;
  customerName: string;
  customerPhone: string;
  guests: number;
  table: TableInfo | null;
}

export interface UserState extends User {
  isAuth: boolean;
}

// ── Customer Profile ──────────────────────────────────────────────────────────

export interface CustomerProfile {
  phone: string;
  name: string;
  preferredArea: string;
  totalOrders: number;
  lastOrderedAt: string | null;
  balanceDue: number;
  isLedgerOnly?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

// ── Customer Ledger ───────────────────────────────────────────────────────────

export interface LedgerTransaction {
  transactionType: string;
  amount: number;
  orderId?: string;
  notes?: string;
  timestamp: string;
}

export interface CustomerLedger {
  _id: string;
  customerName: string;
  customerPhone: string;
  balanceDue: number;
  lastActivity: string;
  transactions: LedgerTransaction[];
}

// ── Online Config ─────────────────────────────────────────────────────────────

export interface OnlineConfigFlags {
  isOnline: boolean;
  deliveryEnabled: boolean;
  availableTimeStart: string;
  availableTimeEnd: string;
}

export interface DeliveryArea {
  _id: string;
  name: string;
  isActive: boolean;
  deliveryFee: number;
  minOrderAmount: number;
  createdAt: string;
}

// ── Metrics / Constants ───────────────────────────────────────────────────────

export interface MetricItem {
  title: string;
  value: string | number;
  percentage?: string;
  color: string;
  isIncrease?: boolean;
}

export interface PopularDishItem {
  id: number;
  image: string;
  name: string;
  numberOfOrders: number;
}

export interface StaticMenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
}

export interface MenuCategory {
  id: number;
  name: string;
  bgColor: string;
  icon: string;
  items: StaticMenuItem[];
}

export interface StaticOrder {
  id: string;
  customer: string;
  status: string;
  dateTime: string;
  items: number;
  tableNo: number;
  total: number;
}

export interface StaticTable {
  id: number;
  name: string;
  status: string;
  initial: string;
  seats: number;
}

// ── API request payload types ─────────────────────────────────────────────────

export interface AddOrderPayload {
  customerDetails: OrderCustomerDetails;
  orderType?: "dine-in" | "takeaway" | "delivery";
  orderStatus: OrderStatus;
  paymentStatus?: PaymentStatus;
  bills: OrderBills;
  items: CartItem[];
  table: string | undefined;
  paymentMethod: PaymentMethod;
  amountPaid?: number;
  orderDate?: string;
  paymentData?: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
  };
  /** Same key → the server returns the same order instead of saving a second one. */
  idempotencyKey?: string;
}

// ── Kitchen tokens ────────────────────────────────────────────────────────────

export type KitchenTokenStatus = "queued" | "done";

export interface KitchenToken {
  _id: string;
  dayKey: string;
  tokenNo: number;
  orderId: string;
  round: number;
  tableNo: number | null;
  orderType: string;
  items: { name: string; variantSize?: string; quantity: number }[];
  note: string;
  status: KitchenTokenStatus;
  createdBy: string;
  createdAt: string;
  cancelled: boolean;
}

export type RoundLine =
  | { dishId: string; variantSize: string; quantity: number }
  | { name: string; price: number; quantity: number };

export interface SendRoundPayload {
  clientKey: string;
  tableId: string;
  lines: RoundLine[];
  note?: string;
}

export interface SendRoundResult {
  token: KitchenToken | null;
  orderId: string;
  orderTotal: number;
  round: number;
}

export interface AddDishPayload {
  name: string;
  image?: string;
  type: string;
  category: string;
  variants: DishVariant[];
  description?: string;
  descriptionHi?: string;
  isAvailable?: boolean;
  isFrequent?: boolean;
  isOnlineAvailable?: boolean;
}

export interface AddExpensePayload {
  type: string;
  name: string;
  amount: number;
  quantity?: number;
  unit?: string;
  description?: string;
  expenseDate?: string | Date;
  presetId?: string;
  isEarlyRestock?: boolean;
}

// ── Inventory / StockCycle ─────────────────────────────────────────────────────

export interface StockCycle {
  _id: string;
  expenseId: string;
  rawMaterial: string;
  quantityKg: number;
  startDate: string;
  endDate: string | null;
  unitsConsumed: number;
  daysLasted: number | null;
  isEarlyRestock: boolean;
  cycleStatus: "active" | "closed";
  createdAt: string;
}

export type TrackingMode = "order-linked" | "time-linked";

export interface InventoryItem {
  presetId: string;
  rawMaterial: string;
  variantPieceMap: Record<string, number> | null;
  trackingMode: TrackingMode;
  stockUnit: string;
  consumptionUnit: string;
  stockToConsumptionFactor: number;
  aliases: string[];
  activeCycle: StockCycle | null;
  activeUnitsConsumed: number | null;
  closedCyclesCount: number;
  consumptionRate: number | null;
  avgDaysLasted: number | null;
  dailyUnitRate: number;
  prediction: {
    daysRemaining: number | null;
    restockFor7Days: number | null;
    restockFor14Days: number | null;
  };
}

// ── Expense Presets ───────────────────────────────────────────────────────────

export interface PriceHistoryEntry {
  amount: number;
  date: string;
}

export interface ExpensePreset {
  _id: string;
  name: string;
  category: string;
  type: string;
  lastPrice: number;
  priceHistory: PriceHistoryEntry[];
  isStaffLinked: boolean;
  order: number;
  isActive: boolean;
  variantPieceMap: Record<string, number> | null;
  trackingMode: TrackingMode;
  stockUnit: string;
  consumptionUnit: string;
  stockToConsumptionFactor: number;
  aliases: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpensePresetPayload {
  name: string;
  category: string;
  type: string;
  isStaffLinked?: boolean;
}

export interface Expense {
  _id: string;
  type: string;
  name: string;
  amount: number;
  quantity?: number;
  unit?: string;
  description?: string;
  expenseDate: string;
  createdAt: string;
  updatedAt: string;
}

export type ConsumableType = "tea" | "gutka" | "cigarette" | "snack";
export type ConsumerType = "customer" | "staff" | "owner";

export interface AddConsumablePayload {
  type: ConsumableType;
  quantity: number;
  pricePerUnit?: number;
  consumerType: ConsumerType;
  consumerName: string;
  consumerPhone?: string;
  amountPaid?: number;
  itemName?: string;
  orderId?: string | null;
  timestamp?: string;
  staffIds?: string[];
}

// Shape returned by GET /api/consumables
export interface ConsumableEntry {
  _id: string;
  type: ConsumableType;
  quantity: number;
  pricePerUnit: number;
  consumerType: ConsumerType;
  consumerName: string;
  consumerPhone?: string;
  amountPaid?: number;
  itemName?: string;
  orderId?: string | null;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsumableDailySummary {
  totalSold: number;
  totalRevenue: number;
  staffConsumed: number;
  ownerConsumed: number;
  wastedValue: number;
}

// ── Staff ─────────────────────────────────────────────────────────────────────

export type StaffRole = "cook" | "supplier" | "owner" | "manager" | "delivery" | "other";

export interface StaffPayment {
  _id: string;
  amount: number;
  type: "daily" | "monthly" | "advance" | "bonus" | "deduction";
  date: string;
  note: string;
}

export interface StaffMember {
  _id: string;
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
  joinDate: string;
  isActive: boolean;
  payments: StaffPayment[];
}

export interface AddStaffPayload {
  name: string;
  phone: string;
  role: StaffRole;
  monthlySalary: number;
  joinDate?: string;
}

export interface AddPaymentPayload {
  amount: number;
  type: "daily" | "monthly" | "advance" | "bonus" | "deduction";
  note?: string;
  date?: string;
}

// ── Requests module ───────────────────────────────────────────────────────────

export interface DishRequest {
  _id: string;
  customerName: string;
  customerPhone: string;
  dishName: string;
  description: string;
  status: "pending" | "noted" | "added" | "rejected";
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export type PreOrderItem = { name: string; quantity: number };

export interface PreOrder {
  _id: string;
  customerName: string;
  customerPhone: string;
  scheduledFor: string;
  items: PreOrderItem[];
  guestCount: number;
  orderType: "dine-in" | "takeaway" | "delivery";
  deliveryAddress: string;
  specialInstructions: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  adminNote: string;
  estimatedTotal: number;
  estimatedAmount: number;
  depositAmount: number;
  depositPaid: boolean;
  depositTransactionId: string;
  depositPaidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── API response wrapper ──────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}
