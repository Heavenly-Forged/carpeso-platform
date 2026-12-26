import { BrowserRouter, Navigate, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { CartProvider } from "./context/CartContext";
import { AnimatedRoutes } from "./components/AnimatedRoutes";
import { SignOutOverlay } from "./components/SignOutOverlay";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { CustomerLayout } from "./layouts/CustomerLayout";
import { ManagementLayout } from "./layouts/ManagementLayout";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { CustomerHomePlaceholder } from "./pages/CustomerHomePlaceholder";
import { VehiclesCatalogPage } from "./pages/VehiclesCatalogPage";
import { VehicleDetailPage } from "./pages/VehicleDetailPage";
import { PartsCatalogPage } from "./pages/PartsCatalogPage";
import { PartDetailPage } from "./pages/PartDetailPage";
import { MyBookingsPage } from "./pages/MyBookingsPage";
import { ManagementDashboardPlaceholder } from "./pages/ManagementDashboardPlaceholder";
import { HRPortalPage } from "./pages/HRPortalPage";
import { SalesManagePage } from "./pages/SalesManagePage";
import { OrdersManagePage } from "./pages/OrdersManagePage";
import { AccountingManagePage } from "./pages/AccountingManagePage";
import { InventoryManagePage } from "./pages/InventoryManagePage";
import { AdminUsersRolesPage } from "./pages/AdminUsersRolesPage";
import { AdminAuditLogsPage } from "./pages/AdminAuditLogsPage";

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <CartProvider>
          <BrowserRouter>
            <SignOutOverlay />
            <AnimatedRoutes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route element={<CustomerLayout />}>
                <Route path="/" element={<CustomerHomePlaceholder />} />
                <Route path="/vehicles" element={<VehiclesCatalogPage />} />
                <Route path="/vehicles/:vehicleId" element={<VehicleDetailPage />} />
                <Route path="/parts" element={<PartsCatalogPage />} />
                <Route path="/parts/:partId" element={<PartDetailPage />} />
                <Route
                  path="/my-bookings"
                  element={
                    <ProtectedRoute allowedUserType="customer">
                      <MyBookingsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route
                path="/manage"
                element={
                  <ProtectedRoute allowedUserType="employee">
                    <ManagementLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<ManagementDashboardPlaceholder />} />
                <Route path="hr" element={<HRPortalPage />} />
                <Route path="sales" element={<SalesManagePage />} />
                <Route path="orders" element={<OrdersManagePage />} />
                <Route path="accounting" element={<AccountingManagePage />} />
                <Route path="inventory" element={<InventoryManagePage />} />
                <Route path="users" element={<AdminUsersRolesPage />} />
                <Route path="audit" element={<AdminAuditLogsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </AnimatedRoutes>
          </BrowserRouter>
        </CartProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
