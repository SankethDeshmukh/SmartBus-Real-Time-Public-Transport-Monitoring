import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { LocateFixed, Maximize2, Navigation2, Eye, EyeOff } from "lucide-react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import { BELAGAVI_CENTER, BELAGAVI_DEFAULT_ZOOM } from "@/config/defaults";
import type {
  BusDatabaseId,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
  RouteDirection,
} from "@/types/transport";
import { Button } from "@/components/ui/button";
import { BusMarker } from "@/components/map/BusMarker";
import { RouteLayer } from "@/components/map/RouteLayer";

interface BelagaviMapProps {
  buses: NormalizedBusTelemetry[];
  selectedBusId: BusDatabaseId | null;
  onSelectBus: (busId: BusDatabaseId) => void;
  routes?: RouteDefinition[];
  assignments?: Record<BusDatabaseId, BusRouteAssignment>;
  highlightedRoute?: RouteDefinition | null;
  highlightedDirection?: RouteDirection;
  passengerLocation?: { latitude: number; longitude: number; label: string } | null;
  heightClassName?: string;
  showLastKnownDefault?: boolean;
}

function MapController({
  mapRef,
  focusPoints,
}: {
  mapRef: React.MutableRefObject<L.Map | null>;
  focusPoints: Array<[number, number]>;
}) {
  const map = useMap();
  const hasInitialFitted = useRef(false);

  useEffect(() => {
    mapRef.current = map;
  }, [map, mapRef]);

  useEffect(() => {
    if (!hasInitialFitted.current && focusPoints.length > 0) {
      hasInitialFitted.current = true;
      if (focusPoints.length === 1) {
        map.setView(focusPoints[0], 14, { animate: false });
      } else {
        map.fitBounds(L.latLngBounds(focusPoints), { padding: [48, 48], maxZoom: 15 });
      }
    }
  }, [focusPoints, map]);

  return null;
}

export function BelagaviMap({
  buses,
  selectedBusId,
  onSelectBus,
  routes = [],
  assignments,
  highlightedRoute = null,
  highlightedDirection = "forward",
  passengerLocation = null,
  heightClassName = "h-[520px]",
  showLastKnownDefault = false,
}: BelagaviMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const [showLastKnownOffline, setShowLastKnownOffline] = useState(showLastKnownDefault);

  const routeMap = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes]
  );

  const visibleBuses = useMemo(() => {
    return buses.filter((b) => {
      if (!b.hasValidCoordinates || b.latitude === null || b.longitude === null) {
        return false;
      }
      if (b.status === "online") return true;
      return showLastKnownOffline;
    });
  }, [buses, showLastKnownOffline]);

  const offlineWithCoordsCount = useMemo(
    () =>
      buses.filter(
        (b) =>
          b.status !== "online" &&
          b.hasValidCoordinates &&
          b.latitude !== null &&
          b.longitude !== null
      ).length,
    [buses]
  );

  const focusPoints = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (const b of visibleBuses) {
      if (b.latitude !== null && b.longitude !== null) {
        pts.push([b.latitude, b.longitude]);
      }
    }
    if (passengerLocation) {
      pts.push([passengerLocation.latitude, passengerLocation.longitude]);
    }
    return pts;
  }, [visibleBuses, passengerLocation]);

  const handleFitAll = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const targetPts: Array<[number, number]> = [];
    for (const b of visibleBuses) {
      if (b.latitude !== null && b.longitude !== null) {
        targetPts.push([b.latitude, b.longitude]);
      }
    }
    if (passengerLocation) {
      targetPts.push([passengerLocation.latitude, passengerLocation.longitude]);
    }
    if (highlightedRoute) {
      for (const s of highlightedRoute.stops) {
        targetPts.push([s.latitude, s.longitude]);
      }
    }

    if (targetPts.length === 0) {
      map.setView(BELAGAVI_CENTER, BELAGAVI_DEFAULT_ZOOM, { animate: true });
      return;
    }
    if (targetPts.length === 1) {
      map.setView(targetPts[0], 15, { animate: true });
      return;
    }
    map.fitBounds(L.latLngBounds(targetPts), { padding: [48, 48], maxZoom: 15 });
  }, [visibleBuses, passengerLocation, highlightedRoute]);

  const handleFocusSelected = useCallback(() => {
    const map = mapRef.current;
    if (!map || !selectedBusId) return;
    const bus = buses.find((b) => b.dbId === selectedBusId);
    if (bus?.hasValidCoordinates && bus.latitude !== null && bus.longitude !== null) {
      map.setView([bus.latitude, bus.longitude], 15, { animate: true });
    }
  }, [buses, selectedBusId]);

  const handleResetBelagavi = useCallback(() => {
    mapRef.current?.setView(BELAGAVI_CENTER, BELAGAVI_DEFAULT_ZOOM, { animate: true });
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl border bg-card shadow-sm">
      {/* Top-right floating map controls */}
      <div className="absolute right-3 top-3 z-[400] flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="bg-white/95 backdrop-blur-sm shadow-sm"
          onClick={handleFitAll}
          title="Fit all active buses and route points"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Fit All</span>
        </Button>

        {selectedBusId && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="bg-white/95 backdrop-blur-sm shadow-sm"
            onClick={handleFocusSelected}
            title="Center on selected bus"
          >
            <Navigation2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Focus Selected</span>
          </Button>
        )}

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="bg-white/95 backdrop-blur-sm shadow-sm"
          onClick={handleResetBelagavi}
          title="Center on Belagavi city"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Belagavi</span>
        </Button>

        {offlineWithCoordsCount > 0 && (
          <Button
            type="button"
            size="sm"
            variant={showLastKnownOffline ? "secondary" : "outline"}
            className="bg-white/95 backdrop-blur-sm shadow-sm"
            onClick={() => setShowLastKnownOffline((v) => !v)}
            title="Toggle last-known coordinates for offline buses (clearly separated from live positions)"
          >
            {showLastKnownOffline ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span className="text-xs">
              {showLastKnownOffline ? "Hide Last Known" : "Show Last Known"}
            </span>
          </Button>
        )}
      </div>

      {/* Map Canvas */}
      <div className={heightClassName}>
        <MapContainer
          center={BELAGAVI_CENTER}
          zoom={BELAGAVI_DEFAULT_ZOOM}
          className="h-full w-full"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapController mapRef={mapRef} focusPoints={focusPoints} />

          <RouteLayer
            route={highlightedRoute}
            direction={highlightedDirection}
            passengerLocation={passengerLocation}
          />

          {visibleBuses.map((bus) => {
            const routeId = assignments?.[bus.dbId]?.routeId;
            const assignedRoute = routeId ? routeMap.get(routeId) ?? null : null;
            return (
              <BusMarker
                key={bus.dbId}
                bus={bus}
                isSelected={selectedBusId === bus.dbId}
                assignedRoute={assignedRoute}
                onSelect={() => onSelectBus(bus.dbId)}
              />
            );
          })}
        </MapContainer>
      </div>

      {/* Bottom Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/90 px-4 py-2.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
            BUS1 (Live)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-600" />
            BUS2 (Live)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500 ring-1 ring-dashed ring-slate-400" />
            Offline / Last Known (Not Live)
          </span>
          {highlightedRoute && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-indigo-500" />
              Selected Corridor & Stops
            </span>
          )}
          {passengerLocation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-900 ring-2 ring-sky-400" />
              Passenger Location
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-500">
          OpenStreetMap · Belagavi City Focus
        </span>
      </div>
    </div>
  );
}
