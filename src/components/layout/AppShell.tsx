import React, { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bus,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Route,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { APP_IDENTITY } from "@/config/defaults";
import { useTransport } from "@/context/TransportContext";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const PASSENGER_NAV: NavItem[] = [
  { to: "/", label: "Passenger Portal", icon: Users },
];

const ADMIN_NAV: NavItem[] = [
  { to: "/admin/overview", label: "Overview Dashboard", icon: LayoutDashboard },
  { to: "/admin/tracking", label: "Live Bus Tracking", icon: MapIcon },
  { to: "/admin/routes", label: "Route Monitoring", icon: Route },
  { to: "/admin/analytics", label: "Bus Analytics", icon: BarChart3 },
  { to: "/admin/system", label: "System Information", icon: Info },
];

export function AppShell() {
  const { firebaseConnected, buses, bunchingAnalysis, gapAssessments, adminUser } =
    useTransport();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const onlineCount = buses.filter((b) => b.status === "online").length;
  const activeAlerts =
    bunchingAnalysis.alerts.length +
    gapAssessments.filter((g) => g.severity === "warning" || g.severity === "critical")
      .length;

  const isPassengerView = location.pathname === "/";

  const renderLinks = (items: NavItem[]) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            cn(
              "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )
          }
        >
          <span className="flex items-center gap-2.5">
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </span>
          {item.to === "/admin/routes" && activeAlerts > 0 && (
            <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {activeAlerts}
            </span>
          )}
        </NavLink>
      );
    });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Bus className="h-5 w-5" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                  {APP_IDENTITY.name}
                </h1>
                <Badge variant="outline" className="hidden md:inline-flex text-[10px]">
                  {isPassengerView ? "Public Passenger View" : "Transport Operations"}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground hidden sm:block">
                {APP_IDENTITY.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge
              variant={onlineCount > 0 ? "success" : "neutral"}
              className="hidden sm:inline-flex gap-1.5"
            >
              <Activity className="h-3 w-3" />
              {onlineCount}/{buses.length} Buses Online
            </Badge>

            <Badge
              variant={firebaseConnected ? "success" : "destructive"}
              className="gap-1.5"
            >
              {firebaseConnected ? (
                <>
                  <Wifi className="h-3 w-3" />
                  <span className="hidden sm:inline">Firebase Live</span>
                  <span className="sm:hidden">Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  <span className="hidden sm:inline">Disconnected</span>
                  <span className="sm:hidden">Offline</span>
                </>
              )}
            </Badge>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r bg-card lg:flex lg:flex-col lg:justify-between">
          <div className="p-4 space-y-6">
            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Public Interface
              </p>
              <nav className="space-y-1">{renderLinks(PASSENGER_NAV)}</nav>
            </div>

            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Operations & Admin
              </p>
              <nav className="space-y-1">{renderLinks(ADMIN_NAV)}</nav>
            </div>
          </div>

          <div className="border-t p-4 space-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>{adminUser ? `Admin: ${adminUser.email}` : "Public Read-Only Telemetry"}</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Connected to Firebase RTDB (<span className="font-mono">test-esp-2ec01</span>).
              Frontend never modifies ESP32 GPS records.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="fixed inset-y-0 left-0 w-72 bg-card border-r p-4 space-y-6 shadow-xl">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="font-bold text-sm">{APP_IDENTITY.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div>
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Public Interface
                </p>
                <nav className="space-y-1">{renderLinks(PASSENGER_NAV)}</nav>
              </div>
              <div>
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Operations & Admin
                </p>
                <nav className="space-y-1">{renderLinks(ADMIN_NAV)}</nav>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
