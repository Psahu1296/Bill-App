import React from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Page, Tabs } from "../components/ui";
import type { RootState } from "../redux/store";
import CreditSection from "../components/settings/CreditSection";
import DataSection from "../components/settings/DataSection";
import OnlineSection from "../components/settings/OnlineSection";
import ServerSection from "../components/settings/ServerSection";
import UpdateSection from "../components/settings/UpdateSection";

const SECTIONS = [
  { id: "online", label: "Online orders", adminOnly: true, Section: OnlineSection },
  { id: "credit", label: "Credit", adminOnly: true, Section: CreditSection },
  { id: "data", label: "Backup & data", adminOnly: true, Section: DataSection },
  { id: "server", label: "Server", adminOnly: true, Section: ServerSection },
  { id: "update", label: "App update", adminOnly: false, Section: UpdateSection },
];

const Settings: React.FC = () => {
  const { role } = useSelector((state: RootState) => state.user);
  const [params, setParams] = useSearchParams();
  const sections = SECTIONS.filter((s) => !s.adminOnly || role === "Admin");
  const current = sections.find((s) => s.id === params.get("tab")) ?? sections[0];

  return (
    <Page title="Settings" toolbar={sections.length > 1 && <Tabs label="Settings section" items={sections} value={current.id} onChange={(tab) => setParams({ tab }, { replace: true })} />}>
      <current.Section />
    </Page>
  );
};

export default Settings;
