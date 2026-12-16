import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "firebase/auth";
import {
  BUS_REGISTRY,
  DEFAULT_THRESHOLDS,
  REGISTERED_BUS_IDS,
} from "@/config/defaults";
import { firebaseConfigStatus } from "@/config/firebase";
import {
  loadStoredAssignments,
  loadStoredRoutes,
  saveStoredAssignments,
  saveStoredRoutes,
} from "@/data/routes";
import { parseBusTelemetry } from "@/schemas/telemetry";
import { subscribeToAdminAuth } from "@/services/authService";
import {
  subscribeToBuses,
  subscribeToFirebaseConnection,
} from "@/services/busRealtimeService";
import type {
  BusDatabaseId,
  BusOnlineStatus,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RawBusPayload,
  RouteDefinition,
  RouteGapAssessment,
  SessionAlertEvent,
  SessionTelemetryPoint,
  ThresholdConfig,
} from "@/types/transport";
import { detectBusBunching, type BunchingAnalysisResult } from "@/utils/bunching";
import { assessRouteGaps } from "@/utils/gapMonitor";
import { calculateBearingDegrees, haversineMeters } from "@/utils/geo";

interface InternalBusTracker {
  existsInDb: boolean;
  rawPayload: RawBusPayload | null;
  lastSnapshotReceivedMs: number | null;
  lastObservedChangeMs: number | null;
  previousReadingSignature: string | null;
  lastValidCoord: { lat: number; lng: number } | null;
  bearingDegrees: number | null;
}

interface TransportContextValue {
  buses: NormalizedBusTelemetry[];
  rawFirebaseNode: Record<string, RawBusPayload | null>;
  firebaseConnected: boolean;
  isLoadingInitial: boolean;
  firebaseError: string | null;
  lastGlobalSnapshotMs: number | null;
  routes: RouteDefinition[];
  assignments: Record<BusDatabaseId, BusRouteAssignment>;
  thresholds: ThresholdConfig;
  bunchingAnalysis: BunchingAnalysisResult;
  gapAssessments: RouteGapAssessment[];
  sessionTelemetry: SessionTelemetryPoint[];
  sessionAlerts: SessionAlertEvent[];
  selectedBusId: BusDatabaseId | null;
  setSelectedBusId: (id: BusDatabaseId | null) => void;
  updateBusAssignment: (busId: BusDatabaseId, assignment: BusRouteAssignment) => void;
  setRoutes: React.Dispatch<React.SetStateAction<RouteDefinition[]>>;
  updateThresholds: (patch: Partial<ThresholdConfig>) => void;
  clearSessionHistory: () => void;
  adminUser: User | null;
}

const TransportContext = createContext<TransportContextValue | null>(null);

const THRESHOLDS_STORAGE_KEY = "bsm_thresholds_v1";

