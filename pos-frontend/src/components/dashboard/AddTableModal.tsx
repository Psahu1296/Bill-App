import React, { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addTable, getTables } from "../../https";
import { enqueueSnackbar } from "notistack";
import type { Table } from "../../types";
import { QK } from "../../constants/queryKeys";
import { Button, Dialog, Field, inputClass } from "../ui";

interface AddTableModalProps {
  setIsTableModalOpen: () => void;
}

const AddTableModal: React.FC<AddTableModalProps> = ({ setIsTableModalOpen }) => {
  const queryClient = useQueryClient();
  const [tableData, setTableData] = useState({ tableNo: "", seats: "4" });

  const { data: tablesRes } = useQuery({
    queryKey: [QK.tables],
    queryFn: getTables,
  });

  // Auto-fill next table number whenever existing tables load
  useEffect(() => {
    const tables: Table[] = tablesRes?.data?.data ?? [];
    if (tables.length > 0) {
      const maxNo = Math.max(...tables.map((t) => Number(t.tableNo)));
      setTableData((prev) => ({ ...prev, tableNo: String(maxNo + 1) }));
    } else {
      setTableData((prev) => ({ ...prev, tableNo: "1" }));
    }
  }, [tablesRes]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setTableData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    tableMutation.mutate(tableData);
  };

  const tableMutation = useMutation({
    mutationFn: (reqData: { tableNo: string; seats: string }) => addTable(reqData),
    onSuccess: (res) => {
      enqueueSnackbar((res.data as { message: string }).message, { variant: "success" });
      queryClient.invalidateQueries({ queryKey: [QK.tables] });
      setIsTableModalOpen();
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      enqueueSnackbar(error.response?.data?.message ?? "Error adding table.", { variant: "error" });
    },
  });

  return (
    <Dialog
      open
      size="sm"
      title="Add table"
      onClose={setIsTableModalOpen}
      closeOnOutside={false}
      busy={tableMutation.isPending}
      footer={
        <>
          <Button onClick={setIsTableModalOpen} disabled={tableMutation.isPending}>Cancel</Button>
          <Button type="submit" form="table-form" variant="primary" loading={tableMutation.isPending}>Add table</Button>
        </>
      }
    >
      <form id="table-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Table number">
          <input type="number" name="tableNo" value={tableData.tableNo} onChange={handleInputChange} required min="1" className={inputClass} />
        </Field>
        <Field label="Seats">
          <input type="number" name="seats" value={tableData.seats} onChange={handleInputChange} required min="1" className={inputClass} />
        </Field>
      </form>
    </Dialog>
  );
};

export default AddTableModal;
