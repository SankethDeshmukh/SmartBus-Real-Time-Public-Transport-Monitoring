export type BusDatabaseId = "BUS01" | "BUS02";
export type BusDisplayName = "BUS1" | "BUS2";

export type TimestampKind = "epoch_ms" | "epoch_sec" | "device_counter" | "missing";

export type BusOnlineStatus = "online" | "offline" | "unregistered" | "invalid_gps";

export type RouteDirection = "forward" | "reverse";

export type RouteVerificationStatus = "verified" | "unverified_pilot";

export interface BusRegistryEntry {
  dbId: BusDatabaseId;
  displayName: BusDisplayName;
  hardwareLabel: string;
  accentColor: string;
}

export interface RawBusPayload {
  latitude?: unknown;
  longitude?: unknown;
  speed?: unknown;
  timestamp?: unknown;
}

export interface NormalizedBusTelemetry {
  dbId: BusDatabaseId;
  displayName: BusDisplayName;
  existsInDb: boolean;
  hasValidCoordinates: boolean;
  validationIssues: string[];
  latitude: number | null;
  longitude: number | null;
  speedKmh: number | null;
  rawTimestamp: number | string | null;
  timestampKind: TimestampKind;
  /** Epoch milliseconds if Firebase timestamp is wall-clock epoch, else null */
  epochMs: number | null;
  /** Client epoch ms when a change in payload/timestamp was last observed during this session */
  lastObservedChangeMs: number | null;
  /** Client epoch ms when Firebase snapshot was most recently received */
  lastSnapshotReceivedMs: number | null;
  /** True online/offline derived from stale threshold */
  status: BusOnlineStatus;
  /** Age in seconds of the latest verifiable live update */
  ageSeconds: number | null;
  /** Bearing in degrees (0-360) computed from consecutive valid GPS movements */
  bearingDegrees: number | null;
  rawPayload: RawBusPayload | null;
}

export interface RouteStop {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  sequence: number;
}

export interface RouteDefinition {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  directionLabelForward: string;
  directionLabelReverse: string;
  stops: RouteStop[];
  /** Optional explicit polyline coordinates; falls back to stop sequence if omitted */
  geometry?: Array<[number, number]>;
  expectedIntervalMinutes: number | null;
  verificationStatus: RouteVerificationStatus;
  notes?: string;
}

export interface BusRouteAssignment {
  routeId: string | null;
  direction: RouteDirection;
}

export interface ThresholdConfig {
  /** Seconds without a fresh timestamp/payload update before a bus is marked Offline */
  staleThresholdSeconds: number;
  /** Minimum distance (meters) below which two same-route same-direction buses trigger Bunching */
  bunchingDistanceMeters: number;
  /** Minimum estimated time headway (minutes) below which Bunching triggers */
  bunchingHeadwayMinutes: number;
  /** Noise floor (meters) to avoid false movement bearing on stationary GPS drift */
  gpsDriftNoiseMeters: number;
  /** Multiplier applied to route/default expected interval for gap severity */
  defaultExpectedIntervalMinutes: number;
  /** Minimum gap (minutes) to raise a warning if no route-specific interval is set */
  longGapWarningMinutes: number;
  /** Minimum gap (minutes) to raise a critical gap alert */
  longGapCriticalMinutes: number;
}

export interface BunchingAlert {
  id: string;
  routeId: string;
  routeName: string;
  direction: RouteDirection;
  busIds: [BusDisplayName, BusDisplayName];
  distanceMeters: number;
  estimatedTimeGapMinutes: number | null;
  detectedAtMs: number;
  severity: "warning" | "critical";
  summary: string;
}

export type GapSeverity = "normal" | "warning" | "critical" | "unavailable";

export interface RouteGapAssessment {
  routeId: string;
  routeName: string;
  verificationStatus: RouteVerificationStatus;
  assignedBuses: BusDisplayName[];
  onlineBuses: BusDisplayName[];
  lastBusObserved: BusDisplayName | null;
  lastObservationMs: number | null;
  timeSinceLastBusMinutes: number | null;
  expectedIntervalMinutes: number | null;
  severity: GapSeverity;
  isMonitoringEstimateOnly: boolean;
  reason: string;
}

export interface SessionTelemetryPoint {
  recordedAtMs: number;
  busId: BusDatabaseId;
  displayName: BusDisplayName;
  speedKmh: number;
  latitude: number;
  longitude: number;
  rawTimestamp: number | string | null;
  updateIntervalSec: number | null;
}

export interface SessionAlertEvent {
  id: string;
  type: "bunching" | "long_gap" | "offline" | "online";
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
  timestampMs: number;
}

export interface NearestBusResult {
  bus: NormalizedBusTelemetry;
  straightLineMeters: number;
  routeAwareMeters: number | null;
  etaMinutes: number | null;
  etaMethod: "route_geometry_speed" | "approximate_corridor" | "unavailable";
  etaLabel: string;
  confidenceNote: string;
}
