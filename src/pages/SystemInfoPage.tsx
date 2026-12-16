import React, { useState } from "react";
import {
  Cpu,
  Database,
  Lock,
  LogOut,
  Server,
  ShieldAlert,
  Sliders,
} from "lucide-react";
import { firebaseConfigStatus } from "@/config/firebase";
import { useTransport } from "@/context/TransportContext";
import { signInAdmin, signOutAdmin } from "@/services/authService";
import { formatDateTime } from "@/utils/formatters";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SystemInfoPage() {
  const {
    rawFirebaseNode,
    firebaseConnected,
    lastGlobalSnapshotMs,
    thresholds,
    updateThresholds,
    adminUser,
  } = useTransport();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInAdmin(email, password);
      setPassword("");
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Firebase authentication failed. Verify Email/Password provider is enabled in Firebase Console."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">System Information</h2>
        <p className="text-sm text-muted-foreground">
          Hardware pipeline diagnostics, live Firebase payload inspection, thresholds, and
          security architecture.
        </p>
      </div>

      {/* Hardware & Firebase Diagnostics */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              IoT Data Pipeline
            </CardTitle>
            <CardDescription>
              Read-only client subscription to the existing hardware telemetry stream.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-lg border bg-muted/30 p-3 font-mono">
              ESP32 → NEO-6M GPS → Firebase Realtime Database (~2s cadence) → React App
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-muted-foreground block">Firebase Project ID</span>
                <span className="font-mono font-semibold">
                  {firebaseConfigStatus.projectId ?? "Not configured"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">RTDB Connection</span>
                <Badge variant={firebaseConnected ? "success" : "destructive"}>
                  {firebaseConnected ? "Connected" : "Disconnected"}
                </Badge>
              </div>
              <div>
                <span className="text-muted-foreground block">Last Snapshot Received</span>
                <span className="font-medium">
                  {formatDateTime(lastGlobalSnapshotMs)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block">Write Access</span>
                <span className="font-medium text-emerald-700">
                  Disabled in Frontend (Read-Only)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Threshold Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              Operational Thresholds
            </CardTitle>
            <CardDescription>
              Tune stale-data detection and noise filtering parameters for field testing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="stale-sec">Stale / Offline Threshold (seconds)</Label>
              <Input
                id="stale-sec"
                type="number"
                min={4}
                max={300}
                value={thresholds.staleThresholdSeconds}
                onChange={(e) =>
                  updateThresholds({
                    staleThresholdSeconds: Math.max(4, Number(e.target.value) || 15),
                  })
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Default 15s (accommodates ~2s ESP32 updates + mobile jitter).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drift-m">GPS Drift Noise Floor (meters)</Label>
              <Input
                id="drift-m"
                type="number"
                min={0}
                max={100}
                value={thresholds.gpsDriftNoiseMeters}
                onChange={(e) =>
                  updateThresholds({
                    gpsDriftNoiseMeters: Math.max(0, Number(e.target.value) || 12),
                  })
                }
              />
              <p className="text-[11px] text-muted-foreground">
                Suppresses heading jitter when bus is stationary.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Raw Firebase Payload Inspector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Live Firebase <span className="font-mono text-sm">/buses</span> Snapshot
          </CardTitle>
          <CardDescription>
            Exact unmodified JSON currently observed from Firebase Realtime Database. Note how
            relative integer <span className="font-mono">timestamp</span> counters (e.g.
            ESP32 uptime seconds) are handled via live change-detection heartbeats.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-emerald-300">
            {JSON.stringify(rawFirebaseNode, null, 2)}
          </pre>
        </CardContent>
      </Card>

      {/* Firebase Authentication & Security Rules */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              Administrator Firebase Authentication
            </CardTitle>
            <CardDescription>
              Real Firebase Auth integration (never fake hardcoded frontend passwords).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {adminUser ? (
              <div className="space-y-3">
                <Alert variant="success">
                  <Server className="h-4 w-4 shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold">Authenticated via Firebase Auth</p>
                    <p>Signed in as: {adminUser.email}</p>
                  </div>
                </Alert>
                <Button variant="outline" size="sm" onClick={() => signOutAdmin()}>
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-3">
                {authError && (
                  <Alert variant="destructive">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span className="text-xs">{authError}</span>
                  </Alert>
                )}
                <div className="space-y-1">
                  <Label htmlFor="admin-email">Admin Email</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    placeholder="admin@belagavimobility.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admin-password">Password</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" size="sm" disabled={authLoading}>
                  {authLoading ? "Signing in..." : "Sign In with Firebase Auth"}
                </Button>
                <p className="text-[11px] text-muted-foreground">
                  Requires Email/Password sign-in and admin users enabled in Firebase
                  Console.
                </p>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Security Rules Notice
            </CardTitle>
            <CardDescription>
              Frontend route separation is not a security boundary.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
            <p>
              Firebase Web API keys identify the project and are not secret credentials.
              Actual protection of ESP32 telemetry requires deploying{" "}
              <span className="font-mono text-foreground">database.rules.json</span> so
              public users have read-only access to <span className="font-mono">/buses</span>{" "}
              while write operations require authenticated ESP32 device/admin tokens.
            </p>
            <p>
              This web application strictly uses read-only{" "}
              <span className="font-mono">onValue</span> listeners on{" "}
              <span className="font-mono">/buses</span> and never attempts to overwrite GPS
              readings.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
