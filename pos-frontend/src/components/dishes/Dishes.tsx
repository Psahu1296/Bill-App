import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { FaBookOpen, FaCloudUploadAlt, FaPlus } from "react-icons/fa";
import BulkAddDishModal from "./BulkAddDishModal";
import DefaultDishesTab from "./DefaultDishesTab";
import DishForm from "./DishForm";
import { dishColumns, typeLabel } from "./dishColumns";
import { Button, DataTable, Dialog, EmptyState, inputClass, Page, RowMenu, Tabs } from "../ui";
import { useDishActions } from "../../hooks/useDishActions";
import { getDishes, seedDefaultDishes } from "../../https";
import { QK } from "../../constants/queryKeys";
import type { Dish } from "../../types";

const ALL = "all";
const HIDDEN = "hidden";
const NONE: Dish[] = [];

const inTab = (dish: Dish, tab: string) =>
  tab === ALL || (tab === HIDDEN ? dish.isAvailable === false : dish.type === tab);

const DishesList: React.FC = () => {
  const queryClient = useQueryClient();
  const actions = useDishActions();
  const [tab, setTab] = useState(ALL);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<{ dish: Dish | null } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [listsOpen, setListsOpen] = useState(false);

  const { data, isLoading, isError, error } = useQuery({ queryKey: [QK.dishes], queryFn: getDishes });
  const dishes: Dish[] = data?.data?.data ?? NONE;

  const seed = useMutation({
    mutationFn: seedDefaultDishes,
    onSuccess: () => {
      enqueueSnackbar("Default menu loaded!", { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.dishes] });
      queryClient.invalidateQueries({ queryKey: [QK.popularDishes] });
    },
    onError: () => enqueueSnackbar("Failed to load default menu.", { variant: "error" }),
  });

  const term = search.trim().toLowerCase();
  const rows = dishes.filter((d) => inTab(d, tab) && d.name.toLowerCase().includes(term));
  const types = Array.from(new Set(dishes.map((d) => d.type))).sort();
  const tabs = [{ id: ALL, label: "All" }, { id: HIDDEN, label: "Hidden" }, ...types.map((id) => ({ id, label: typeLabel(id) }))]
    .map((item) => ({ ...item, count: dishes.filter((d) => inTab(d, item.id)).length }));
  const emptyMenu = !isLoading && !isError && dishes.length === 0;
  const add = () => setForm({ dish: null });

  return (
    <Page
      title="Dishes"
      actions={
        <>
          <Button variant="primary" icon={<FaPlus />} onClick={add}>Add dish</Button>
          <RowMenu
            actions={[
              { label: "Add many", icon: <FaCloudUploadAlt />, onSelect: () => setBulkOpen(true) },
              { label: "Saved lists", icon: <FaBookOpen />, onSelect: () => setListsOpen(true) },
            ]}
          />
        </>
      }
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search dishes"
            placeholder="Search dishes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} sm:!w-72`}
          />
          <Tabs label="Dish filter" items={tabs} value={tab} onChange={setTab} />
        </div>
      }
    >
      {isError ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">Error loading dishes: {(error as Error).message}</p>
      ) : emptyMenu ? (
        <EmptyState
          title="No dishes yet"
          action={
            <div className="flex gap-2">
              <Button loading={seed.isPending} onClick={() => seed.mutate()}>Load standard menu</Button>
              <Button onClick={add}>Add dish</Button>
            </div>
          }
        />
      ) : (
        <DataTable
          label="Dishes"
          rows={rows}
          columns={dishColumns({ ...actions, onEdit: (dish) => setForm({ dish }) })}
          rowKey={(dish) => dish._id}
          loading={isLoading}
          empty="No dishes match"
        />
      )}

      {form && <DishForm dish={form.dish} onClose={() => setForm(null)} />}
      <BulkAddDishModal open={bulkOpen} onClose={() => setBulkOpen(false)} />
      <Dialog size="xl" open={listsOpen} onClose={() => setListsOpen(false)} title="Saved lists">
        <DefaultDishesTab existingDishes={dishes} />
      </Dialog>
    </Page>
  );
};

export default DishesList;
