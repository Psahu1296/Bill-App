import React, { useState } from "react";
import { FaPlus } from "react-icons/fa";
import AccountsPanel from "../components/staff/AccountsPanel";
import TeamPanel from "../components/staff/TeamPanel";
import { Button, Page, Tabs } from "../components/ui";
import { useAppSelector } from "../redux/hooks";

const TABS = [{ id: "team", label: "Team" }, { id: "accounts", label: "App accounts" }] as const;

const Staff: React.FC = () => {
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("team");
  const [adding, setAdding] = useState(false);
  const accounts = isAdmin && tab === "accounts";
  const close = () => setAdding(false);

  return (
    <Page
      title="Staff"
      actions={<Button variant="primary" icon={<FaPlus />} onClick={() => setAdding(true)}>{accounts ? "Add account" : "Add staff"}</Button>}
      toolbar={isAdmin && <Tabs label="Staff section" items={TABS} value={tab} onChange={setTab} />}
    >
      {accounts ? <AccountsPanel adding={adding} onAddClose={close} /> : <TeamPanel adding={adding} onAddClose={close} />}
    </Page>
  );
};

export default Staff;
