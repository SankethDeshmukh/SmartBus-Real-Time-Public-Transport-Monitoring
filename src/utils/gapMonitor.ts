import type {
  BusDatabaseId,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
  RouteGapAssessment,
  ThresholdConfig,
} from "@/types/transport";

/**
 * Evaluates route-wise service gaps honestly.
 *
 * IMPORTANT:
 * A GPS disconnection is NOT proof that no bus service exists on a route.
 * When only live GPS telemetry is available (without automated stop passage logs),
 * gaps are labeled explicitly as monitoring estimates based on observed GPS activity.
 */
export function assessRouteGaps(
  routes: RouteDefinition[],
  buses: NormalizedBusTelemetry[],
  assignments: Record<string, BusRouteAssignment>,
  lastSeenByRouteMs: Record<string, { busId: BusDatabaseId; timestampMs: number }>,
  thresholds: ThresholdConfig,
  nowMs: number = Date.now()
): RouteGapAssessment[] {
  const busMap = new Map(buses.map((b) => [b.dbId, b]));

  return routes.map((route) => {
    const assignedIds = Object.entries(assignments)
      .filter(([, a]) => a.routeId === route.id)
      .map(([busId]) => busId as BusDatabaseId);

    const assignedBuses = assignedIds
      .map((id) => busMap.get(id))
      .filter((b): b is NormalizedBusTelemetry => Boolean(b));

    const onlineBuses = assignedBuses.filter((b) => b.status === "online");
    const expectedInterval =
      route.expectedIntervalMinutes ?? thresholds.defaultExpectedIntervalMinutes;

    if (assignedBuses.length === 0) {
      return {
        routeId: route.id,
        routeName: route.name,
        verificationStatus: route.verificationStatus,
        assignedBuses: [],
        onlineBuses: [],
        lastBusObserved: null,
        lastObservationMs: null,
        timeSinceLastBusMinutes: null,
        expectedIntervalMinutes: route.expectedIntervalMinutes,
        severity: "unavailable",
        isMonitoringEstimateOnly: true,
        reason: "No buses currently assigned to this route in fleet configuration.",
      };
    }

    if (onlineBuses.length > 0) {
      const mostRecent = [...onlineBuses].sort(
        (a, b) => (b.lastObservedChangeMs ?? 0) - (a.lastObservedChangeMs ?? 0)
      )[0];
      return {
        routeId: route.id,
        routeName: route.name,
        verificationStatus: route.verificationStatus,
        assignedBuses: assignedBuses.map((b) => b.displayName),
        onlineBuses: onlineBuses.map((b) => b.displayName),
        lastBusObserved: mostRecent.displayName,
        lastObservationMs: mostRecent.lastObservedChangeMs ?? nowMs,
        timeSinceLastBusMinutes: 0,
        expectedIntervalMinutes: route.expectedIntervalMinutes,
        severity: "normal",
        isMonitoringEstimateOnly: true,
        reason: `${onlineBuses.map((b) => b.displayName).join(", ")} currently transmitting live GPS on this route.`,
      };
    }

    // No assigned bus is currently online; check if we observed a passage/live update in this session or epoch timestamp
    const sessionObserved = lastSeenByRouteMs[route.id];
    const latestEpochBus = assignedBuses
      .filter((b) => b.epochMs !== null)
      .sort((a, b) => (b.epochMs ?? 0) - (a.epochMs ?? 0))[0];

    const lastObsMs =
      sessionObserved?.timestampMs ?? latestEpochBus?.epochMs ?? null;
    const lastBusName =
      sessionObserved
        ? busMap.get(sessionObserved.busId)?.displayName ?? null
        : latestEpochBus?.displayName ?? null;

    if (lastObsMs === null) {
      return {
        routeId: route.id,
        routeName: route.name,
        verificationStatus: route.verificationStatus,
        assignedBuses: assignedBuses.map((b) => b.displayName),
        onlineBuses: [],
        lastBusObserved: null,
        lastObservationMs: null,
        timeSinceLastBusMinutes: null,
        expectedIntervalMinutes: route.expectedIntervalMinutes,
        severity: "unavailable",
        isMonitoringEstimateOnly: true,
        reason:
          "Assigned GPS tracker(s) are offline with relative/unverified timestamp; GPS disconnection alone does not confirm absence of physical bus service.",
      };
    }

    const elapsedMinutes = Math.max(0, (nowMs - lastObsMs) / 60_000);
    const criticalThreshold = Math.max(
      thresholds.longGapCriticalMinutes,
      expectedInterval * 2
    );
    const warningThreshold = Math.max(
      thresholds.longGapWarningMinutes,
      expectedInterval * 1.25
    );

    const severity =
      elapsedMinutes >= criticalThreshold
        ? "critical"
        : elapsedMinutes >= warningThreshold
          ? "warning"
          : "normal";

    return {
      routeId: route.id,
      routeName: route.name,
      verificationStatus: route.verificationStatus,
      assignedBuses: assignedBuses.map((b) => b.displayName),
      onlineBuses: [],
      lastBusObserved: lastBusName,
      lastObservationMs: lastObsMs,
      timeSinceLastBusMinutes: Number(elapsedMinutes.toFixed(1)),
      expectedIntervalMinutes: route.expectedIntervalMinutes,
      severity,
      isMonitoringEstimateOnly: true,
      reason:
        severity === "normal"
          ? "Monitoring estimate within configured interval; awaiting next live telemetry or stop passage event."
          : `Monitoring estimate: ${Math.round(elapsedMinutes)} min since last live GPS observation on route (note: tracker offline does not guarantee no bus is operating).`,
    };
  });
}
