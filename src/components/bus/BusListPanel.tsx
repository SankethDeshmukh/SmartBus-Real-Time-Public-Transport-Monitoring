import { Clock, Gauge, MapPin, Radio } from "lucide-react";
import { BUS_REGISTRY } from "@/config/defaults";
import type {
  BusDatabaseId,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
} from "@/types/transport";
import {
  formatCoordinate,
  formatDeviceTimestamp,
  formatRelativeAge,
  formatSpeed,
} from "@/utils/formatters";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BusStatusBadge } from "@/components/bus/BusStatusBadge";

interface BusListPanelProps {
  buses: NormalizedBusTelemetry[];
  selectedBusId: BusDatabaseId | null;
  onSelectBus: (busId: BusDatabaseId) => void;
  routes: RouteDefinition[];
  assignments: Record<BusDatabaseId, BusRouteAssignment>;
}

export function BusListPanel({
  buses,
  selectedBusId,
  onSelectBus,
  routes,
  assignments,
}: BusListPanelProps) {
  const routeMap = new Map(routes.map((r) => [r.id, r]));

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-primary" />
            Tracked Fleet Units
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {buses.filter((b) => b.status === "online").length}/{buses.length} online
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {buses.map((bus) => {
          const isSelected = selectedBusId === bus.dbId;
          const assign = assignments[bus.dbId];
          const route = assign?.routeId ? routeMap.get(assign.routeId) : null;
          const accent = BUS_REGISTRY[bus.dbId].accentColor;

          return (
            <button
              key={bus.dbId}
              type="button"
              onClick={() => onSelectBus(bus.dbId)}
              className={cn(
                "w-full rounded-xl border p-3.5 text-left transition-all hover:bg-muted/40",
                isSelected
                  ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                  : "border-border bg-card"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: bus.status === "online" ? accent : "#64748b" }}
                  >
                    {bus.displayName.replace("BUS", "B")}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">
                        {bus.displayName}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {bus.dbId}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {route ? `${route.code} · ${assign.direction}` : "Unassigned route"}
                    </p>
                  </div>
                </div>
                <BusStatusBadge status={bus.status} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-2.5 text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Gauge className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-medium text-foreground">
                    {bus.status === "online" ? formatSpeed(bus.speedKmh) : "Stale"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {bus.lastObservedChangeMs
                      ? formatRelativeAge(bus.lastObservedChangeMs)
                      : bus.epochMs
                        ? formatRelativeAge(bus.epochMs)
                        : "Awaiting live tick"}
                  </span>
                </div>
              </div>

              {bus.hasValidCoordinates ? (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span>
                    {formatCoordinate(bus.latitude)}, {formatCoordinate(bus.longitude)}
                  </span>
                  {bus.status !== "online" && (
                    <span className="ml-auto font-sans text-[10px] font-medium text-rose-600">
                      Last known
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {bus.existsInDb
                    ? bus.validationIssues[0] ?? "Invalid GPS fix"
                    : "Waiting for unit registration in Firebase"}
                </p>
              )}

              {bus.existsInDb && (
                <p className="mt-1 text-[10px] text-muted-foreground truncate">
                  {formatDeviceTimestamp(bus.rawTimestamp, bus.timestampKind, bus.epochMs)}
                </p>
              )}
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
