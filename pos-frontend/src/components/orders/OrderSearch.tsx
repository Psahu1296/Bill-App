import React, { useRef } from "react";
import { FaTimes } from "react-icons/fa";
import { inputClass } from "../ui";

interface OrderSearchProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}

const OrderSearch: React.FC<OrderSearchProps> = ({ value, onChange, onClear }) => {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-64">
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Name, phone or ID"
        aria-label="Search orders"
        className={`${inputClass} pr-11`}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => { onClear(); ref.current?.focus(); }}
          className="icon-btn absolute right-0.5 top-0.5"
        >
          <FaTimes />
        </button>
      )}
    </div>
  );
};

export default OrderSearch;
