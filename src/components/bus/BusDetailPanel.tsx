import { AlertTriangle, Compass, Cpu, MapPin, Timer } from "lucide-react";
import type {
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
} from "@/types/transport";
import {
  formatClockTime,
  formatCoordinate,
  formatDeviceTimestamp,
  formatRelativeAge,
  formatSpeed,
} from "@/utils/formatters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BusStatusBadge } from "@/components/bus/BusStatusBadge";

interface BusDetailPanelProps {
  bus: NormalizedBusTelemetry | null;
  assignment?: BusRouteAssignment;
  route?: RouteDefinition | null;
}

export function BusDetailPanel({ bus, assignment, route }: BusDetailPanelProps) {
  if (!bus) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Select a bus from the map or fleet list to inspect live telemetry.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <span>{bus.displayName} Telemetry Inspection</span>
              <span className="font-mono text-xs font-normal text-muted-foreground">
                ({bus.dbId})
              </span>
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {route
                ? `Assigned: ${route.name} (${assignment?.direction ?? "forward"})`
                : "No route assigned"}
            </p>
          </div>
          <BusStatusBadge status={bus.status} />
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {bus.status === "online" ? "Live Coordinates" : "Last Known Coords"}
            </div>
            <p className="mt-1 font-mono text-xs font-semibold">
              {bus.hasValidCoordinates
                ? `${formatCoordinate(bus.latitude)}, ${formatCoordinate(bus.longitude)}`
                : "Unavailable"}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Compass className="h-3.5 w-3.5" />
              Speed & Heading
            </div>
            <p className="mt-1 text-xs font-semibold">
              {formatSpeed(bus.speedKmh)}
              {bus.bearingDegrees !== null ? ` · ${Math.round(bus.bearingDegrees)}°` : ""}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Timer className="h-3.5 w-3.5" />
              Freshness / Age
            </div>
            <p className="mt-1 text-xs font-semibold">
              {bus.ageSeconds !== null ? `${bus.ageSeconds}s ago` : "Unverified (static)"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {bus.lastObservedChangeMs
                ? formatRelativeAge(bus.lastObservedChangeMs)
                : "Waiting for change"}
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Cpu className="h-3.5 w-3.5" />
              Device Timestamp
            </div>
            <p className="mt-1 text-xs font-semibold truncate">
              {formatDeviceTimestamp(bus.rawTimestamp, bus.timestampKind, bus.epochMs)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Snapshot rx: {formatClockTime(bus.lastSnapshotReceivedMs)}
            </p>
          </div>
        </div>

        {bus.validationIssues.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Telemetry Validation Notes</p>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {bus.validationIssues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
