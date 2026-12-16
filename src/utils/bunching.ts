import type {
  BunchingAlert,
  BusRouteAssignment,
  NormalizedBusTelemetry,
  RouteDefinition,
  ThresholdConfig,
} from "@/types/transport";
import { getRoutePolyline, haversineMeters, projectPointOntoPolyline } from "@/utils/geo";

export interface BunchingAnalysisResult {
  isAnalysisAvailable: boolean;
  unavailableReason: string | null;
  alerts: BunchingAlert[];
  evaluatedPairs: number;
}

/**
 * Evaluates live buses for bunching on the same route and same direction of travel.
 * Filters out offline, invalid-GPS, or unassigned buses to prevent false alerts.
 */
export function detectBusBunching(
  buses: NormalizedBusTelemetry[],
  assignments: Record<string, BusRouteAssignment>,
  routes: RouteDefinition[],
  thresholds: ThresholdConfig,
  nowMs: number = Date.now()
): BunchingAnalysisResult {
  const activeValidBuses = buses.filter(
    (b) =>
      b.status === "online" &&
      b.hasValidCoordinates &&
      b.latitude !== null &&
      b.longitude !== null
  );

  if (activeValidBuses.length < 2) {
    return {
      isAnalysisAvailable: false,
      unavailableReason:
        activeValidBuses.length === 0
          ? "No buses are currently online with valid live GPS coordinates."
          : `Only ${activeValidBuses[0].displayName} is currently online; at least 2 online buses on the same route and direction are required for bunching detection.`,
      alerts: [],
      evaluatedPairs: 0,
    };
  }

  const routeMap = new Map(routes.map((r) => [r.id, r]));
  const alerts: BunchingAlert[] = [];
  let evaluatedPairs = 0;

  for (let i = 0; i < activeValidBuses.length; i++) {
    for (let j = i + 1; j < activeValidBuses.length; j++) {
      const busA = activeValidBuses[i];
      const busB = activeValidBuses[j];

      const assignA = assignments[busA.dbId];
      const assignB = assignments[busB.dbId];

      // Must be assigned to the same route AND same direction
      if (!assignA?.routeId || !assignB?.routeId) continue;
      if (assignA.routeId !== assignB.routeId) continue;
      if (assignA.direction !== assignB.direction) continue;

      const route = routeMap.get(assignA.routeId);
      if (!route) continue;

      evaluatedPairs += 1;

      const straightDist = haversineMeters(
        busA.latitude!,
        busA.longitude!,
        busB.latitude!,
        busB.longitude!
      );

      // Prefer route-aware distance along polyline if both buses lie near the corridor
      const polyline = getRoutePolyline(route, assignA.direction);
      const projA = projectPointOntoPolyline(busA.latitude!, busA.longitude!, polyline);
      const projB = projectPointOntoPolyline(busB.latitude!, busB.longitude!, polyline);

      const effectiveDistMeters =
        projA &&
        projB &&
        projA.perpendicularMeters <= 600 &&
        projB.perpendicularMeters <= 600
          ? Math.abs(projA.distanceAlongMeters - projB.distanceAlongMeters)
          : straightDist;

      // Account for GPS noise floor before estimating time separation
      const denoisedDist = Math.max(0, effectiveDistMeters - thresholds.gpsDriftNoiseMeters);
      const avgSpeedKmh = ((busA.speedKmh ?? 0) + (busB.speedKmh ?? 0)) / 2;
      const estimatedTimeGapMinutes =
        avgSpeedKmh >= 3 ? denoisedDist / ((avgSpeedKmh * 1000) / 3600) / 60 : null;

      const distanceTriggered = effectiveDistMeters <= thresholds.bunchingDistanceMeters;
      const headwayTriggered =
        estimatedTimeGapMinutes !== null &&
        estimatedTimeGapMinutes <= thresholds.bunchingHeadwayMinutes;

      if (distanceTriggered || headwayTriggered) {
        const isCritical =
          effectiveDistMeters <= thresholds.bunchingDistanceMeters * 0.5 ||
          (estimatedTimeGapMinutes !== null &&
            estimatedTimeGapMinutes <= thresholds.bunchingHeadwayMinutes * 0.5);

        alerts.push({
          id: `bunch-${route.id}-${assignA.direction}-${busA.dbId}-${busB.dbId}`,
          routeId: route.id,
          routeName: route.name,
          direction: assignA.direction,
          busIds: [busA.displayName, busB.displayName],
          distanceMeters: Math.round(effectiveDistMeters),
          estimatedTimeGapMinutes:
            estimatedTimeGapMinutes !== null
              ? Number(estimatedTimeGapMinutes.toFixed(1))
              : null,
          detectedAtMs: nowMs,
          severity: isCritical ? "critical" : "warning",
          summary: `${busA.displayName} and ${busB.displayName} are travelling too close together on ${route.name} (${assignA.direction} direction).`,
        });
      }
    }
  }

  if (evaluatedPairs === 0) {
    return {
      isAnalysisAvailable: false,
      unavailableReason:
        "Multiple buses are online, but none share the same assigned route and direction of travel.",
      alerts: [],
      evaluatedPairs: 0,
    };
  }

  return {
    isAnalysisAvailable: true,
    unavailableReason: null,
    alerts,
    evaluatedPairs,
  };
}
