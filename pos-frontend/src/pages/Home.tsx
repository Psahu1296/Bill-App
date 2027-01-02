import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { enqueueSnackbar } from "notistack";
import OrderColumn from "../components/home/OrderColumn";
import PendingRequests from "../components/home/PendingRequests";
import RefusalDialog from "../components/refusals/RefusalDialog";
import QuickConsumableModal from "../components/home/QuickConsumableModal";
import TodayStats from "../components/home/TodayStats";
import OrderPanel from "../components/orders/OrderPanel";
import { Button, Page } from "../components/ui";
import { useNow } from "../hooks/useNow";
import { useOpenOrders } from "../hooks/useOpenOrders";
import { useSelectedOrder } from "../hooks/useSelectedOrder";
import { byUrgency, isDelivery, sortOpen } from "../utils/order";

const Home: React.FC = () => {
  const navigate = useNavigate();
  const [addingConsumable, setAddingConsumable] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const { orders, isLoading, isError } = useOpenOrders();
  const { selected, select } = useSelectedOrder(orders, isLoading);
  const now = useNow();

  useEffect(() => {
    if (isError) enqueueSnackbar("Something went wrong!", { variant: "error" });
  }, [isError]);

  const counter = sortOpen(orders.filter((o) => !isDelivery(o)));
  // New orders first, then the longest waiting.
  const online = orders.filter(isDelivery).sort(byUrgency);
  const column = { now, onOpen: select, loading: isLoading, failed: isError };

  return (
    <Page
      title="Home"
      actions={
        <div className="flex gap-2">
          <Button onClick={() => setRefusing(true)}>Customer refused</Button>
          <Button onClick={() => setAddingConsumable(true)}>Tea & Gutka</Button>
        </div>
      }
    >
      <TodayStats />
      <PendingRequests />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <OrderColumn
          {...column}
          title="Open orders"
          orders={counter}
          empty="No open orders"
          emptyAction={<Button variant="primary" onClick={() => navigate("/quick-order")}>New order</Button>}
        />
        <OrderColumn {...column} title="Online orders" orders={online} empty="No online orders" />
      </div>

      <OrderPanel order={selected} onClose={() => select(null)} />
      {refusing && <RefusalDialog onClose={() => setRefusing(false)} />}
      {addingConsumable && <QuickConsumableModal onClose={() => setAddingConsumable(false)} />}
    </Page>
  );
};

export default Home;
