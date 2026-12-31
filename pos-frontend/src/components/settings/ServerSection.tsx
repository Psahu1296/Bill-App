import React, { useCallback, useEffect, useState } from "react";
import { FaRedo } from "react-icons/fa";
import { Button, StatStrip } from "../ui";

const REFRESH_MS = 10_000;

interface Snapshot {
  health: "checking" | "online" | "offline";
  healthMs: number | null;
  fetchedAt: Date | null;
}

async function checkHealth(): Promise<{ ok: boolean; ms: number }> {
  const t = Date.now();
  try {
    const res = await fetch("/health", { cache: "no-store" });
    const json = await res.json().catch(() => null);
    return { ok: json?.app === "dhaba-pos", ms: Date.now() - t };
  } catch {
    return { ok: false, ms: Date.now() - t };
  }
}

const ServerSection: React.FC = () => {
  const [snap, setSnap] = useState<Snapshot>({ health: "checking", healthMs: null, fetchedAt: null });
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const result = await checkHealth();
    setSnap({ health: result.ok ? "online" : "offline", healthMs: result.ms, fetchedAt: new Date() });
    setRefreshing(false);
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const checking = snap.health === "checking";
  const online = snap.health === "online";

  return (
    <div className="max-w-3xl space-y-3">
      <div className="flex items-center gap-3 text-sm text-dhaba-muted">
        <p className="mr-auto">
          {snap.fetchedAt
            ? `Checked at ${snap.fetchedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}, every ${REFRESH_MS / 1000} s`
            : "Checking…"}
        </p>
        <Button size="sm" icon={<FaRedo />} loading={refreshing} onClick={refresh}>Refresh</Button>
      </div>
      <StatStrip stats={[
        { label: "Backend", value: checking ? "Checking…" : online ? "Online" : "Offline", tone: checking ? "default" : online ? "good" : "bad" },
        { label: "Response time", value: snap.healthMs === null ? "–" : `${snap.healthMs} ms` },
        { label: "Health endpoint", value: "/health" },
      ]} />
      {snap.health === "offline" && (
        <p role="alert" className="text-sm text-red-400">
          The backend Railway server is not responding. Please check your Railway deployment dashboard or internet connection.
        </p>
      )}
    </div>
  );
};

export default ServerSection;
