import type { CartLine } from "../hooks/useRoundCart";

/** A Quick Order not yet confirmed by the server, kept across reload and Back. */
export interface RoundDraft {
  clientKey: string;
  lines: CartLine[];
  tableId: string;
  note: string;
  unsure: boolean;
}

const STORAGE_KEY = "pos:roundDraft";

export function loadDraft(): RoundDraft | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as RoundDraft | null;
  } catch {
    return null;
  }
}

export const saveDraft = (draft: RoundDraft) => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));

export const clearDraft = () => sessionStorage.removeItem(STORAGE_KEY);
