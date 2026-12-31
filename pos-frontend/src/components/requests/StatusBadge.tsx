import React from "react";

const StatusBadge: React.FC<{ config: { badge: string; label: string } }> = ({ config }) => (
  <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${config.badge}`}>{config.label}</span>
);

export default StatusBadge;
