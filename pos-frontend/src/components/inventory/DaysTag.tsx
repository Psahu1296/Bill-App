import React from "react";
import { LOW_DAYS } from "./stock";

/** How long the stock lasts, redder as it runs out. */
const DaysTag: React.FC<{ days: number | null }> = ({ days }) => {
  if (days === null) return <span className="text-dhaba-muted">–</span>;
  const color = days <= 1 ? "text-dhaba-danger-text" : days <= LOW_DAYS ? "text-dhaba-orange" : "text-dhaba-success";
  return <span className={`font-bold ${color}`}>{days.toFixed(1)} days</span>;
};

export default DaysTag;
