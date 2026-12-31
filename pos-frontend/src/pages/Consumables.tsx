import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaPlus } from "react-icons/fa";
import { FiRefreshCw } from "react-icons/fi";
import AddEntryDialog from "../components/consumables/AddEntryDialog";
import { entryColumns, entryItem } from "../components/consumables/entryColumns";
import { PERIODS } from "../components/expenses/constants";
import { Button, DataTable, Page, StatStrip, Tabs, useConfirm, type Stat } from "../components/ui";
import { PAGE_TYPES } from "../constants/consumables";
import { QK, refreshOrders } from "../constants/queryKeys";
import { useToday } from "../hooks/useToday";
import { deleteConsumable, getAllConsumables } from "../https";
import { periodDates, type Period } from "../utils/dates";
import { rupees } from "../utils/money";
import { errorMessage } from "../utils/orderGuard";
import type { ConsumableEntry, ConsumableType, ConsumerType } from "../types";

const NO_ENTRIES: ConsumableEntry[] = [];

const summaryOf = (entries: ConsumableEntry[]): Stat[] => {
  const by = (consumer: ConsumerType) => entries.filter((e) => e.consumerType === consumer);
  const count = (list: ConsumableEntry[]) => list.reduce((s, e) => s + e.quantity, 0);
  const value = (list: ConsumableEntry[]) => list.reduce((s, e) => s + e.quantity * e.pricePerUnit, 0);
  const sold = by("customer"), staff = by("staff"), owner = by("owner");
  return [
    { label: "Sold", value: count(sold), tone: "good" },
    { label: "Revenue", value: rupees(value(sold)), tone: "good" },
    { label: "Staff had", value: count(staff) },
    { label: "Owner had", value: count(owner) },
    { label: "Wasted value", value: rupees(value([...staff, ...owner])), tone: "bad" },
  ];
};

const Consumables: React.FC = () => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [type, setType] = useState<ConsumableType>("tea");
  const [period, setPeriod] = useState<Period>("today");
  const [adding, setAdding] = useState(false);

  useToday(); // re-renders at midnight, so the dates below move with the day
  const dates = periodDates(period);
  const query = useQuery({
    queryKey: [QK.consumables, "list", dates.startDate ?? "", dates.endDate ?? ""],
    queryFn: () => getAllConsumables(dates).then((r) => (r.data?.data ?? []) as ConsumableEntry[]),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const rows = (query.data ?? NO_ENTRIES).filter((e) => e.type === type);

  const remove = useMutation({
    mutationFn: (id: string) => deleteConsumable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.consumables] });
      refreshOrders(queryClient); // tea is part of the day's earnings
    },
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to delete entry."), { variant: "error" }),
  });

  const askDelete = async (entry: ConsumableEntry) => {
    const total = entry.quantity * entry.pricePerUnit;
    const owes = entry.consumerType === "customer" && entry.consumerPhone && (entry.amountPaid ?? total) < total;
    const yes = await confirm({
      title: "Delete entry?",
      message: `${entry.quantity} × ${entryItem(entry)} for ${entry.consumerName}, ${rupees(total)}.${owes ? " What was added to their dues stays there." : ""}`,
      confirmLabel: "Delete entry",
      danger: true,
    });
    if (yes) remove.mutate(entry._id);
  };

  return (
    <Page
      title="Tea & Gutka"
      actions={
        <>
          <button type="button" aria-label="Refresh" onClick={() => query.refetch()} className="icon-btn">
            <FiRefreshCw className={query.isFetching ? "animate-spin" : ""} />
          </button>
          <Button variant="primary" icon={<FaPlus />} onClick={() => setAdding(true)}>Add entry</Button>
        </>
      }
      toolbar={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs label="Period" items={PERIODS} value={period} onChange={setPeriod} />
            <Tabs label="Item" items={PAGE_TYPES} value={type} onChange={setType} />
          </div>
          <StatStrip stats={summaryOf(rows)} />
        </div>
      }
    >
      {query.error ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger">{errorMessage(query.error, "Failed to load consumables.")}</p>
      ) : (
        <DataTable
          label="Entries"
          rows={rows}
          columns={entryColumns(period !== "today", askDelete)}
          rowKey={(e) => e._id}
          loading={query.isLoading}
          empty="No entries yet"
        />
      )}
      {adding && <AddEntryDialog onClose={() => setAdding(false)} />}
    </Page>
  );
};

export default Consumables;
