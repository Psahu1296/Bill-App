import React from "react";
import { DropdownMenu } from "radix-ui";
import { FaEllipsisV } from "react-icons/fa";

export interface MenuAction {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** The "⋯" button on a row: rare actions, each with its name written out. */
export function RowMenu({ actions, label = "More actions" }: { actions: MenuAction[]; label?: string }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger aria-label={label} onClick={(e) => e.stopPropagation()} className="icon-btn"><FaEllipsisV /></DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} onClick={(e) => e.stopPropagation()} className="menu-pop panel z-[60] min-w-[190px] rounded-xl p-1.5">
          {actions.map(({ label: text, icon, onSelect, danger, disabled }) => (
            <DropdownMenu.Item
              key={text}
              disabled={disabled}
              onSelect={onSelect}
              className={`flex h-10 cursor-pointer select-none items-center gap-3 rounded-lg px-3 text-sm font-semibold outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 ${danger ? "text-dhaba-danger-text data-[highlighted]:bg-dhaba-danger/20" : "text-dhaba-text data-[highlighted]:bg-dhaba-surface-hover"}`}
            >
              {icon && <span className="w-4 opacity-80">{icon}</span>}{text}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
