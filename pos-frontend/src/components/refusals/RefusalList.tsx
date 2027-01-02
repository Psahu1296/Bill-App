import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PERIODS } from "../expenses/constants";
import { DataTable, StatStrip, Tabs, type Column } from "../ui";
import { getRefusals } from "../../https";
import { QK } from "../../constants/queryKeys";
import { periodDates, type Period } from "../../utils/dates";
import { clockLabel } from "../../utils/order";
import { errorMessage } from "../../utils/orderGuard";
import { mostCommon, peopleLost, reasonLabel } from "../../utils/refusals";
import type { Refusal } from "../../types";

const NONE: Refusal[] = [];

const columns: Column<Refusal>[] = [
  { id: "at", header: "When", width: "minmax(0,1.2fr)", sortBy: (r) => r.createdAt, cell: (r) => clockLabel(r.createdAt) },
  {
    id: "reason", header: "Reason", width: "minmax(0,2fr)", sortBy: (r) => reasonLabel(r.reason),
    cell: (r) => {
      const more = [r.wanted, r.note].filter(Boolean).join(" · ");
      return (
        <>
          <p className="truncate font-semibold text-dhaba-text">{reasonLabel(r.reason)}</p>
          {more && <p className="truncate text-xs text-dhaba-muted" title={more}>{more}</p>}
        </>
      );
    },
  },
  { id: "people", header: "People", width: "72px", align: "right", sortBy: (r) => r.people, cell: (r) => r.people },
  { id: "by", header: "Entered by", desktopOnly: true, sortBy: (r) => r.by, cell: (r) => r.by },
];

const RefusalList: React.FC = () => {
  const [period, setPeriod] = useState<Period>("month");
  const dates = periodDates(period);
  const { data = NONE, isLoading, error } = useQuery({
    queryKey: [QK.refusals, dates.startDate ?? "", dates.endDate ?? ""],
    queryFn: () => getRefusals(dates).then((r) => r.data.data as Refusal[]),
  });

  return (
    <div className="space-y-4">
      <Tabs label="Period" items={PERIODS} value={period} onChange={setPeriod} />
      {error ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{errorMessage(error, "Failed to load refusals.")}</p>
      ) : (
        <>
          <StatStrip stats={[
            { label: "Times", value: data.length },
            { label: "People lost", value: peopleLost(data), tone: data.length > 0 ? "bad" : "default" },
            { label: "Main reason", value: mostCommon(data.map((r) => reasonLabel(r.reason))) ?? "–" },
            { label: "Most wanted", value: mostCommon(data.map((r) => r.wanted)) ?? "–" },
          ]} />
          <DataTable label="Refused customers" rows={data} columns={columns} rowKey={(r) => r._id} loading={isLoading} empty="Nobody was refused in this period" />
        </>
      )}
    </div>
  );
};

export default RefusalList;
