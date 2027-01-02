import type { QueryClient } from "@tanstack/react-query";

/** First part of every cache key. Changing one name here changes it everywhere. */
export const QK = {
  accounts: "accounts",
  cashCounts: "cashCounts",
  cashCountTakenBack: "cashCountTakenBack",
  consumables: "consumables",
  creditSettings: "creditSettings",
  customerLedger: "customerLedger",
  customerLedgers: "customerLedgers",
  customerOrders: "customerOrders",
  customerProfile: "customerProfileByPhone",
  customerProfiles: "customerProfiles",
  customerSearch: "customerSearch",
  dailySummary: "dailySummary",
  dailySummaryRange: "dailySummaryRange",
  dashboardChart: "dashboardChart",
  dashboardEarnings: "dashboardEarnings",
  dishCatalog: "dish-catalog",
  dishRequests: "dish-requests",
  dishes: "dishes",
  earnings: "earnings",
  expenses: "expenses",
  expensesSummary: "expensesSummary",
  inventory: "inventory",
  inventoryCycles: "inventory-cycles",
  inventoryLinkedDishes: "inventory-linked-dishes",
  inventoryVariants: "inventory-variants",
  kitchenTokens: "kitchen-tokens",
  onlineConfig: "online-config",
  orderLookup: "orderLookup",
  orders: "orders",
  popularDishes: "popularDishes",
  preOrders: "pre-orders",
  refusals: "refusals",
  settings: "settings",
  staff: "staff",
  tables: "tables",
  topRevenueDishes: "topRevenueDishes",
} as const;

/** Everything on screen that can change when an order or a payment does. */
const ORDER_KEYS = [
  QK.orders, QK.tables, QK.earnings, QK.dashboardEarnings, QK.customerLedger, QK.customerLedgers,
  QK.customerProfiles, QK.customerProfile, QK.customerOrders,
];

/** Call after any change to an order, a payment or a customer's dues. */
export const refreshOrders = (queryClient: QueryClient) => {
  ORDER_KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
};
