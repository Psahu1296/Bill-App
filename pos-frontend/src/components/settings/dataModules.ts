export const DATA_MODULES = [
  { id: "orders", label: "Orders", description: "All order records with items and billing" },
  { id: "staff", label: "Staff", description: "Staff profiles and payment history" },
  { id: "consumables", label: "Consumables", description: "Tea, gutka, cigarette entries" },
  { id: "tables", label: "Tables", description: "Table setup and status" },
  { id: "dishes", label: "Dishes / Menu", description: "Menu items, variants and categories" },
  { id: "ledger", label: "Customer ledger", description: "Customer balances and transactions" },
] as const;

export const ALL_MODULE_IDS: string[] = DATA_MODULES.map((m) => m.id);

export interface DataSelection {
  modules: string[];
  startDate: string;
  endDate: string;
}

export const NO_MODULES_MESSAGE = "Please select at least one data module.";
