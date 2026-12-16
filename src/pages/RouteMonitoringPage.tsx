import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Trash2,
} from "lucide-react";
import { BUS_REGISTRY, REGISTERED_BUS_IDS } from "@/config/defaults";
import { useTransport } from "@/context/TransportContext";
import { DEFAULT_PILOT_ROUTES } from "@/data/routes";
import type {
  RouteDefinition,
  RouteDirection,
  RouteStop,
} from "@/types/transport";
import { formatClockTime, formatRelativeAge } from "@/utils/formatters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function RouteMonitoringPage() {
  const {
    buses,
    routes,
    setRoutes,
    assignments,
    updateBusAssignment,
    thresholds,
    updateThresholds,
    bunchingAnalysis,
    gapAssessments,
  } = useTransport();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newOrigin, setNewOrigin] = useState("");
  const [newDest, setNewDest] = useState("");
  const [newInterval, setNewInterval] = useState("20");
  const [newStopsText, setNewStopsText] = useState(
    "Stop 1, 15.8400, 74.4950\nStop 2, 15.8500, 74.5020\nStop 3, 15.8580, 74.5060"
  );
  const [newVerified, setNewVerified] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newCode.trim() || !newName.trim() || !newOrigin.trim() || !newDest.trim()) {
      setFormError("Route code, name, origin, and destination are required.");
      return;
    }

    const parsedStops: RouteStop[] = [];
    const lines = newStopsText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(",").map((p) => p.trim());
      if (parts.length < 3) {
        setFormError(
          `Stop line ${i + 1} must be formatted as: Stop Name, Latitude, Longitude`
        );
        return;
      }
      const lat = Number(parts[1]);
      const lng = Number(parts[2]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90) {
        setFormError(`Invalid coordinates on stop line ${i + 1}.`);
        return;
      }
      parsedStops.push({
        id: `stop-${Date.now()}-${i}`,
        name: parts[0],
        latitude: lat,
        longitude: lng,
        sequence: i + 1,
      });
    }

    if (parsedStops.length < 2) {
      setFormError("Provide at least 2 stops to define a route corridor.");
      return;
    }

    const intervalNum = Number(newInterval);
    const created: RouteDefinition = {
      id: `route-${Date.now()}`,
      code: newCode.trim().toUpperCase(),
      name: newName.trim(),
      origin: newOrigin.trim(),
      destination: newDest.trim(),
      directionLabelForward: `${newOrigin.trim()} → ${newDest.trim()}`,
      directionLabelReverse: `${newDest.trim()} → ${newOrigin.trim()}`,
      stops: parsedStops,
      expectedIntervalMinutes:
        Number.isFinite(intervalNum) && intervalNum > 0 ? intervalNum : null,
      verificationStatus: newVerified ? "verified" : "unverified_pilot",
    };

    setRoutes((prev) => [...prev, created]);
    setNewCode("");
    setNewName("");
    setNewOrigin("");
    setNewDest("");
    setShowAddForm(false);
  };

  const handleExportRoutes = () => {
    const blob = new Blob([JSON.stringify(routes, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "belagavi-routes-config.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Route Monitoring, Bunching & Gap Analysis
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage fixed route corridors, associate fleet units, and monitor bus bunching &
            service gaps.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportRoutes}>
            <Download className="h-4 w-4" />
            Export Routes JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRoutes(DEFAULT_PILOT_ROUTES)}
          >
            <RotateCcw className="h-4 w-4" />
            Reset Pilot Templates
          </Button>
          <Button size="sm" onClick={() => setShowAddForm((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showAddForm ? "Close Form" : "Add Route"}
          </Button>
        </div>
      </div>

      {/* Add Route Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add Configurable Fixed Route</CardTitle>
            <CardDescription>
              Add verified official Belagavi bus route stops and expected headway intervals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRoute} className="space-y-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span className="text-xs">{formError}</span>
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Route ID / Code</Label>
                  <Input
                    placeholder="e.g. BGM-101"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Route Name</Label>
                  <Input
                    placeholder="e.g. CBT – Tilakwadi"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Starting Point</Label>
                  <Input
                    placeholder="Origin stop"
                    value={newOrigin}
                    onChange={(e) => setNewOrigin(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Destination</Label>
                  <Input
                    placeholder="Destination stop"
                    value={newDest}
                    onChange={(e) => setNewDest(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Ordered Stops (one per line: Name, Latitude, Longitude)</Label>
                  <textarea
                    rows={4}
                    className="w-full rounded-lg border border-input bg-card p-2.5 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={newStopsText}
                    onChange={(e) => setNewStopsText(e.target.value)}
                  />
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Expected Service Interval (minutes)</Label>
                    <Input
                      type="number"
                      min={5}
                      max={180}
                      value={newInterval}
                      onChange={(e) => setNewInterval(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium pt-2">
                    <input
                      type="checkbox"
                      checked={newVerified}
                      onChange={(e) => setNewVerified(e.target.checked)}
                      className="rounded border-input"
                    />
                    Mark as officially verified Belagavi route survey data
                  </label>
                </div>
              </div>

              <Button type="submit">Save Route to Registry</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Bus Assignment Panel */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RouteIcon className="h-4 w-4 text-primary" />
            Fleet-to-Route Association
          </CardTitle>
          <CardDescription>
            Associate registered GPS trackers with fixed routes and travel directions for
            bunching and arrival estimation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {REGISTERED_BUS_IDS.map((busId) => {
              const bus = buses.find((b) => b.dbId === busId);
              const assign = assignments[busId];
              const reg = BUS_REGISTRY[busId];
              return (
                <div key={busId} className="rounded-xl border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-sm">{reg.displayName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {reg.hardwareLabel}
                      </p>
                    </div>
                    <Badge variant={bus?.status === "online" ? "success" : "neutral"}>
                      {bus?.status ?? "unknown"}
                    </Badge>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Assigned Route</Label>
                      <Select
                        value={assign.routeId ?? ""}
                        onChange={(e) =>
                          updateBusAssignment(busId, {
                            ...assign,
                            routeId: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Unassigned</option>
                        {routes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.code}: {r.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label>Direction of Travel</Label>
                      <Select
                        value={assign.direction}
                        disabled={!assign.routeId}
                        onChange={(e) =>
                          updateBusAssignment(busId, {
                            ...assign,
                            direction: e.target.value as RouteDirection,
                          })
                        }
                      >
                        <option value="forward">Forward</option>
                        <option value="reverse">Reverse</option>
                      </Select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Problem A: Bus Bunching Detection Module */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Bus Bunching Detection (Problem A)
              </CardTitle>
              <CardDescription>
                Monitors buses on the same route & direction for insufficient separation,
                accounting for GPS drift ({thresholds.gpsDriftNoiseMeters} m noise floor) and
                stale readings.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Label htmlFor="bunch-dist" className="whitespace-nowrap">
                Dist (m):
              </Label>
              <Input
                id="bunch-dist"
                type="number"
                className="w-20 h-8"
                min={50}
                max={5000}
                value={thresholds.bunchingDistanceMeters}
                onChange={(e) =>
                  updateThresholds({
                    bunchingDistanceMeters: Math.max(50, Number(e.target.value) || 350),
                  })
                }
              />
              <Label htmlFor="bunch-headway" className="whitespace-nowrap">
                Headway (min):
              </Label>
              <Input
                id="bunch-headway"
                type="number"
                className="w-16 h-8"
                min={1}
                max={30}
                value={thresholds.bunchingHeadwayMinutes}
                onChange={(e) =>
                  updateThresholds({
                    bunchingHeadwayMinutes: Math.max(1, Number(e.target.value) || 3),
                  })
                }
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!bunchingAnalysis.isAnalysisAvailable ? (
            <Alert variant="info">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold">Bunching Analysis Unavailable</p>
                <p className="mt-0.5">{bunchingAnalysis.unavailableReason}</p>
              </div>
            </Alert>
          ) : bunchingAnalysis.alerts.length === 0 ? (
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold">No Bus Bunching Detected</p>
                <p className="mt-0.5">
                  Evaluated {bunchingAnalysis.evaluatedPairs} active same-route pair(s). Bus
                  spacing meets configured thresholds.
                </p>
              </div>
            </Alert>
          ) : (
            bunchingAnalysis.alerts.map((alert) => (
              <Alert key={alert.id} variant="destructive">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-bold">BUS BUNCHING DETECTED</p>
                  <p>{alert.summary}</p>
                  <div className="flex flex-wrap gap-4 pt-1 font-medium">
                    <span>Buses: {alert.busIds.join(" & ")}</span>
                    <span>Route: {alert.routeName}</span>
                    <span>Distance: {alert.distanceMeters} m</span>
                    <span>
                      Est. Time Gap:{" "}
                      {alert.estimatedTimeGapMinutes !== null
                        ? `${alert.estimatedTimeGapMinutes} min`
                        : "Unavailable (low speed)"}
                    </span>
                    <span>Detected: {formatClockTime(alert.detectedAtMs)}</span>
                  </div>
                </div>
              </Alert>
            ))
          )}
        </CardContent>
      </Card>

      {/* Problem B: Long Bus Gap Monitoring */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Long Bus Service Gap Monitoring (Problem B)
              </CardTitle>
              <CardDescription>
                IMPORTANT: A GPS tracker disconnection alone does not confirm absence of
                physical bus service. Results below are labeled as monitoring estimates.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Label htmlFor="gap-warn" className="whitespace-nowrap">
                Warn (min):
              </Label>
              <Input
                id="gap-warn"
                type="number"
                className="w-16 h-8"
                min={5}
                max={180}
                value={thresholds.longGapWarningMinutes}
                onChange={(e) =>
                  updateThresholds({
                    longGapWarningMinutes: Math.max(5, Number(e.target.value) || 30),
                  })
                }
              />
              <Label htmlFor="gap-crit" className="whitespace-nowrap">
                Critical (min):
              </Label>
              <Input
                id="gap-crit"
                type="number"
                className="w-16 h-8"
                min={10}
                max={240}
                value={thresholds.longGapCriticalMinutes}
                onChange={(e) =>
                  updateThresholds({
                    longGapCriticalMinutes: Math.max(10, Number(e.target.value) || 55),
                  })
                }
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Route</TableHead>
                <TableHead>Last Bus Observed</TableHead>
                <TableHead>Time Since Last Bus</TableHead>
                <TableHead>Expected Interval</TableHead>
                <TableHead>Status & Severity</TableHead>
                <TableHead>Assessment Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gapAssessments.map((g) => (
                <TableRow key={g.routeId}>
                  <TableCell className="font-medium">
                    <div>{g.routeName}</div>
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {g.verificationStatus === "verified" ? "Verified" : "Unverified Pilot"}
                    </Badge>
                  </TableCell>
                  <TableCell>{g.lastBusObserved ?? "None in session"}</TableCell>
                  <TableCell>
                    {g.timeSinceLastBusMinutes !== null
                      ? `${g.timeSinceLastBusMinutes} min`
                      : "Unavailable"}
                    {g.lastObservationMs && (
                      <div className="text-[11px] text-muted-foreground">
                        {formatRelativeAge(g.lastObservationMs)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {g.expectedIntervalMinutes
                      ? `${g.expectedIntervalMinutes} min`
                      : "Not configured"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        g.severity === "normal"
                          ? "success"
                          : g.severity === "warning"
                            ? "warning"
                            : g.severity === "critical"
                              ? "destructive"
                              : "neutral"
                      }
                    >
                      {g.severity.toUpperCase()}
                    </Badge>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Monitoring Estimate
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs">
                    {g.reason}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Configured Route Registry Table */}
      <Card>
        <CardHeader>
          <CardTitle>Configured Route Registry</CardTitle>
          <CardDescription>
            Official Belagavi routes should be added/verified here before production use.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Corridor</TableHead>
                <TableHead>Stops</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routes.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs font-semibold">{r.code}</TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{r.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.origin} ↔ {r.destination}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {r.stops.length} stops
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        r.verificationStatus === "verified" ? "success" : "warning"
                      }
                    >
                      {r.verificationStatus === "verified"
                        ? "Verified Survey"
                        : "Unverified Pilot Template"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setRoutes((prev) => prev.filter((item) => item.id !== r.id))
                      }
                      title="Delete route"
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
