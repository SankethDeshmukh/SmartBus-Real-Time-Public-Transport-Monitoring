import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Radio,
  Route as RouteIcon,
  WifiOff,
} from "lucide-react";
import { useTransport } from "@/context/TransportContext";
import {
  formatClockTime,
  formatCoordinate,
  formatDeviceTimestamp,
  formatRelativeAge,
  formatSpeed,
} from "@/utils/formatters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BusStatusBadge } from "@/components/bus/BusStatusBadge";

export function OverviewDashboardPage() {
  const {
    buses,
    routes,
    assignments,
    bunchingAnalysis,
    gapAssessments,
    sessionTelemetry,
    firebaseConnected,
    lastGlobalSnapshotMs,
    thresholds,
  } = useTransport();

  const totalRegistered = buses.length;
  const onlineCount = buses.filter((b) => b.status === "online").length;
  const offlineCount = buses.filter((b) => b.status !== "online").length;
  const activeRoutesCount = routes.filter((r) =>
    buses.some((b) => b.status === "online" && assignments[b.dbId]?.routeId === r.id)
  ).length;
  const bunchingAlertCount = bunchingAnalysis.alerts.length;
  const longGapAlertCount = gapAssessments.filter(
    (g) => g.severity === "warning" || g.severity === "critical"
  ).length;

  const kpis = [
    {
      label: "Total Registered Buses",
      value: totalRegistered,
      sub: "BUS01 (BUS1), BUS02 (BUS2)",
      icon: Bus,
      tone: "text-slate-900",
    },
    {
      label: "Currently Online Buses",
      value: onlineCount,
      sub: `Updated within ${thresholds.staleThresholdSeconds}s`,
      icon: Radio,
      tone: "text-emerald-600",
    },
    {
      label: "Currently Offline Buses",
      value: offlineCount,
      sub: "Stale, disconnected, or absent",
      icon: WifiOff,
      tone: offlineCount > 0 ? "text-rose-600" : "text-slate-700",
    },
    {
      label: "Active Routes",
      value: activeRoutesCount,
      sub: `${routes.length} configured corridor(s)`,
      icon: RouteIcon,
      tone: "text-sky-600",
    },
    {
      label: "Bunching Alerts",
      value: bunchingAlertCount,
      sub: bunchingAnalysis.isAnalysisAvailable
        ? `${bunchingAnalysis.evaluatedPairs} pair(s) monitored`
        : "Needs >=2 online buses on same route",
      icon: AlertTriangle,
      tone: bunchingAlertCount > 0 ? "text-amber-600" : "text-slate-700",
    },
    {
      label: "Long-Gap Alerts",
      value: longGapAlertCount,
      sub: "Monitoring estimate across corridors",
      icon: Clock,
      tone: longGapAlertCount > 0 ? "text-rose-600" : "text-slate-700",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Overview Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            Real-time administrative summary derived strictly from Firebase telemetry and
            configured corridors.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/tracking">
            <Button size="sm">
              Open Live Map
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </span>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className={`mt-2 text-3xl font-bold tracking-tight ${kpi.tone}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">{kpi.sub}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Live System Status + Operational Alerts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Live System Status & Fleet Summary
            </CardTitle>
            <CardDescription>
              Firebase RTDB status:{" "}
              <strong>{firebaseConnected ? "Connected" : "Disconnected"}</strong> · Last
              snapshot: {formatClockTime(lastGlobalSnapshotMs)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {buses.map((bus) => {
              const assign = assignments[bus.dbId];
              const route = routes.find((r) => r.id === assign?.routeId);
              return (
                <div
                  key={bus.dbId}
                  className="flex flex-col gap-2 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{bus.displayName}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {bus.dbId}
                      </span>
                      <BusStatusBadge status={bus.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {route ? `${route.code} (${assign.direction})` : "No route assigned"} ·{" "}
                      {bus.existsInDb
                        ? formatDeviceTimestamp(
                            bus.rawTimestamp,
                            bus.timestampKind,
                            bus.epochMs
                          )
                        : "Node absent in Firebase"}
                    </p>
                  </div>
                  <div className="text-left sm:text-right text-xs">
                    <p className="font-semibold">
                      {bus.status === "online" ? formatSpeed(bus.speedKmh) : "—"}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {bus.hasValidCoordinates
                        ? `${formatCoordinate(bus.latitude)}, ${formatCoordinate(
                            bus.longitude
                          )}`
                        : "No valid coordinates"}
                    </p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Operational Alerts
            </CardTitle>
            <CardDescription>
              Live bunching detection and route gap monitoring status.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bunchingAnalysis.alerts.map((alert) => (
              <Alert key={alert.id} variant="destructive">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-xs">BUS BUNCHING DETECTED</p>
                  <p className="text-xs">{alert.summary}</p>
                  <p className="text-[11px] opacity-85">
                    Distance: {alert.distanceMeters} m · Time gap:{" "}
                    {alert.estimatedTimeGapMinutes !== null
                      ? `~${alert.estimatedTimeGapMinutes} min`
                      : "Unavailable (low speed)"}
                  </p>
                </div>
              </Alert>
            ))}

            {!bunchingAnalysis.isAnalysisAvailable && (
              <Alert variant="info">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold">Bunching Detection Standby</p>
                  <p className="mt-0.5">{bunchingAnalysis.unavailableReason}</p>
                </div>
              </Alert>
            )}

            {gapAssessments
              .filter((g) => g.severity === "warning" || g.severity === "critical")
              .map((g) => (
                <Alert
                  key={g.routeId}
                  variant={g.severity === "critical" ? "destructive" : "warning"}
                >
                  <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold">
                      Long Gap Estimate — {g.routeName}
                    </p>
                    <p className="mt-0.5">{g.reason}</p>
                  </div>
                </Alert>
              ))}

            {bunchingAnalysis.alerts.length === 0 && longGapAlertCount === 0 && (
              <p className="text-xs text-muted-foreground">
                No active bunching or critical service-gap alerts right now.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Route-Wise Availability + Recent GPS Updates */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Route-Wise Availability</CardTitle>
            <CardDescription>
              Configured corridors and live tracker availability.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {gapAssessments.map((g) => (
              <div
                key={g.routeId}
                className="flex items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm truncate">{g.routeName}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {g.verificationStatus === "verified" ? "Verified" : "Pilot Template"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground truncate">{g.reason}</p>
                </div>
                <Badge
                  variant={
                    g.onlineBuses.length > 0
                      ? "success"
                      : g.severity === "critical"
                        ? "destructive"
                        : "neutral"
                  }
                >
                  {g.onlineBuses.length} online
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Live GPS Updates</CardTitle>
            <CardDescription>
              Verified live changes captured from Firebase during this session.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sessionTelemetry.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                No live GPS state changes have arrived since opening the dashboard. Current
                Firebase data is static/stale; updates appear here automatically every ~2s
                when ESP32 units transmit.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {[...sessionTelemetry]
                  .reverse()
                  .slice(0, 12)
                  .map((pt, i) => (
                    <div
                      key={`${pt.busId}-${pt.recordedAtMs}-${i}`}
                      className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{pt.displayName}</Badge>
                        <span className="font-mono text-[11px]">
                          {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}
                        </span>
                      </div>
                      <div className="text-right text-muted-foreground">
                        <span className="font-medium text-foreground mr-2">
                          {pt.speedKmh.toFixed(1)} km/h
                        </span>
                        <span>{formatRelativeAge(pt.recordedAtMs)}</span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
