import { useMemo, useState } from "react";
import {
  AlertCircle,
  Clock,
  Compass,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
} from "lucide-react";
import { BELAGAVI_REFERENCE_LOCATIONS } from "@/config/defaults";
import { useTransport } from "@/context/TransportContext";
import type { RouteDirection } from "@/types/transport";
import { formatDistanceMeters, formatRelativeAge, formatSpeed } from "@/utils/formatters";
import { evaluateNearestBus } from "@/utils/geo";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { BelagaviMap } from "@/components/map/BelagaviMap";
import { BusStatusBadge } from "@/components/bus/BusStatusBadge";

export function PassengerPortalPage() {
  const {
    buses,
    routes,
    assignments,
    selectedBusId,
    setSelectedBusId,
    firebaseError,
  } = useTransport();

  const [selectedRouteId, setSelectedRouteId] = useState<string>("all");
  const [selectedDirection, setSelectedDirection] = useState<RouteDirection>("forward");
  const [passengerLocation, setPassengerLocation] = useState<{
    latitude: number;
    longitude: number;
    label: string;
    source: "gps" | "stop";
  } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? null,
    [routes, selectedRouteId]
  );

  const filteredBuses = useMemo(() => {
    if (selectedRouteId === "all") return buses;
    return buses.filter(
      (b) =>
        assignments[b.dbId]?.routeId === selectedRouteId &&
        assignments[b.dbId]?.direction === selectedDirection
    );
  }, [buses, selectedRouteId, selectedDirection, assignments]);

  const nearestBus = useMemo(() => {
    if (!passengerLocation) return null;
    return evaluateNearestBus(
      passengerLocation.latitude,
      passengerLocation.longitude,
      filteredBuses,
      selectedRoute,
      selectedDirection
    );
  }, [passengerLocation, filteredBuses, selectedRoute, selectedDirection]);

  const handleRequestGeolocation = () => {
    if (!("geolocation" in navigator)) {
      setGeoStatus("Browser geolocation is not supported. Please select a Belagavi stop below.");
      return;
    }
    setGeoLoading(true);
    setGeoStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        setPassengerLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          label: "Your current GPS location",
          source: "gps",
        });
        setGeoStatus("Using your device location.");
      },
      (err) => {
        setGeoLoading(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Choose a Belagavi stop or landmark below instead."
            : "Could not obtain GPS position. Choose a Belagavi stop or landmark below.";
        setGeoStatus(msg);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSelectFallbackStop = (stopKey: string) => {
    if (!stopKey) {
      setPassengerLocation(null);
      return;
    }
    if (stopKey.startsWith("route:") && selectedRoute) {
      const stopId = stopKey.replace("route:", "");
      const stop = selectedRoute.stops.find((s) => s.id === stopId);
      if (stop) {
        setPassengerLocation({
          latitude: stop.latitude,
          longitude: stop.longitude,
          label: stop.name,
          source: "stop",
        });
        setGeoStatus(`Reference location set to ${stop.name}.`);
      }
      return;
    }
    const refStop = BELAGAVI_REFERENCE_LOCATIONS.find((s) => s.id === stopKey);
    if (refStop) {
      setPassengerLocation({
        latitude: refStop.latitude,
        longitude: refStop.longitude,
        label: `${refStop.name} (${refStop.area})`,
        source: "stop",
      });
      setGeoStatus(`Reference location set to ${refStop.name}.`);
    }
  };

  const onlineBuses = filteredBuses.filter((b) => b.status === "online");
  const selectedBus = buses.find((b) => b.dbId === selectedBusId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="default" className="mb-2">
            Public Passenger Portal · No Account Required
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Live Belagavi Bus Finder
          </h2>
          <p className="text-sm text-muted-foreground">
            Track live buses in Belagavi, filter by corridor, and check nearest available bus
            distances.
          </p>
        </div>
      </div>

      {firebaseError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to connect to live telemetry</p>
            <p className="text-xs opacity-90">{firebaseError}</p>
          </div>
        </Alert>
      )}

      {/* Passenger Controls */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="passenger-route">Select Corridor / Route</Label>
              <Select
                id="passenger-route"
                value={selectedRouteId}
                onChange={(e) => setSelectedRouteId(e.target.value)}
              >
                <option value="all">All Monitored Buses (Citywide)</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code}: {r.name}
                  </option>
                ))}
              </Select>
              {selectedRoute?.verificationStatus === "unverified_pilot" && (
                <p className="text-[11px] text-amber-700">
                  Unverified pilot corridor template — ETA is approximate when live speed is
                  available.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="passenger-direction">Travel Direction</Label>
              <Select
                id="passenger-direction"
                value={selectedDirection}
                disabled={selectedRouteId === "all"}
                onChange={(e) => setSelectedDirection(e.target.value as RouteDirection)}
              >
                <option value="forward">
                  {selectedRoute ? selectedRoute.directionLabelForward : "Forward"}
                </option>
                <option value="reverse">
                  {selectedRoute ? selectedRoute.directionLabelReverse : "Reverse"}
                </option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Your Boarding Location</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  onClick={handleRequestGeolocation}
                  disabled={geoLoading}
                >
                  <LocateFixed className="h-4 w-4" />
                  {geoLoading ? "Locating..." : "Use My GPS"}
                </Button>
                <Select
                  aria-label="Choose Belagavi stop fallback"
                  defaultValue=""
                  onChange={(e) => handleSelectFallbackStop(e.target.value)}
                >
                  <option value="">Or choose Belagavi stop...</option>
                  {selectedRoute &&
                    selectedRoute.stops.map((s) => (
                      <option key={s.id} value={`route:${s.id}`}>
                        Stop #{s.sequence}: {s.name}
                      </option>
                    ))}
                  {BELAGAVI_REFERENCE_LOCATIONS.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </Select>
              </div>
              {geoStatus && <p className="text-[11px] text-muted-foreground">{geoStatus}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Map + Nearest Bus & Bus List */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BelagaviMap
            buses={filteredBuses}
            selectedBusId={selectedBusId}
            onSelectBus={setSelectedBusId}
            routes={routes}
            assignments={assignments}
            highlightedRoute={selectedRoute}
            highlightedDirection={selectedDirection}
            passengerLocation={passengerLocation}
            heightClassName="h-[480px]"
          />
        </div>

        <div className="space-y-4">
          {/* Nearest Bus Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Navigation className="h-4 w-4 text-primary" />
                Nearest Available Bus
              </CardTitle>
              <CardDescription>
                {passengerLocation
                  ? `From ${passengerLocation.label}`
                  : "Enable GPS or select a stop to identify the closest live bus."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!passengerLocation ? (
                <p className="text-xs text-muted-foreground">
                  No reference location selected yet.
                </p>
              ) : !nearestBus ? (
                <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  No online buses are currently transmitting live GPS coordinates for your
                  selection. Offline buses are excluded so stale locations are never shown as live.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-bold">{nearestBus.bus.displayName}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatSpeed(nearestBus.bus.speedKmh)}
                      </p>
                    </div>
                    <BusStatusBadge status={nearestBus.bus.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-xs">
                    <div>
                      <span className="text-[11px] text-muted-foreground block">
                        {nearestBus.routeAwareMeters !== null
                          ? "Corridor Distance"
                          : "Direct Distance"}
                      </span>
                      <span className="font-semibold">
                        {formatDistanceMeters(
                          nearestBus.routeAwareMeters ?? nearestBus.straightLineMeters
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">
                        Arrival Estimate
                      </span>
                      <span className="font-semibold">{nearestBus.etaLabel}</span>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {nearestBus.confidenceNote}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Live / Available Buses List */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <RouteIcon className="h-4 w-4 text-primary" />
                  Buses ({onlineBuses.length} live)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {filteredBuses.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No buses are assigned to this route and direction.
                </p>
              ) : (
                filteredBuses.map((bus) => {
                  const assign = assignments[bus.dbId];
                  const route = routes.find((r) => r.id === assign?.routeId);
                  return (
                    <button
                      key={bus.dbId}
                      type="button"
                      onClick={() => setSelectedBusId(bus.dbId)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        selectedBusId === bus.dbId
                          ? "border-primary bg-primary/[0.04]"
                          : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">{bus.displayName}</span>
                        <BusStatusBadge status={bus.status} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {route ? route.name : "Unassigned route"}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Compass className="h-3 w-3" />
                          {bus.status === "online" ? formatSpeed(bus.speedKmh) : "Not live"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {bus.lastObservedChangeMs
                            ? formatRelativeAge(bus.lastObservedChangeMs)
                            : bus.epochMs
                              ? formatRelativeAge(bus.epochMs)
                              : "No live signal"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          {selectedBus && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Selected: {selectedBus.displayName}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <p>
                  Status: <strong className="text-foreground">{selectedBus.status}</strong>
                </p>
                <p>
                  Speed:{" "}
                  <strong className="text-foreground">
                    {selectedBus.status === "online"
                      ? formatSpeed(selectedBus.speedKmh)
                      : "Unavailable (offline)"}
                  </strong>
                </p>
                {selectedBus.status !== "online" && (
                  <p className="text-[11px]">
                    Last known GPS coordinates are hidden from the live passenger layer to avoid
                    misleading stale positions.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
