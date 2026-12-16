import React, { useMemo } from "react";
import L from "leaflet";
import { CircleMarker, Marker, Polyline, Popup, Tooltip } from "react-leaflet";
import type { RouteDefinition, RouteDirection } from "@/types/transport";
import { getRoutePolyline } from "@/utils/geo";

interface RouteLayerProps {
  route: RouteDefinition | null;
  direction?: RouteDirection;
  passengerLocation?: { latitude: number; longitude: number; label: string } | null;
}

const passengerIcon = L.divIcon({
  html: `
    <div style="transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;">
      <div style="width:16px;height:16px;border-radius:9999px;background:#0f172a;border:3px solid #38bdf8;box-shadow:0 2px 8px rgba(15,23,42,0.35);"></div>
    </div>
  `,
  className: "",
  iconSize: [0, 0],
});

export const RouteLayer = React.memo(function RouteLayer({
  route,
  direction = "forward",
  passengerLocation,
}: RouteLayerProps) {
  const polyline = useMemo(
    () => (route ? getRoutePolyline(route, direction) : []),
    [route, direction]
  );

  return (
    <>
      {route && polyline.length >= 2 && (
        <Polyline
          positions={polyline}
          pathOptions={{
            color: route.verificationStatus === "verified" ? "#0284c7" : "#6366f1",
            weight: 4,
            opacity: 0.78,
            dashArray: route.verificationStatus === "verified" ? undefined : "8 6",
          }}
        />
      )}

      {route?.stops.map((stop) => (
        <CircleMarker
          key={stop.id}
          center={[stop.latitude, stop.longitude]}
          radius={5.5}
          pathOptions={{
            color: "#ffffff",
            weight: 2,
            fillColor: "#0f172a",
            fillOpacity: 0.9,
          }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <span className="text-xs font-medium">
              #{stop.sequence} {stop.name}
            </span>
          </Tooltip>
        </CircleMarker>
      ))}

      {passengerLocation && (
        <Marker
          position={[passengerLocation.latitude, passengerLocation.longitude]}
          icon={passengerIcon}
        >
          <Popup>
            <div className="p-2.5 text-xs">
              <p className="font-semibold text-slate-900">Your Reference Location</p>
              <p className="text-slate-600">{passengerLocation.label}</p>
            </div>
          </Popup>
        </Marker>
      )}
    </>
  );
});
