import { Database, Download, Trash2 } from "lucide-react";
import { useTransport } from "@/context/TransportContext";
import { formatDateTime } from "@/utils/formatters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TelemetryCharts } from "@/components/analytics/TelemetryCharts";

export function BusAnalyticsPage() {
  const {
    buses,
    routes,
    assignments,
    sessionTelemetry,
    sessionAlerts,
    clearSessionHistory,
  } = useTransport();

  const handleExportCsv = () => {
    const headers = [
      "recordedAtISO",
      "busId",
      "displayName",
      "latitude",
      "longitude",
      "speedKmh",
      "rawTimestamp",
      "updateIntervalSec",
    ];
    const rows = sessionTelemetry.map((pt) =>
      [
        new Date(pt.recordedAtMs).toISOString(),
        pt.busId,
        pt.displayName,
        pt.latitude,
        pt.longitude,
        pt.speedKmh,
        pt.rawTimestamp ?? "",
        pt.updateIntervalSec ?? "",
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `belagavi-session-telemetry-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Bus Analytics</h2>
          <p className="text-sm text-muted-foreground">
            Live session charts built strictly from observed Firebase updates. Historical
            charts populate as real ESP32 updates arrive.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={sessionTelemetry.length === 0}
          >
            <Download className="h-4 w-4" />
            Export Session CSV ({sessionTelemetry.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={clearSessionHistory}
            disabled={sessionTelemetry.length === 0 && sessionAlerts.length === 0}
          >
            <Trash2 className="h-4 w-4" />
            Clear Session Buffer
          </Button>
        </div>
      </div>

      <TelemetryCharts
        buses={buses}
        routes={routes}
        assignments={assignments}
        sessionTelemetry={sessionTelemetry}
      />

      {/* Bunching & Long-Gap / Status Alert Log */}
      <Card>
        <CardHeader>
          <CardTitle>Session Event & Alert Log</CardTitle>
          <CardDescription>
            Real-time bunching detections and online/offline transitions observed during
            this session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessionAlerts.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
              No bunching or status transition alerts observed in this session yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sessionAlerts.map((evt) => (
                <div
                  key={evt.id}
                  className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          evt.severity === "critical"
                            ? "destructive"
                            : evt.severity === "warning"
                              ? "warning"
                              : "default"
                        }
                      >
                        {evt.type}
                      </Badge>
                      <span className="font-semibold text-xs">{evt.title}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{evt.detail}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {formatDateTime(evt.timestampMs)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Honest Documentation of Required Historical DB Structure */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Persistent Historical Analytics Architecture Note
          </CardTitle>
          <CardDescription>
            The existing Firebase path (<span className="font-mono">buses/BUS01</span>)
            stores only the latest instantaneous GPS reading (overwrite-in-place).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <Alert variant="info">
            <Database className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Why multi-day history is not fabricated</p>
              <p className="mt-0.5">
                Because the ESP32 firmware currently overwrites{" "}
                <span className="font-mono">/buses/BUS01</span> rather than appending
                historical records, persistent multi-day bunching/gap history requires an
                append-only history node (populated by a Cloud Function trigger or firmware
                append).
              </p>
            </div>
          </Alert>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-[11px] text-slate-100">
{`Recommended Firebase RTDB Historical Schema (Future Expansion):
{
  "telemetry_history": {
    "BUS01": {
      "<pushId>": { "latitude": 15.807035, "longitude": 74.485494, "speed": 24.5, "recordedAt": 1765650000000 }
    }
  },
  "passage_events": {
    "<routeId>": {
      "<stopId>": {
        "<pushId>": { "busId": "BUS01", "direction": "forward", "passedAt": 1765650120000 }
      }
    }
  },
  "alerts_history": {
    "<alertId>": { "type": "bunching | long_gap", "routeId": "...", "severity": "warning", "createdAt": 1765650150000 }
  }
}`}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
