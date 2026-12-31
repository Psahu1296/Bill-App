import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import DeliveryAreas from "./DeliveryAreas";
import { Button, inputClass, Switch, useConfirm } from "../ui";
import { getOnlineConfigFlags, updateOnlineConfigFlags } from "../../https";
import { QK } from "../../constants/queryKeys";
import { errorMessage } from "../../utils/orderGuard";
import type { OnlineConfigFlags } from "../../types";

const FLAGS = [
  {
    field: "isOnline",
    label: "Online orders",
    on: "Accepting orders",
    off: "Customers see the offline screen",
    turnOn: { title: "Turn on online orders?", message: "Customers will be able to browse the menu and place orders online.", confirmLabel: "Turn on" },
    turnOff: { title: "Turn off online orders?", message: "Customers will see an offline page and won't be able to place new orders.", confirmLabel: "Turn off" },
  },
  {
    field: "deliveryEnabled",
    label: "Delivery",
    on: "Delivery available",
    off: "Dine-in and takeaway only",
    turnOn: { title: "Enable delivery?", message: "Customers will see Delivery as an order type option.", confirmLabel: "Enable delivery" },
    turnOff: { title: "Disable delivery?", message: "Delivery will be hidden. Only Dine-in and Takeaway will be available.", confirmLabel: "Disable delivery" },
  },
] as const;

const OnlineSection: React.FC = () => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [timeStart, setTimeStart] = useState("");
  const [timeEnd, setTimeEnd] = useState("");

  const { data: flags, isLoading } = useQuery<OnlineConfigFlags>({
    queryKey: [QK.onlineConfig, "flags"],
    queryFn: () => getOnlineConfigFlags().then((r) => r.data.data),
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (flags) {
      setTimeStart(flags.availableTimeStart);
      setTimeEnd(flags.availableTimeEnd);
    }
  }, [flags]);

  const save = useMutation({
    mutationFn: (data: Partial<OnlineConfigFlags>) => updateOnlineConfigFlags(data).then((r) => r.data.data),
    onSuccess: (data) => queryClient.setQueryData([QK.onlineConfig, "flags"], data),
    onError: (err) => enqueueSnackbar(errorMessage(err, "Failed to save."), { variant: "error" }),
  });

  const askToggle = async ({ field, turnOn, turnOff }: (typeof FLAGS)[number]) => {
    const next = !(flags?.[field] ?? true);
    if (await confirm({ ...(next ? turnOn : turnOff), danger: !next })) save.mutate({ [field]: next });
  };

  const hoursChanged = flags ? timeStart !== flags.availableTimeStart || timeEnd !== flags.availableTimeEnd : false;
  const timeClass = `${inputClass} !w-auto`;

  return (
    <div className="max-w-3xl space-y-6">
      <section className="surface divide-y divide-dhaba-border/40 rounded-xl px-4">
        {FLAGS.map((flag) => (
          <div key={flag.field} className="flex items-center gap-3 py-3">
            <div className="mr-auto">
              <p className="text-sm font-bold text-dhaba-text">{flag.label}</p>
              <p className={`text-xs font-semibold ${flags?.[flag.field] ? "text-dhaba-success" : "text-dhaba-muted"}`}>
                {isLoading ? "Loading…" : flags?.[flag.field] ? flag.on : flag.off}
              </p>
            </div>
            <fieldset disabled={isLoading || save.isPending}>
              <Switch label={flag.label} checked={Boolean(flags?.[flag.field])} onChange={() => askToggle(flag)} />
            </fieldset>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 py-3 text-sm text-dhaba-muted">
          <p className="mr-auto font-bold text-dhaba-text">Available hours</p>
          <input type="time" aria-label="Available from" value={timeStart} onChange={(e) => setTimeStart(e.target.value)} className={timeClass} />
          to
          <input type="time" aria-label="Available until" value={timeEnd} onChange={(e) => setTimeEnd(e.target.value)} className={timeClass} />
          {hoursChanged && (
            <Button variant="primary" size="sm" loading={save.isPending} onClick={() => save.mutate({ availableTimeStart: timeStart, availableTimeEnd: timeEnd })}>
              Save hours
            </Button>
          )}
        </div>
      </section>
      <DeliveryAreas />
    </div>
  );
};

export default OnlineSection;
