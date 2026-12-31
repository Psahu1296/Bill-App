import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { enqueueSnackbar } from "notistack";
import { sendRound } from "../https";
import { isAutoPrintOn, printToken } from "../utils/printToken";
import { clearDraft, loadDraft, saveDraft } from "../utils/roundDraft";
import { useRoundCart } from "./useRoundCart";
import type { SendRoundResult } from "../types";
import { QK } from "../constants/queryKeys";

export function useSendRound(initialTableId = "") {
  const [draft] = useState(loadDraft);
  const cart = useRoundCart(draft?.lines);
  const queryClient = useQueryClient();
  // An unsure order stays on its own table: it may already be saved there.
  const [tableId, setTableId] = useState(() =>
    initialTableId && !draft?.unsure ? initialTableId : draft?.tableId ?? "");
  const [note, setNote] = useState(draft?.note ?? "");
  const [unsure, setUnsure] = useState(draft?.unsure ?? false);
  const [result, setResult] = useState<SendRoundResult | null>(null);
  // Names this round to the server: the same key again is never cooked twice.
  const clientKey = useRef<string>(draft?.clientKey ?? crypto.randomUUID());
  // isPending updates a render late; this stops a double Ctrl+Enter.
  const inFlight = useRef(false);

  const currentDraft = (isUnsure: boolean) =>
    ({ clientKey: clientKey.current, lines: cart.lines, tableId, note, unsure: isUnsure });

  useEffect(() => {
    // While sending, the draft already says "unsure"; do not overwrite that.
    if (inFlight.current) return;
    if (cart.lines.length === 0 && !unsure) clearDraft();
    else saveDraft(currentDraft(unsure));
  }, [cart.lines, tableId, note, unsure]);

  const reset = () => {
    clientKey.current = crypto.randomUUID();
    cart.clear();
    setNote("");
    setTableId("");
    setUnsure(false);
  };

  const { mutate, isPending } = useMutation({
    mutationFn: sendRound,
    // Offline must fail at once (and lock the order), not wait silently for the network.
    networkMode: "always",
    onSuccess: (response) => {
      const data = response.data.data as SendRoundResult;
      clearDraft();
      reset();
      setResult(data);
      queryClient.invalidateQueries({ queryKey: [QK.orders] });
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
      queryClient.invalidateQueries({ queryKey: [QK.kitchenTokens] });
      if (data.token && isAutoPrintOn()) printToken(data.token);
    },
    onError: (error) => {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      const message = isAxiosError(error) ? error.response?.data?.message : undefined;
      if (status && status >= 400 && status < 500) {
        // A rejected retry says nothing about the first try, so stay locked on the same key.
        if (unsure) {
          enqueueSnackbar(message ?? "The order was not accepted.", { variant: "error" });
          return;
        }
        // First try rejected, so nothing was saved.
        clientKey.current = crypto.randomUUID();
        saveDraft(currentDraft(false));
        enqueueSnackbar(message ?? "The order was not accepted.", { variant: "error" });
        return;
      }
      setUnsure(true);
    },
    onSettled: () => { inFlight.current = false; },
  });

  const blockReason = !tableId ? "Pick a table first" : cart.lines.length === 0 ? "Add a dish first" : null;

  const send = () => {
    if (inFlight.current || blockReason) return;
    inFlight.current = true;
    // A reload while sending must come back locked, on the same key.
    saveDraft(currentDraft(true));
    mutate({ clientKey: clientKey.current, tableId, lines: cart.toPayloadLines(), note: note.trim() });
  };

  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); // a focused button must not also be clicked
      if (!e.repeat) sendRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closeResult = useCallback(() => setResult(null), []);

  return {
    cart, tableId, setTableId, note, setNote, blockReason, send,
    sending: isPending,
    unsure,
    // Editing while the outcome is unknown would be silently lost under the same key.
    locked: isPending || unsure,
    discard: reset,
    result, closeResult,
  };
}
