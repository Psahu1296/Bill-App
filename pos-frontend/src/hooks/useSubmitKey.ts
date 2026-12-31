import { useCallback, useRef } from "react";

/** Same content → same key, so a resend is saved once. Changed content → new key. */
export function useSubmitKey() {
  const last = useRef<{ content: string; key: string } | null>(null);
  return useCallback((payload: unknown): string => {
    const content = JSON.stringify(payload);
    if (last.current?.content !== content) last.current = { content, key: crypto.randomUUID() };
    return last.current.key;
  }, []);
}
