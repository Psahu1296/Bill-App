import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  Navigate,
  useSearchParams,
} from "react-router-dom";
import { Home, Auth, Orders, Tables, EditOrder, Dashboard, Consumables, Staff, DishesPage, Settings, Requests, Expenses, Customers, Inventory, AddPastOrderPage, QuickOrder, Tokens, CashCount } from "./pages";
import CustomerDetail from "./components/customers/CustomerDetail";
import AppShell from "./components/shell/AppShell";
import { ConfirmProvider } from "./components/ui";
import { ErrorBoundary } from "./components/shared";
import { useSelector } from "react-redux";
import useLoadData from "./hooks/useLoadData";
import FullScreenLoader from "./components/shared/FullScreenLoader";
import type { RootState } from "./redux/store";
import { NotificationProvider } from "./context/NotificationContext";
import { useAdminNotify } from "./hooks/useAdminNotify";
import { ReminderProvider, useReminderContext } from "./context/ReminderContext";
import { menuRoute, orderSummaryRoute } from "./utils/orderEdit";

/** Every screen behind the sign-in, and who may open it. */
const SCREENS: { path: string; element: React.ReactNode; adminOnly?: boolean }[] = [
  { path: "/", element: <Home /> },
  { path: "/quick-order", element: <QuickOrder /> },
  { path: "/tokens", element: <Tokens /> },
  { path: "/orders", element: <Orders /> },
  { path: "/orders/add-past", element: <AddPastOrderPage /> },
  { path: "/tables", element: <Tables /> },
  { path: "/orders/:orderId/edit", element: <EditOrder /> },
  { path: "/customers", element: <Customers /> },
  { path: "/customers/:phone", element: <CustomerDetail /> },
  { path: "/consumables", element: <Consumables /> },
  { path: "/cash-count", element: <CashCount /> },
  { path: "/requests", element: <Requests /> },
  { path: "/staff", element: <Staff /> },
  { path: "/expenses", element: <Expenses /> },
  { path: "/inventory", element: <Inventory /> },
  { path: "/dashboard", element: <Dashboard />, adminOnly: true },
  { path: "/dashboard/dishes", element: <DishesPage />, adminOnly: true },
  { path: "/settings", element: <Settings /> },
];

/** Old addresses that may still be bookmarked. */
const MOVED: Record<string, string | ((query: URLSearchParams) => string)> = {
  "/menu": menuRoute,
  "/order-summary": orderSummaryRoute,
  "/ledger": "/customers",
  "/online-config": "/settings?tab=online",
  "/data-management": "/settings?tab=data",
  "/server-status": "/settings?tab=server",
  "/app-update": "/settings?tab=update",
};

function Moved({ to }: { to: (typeof MOVED)[string] }) {
  const [query] = useSearchParams();
  return <Navigate to={typeof to === "string" ? to : to(query)} replace />;
}

function Layout() {
  const isLoading = useLoadData();
  const { pathname } = useLocation();
  const { isAuth, role } = useSelector((state: RootState) => state.user);

  if (isLoading) return <FullScreenLoader />;
  if (!isAuth) {
    return (
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    );
  }

  return (
    <AppShell>
      {/* Keyed by page: a crash stays on its own screen and clears when you leave it. */}
      <ErrorBoundary key={pathname}>
        <Routes>
          {SCREENS.map(({ path, element, adminOnly }) => (
            <Route key={path} path={path} element={adminOnly && role !== "Admin" ? <Navigate to="/" replace /> : element} />
          ))}
          {Object.entries(MOVED).map(([from, to]) => <Route key={from} path={from} element={<Moved to={to} />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </AppShell>
  );
}

/** Mounts the SSE admin notification listener — only when authenticated */
function AdminNotifyMount() {
  const { isAuth } = useSelector((state: RootState) => state.user);
  const { pushReminders } = useReminderContext();
  useAdminNotify(isAuth, pushReminders);
  return null;
}

function AppInner() {
  const { isAuth } = useSelector((state: RootState) => state.user);
  return (
    <ReminderProvider enabled={isAuth}>
      <AdminNotifyMount />
      <ErrorBoundary>
        <Layout />
      </ErrorBoundary>
    </ReminderProvider>
  );
}

function App() {
  return (
    <NotificationProvider>
      <Router>
        <ConfirmProvider>
          <AppInner />
        </ConfirmProvider>
      </Router>
    </NotificationProvider>
  );
}

export default App;