function loadStoredThresholds(): ThresholdConfig {
  try {
    const raw = localStorage.getItem(THRESHOLDS_STORAGE_KEY);
    if (!raw) return DEFAULT_THRESHOLDS;
    return { ...DEFAULT_THRESHOLDS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_THRESHOLDS;
  }
}

export function TransportProvider({ children }: { children: React.ReactNode }) {
  const [rawFirebaseNode, setRawFirebaseNode] = useState<
    Record<string, RawBusPayload | null>
  >({});
  const [trackers, setTrackers] = useState<Record<BusDatabaseId, InternalBusTracker>>({
    BUS01: {
      existsInDb: false,
      rawPayload: null,
      lastSnapshotReceivedMs: null,
      lastObservedChangeMs: null,
      previousReadingSignature: null,
      lastValidCoord: null,
      bearingDegrees: null,
    },
    BUS02: {
      existsInDb: false,
      rawPayload: null,
      lastSnapshotReceivedMs: null,
      lastObservedChangeMs: null,
      previousReadingSignature: null,
      lastValidCoord: null,
      bearingDegrees: null,
    },
  });

  const [firebaseConnected, setFirebaseConnected] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [firebaseError, setFirebaseError] = useState<string | null>(
    firebaseConfigStatus.isConfigured
      ? null
      : `Missing Firebase environment configuration: ${firebaseConfigStatus.missingKeys.join(", ")}`
  );
  const [lastGlobalSnapshotMs, setLastGlobalSnapshotMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [routes, setRoutes] = useState<RouteDefinition[]>(loadStoredRoutes);
  const [assignments, setAssignments] =
    useState<Record<BusDatabaseId, BusRouteAssignment>>(loadStoredAssignments);
  const [thresholds, setThresholds] = useState<ThresholdConfig>(loadStoredThresholds);

  const [sessionTelemetry, setSessionTelemetry] = useState<SessionTelemetryPoint[]>([]);
  const [sessionAlerts, setSessionAlerts] = useState<SessionAlertEvent[]>([]);
  const [lastSeenByRouteMs, setLastSeenByRouteMs] = useState<
    Record<string, { busId: BusDatabaseId; timestampMs: number }>
  >({});
  const [selectedBusId, setSelectedBusId] = useState<BusDatabaseId | null>("BUS01");
  const [adminUser, setAdminUser] = useState<User | null>(null);

  const trackersRef = useRef(trackers);
  trackersRef.current = trackers;

  const assignmentsRef = useRef(assignments);
  assignmentsRef.current = assignments;

  const thresholdsRef = useRef(thresholds);
  thresholdsRef.current = thresholds;

  const previousStatusRef = useRef<Record<BusDatabaseId, BusOnlineStatus | null>>({
    BUS01: null,
    BUS02: null,
  });

  const previousBunchingIdsRef = useRef<Set<string>>(new Set());

  // Persist route & assignment edits
  useEffect(() => {
    saveStoredRoutes(routes);
  }, [routes]);

  useEffect(() => {
    saveStoredAssignments(assignments);
  }, [assignments]);

  useEffect(() => {
    try {
      localStorage.setItem(THRESHOLDS_STORAGE_KEY, JSON.stringify(thresholds));
    } catch {
      // Ignore storage issues
    }
  }, [thresholds]);

  // 1-second lightweight clock tick to detect stale/offline threshold transitions
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Optional Firebase Auth listener
  useEffect(() => {
    return subscribeToAdminAuth((user) => setAdminUser(user));
  }, []);

  // Firebase Realtime Database listeners
  useEffect(() => {
    if (!firebaseConfigStatus.isConfigured) {
      setIsLoadingInitial(false);
      return;
    }

    const unsubConn = subscribeToFirebaseConnection((connected) => {
      setFirebaseConnected(connected);
    });

    const unsubBuses = subscribeToBuses({
      onData: (busesNode, receivedAtMs) => {
        setRawFirebaseNode(busesNode);
        setLastGlobalSnapshotMs(receivedAtMs);
        setIsLoadingInitial(false);
        setFirebaseError(null);

        const nextTrackers = { ...trackersRef.current };
        const newTelemetryPoints: SessionTelemetryPoint[] = [];
        const routeSeenUpdates: Record<string, { busId: BusDatabaseId; timestampMs: number }> = {};

        for (const busId of REGISTERED_BUS_IDS) {
          const prev = trackersRef.current[busId];
          const rawPayload = busesNode[busId] ?? null;
          const existsInDb = rawPayload !== null && typeof rawPayload === "object";

          if (!existsInDb) {
            nextTrackers[busId] = {
              ...prev,
              existsInDb: false,
              rawPayload: null,
              lastSnapshotReceivedMs: receivedAtMs,
            };
            continue;
          }

          const parsed = parseBusTelemetry(rawPayload);
          const signature = JSON.stringify({
            lat: rawPayload.latitude ?? null,
            lng: rawPayload.longitude ?? null,
            spd: rawPayload.speed ?? null,
            ts: rawPayload.timestamp ?? null,
          });

          const isFirstSnapshot = prev.previousReadingSignature === null;
          const payloadChanged =
            !isFirstSnapshot && prev.previousReadingSignature !== signature;

          let lastObservedChangeMs = prev.lastObservedChangeMs;
          if (payloadChanged) {
            lastObservedChangeMs = receivedAtMs;
          } else if (
            isFirstSnapshot &&
            parsed.epochMs !== null &&
            receivedAtMs - parsed.epochMs <=
              thresholdsRef.current.staleThresholdSeconds * 1000
          ) {
            lastObservedChangeMs = parsed.epochMs;
          }

          let bearingDegrees = prev.bearingDegrees;
          let lastValidCoord = prev.lastValidCoord;
          if (
            parsed.hasValidCoordinates &&
            parsed.latitude !== null &&
            parsed.longitude !== null
          ) {
            if (prev.lastValidCoord) {
              const movedMeters = haversineMeters(
                prev.lastValidCoord.lat,
                prev.lastValidCoord.lng,
                parsed.latitude,
                parsed.longitude
              );
              if (movedMeters >= thresholdsRef.current.gpsDriftNoiseMeters) {
                bearingDegrees = calculateBearingDegrees(
                  prev.lastValidCoord.lat,
                  prev.lastValidCoord.lng,
                  parsed.latitude,
                  parsed.longitude
                );
                lastValidCoord = { lat: parsed.latitude, lng: parsed.longitude };
              }
            } else {
              lastValidCoord = { lat: parsed.latitude, lng: parsed.longitude };
            }
          }

          nextTrackers[busId] = {
            existsInDb: true,
            rawPayload,
            lastSnapshotReceivedMs: receivedAtMs,
            lastObservedChangeMs,
            previousReadingSignature: signature,
            lastValidCoord,
            bearingDegrees,
          };

          // Record live observed telemetry point when data actively updates (or valid fresh epoch)
          if (
            (payloadChanged ||
              (isFirstSnapshot &&
                parsed.epochMs !== null &&
                receivedAtMs - parsed.epochMs <=
                  thresholdsRef.current.staleThresholdSeconds * 1000)) &&
            parsed.hasValidCoordinates &&
            parsed.latitude !== null &&
            parsed.longitude !== null
          ) {
            const intervalSec =
              prev.lastObservedChangeMs !== null
                ? Number(((receivedAtMs - prev.lastObservedChangeMs) / 1000).toFixed(2))
                : null;

            newTelemetryPoints.push({
              recordedAtMs: receivedAtMs,
              busId,
              displayName: BUS_REGISTRY[busId].displayName,
              speedKmh: parsed.speedKmh ?? 0,
              latitude: parsed.latitude,
              longitude: parsed.longitude,
              rawTimestamp: parsed.rawTimestamp,
              updateIntervalSec: intervalSec,
            });

            const assignedRouteId = assignmentsRef.current[busId]?.routeId;
            if (assignedRouteId) {
              routeSeenUpdates[assignedRouteId] = {
                busId,
                timestampMs: receivedAtMs,
              };
            }
          }
        }

        setTrackers(nextTrackers);

        if (newTelemetryPoints.length > 0) {
          setSessionTelemetry((prev) => [...prev, ...newTelemetryPoints].slice(-300));
        }

        if (Object.keys(routeSeenUpdates).length > 0) {
          setLastSeenByRouteMs((prev) => ({ ...prev, ...routeSeenUpdates }));
        }
      },
      onError: (err) => {
        setIsLoadingInitial(false);
        setFirebaseError(err.message || "Failed to read Firebase Realtime Database.");
      },
    });

    return () => {
      unsubConn();
      unsubBuses();
    };
  }, []);

  const buses = useMemo<NormalizedBusTelemetry[]>(() => {
    return REGISTERED_BUS_IDS.map((dbId) => {
      const reg = BUS_REGISTRY[dbId];
      const tracker = trackers[dbId];

      if (!tracker.existsInDb || !tracker.rawPayload) {
        return {
          dbId,
          displayName: reg.displayName,
          existsInDb: false,
          hasValidCoordinates: false,
          validationIssues: [`${dbId} is not currently present in Firebase /buses`],
          latitude: null,
          longitude: null,
          speedKmh: null,
          rawTimestamp: null,
          timestampKind: "missing",
          epochMs: null,
          lastObservedChangeMs: null,
          lastSnapshotReceivedMs: tracker.lastSnapshotReceivedMs,
          status: "unregistered",
          ageSeconds: null,
          bearingDegrees: null,
          rawPayload: null,
        };
      }

      const parsed = parseBusTelemetry(tracker.rawPayload);

      // Determine verifiable age in seconds
      const verifiableTimeMs =
        parsed.epochMs !== null ? parsed.epochMs : tracker.lastObservedChangeMs;
      const ageSeconds =
        verifiableTimeMs !== null ? Math.max(0, (nowMs - verifiableTimeMs) / 1000) : null;

      let status: BusOnlineStatus;
      if (!parsed.hasValidCoordinates) {
        status = "invalid_gps";
      } else if (
        ageSeconds !== null &&
        ageSeconds <= thresholds.staleThresholdSeconds
      ) {
        status = "online";
      } else {
        status = "offline";
      }

      return {
        dbId,
        displayName: reg.displayName,
        existsInDb: true,
        hasValidCoordinates: parsed.hasValidCoordinates,
        validationIssues: parsed.issues,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        speedKmh: parsed.speedKmh,
        rawTimestamp: parsed.rawTimestamp,
        timestampKind: parsed.timestampKind,
        epochMs: parsed.epochMs,
        lastObservedChangeMs: tracker.lastObservedChangeMs,
        lastSnapshotReceivedMs: tracker.lastSnapshotReceivedMs,
        status,
        ageSeconds: ageSeconds !== null ? Number(ageSeconds.toFixed(1)) : null,
        bearingDegrees: tracker.bearingDegrees,
        rawPayload: tracker.rawPayload,
      };
    });
  }, [trackers, nowMs, thresholds.staleThresholdSeconds]);

  // Log online/offline transitions during the active session
  useEffect(() => {
    const events: SessionAlertEvent[] = [];
    for (const bus of buses) {
      const prev = previousStatusRef.current[bus.dbId];
      if (prev !== null && prev !== bus.status) {
        if (bus.status === "online") {
          events.push({
            id: `status-${bus.dbId}-${Date.now()}`,
            type: "online",
            severity: "info",
            title: `${bus.displayName} came online`,
            detail: `Live GPS stream active at ${bus.latitude?.toFixed(5)}, ${bus.longitude?.toFixed(5)}.`,
            timestampMs: Date.now(),
          });
        } else if (bus.status === "offline" && prev === "online") {
          events.push({
            id: `status-${bus.dbId}-${Date.now()}`,
            type: "offline",
            severity: "warning",
            title: `${bus.displayName} went offline (stale threshold exceeded)`,
            detail: `No fresh GPS update received within ${thresholds.staleThresholdSeconds}s.`,
            timestampMs: Date.now(),
          });
        }
      }
      previousStatusRef.current[bus.dbId] = bus.status;
    }

    if (events.length > 0) {
      setSessionAlerts((prev) => [...events, ...prev].slice(0, 100));
    }
  }, [buses, thresholds.staleThresholdSeconds]);

  const bunchingAnalysis = useMemo(() => {
    return detectBusBunching(buses, assignments, routes, thresholds, nowMs);
  }, [buses, assignments, routes, thresholds, nowMs]);

  // Record newly detected bunching events into session alert history
  useEffect(() => {
    const currentIds = new Set(bunchingAnalysis.alerts.map((a) => a.id));
    const newAlerts = bunchingAnalysis.alerts.filter(
      (a) => !previousBunchingIdsRef.current.has(a.id)
    );
    previousBunchingIdsRef.current = currentIds;

    if (newAlerts.length > 0) {
      const mapped: SessionAlertEvent[] = newAlerts.map((a) => ({
        id: `${a.id}-${a.detectedAtMs}`,
        type: "bunching",
        severity: a.severity,
        title: `BUS BUNCHING DETECTED (${a.busIds.join(" & ")})`,
        detail: `${a.summary} Separation: ${a.distanceMeters} m${
          a.estimatedTimeGapMinutes !== null
            ? ` (~${a.estimatedTimeGapMinutes} min)`
            : ""
        }.`,
        timestampMs: a.detectedAtMs,
      }));
      setSessionAlerts((prev) => [...mapped, ...prev].slice(0, 100));
    }
  }, [bunchingAnalysis.alerts]);

  const gapAssessments = useMemo(() => {
    return assessRouteGaps(
      routes,
      buses,
      assignments,
      lastSeenByRouteMs,
      thresholds,
      nowMs
    );
  }, [routes, buses, assignments, lastSeenByRouteMs, thresholds, nowMs]);

  const updateBusAssignment = useCallback(
    (busId: BusDatabaseId, assignment: BusRouteAssignment) => {
      setAssignments((prev) => ({
        ...prev,
        [busId]: assignment,
      }));
    },
    []
  );

  const updateThresholds = useCallback((patch: Partial<ThresholdConfig>) => {
    setThresholds((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearSessionHistory = useCallback(() => {
    setSessionTelemetry([]);
    setSessionAlerts([]);
  }, []);

  const value: TransportContextValue = {
    buses,
    rawFirebaseNode,
    firebaseConnected,
    isLoadingInitial,
    firebaseError,
    lastGlobalSnapshotMs,
    routes,
    assignments,
    thresholds,
    bunchingAnalysis,
    gapAssessments,
    sessionTelemetry,
    sessionAlerts,
    selectedBusId,
    setSelectedBusId,
    updateBusAssignment,
    setRoutes,
    updateThresholds,
    clearSessionHistory,
    adminUser,
  };

  return (
    <TransportContext.Provider value={value}>{children}</TransportContext.Provider>
  );
}

export function useTransport(): TransportContextValue {
  const ctx = useContext(TransportContext);
  if (!ctx) {
    throw new Error("useTransport must be used within TransportProvider");
  }
  return ctx;
}
