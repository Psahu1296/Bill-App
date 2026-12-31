import React from "react";
import { FaMicrophone } from "react-icons/fa";
import type { RecorderPhase } from "./useVoiceRecorder";
import { MAX_DURATION_S, SILENCE_LAST_MS, SILENCE_STOP_MS, SILENCE_WARN_MS, WARN_AT_S } from "./voiceLimits";

interface VoiceRecorderPanelProps {
  phase: RecorderPhase;
  seconds: number;
  silenceMs: number;
  isSpeaking: boolean;
  error: string | null;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const VoiceRecorderPanel: React.FC<VoiceRecorderPanelProps> = ({ phase, seconds, silenceMs, isSpeaking, error }) => {
  const recording = phase === "recording";
  const wrappingUp = seconds >= WARN_AT_S;
  const quiet = silenceMs >= SILENCE_WARN_MS;
  const lastSeconds = silenceMs >= SILENCE_STOP_MS - SILENCE_LAST_MS;
  const ring = !recording ? "bg-dhaba-accent/10 text-dhaba-accent" : isSpeaking ? "bg-dhaba-success/20 text-dhaba-success" : "bg-dhaba-danger/20 text-dhaba-danger-text";

  const status = () => {
    if (phase === "idle") return "Tap Start and speak";
    if (phase === "loading") return "Processing audio…";
    if (wrappingUp) return "Wrapping up soon…";
    return quiet ? "Still listening…" : "Listening…";
  };

  const hint = () => {
    if (wrappingUp) return `Auto-stops at ${MAX_DURATION_S}s — finish speaking`;
    if (lastSeconds) return `Stopping in ${Math.ceil((SILENCE_STOP_MS - silenceMs) / 1000)}s — no speech detected`;
    return quiet ? "No speech detected — say your items or tap Stop" : "Speak all items, then tap Stop";
  };

  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <div className={`flex h-24 w-24 items-center justify-center rounded-full ${ring} ${recording ? "animate-pulse" : ""}`}>
        {phase === "loading"
          ? <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-dhaba-accent border-t-transparent" />
          : <FaMicrophone className="text-3xl" />}
      </div>
      {recording && (
        <p className={`font-display text-2xl font-bold tabular-nums ${wrappingUp ? "text-dhaba-warning" : "text-dhaba-text"}`}>
          {fmt(seconds)}
          {wrappingUp && <span className="ml-2 text-sm font-normal">/ {fmt(MAX_DURATION_S)}</span>}
        </p>
      )}
      <p className="text-sm font-semibold text-dhaba-text">{status()}</p>
      {phase === "idle" && (
        <p className="max-w-xs text-sm text-dhaba-muted">
          Say dishes, sizes and quantities, e.g. <span className="text-dhaba-accent">"2 dal fry full, 3 roti"</span>
        </p>
      )}
      {recording && (
        <p className={`text-xs ${wrappingUp || quiet ? "text-dhaba-warning" : "text-dhaba-muted"}`}>{hint()}</p>
      )}
      {recording && quiet && silenceMs < SILENCE_STOP_MS && !wrappingUp && (
        <div className="h-1 w-32 overflow-hidden rounded-full bg-dhaba-border">
          <div
            className={`h-full rounded-full ${lastSeconds ? "bg-dhaba-danger" : "bg-dhaba-warning"}`}
            style={{ width: `${Math.min((silenceMs / SILENCE_STOP_MS) * 100, 100)}%` }}
          />
        </div>
      )}
      {error && <p role="alert" className="max-w-xs text-sm text-dhaba-danger-text">{error}</p>}
    </div>
  );
};

export default VoiceRecorderPanel;
