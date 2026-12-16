import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TransportProvider } from "@/context/TransportContext";
import { AppShell } from "@/components/layout/AppShell";
import { PassengerPortalPage } from "@/pages/PassengerPortalPage";
import { OverviewDashboardPage } from "@/pages/OverviewDashboardPage";
import { LiveTrackingPage } from "@/pages/LiveTrackingPage";
import { RouteMonitoringPage } from "@/pages/RouteMonitoringPage";
import { BusAnalyticsPage } from "@/pages/BusAnalyticsPage";
import { SystemInfoPage } from "@/pages/SystemInfoPage";

export function App() {
  return (
    <TransportProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            {/* Public Passenger Interface */}
            <Route path="/" element={<PassengerPortalPage />} />

            {/* Transport Operations & Administrator Sections */}
            <Route path="/admin/overview" element={<OverviewDashboardPage />} />
            <Route path="/admin/tracking" element={<LiveTrackingPage />} />
            <Route path="/admin/routes" element={<RouteMonitoringPage />} />
            <Route path="/admin/analytics" element={<BusAnalyticsPage />} />
            <Route path="/admin/system" element={<SystemInfoPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </TransportProvider>
  );
}

export default App;
