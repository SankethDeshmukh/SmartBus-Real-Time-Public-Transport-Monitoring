import { useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTransport } from "@/context/TransportContext";
import { Alert } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { BelagaviMap } from "@/components/map/BelagaviMap";
import { BusListPanel } from "@/components/bus/BusListPanel";
import { BusDetailPanel } from "@/components/bus/BusDetailPanel";

export function LiveTrackingPage() {
  const {
    buses,
    routes,
    assignments,
    selectedBusId,
    setSelectedBusId,
    firebaseError,
    isLoadingInitial,
  } = useTransport();

  const [overlayRouteId, setOverlayRouteId] = useState<string>("auto");

  const selectedBus = useMemo(
    () => buses.find((b) => b.dbId === selectedBusId) ?? null,
    [buses, selectedBusId]
  );

  const selectedAssign = selectedBus ? assignments[selectedBus.dbId] : undefined;

  const highlightedRoute = useMemo(() => {
    if (overlayRouteId === "none") return null;
    if (overlayRouteId === "auto") {
      return selectedAssign?.routeId
        ? routes.find((r) => r.id === selectedAssign.routeId) ?? null
        : null;
    }
    return routes.find((r) => r.id === overlayRouteId) ?? null;
  }, [overlayRouteId, selectedAssign, routes]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Live Bus Tracking</h2>
          <p className="text-sm text-muted-foreground">
            Interactive Belagavi fleet map subscribed to Firebase Realtime Database (~2s ESP32
            cadence).
          </p>
        </div>

        <div className="w-full sm:w-72 space-y-1">
          <Label htmlFor="route-overlay">Corridor Overlay</Label>
          <Select
            id="route-overlay"
            value={overlayRouteId}
            onChange={(e) => setOverlayRouteId(e.target.value)}
          >
            <option value="auto">Auto (Follow Selected Bus Route)</option>
            <option value="none">None (Map Markers Only)</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code}: {r.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {firebaseError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold">Firebase Realtime Listener Error</p>
            <p>{firebaseError}</p>
          </div>
        </Alert>
      )}

      {isLoadingInitial ? (
        <div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">
          Connecting to Firebase Realtime Database and loading Belagavi map...
        </div>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <BelagaviMap
                buses={buses}
                selectedBusId={selectedBusId}
                onSelectBus={setSelectedBusId}
                routes={routes}
                assignments={assignments}
                highlightedRoute={highlightedRoute}
                highlightedDirection={selectedAssign?.direction ?? "forward"}
                heightClassName="h-[540px]"
                showLastKnownDefault
              />
            </div>
            <div>
              <BusListPanel
                buses={buses}
                selectedBusId={selectedBusId}
                onSelectBus={setSelectedBusId}
                routes={routes}
                assignments={assignments}
              />
            </div>
          </div>

          <BusDetailPanel
            bus={selectedBus}
            assignment={selectedAssign}
            route={
              selectedAssign?.routeId
                ? routes.find((r) => r.id === selectedAssign.routeId) ?? null
                : null
            }
          />
        </>
      )}
    </div>
  );
}
