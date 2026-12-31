import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { FaArrowLeft } from "react-icons/fa";

interface PageProps {
  title: string;
  /** Shows a back arrow before the title. */
  onBack?: () => void;
  /** A line under the title, for what the title does not say. */
  subtitle?: React.ReactNode;
  /** Buttons at the right of the title. */
  actions?: React.ReactNode;
  /** Filters or numbers directly under the title. */
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}

/** The frame of every screen: one title row, then the content. Also sets the browser tab's title. */
export function Page({ title, onBack, subtitle, actions, toolbar, children }: PageProps) {
  useEffect(() => { document.title = `Dhaba POS | ${title}`; }, [title]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="mx-auto w-full max-w-[1500px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="mr-auto flex min-w-0 items-center gap-2">
          {onBack && <button type="button" onClick={onBack} aria-label="Back" className="icon-btn"><FaArrowLeft /></button>}
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-extrabold tracking-tight text-dhaba-text">{title}</h1>
            {subtitle && <div className="flex flex-wrap items-center gap-2 text-sm text-dhaba-muted">{subtitle}</div>}
          </div>
        </div>
        {actions}
      </div>
      {toolbar}
      {children}
    </motion.div>
  );
}

export interface Stat {
  label: string;
  value: React.ReactNode;
  tone?: "default" | "good" | "bad" | "accent";
  hint?: React.ReactNode;
}

const TONES = { default: "text-dhaba-text", good: "text-dhaba-success", bad: "text-dhaba-danger-text", accent: "text-dhaba-accent" } as const;

/** Key numbers on one line, in place of a row of tall cards. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <dl className="surface flex flex-wrap divide-x divide-dhaba-border/50 overflow-hidden rounded-xl">
      {stats.map(({ label, value, tone = "default", hint }) => (
        <div key={label} className="min-w-[130px] flex-1 px-4 py-2.5">
          <dt className="text-xs font-semibold text-dhaba-muted">{label}</dt>
          <dd className={`font-display text-xl font-extrabold tabular-nums leading-tight ${TONES[tone]}`}>
            {value}{hint && <span className="ml-2 font-body text-xs font-semibold text-dhaba-muted">{hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** What a list shows when it has nothing in it, with the next thing to do. */
export function EmptyState({ icon, title, action }: { icon?: React.ReactNode; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      {icon && <div className="text-3xl text-dhaba-accent/60">{icon}</div>}
      <p className="text-sm font-semibold text-dhaba-muted">{title}</p>
      {action}
    </div>
  );
}
