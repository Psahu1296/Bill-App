import React, { useState } from "react";
import { Popover } from "radix-ui";
import { FaPlus } from "react-icons/fa";
import { Button, Field, inputClass } from "../ui";

interface CustomItemPopoverProps {
  onAdd: (name: string, price: number) => void;
}

const CustomItemPopover: React.FC<CustomItemPopoverProps> = ({ onAdd }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const amount = parseFloat(price);
  const valid = Boolean(name.trim()) && amount > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // A portal still bubbles to whatever form this sits in.
    e.stopPropagation();
    if (!valid) return;
    onAdd(name.trim(), amount);
    setName("");
    setPrice("");
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button size="sm" icon={<FaPlus />} className="ml-auto">Custom item</Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} aria-label="Custom item" className="menu-pop panel z-[60] w-64 rounded-xl p-3">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Name">
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Price (₹)">
              <input type="number" step="any" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} />
            </Field>
            <Button type="submit" variant="primary" className="w-full" disabled={!valid}>Add to cart</Button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default CustomItemPopover;
