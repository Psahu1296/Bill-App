import React from "react";
import { FaEdit, FaTrash } from "react-icons/fa";
import DietDot from "./DietDot";
import PriceCell from "./PriceCell";
import { RowMenu, Switch, type Column } from "../ui";
import type { useDishActions } from "../../hooks/useDishActions";
import { getDishImage } from "../../utils";
import type { Dish } from "../../types";

export const typeLabel = (type: string) => {
  const words = type.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

type ColumnOptions = ReturnType<typeof useDishActions> & { onEdit: (dish: Dish) => void };

export const dishColumns = ({ savePrice, setFlag, remove, onEdit }: ColumnOptions): Column<Dish>[] => [
  {
    id: "dish",
    header: "Dish",
    width: "minmax(0,2fr)",
    sortBy: (dish) => dish.name,
    cell: (dish) => (
      <div className="flex items-center gap-2.5">
        <img
          src={getDishImage(dish.name, dish.image) || undefined}
          alt=""
          loading="lazy"
          className="h-8 w-8 shrink-0 rounded-lg bg-dhaba-surface-hover object-cover"
        />
        <span className="truncate font-bold text-dhaba-text">{dish.name}</span>
        <DietDot type={dish.type} category={dish.category} />
      </div>
    ),
  },
  {
    id: "type",
    header: "Type",
    width: "minmax(0,0.7fr)",
    desktopOnly: true,
    sortBy: (dish) => dish.type,
    cell: (dish) => <span className="text-dhaba-muted">{typeLabel(dish.type)}</span>,
  },
  {
    id: "price",
    header: "Price",
    width: "minmax(0,1.6fr)",
    sortBy: (dish) => dish.variants[0]?.price ?? 0,
    cell: (dish) => (
      <PriceCell dishName={dish.name} variants={dish.variants} onSave={(size, price) => savePrice(dish, size, price)} />
    ),
  },
  {
    id: "sold",
    header: "Sold",
    align: "right",
    width: "minmax(0,0.5fr)",
    desktopOnly: true,
    sortBy: (dish) => dish.numberOfOrders ?? 0,
    cell: (dish) => dish.numberOfOrders ?? 0,
  },
  {
    id: "available",
    header: "Available",
    width: "72px",
    cell: (dish) => (
      <Switch checked={dish.isAvailable !== false} onChange={(v) => setFlag(dish, "isAvailable", v)} label={`${dish.name} available`} />
    ),
  },
  {
    id: "online",
    header: "Online",
    width: "72px",
    desktopOnly: true,
    cell: (dish) => (
      <Switch checked={Boolean(dish.isOnlineAvailable)} onChange={(v) => setFlag(dish, "isOnlineAvailable", v)} label={`${dish.name} online`} />
    ),
  },
  {
    id: "menu",
    header: "",
    align: "right",
    width: "40px",
    cell: (dish) => (
      <RowMenu
        label={`Actions for ${dish.name}`}
        actions={[
          { label: "Edit", icon: <FaEdit />, onSelect: () => onEdit(dish) },
          { label: "Delete", icon: <FaTrash />, onSelect: () => remove(dish), danger: true },
        ]}
      />
    ),
  },
];
