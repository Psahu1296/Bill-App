import React from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Page, Tabs } from "../components/ui";
import type { RootState } from "../redux/store";
import AppUpdate from "./AppUpdate";
import DataManagement from "./DataManagement";
import OnlineConfig from "./OnlineConfig";
import ServerStatus from "./ServerStatus";

const SECTIONS = [
  { id: "online", label: "Online orders", adminOnly: true, Section: OnlineConfig },
  { id: "data", label: "Backup & data", adminOnly: true, Section: DataManagement },
  { id: "server", label: "Server", adminOnly: true, Section: ServerStatus },
  { id: "update", label: "App update", adminOnly: false, Section: AppUpdate },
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
