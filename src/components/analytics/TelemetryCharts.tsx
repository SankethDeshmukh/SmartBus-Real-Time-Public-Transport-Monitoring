import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BusDatabaseId,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
  SessionTelemetryPoint,
} from "@/types/transport";
import { formatClockTime } from "@/utils/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface TelemetryChartsProps {
  buses: NormalizedBusTelemetry[];
  routes: RouteDefinition[];
  assignments: Record<BusDatabaseId, BusRouteAssignment>;
  sessionTelemetry: SessionTelemetryPoint[];
}

export function TelemetryCharts({
  buses,
  routes,
  assignments,
  sessionTelemetry,
}: TelemetryChartsProps) {
  const speedSeries = useMemo(() => {
    const byTime = new Map<
      number,
      { timeLabel: string; ts: number; BUS1?: number; BUS2?: number }
    >();
    for (const pt of sessionTelemetry.slice(-80)) {
      // Bucket to nearest second so BUS1 and BUS2 align cleanly on chart
      const bucket = Math.floor(pt.recordedAtMs / 1000) * 1000;
      const existing = byTime.get(bucket) ?? {
        timeLabel: formatClockTime(bucket),
        ts: bucket,
      };
      if (pt.displayName === "BUS1") existing.BUS1 = Number(pt.speedKmh.toFixed(1));
      if (pt.displayName === "BUS2") existing.BUS2 = Number(pt.speedKmh.toFixed(1));
      byTime.set(bucket, existing);
    }
    return Array.from(byTime.values()).sort((a, b) => a.ts - b.ts);
  }, [sessionTelemetry]);

  const intervalSeries = useMemo(() => {
    return sessionTelemetry
      .filter((pt) => pt.updateIntervalSec !== null)
      .slice(-40)
      .map((pt) => ({
        timeLabel: formatClockTime(pt.recordedAtMs),
        bus: pt.displayName,
        intervalSec: pt.updateIntervalSec,
      }));
  }, [sessionTelemetry]);

  const statusDistribution = useMemo(() => {
    const online = buses.filter((b) => b.status === "online").length;
    const offline = buses.filter((b) => b.status === "offline").length;
    const other = buses.length - online - offline;
    return [
      { name: "Online", value: online, color: "#10b981" },
      { name: "Offline", value: offline, color: "#f43f5e" },
      { name: "Unregistered / No Fix", value: other, color: "#94a3b8" },
    ].filter((d) => d.value > 0);
  }, [buses]);

  const routeAvailability = useMemo(() => {
    return routes.map((route) => {
      const assigned = buses.filter((b) => assignments[b.dbId]?.routeId === route.id);
      const online = assigned.filter((b) => b.status === "online").length;
      const offline = assigned.length - online;
      return {
        routeCode: route.code,
        Online: online,
        Offline: offline,
      };
    });
  }, [routes, buses, assignments]);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Live Bus Speed Monitoring */}
      <Card>
        <CardHeader>
          <CardTitle>Bus Speed Monitoring (Live Session)</CardTitle>
          <CardDescription>
            Observed GPS speed updates during this session. No fabricated historical points.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {speedSeries.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed text-center text-xs text-muted-foreground p-4">
              Waiting for live GPS updates from Firebase to plot real-time speed telemetry.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={speedSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} />
                <YAxis unit=" km/h" tick={{ fontSize: 11 }} width={58} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="BUS1"
                  stroke="#0284c7"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="BUS2"
                  stroke="#7c3aed"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Update Activity / Interval */}
      <Card>
        <CardHeader>
          <CardTitle>GPS Update Activity Over Time</CardTitle>
          <CardDescription>
            Observed interval (seconds) between consecutive live Firebase GPS updates.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {intervalSeries.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed text-center text-xs text-muted-foreground p-4">
              At least two live GPS updates are needed to measure update cadence.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={intervalSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11 }} />
                <YAxis unit="s" tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <Bar dataKey="intervalSec" name="Update Interval (s)" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Online / Offline Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Fleet Online / Offline Distribution</CardTitle>
          <CardDescription>
            Current real-time status of registered fleet nodes (BUS1, BUS2).
          </CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={3}
              >
                {statusDistribution.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-4 -mt-4 text-xs">
            {statusDistribution.map((item) => (
              <span key={item.name} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}: <strong>{item.value}</strong>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Route-Wise Availability */}
      <Card>
        <CardHeader>
          <CardTitle>Route-Wise Bus Availability</CardTitle>
          <CardDescription>
            Assigned online vs offline buses across configured monitoring corridors.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          {routeAvailability.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
              No routes configured.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeAvailability}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="routeCode" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                <Tooltip />
                <Bar dataKey="Online" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Offline" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
