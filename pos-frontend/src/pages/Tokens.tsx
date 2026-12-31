import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaArrowLeft } from "react-icons/fa";
import { getKitchenTokens, setKitchenTokenStatus } from "../https";
import { tokenItemLabel, tokenPlace } from "../components/kitchen/TokenSlip";
import { printToken } from "../utils/printToken";
import type { KitchenToken, KitchenTokenStatus } from "../types";
import { QK } from "../constants/queryKeys";

const REFRESH_MS = 20_000;
const TICK_MS = 30_000;
const LATE_MINUTES = 20;

const byOldest = (a: KitchenToken, b: KitchenToken) =>
  a.createdAt.localeCompare(b.createdAt) || a.tokenNo - b.tokenNo;

const Tokens: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(Date.now);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => { document.title = "Dhaba POS | Today's Tokens"; }, []);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [QK.kitchenTokens],
    queryFn: getKitchenTokens,
    staleTime: 0,
    refetchInterval: REFRESH_MS,
  });
  const tokens: KitchenToken[] = data?.data?.data ?? [];
  const waiting = tokens.filter((t) => t.status === "queued").sort(byOldest);
  const done = tokens.filter((t) => t.status === "done" && !t.cancelled).sort(byOldest).reverse();

  const { mutate: setStatus, isPending } = useMutation({
    mutationFn: setKitchenTokenStatus,
    networkMode: "always",
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QK.kitchenTokens] }),
    onError: (_error, { status }: { id: string; status: KitchenTokenStatus }) => {
      enqueueSnackbar(status === "done" ? "Could not mark the token done. Try again." : "Could not undo. Try again.", { variant: "error" });
    },
  });

  return (
    <div className="h-[calc(100dvh-var(--topbar-h))] flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-center gap-3 px-4 py-2 border-b border-dhaba-border/20">
        <button type="button" onClick={() => navigate(-1)} aria-label="Back" className="p-2 rounded-xl text-dhaba-muted hover:text-dhaba-text hover:bg-dhaba-surface/60">
          <FaArrowLeft />
        </button>
        <h1 className="font-display text-base font-bold text-dhaba-text">Today's Tokens</h1>
      </div>

      <main className="flex-1 overflow-y-auto p-4 space-y-4">
        {isError && (
          <div role="alert" className="rounded-xl border border-dhaba-danger/40 bg-dhaba-danger/10 p-3 text-sm font-bold text-dhaba-danger">
            Could not load tokens{data ? ", this list may be old" : ""}.{" "}
            <button type="button" onClick={() => refetch()} className="underline">Retry</button>
          </div>
        )}

        {isLoading && <p className="text-sm text-dhaba-muted">Loading tokens…</p>}
        {data && waiting.length === 0 && <p className="py-8 text-center text-sm text-dhaba-muted">Nothing waiting.</p>}

        <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          {waiting.map((token) => {
            const minutes = Math.max(0, Math.floor((now - new Date(token.createdAt).getTime()) / 60_000));
            return (
              <article key={token._id} className="rounded-2xl bg-dhaba-card border border-dhaba-border/40 p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-5xl font-extrabold text-dhaba-accent">{token.tokenNo}</p>
                  <div className="text-right">
                    <p className="text-lg font-bold text-dhaba-text">{tokenPlace(token)}</p>
                    <p className={`text-sm font-semibold ${minutes >= LATE_MINUTES ? "text-dhaba-danger" : "text-dhaba-muted"}`}>
                      {minutes} min
                    </p>
                  </div>
                </div>
                {token.cancelled && <p className="text-sm font-bold text-dhaba-danger">Order cancelled, don't cook</p>}
                <ul className={`flex-1 space-y-1 text-base font-semibold text-dhaba-text ${token.cancelled ? "line-through opacity-60" : ""}`}>
                  {token.items.map((item, i) => <li key={i}>{tokenItemLabel(item)}</li>)}
                </ul>
                {token.note && <p className="rounded-lg border border-dhaba-border/60 px-2 py-1 text-sm text-dhaba-text">{token.note}</p>}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setStatus({ id: token._id, status: "done" })}
                    className="flex-1 rounded-xl bg-gradient-warm py-2.5 text-sm font-bold text-dhaba-bg disabled:opacity-40"
                  >
                    Done
                  </button>
                  {!token.cancelled && (
                    <button type="button" onClick={() => printToken(token)} className="rounded-xl bg-dhaba-surface px-3 text-xs font-bold text-dhaba-text">
                      Print
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {done.length > 0 && (
          <section className="space-y-2">
            <button type="button" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)} className="text-sm font-bold text-dhaba-muted hover:text-dhaba-text">
              {showDone ? "▾" : "▸"} Done today ({done.length})
            </button>
            {showDone && done.map((token) => (
              <div key={token._id} className="flex items-center gap-3 rounded-xl bg-dhaba-card border border-dhaba-border/40 px-3 py-2 text-sm text-dhaba-text">
                <span className="text-lg font-extrabold">{token.tokenNo}</span>
                <span className="font-bold">{tokenPlace(token)}</span>
                <span className="flex-1 min-w-0 truncate text-dhaba-muted">{token.items.map(tokenItemLabel).join(", ")}</span>
                <button type="button" onClick={() => printToken(token)} className="text-xs font-bold text-dhaba-muted hover:text-dhaba-text">
                  Print
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setStatus({ id: token._id, status: "queued" })}
                  className="text-xs font-bold text-dhaba-accent disabled:opacity-40"
                >
                  Undo
                </button>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default Tokens;
