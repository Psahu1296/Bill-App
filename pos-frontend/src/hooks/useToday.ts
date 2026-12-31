import { useEffect, useState } from "react";
import { getTodayISO } from "../utils";

const CHECK_MS = 30_000;

/** Today as YYYY-MM-DD. Changes by itself at midnight: the counter app stays open overnight. */
export function useToday(): string {
  const [today, setToday] = useState(getTodayISO);
  useEffect(() => {
    const id = setInterval(() => setToday(getTodayISO()), CHECK_MS);
    return () => clearInterval(id);
  }, []);
  return today;
}
