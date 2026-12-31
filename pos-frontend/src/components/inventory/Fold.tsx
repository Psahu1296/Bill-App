import React, { useState } from "react";
import { FaChevronDown } from "react-icons/fa";

/** A closed section. Its content is only built, and so only fetched, once opened. */
const Fold: React.FC<{ title: string; children: (close: () => void) => React.ReactNode }> = ({ title, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="surface rounded-xl">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-11 w-full items-center justify-between px-4 text-sm font-bold text-dhaba-text">
        {title}
        <FaChevronDown className={`text-dhaba-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="border-t border-dhaba-border/40 p-4">{children(() => setOpen(false))}</div>}
    </section>
  );
};

export default Fold;
