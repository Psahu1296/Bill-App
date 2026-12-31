import React, { useId } from "react";

export const inputClass =
  "field-box h-11 w-full rounded-xl px-3.5 text-sm text-dhaba-text placeholder:text-dhaba-muted/60 focus:outline-none";

interface FieldProps {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactElement<{ id?: string; "aria-invalid"?: boolean }>;
}

/** A label tied to its input, with room for a hint or an error. */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-dhaba-muted">{label}</label>
      {React.cloneElement(children, { id, "aria-invalid": Boolean(error) })}
      {(error || hint) && <p className={`mt-1 text-xs ${error ? "text-dhaba-danger-text" : "text-dhaba-muted"}`}>{error ?? hint}</p>}
    </div>
  );
}
