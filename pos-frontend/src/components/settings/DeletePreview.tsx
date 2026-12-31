import React from "react";

export interface Preview {
  counts: Record<string, number>;
  cascaded: Record<string, number>;
  total: number;
}

const Rows: React.FC<{ counts: Record<string, number> }> = ({ counts }) => (
  <dl>
    {Object.entries(counts).map(([label, count]) => (
      <div key={label} className="flex justify-between">
        <dt className="capitalize">{label}</dt>
        <dd className={`font-bold tabular-nums ${count > 0 ? "text-dhaba-danger-text" : ""}`}>{count} record{count !== 1 ? "s" : ""}</dd>
      </div>
    ))}
  </dl>
);

const DeletePreview: React.FC<{ preview: Preview }> = ({ preview }) => (
  <div className="space-y-3">
    <Rows counts={preview.counts} />
    {Object.keys(preview.cascaded).length > 0 && (
      <div>
        <p className="font-bold text-dhaba-warning">Also deleted (cascade)</p>
        <Rows counts={preview.cascaded} />
      </div>
    )}
    <p className="text-dhaba-danger-text">This action is irreversible. All selected data within the date range will be permanently deleted.</p>
  </div>
);

export default DeletePreview;
