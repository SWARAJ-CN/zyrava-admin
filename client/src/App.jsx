import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { BootScreen, ProtectedRoute } from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import { DashboardPage } from "./pages/DashboardPage";
import { AudiencePage } from "./pages/AudiencePage";
import { VisitsPage } from "./pages/VisitsPage";
import { LinkSearchesPage } from "./pages/LinkSearchesPage";
import { UsersPage } from "./pages/UsersPage";
import { OtpRequestsPage } from "./pages/OtpRequestsPage";
import { UserDetailPage } from "./pages/UserDetailPage";
import { ContentPage } from "./pages/ContentPage";
import { PaymentsPage } from "./pages/PaymentsPage";
import { SessionsPage } from "./pages/SessionsPage";
import { QuickOptionsPage } from "./pages/QuickOptionsPage";
import { FraudPage } from "./pages/FraudPage";
import { SystemPage } from "./pages/SystemPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function PublicOnly({ children }) {
  const { ready, admin } = useAuth();
  const location = useLocation();
  if (!ready) return <BootScreen />;
  if (admin) return <Navigate to={location.state?.from || "/"} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="audience" element={<AudiencePage />} />
          <Route path="visits" element={<VisitsPage />} />
          <Route path="link-searches" element={<LinkSearchesPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="otp-requests" element={<OtpRequestsPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="content" element={<ContentPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="quick-options" element={<QuickOptionsPage />} />
          <Route path="fraud" element={<FraudPage />} />
          <Route path="system" element={<SystemPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
