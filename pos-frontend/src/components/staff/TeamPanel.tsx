import React, { useState } from "react";
import AddStaffModal from "./AddStaffModal";
import StaffPaymentModal from "./StaffPaymentModal";
import StaffSheet from "./StaffSheet";
import StaffTable from "./StaffTable";
import { useStaff } from "./useStaff";
import { ROLES, roleLabel } from "./constants";
import { inputClass, StatStrip, useConfirm } from "../ui";
import { useAppSelector } from "../../redux/hooks";
import { rupees } from "../../utils/money";
import { getErrorMessage } from "../../utils";
import type { StaffMember } from "../../types";

const ALL = "all";

const paidToday = (staff: StaffMember[]) => {
  const today = new Date().toDateString();
  return staff.reduce((sum, s) => sum + s.payments
    .filter((p) => new Date(p.date).toDateString() === today)
    .reduce((total, p) => total + p.amount, 0), 0);
};

const TeamPanel: React.FC<{ adding: boolean; onAddClose: () => void }> = ({ adding, onAddClose }) => {
  const confirm = useConfirm();
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const { staff, isLoading, error, remove, toggle, removePayment } = useStaff();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState(ALL);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = staff.filter((s) =>
    (s.name.toLowerCase().includes(search.toLowerCase()) || s.phone.includes(search))
    && (role === ALL || s.role === role));
  const monthlyPay = staff.filter((s) => s.isActive).reduce((sum, s) => sum + s.monthlySalary, 0);
  const open = staff.find((s) => s._id === openId);
  const paying = staff.find((s) => s._id === payingId);

  const askDelete = async (person: StaffMember) => {
    const yes = await confirm({ title: `Delete ${person.name}?`, confirmLabel: "Delete staff", danger: true });
    if (yes) remove(person._id);
  };

  return (
    <>
      <StatStrip stats={[
        { label: "Monthly pay", value: rupees(monthlyPay) },
        { label: "Paid today", value: rupees(paidToday(staff)) },
      ]} />
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search by name or phone" placeholder="Name or phone" value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputClass} sm:!w-72`} />
        <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className={`${inputClass} sm:!w-48`}>
          <option value={ALL}>All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
        </select>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{getErrorMessage(error, "Failed to load staff.")}</p>
      ) : (
        <StaffTable
          rows={rows}
          loading={isLoading}
          selectedId={openId}
          onSelect={(s) => setOpenId(s._id)}
          onToggle={toggle}
          onPay={(s) => setPayingId(s._id)}
          onEdit={setEditing}
          onDelete={isAdmin ? askDelete : undefined}
        />
      )}
      {open && <StaffSheet staff={open} onClose={() => setOpenId(null)} onPay={() => setPayingId(open._id)} onDeletePayment={isAdmin ? removePayment : undefined} />}
      {(adding || editing) && <AddStaffModal staff={editing} onClose={() => { setEditing(null); onAddClose(); }} />}
      {paying && <StaffPaymentModal staff={paying} onClose={() => setPayingId(null)} />}
    </>
  );
};

export default TeamPanel;
