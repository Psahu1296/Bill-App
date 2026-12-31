import React from "react";
import Metrics from "../components/dashboard/Metrics";
import { Page } from "../components/ui";

const Dashboard: React.FC = () => (
  <Page title="Dashboard">
    <Metrics />
  </Page>
);

export default Dashboard;
