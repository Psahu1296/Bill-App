import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import TokenCard from "../components/kitchen/TokenCard";
import { Button, EmptyState, Page, Tabs } from "../components/ui";
import { getKitchenTokens, setKitchenTokenStatus } from "../https";
import { useNow } from "../hooks/useNow";
import type { KitchenToken, KitchenTokenStatus } from "../types";
import { QK } from "../constants/queryKeys";

const REFRESH_MS = 20_000;
const TICK_MS = 30_000;

const byOldest = (a: KitchenToken, b: KitchenToken) =>
  a.createdAt.localeCompare(b.createdAt) || a.tokenNo - b.tokenNo;

interface Move {
  id: string;
  tokenNo: number;
  status: KitchenTokenStatus;
}

const Tokens: React.FC = () => {
  const queryClient = useQueryClient();
  const now = useNow(TICK_MS);
  const [tab, setTab] = useState<"waiting" | "done">("waiting");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [QK.kitchenTokens],
    queryFn: getKitchenTokens,
    staleTime: 0,
    refetchInterval: REFRESH_MS,
  });
  const tokens: KitchenToken[] = data?.data?.data ?? [];
  const waiting = tokens.filter((t) => t.status === "queued").sort(byOldest);
  const done = tokens.filter((t) => t.status === "done" && !t.cancelled).sort(byOldest).reverse();
  const shown = tab === "waiting" ? waiting : done;

  const { mutate: move, isPending } = useMutation({
    mutationFn: ({ id, status }: Move) => setKitchenTokenStatus({ id, status }),
    networkMode: "always",
    onSuccess: (_, { id, tokenNo, status }) => {
      queryClient.invalidateQueries({ queryKey: [QK.kitchenTokens] });
      if (status !== "done") return;
      enqueueSnackbar(`Token ${tokenNo} done`, {
        action: (key) => (
          <Button
            size="sm"
            onClick={() => { closeSnackbar(key); move({ id, tokenNo, status: "queued" }); }}
          >
            Undo
          </Button>
        ),
      });
    },
    onError: (_error, { status }) => {
      enqueueSnackbar(status === "done" ? "Could not mark the token done. Try again." : "Could not undo. Try again.", { variant: "error" });
    },
  });

  return (
    <Page
      title="Tokens"
      toolbar={
        <Tabs
          label="Token status"
          value={tab}
          onChange={setTab}
          items={[
            { id: "waiting", label: "Waiting", count: waiting.length },
            { id: "done", label: "Done", count: done.length },
          ]}
        />
      }
    >
      {isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-dhaba-danger/40 bg-dhaba-danger/10 p-3 text-sm font-bold text-dhaba-danger-text">
          Could not load tokens{data ? ", this list may be old" : ""}.
          <Button size="sm" onClick={() => refetch()}>Retry</Button>
        </div>
      )}

      {isLoading && <p className="text-sm text-dhaba-muted">Loading tokens…</p>}
      {data && shown.length === 0 && <EmptyState title={tab === "waiting" ? "Nothing waiting" : "Nothing done yet"} />}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
        {shown.map((token) => (
          <TokenCard
            key={token._id}
            token={token}
            now={now}
            busy={isPending}
            onMove={() => move({ id: token._id, tokenNo: token.tokenNo, status: token.status === "queued" ? "done" : "queued" })}
          />
        ))}
      </div>
    </Page>
  );
};

export default Tokens;
