import { useQuery } from "@tanstack/react-query";
import { getCreditSettings } from "../https";
import { QK } from "../constants/queryKeys";

/** The most any customer may owe unless they have a limit of their own; null while there is none. */
export function useDefaultLimit(): number | null {
  const { data } = useQuery({
    queryKey: [QK.creditSettings],
    queryFn: () => getCreditSettings().then((r) => r.data.data.defaultLimit as number | null),
  });
  return data ?? null;
}
