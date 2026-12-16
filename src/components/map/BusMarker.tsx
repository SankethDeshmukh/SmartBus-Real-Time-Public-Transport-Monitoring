import React, { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { Marker, Popup } from "react-leaflet";
import { BUS_REGISTRY } from "@/config/defaults";
import type { NormalizedBusTelemetry, RouteDefinition } from "@/types/transport";
import {
  formatCoordinate,
  formatDeviceTimestamp,
  formatRelativeAge,
  formatSpeed,
} from "@/utils/formatters";
import { BusStatusBadge } from "@/components/bus/BusStatusBadge";

interface BusMarkerProps {
  bus: NormalizedBusTelemetry;
  isSelected: boolean;
  assignedRoute?: RouteDefinition | null;
  onSelect: () => void;
}

function createBusDivIcon(
  bus: NormalizedBusTelemetry,
  isSelected: boolean
): L.DivIcon {
  const isOnline = bus.status === "online";
  const accent = BUS_REGISTRY[bus.dbId].accentColor;
  const bg = isOnline ? accent : "#64748b";
  const ring = isSelected ? "0 0 0 4px rgba(14, 165, 233, 0.35)" : "0 4px 12px rgba(15, 23, 42, 0.25)";
  const speedText =
    isOnline && bus.speedKmh !== null ? `${Math.round(bus.speedKmh)} km/h` : "LAST KNOWN";
  const opacity = isOnline ? "1" : "0.78";
  const borderStyle = isOnline ? "2px solid #ffffff" : "2px dashed #ffffff";

  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;opacity:${opacity};transform:translate(-50%,-100%);">
      <div style="background:${bg};color:#fff;border:${borderStyle};border-radius:10px;padding:4px 8px;box-shadow:${ring};display:flex;align-items:center;gap:5px;white-space:nowrap;font-family:Inter,system-ui,sans-serif;">
        <span style="width:7px;height:7px;border-radius:9999px;background:${
          isOnline ? "#4ade80" : "#cbd5e1"
        };display:inline-block;"></span>
        <span style="font-size:11px;font-weight:700;letter-spacing:0.02em;">${bus.displayName}</span>
        <span style="font-size:10px;opacity:0.9;border-left:1px solid rgba(255,255,255,0.35);padding-left:5px;">${speedText}</span>
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${bg};margin-top:-1px;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: "bus-marker-smooth",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -34],
  });
}

export const BusMarker = React.memo(function BusMarker({
  bus,
  isSelected,
  assignedRoute,
  onSelect,
}: BusMarkerProps) {
  const markerRef = useRef<L.Marker | null>(null);

  const icon = useMemo(
    () => createBusDivIcon(bus, isSelected),
    [bus.dbId, bus.displayName, bus.status, bus.speedKmh, isSelected]
  );

  // Smoothly update coordinates without unmounting the Leaflet marker
  useEffect(() => {
    if (
      markerRef.current &&
      bus.latitude !== null &&
      bus.longitude !== null
    ) {
      markerRef.current.setLatLng([bus.latitude, bus.longitude]);
    }
  }, [bus.latitude, bus.longitude]);

  if (!bus.hasValidCoordinates || bus.latitude === null || bus.longitude === null) {
    return null;
  }

  return (
    <Marker
      ref={markerRef}
      position={[bus.latitude, bus.longitude]}
      icon={icon}
      eventHandlers={{
        click: onSelect,
      }}
    >
      <Popup>
        <div className="p-3.5 text-slate-900 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold leading-tight">{bus.displayName}</p>
              <p className="text-[11px] text-slate-500 font-mono">{bus.dbId}</p>
            </div>
            <BusStatusBadge status={bus.status} />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-xs">
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">Speed</span>
              <span className="font-semibold">
                {bus.status === "online" ? formatSpeed(bus.speedKmh) : "Stale"}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">Last Seen</span>
              <span className="font-semibold">
                {bus.lastObservedChangeMs
                  ? formatRelativeAge(bus.lastObservedChangeMs)
                  : bus.epochMs
                    ? formatRelativeAge(bus.epochMs)
                    : "No live update"}
              </span>
            </div>
          </div>

          <div className="space-y-1 text-[11px] text-slate-600">
            <div>
              <span className="font-medium text-slate-800">Coordinates: </span>
              <span className="font-mono">
                {formatCoordinate(bus.latitude)}, {formatCoordinate(bus.longitude)}
              </span>
            </div>
            <div>
              <span className="font-medium text-slate-800">Timestamp: </span>
              <span>
                {formatDeviceTimestamp(
                  bus.rawTimestamp,
                  bus.timestampKind,
                  bus.epochMs
                )}
              </span>
            </div>
            {assignedRoute && (
              <div>
                <span className="font-medium text-slate-800">Route: </span>
                <span>{assignedRoute.name}</span>
              </div>
            )}
          </div>
        </div>
      </Popup>
    </Marker>
  );
});
