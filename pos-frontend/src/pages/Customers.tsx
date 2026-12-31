import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import PaymentDialog from "../components/customers/PaymentDialog";
import { customerColumns } from "../components/customers/customerColumns";
import { DataTable, inputClass, Page, StatStrip, Tabs } from "../components/ui";
import { useDebounced } from "../hooks/useDebounced";
import { searchCustomerProfiles } from "../https";
import { QK } from "../constants/queryKeys";
import { rupees } from "../utils/money";
import type { CustomerProfile } from "../types";

const DEBOUNCE_MS = 250;
const ALL_DIGITS = /^\d+$/;

const FILTERS = [
  { id: "all", label: "All", match: () => true },
  { id: "due", label: "Due", match: (c: CustomerProfile) => c.balanceDue > 0 },
  { id: "ledger", label: "Ledger", match: (c: CustomerProfile) => Boolean(c.isLedgerOnly) },
] as const;

const Customers: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [settling, setSettling] = useState<CustomerProfile | null>(null);
  const term = useDebounced(search.trim(), DEBOUNCE_MS);

  const { data, isLoading } = useQuery({
    queryKey: [QK.customerProfiles, term],
    queryFn: () => searchCustomerProfiles(ALL_DIGITS.test(term) ? { phone: term } : { name: term }),
    placeholderData: (prev) => prev,
    // Ledgers are created server-side by many flows (orders, past orders, payments)
    // that don't invalidate this key — always refetch on mount so totals stay current.
    staleTime: 0,
    refetchOnMount: "always",
  });

  const customers: CustomerProfile[] = data?.data?.data ?? [];
  const match = FILTERS.find((f) => f.id === filter)!.match;
  const rows = customers.filter(match).sort((a, b) => b.balanceDue - a.balanceDue);

  // Server computes totals over all ledgers; the list itself is capped. A phone lookup sends none.
  const summary: { totalOutstanding: number; withDues: number } | undefined = data?.data?.summary;

  return (
    <Page
      title="Customers"
      toolbar={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              aria-label="Search by name or phone"
              placeholder="Name or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClass} sm:!w-72`}
            />
            <Tabs label="Customer filter" items={FILTERS} value={filter} onChange={setFilter} />
          </div>
          {summary && (
            <StatStrip stats={[
              { label: "To collect", value: rupees(summary.totalOutstanding), tone: summary.totalOutstanding > 0 ? "bad" : "default" },
              { label: "Customers with due", value: summary.withDues },
            ]} />
          )}
        </div>
      }
    >
      <DataTable
        label="Customers"
        rows={rows}
        columns={customerColumns(setSettling)}
        rowKey={(c) => c.phone}
        onRowClick={(c) => navigate(`/customers/${c.phone}`)}
        loading={isLoading}
        empty="No customers found"
      />
      {settling && (
        <PaymentDialog phone={settling.phone} name={settling.name} due={settling.balanceDue} onClose={() => setSettling(null)} />
      )}
    </Page>
  );
};

export default Customers;
