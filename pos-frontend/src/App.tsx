import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import { Home, Auth, Orders, Tables, Menu, Dashboard, OrderSummary, Consumables, AppUpdate, Staff, DataManagement, DishesPage, ServerStatus, OnlineConfig, Requests, Expenses, Customers, Inventory, AddPastOrderPage, QuickOrder, Tokens } from "./pages";
import CustomerDetail from "./components/customers/CustomerDetail";
import Header from "./components/shared/Header";
import { ErrorBoundary } from "./components/shared";
import { useSelector } from "react-redux";
import useLoadData from "./hooks/useLoadData";
import FullScreenLoader from "./components/shared/FullScreenLoader";
import type { RootState } from "./redux/store";
import { NotificationProvider } from "./context/NotificationContext";
import { useAdminNotify } from "./hooks/useAdminNotify";
import { ReminderProvider, useReminderContext } from "./context/ReminderContext";
import { PendingOrdersProvider } from "./context/PendingOrdersContext";
import PendingOrdersTray from "./components/shared/PendingOrdersTray";

function Layout() {
  const isLoading = useLoadData();
  const location = useLocation();
  const hideHeaderRoutes = ["/auth", "/quick-order", "/tokens"];
  const { isAuth } = useSelector((state: RootState) => state.user);

  if (isLoading) return <FullScreenLoader />;

  return (
    <>
      {!hideHeaderRoutes.includes(location.pathname) && <Header />}
      {/* Keyed by page: a crash stays on its own screen and clears when you leave it. */}
      <ErrorBoundary key={location.pathname}>
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoutes>
              <Home />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/auth"
          element={isAuth ? <Navigate to="/" /> : <Auth />}
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoutes>
              <Orders />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/tables"
          element={
            <ProtectedRoutes>
              <Tables />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/menu"
          element={
            <ProtectedRoutes>
              <Menu />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoutes>
              <Dashboard />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/customers"
          element={
            <ProtectedRoutes>
              <Customers />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/customers/:phone"
          element={
            <ProtectedRoutes>
              <CustomerDetail />
            </ProtectedRoutes>
          }
        />
        <Route path="/ledger" element={<Navigate to="/customers" />} />
        <Route
          path="/consumables"
          element={
            <ProtectedRoutes>
              <Consumables />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/staff"
          element={
            <ProtectedRoutes>
              <Staff />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/app-update"
          element={
            <ProtectedRoutes>
              <AppUpdate />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/data-management"
          element={
            <AdminRoute>
              <DataManagement />
            </AdminRoute>
          }
        />
        <Route
          path="/dashboard/dishes"
          element={
            <ProtectedRoutes>
              <DishesPage />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/order-summary"
          element={
            <ProtectedRoutes>
              <OrderSummary />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/server-status"
          element={
            <AdminRoute>
              <ServerStatus />
            </AdminRoute>
          }
        />
        <Route
          path="/online-config"
          element={
            <AdminRoute>
              <OnlineConfig />
            </AdminRoute>
          }
        />
        <Route
          path="/requests"
          element={
            <ProtectedRoutes>
              <Requests />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoutes>
              <Expenses />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/inventory"
          element={
            <ProtectedRoutes>
              <Inventory />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/orders/add-past"
          element={
            <ProtectedRoutes>
              <AddPastOrderPage />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/quick-order"
          element={
            <ProtectedRoutes>
              <QuickOrder />
            </ProtectedRoutes>
          }
        />
        <Route
          path="/tokens"
          element={
            <ProtectedRoutes>
              <Tokens />
            </ProtectedRoutes>
          }
        />
        <Route path="*" element={<div>Not Found</div>} />
      </Routes>
      </ErrorBoundary>
    </>
  );
}

function ProtectedRoutes({ children }: { children: React.ReactNode }) {
  const { isAuth } = useSelector((state: RootState) => state.user);
  if (!isAuth) {
    return <Navigate to="/auth" />;
  }
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { role } = useSelector((state: RootState) => state.user);
  return (
    <ProtectedRoutes>
      {role === "Admin" ? children : <Navigate to="/" />}
    </ProtectedRoutes>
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
        <PendingOrdersProvider>
          <AppInner />
          <PendingOrdersTray />
        </PendingOrdersProvider>
      </Router>
    </NotificationProvider>
  );
}

export default App;
