import type {
  NearestBusResult,
  NormalizedBusTelemetry,
  RouteDefinition,
  RouteDirection,
} from "@/types/transport";

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Haversine great-circle distance between two WGS84 points in meters.
 */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Forward compass bearing (0-360 deg) from point A to point B.
 */
export function calculateBearingDegrees(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lon2 - lon1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Returns the ordered polyline coordinates for a route in the requested direction.
 */
export function getRoutePolyline(
  route: RouteDefinition,
  direction: RouteDirection = "forward"
): Array<[number, number]> {
  const basePoints: Array<[number, number]> =
    route.geometry && route.geometry.length >= 2
      ? route.geometry
      : [...route.stops]
          .sort((a, b) => a.sequence - b.sequence)
          .map((s) => [s.latitude, s.longitude]);

  return direction === "reverse" ? [...basePoints].reverse() : basePoints;
}

/**
 * Projects a lat/lng point onto a polyline and returns:
 * - distanceAlongMeters: cumulative distance from polyline start to the closest projected point
 * - perpendicularMeters: distance from point to the polyline
 * - totalPolylineMeters: total length of the polyline
 */
export function projectPointOntoPolyline(
  lat: number,
  lng: number,
  polyline: Array<[number, number]>
): {
  distanceAlongMeters: number;
  perpendicularMeters: number;
  totalPolylineMeters: number;
} | null {
  if (polyline.length < 2) return null;

  let cumulative = 0;
  let bestPerp = Number.POSITIVE_INFINITY;
  let bestAlong = 0;

  // Local equirectangular projection around target point for accurate segment projection
  const cosLat = Math.cos(toRad(lat));
  const toXY = (pLat: number, pLng: number) => ({
    x: toRad(pLng - lng) * EARTH_RADIUS_M * cosLat,
    y: toRad(pLat - lat) * EARTH_RADIUS_M,
  });

  for (let i = 0; i < polyline.length - 1; i++) {
    const [aLat, aLng] = polyline[i];
    const [bLat, bLng] = polyline[i + 1];
    const segLen = haversineMeters(aLat, aLng, bLat, bLng);

    const a = toXY(aLat, aLng);
    const b = toXY(bLat, bLng);
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLenSq = abx * abx + aby * aby;

    let t = 0;
    if (abLenSq > 1e-6) {
      // Closest point to origin (0, 0) on segment AB
      t = Math.max(0, Math.min(1, -(a.x * abx + a.y * aby) / abLenSq));
    }

    const projX = a.x + t * abx;
    const projY = a.y + t * aby;
    const perp = Math.hypot(projX, projY);

    if (perp < bestPerp) {
      bestPerp = perp;
      bestAlong = cumulative + t * segLen;
    }

    cumulative += segLen;
  }

  return {
    distanceAlongMeters: bestAlong,
    perpendicularMeters: bestPerp,
    totalPolylineMeters: cumulative,
  };
}

/**
 * Evaluates nearest bus and computes an honest arrival estimate.
 * - Uses route-aware distance along polyline when both bus and passenger lie near a route polyline.
 * - Never pretends straight-line distance is exact road distance.
 * - Clearly marks ETA unavailable when bus is offline, stationary without speed, or already passed in direction.
 */
export function evaluateNearestBus(
  passengerLat: number,
  passengerLng: number,
  candidateBuses: NormalizedBusTelemetry[],
  route?: RouteDefinition | null,
  busDirection: RouteDirection = "forward"
): NearestBusResult | null {
  const validOnline = candidateBuses.filter(
    (b) => b.status === "online" && b.hasValidCoordinates && b.latitude !== null && b.longitude !== null
  );

  if (validOnline.length === 0) return null;

  const polyline = route ? getRoutePolyline(route, busDirection) : null;
  const passengerProj =
    polyline && polyline.length >= 2
      ? projectPointOntoPolyline(passengerLat, passengerLng, polyline)
      : null;

  const scored: NearestBusResult[] = validOnline.map((bus) => {
    const straightLineMeters = haversineMeters(
      passengerLat,
      passengerLng,
      bus.latitude!,
      bus.longitude!
    );

    let routeAwareMeters: number | null = null;
    let passedPassenger = false;

    if (polyline && passengerProj && passengerProj.perpendicularMeters <= 1200) {
      const busProj = projectPointOntoPolyline(bus.latitude!, bus.longitude!, polyline);
      if (busProj && busProj.perpendicularMeters <= 1200) {
        const delta = passengerProj.distanceAlongMeters - busProj.distanceAlongMeters;
        if (delta >= -80) {
          routeAwareMeters = Math.max(0, delta);
        } else {
          passedPassenger = true;
        }
      }
    }

    const speedKmh = bus.speedKmh ?? 0;

    if (passedPassenger) {
      return {
        bus,
        straightLineMeters,
        routeAwareMeters: null,
        etaMinutes: null,
        etaMethod: "unavailable",
        etaLabel: "Passed stop",
        confidenceNote: `Based on ${busDirection} route projection, this bus appears ahead of your stop.`,
      };
    }

    if (speedKmh < 3) {
      return {
        bus,
        straightLineMeters,
        routeAwareMeters,
        etaMinutes: null,
        etaMethod: "unavailable",
        etaLabel: "Unavailable (bus stationary)",
        confidenceNote:
          "Live speed is near 0 km/h and traffic data is unavailable; arrival time cannot be estimated reliably.",
      };
    }

    const speedMps = (speedKmh * 1000) / 3600;

    if (route && routeAwareMeters !== null) {
      const minutes = routeAwareMeters / speedMps / 60;
      const isVerified = route.verificationStatus === "verified";
      return {
        bus,
        straightLineMeters,
        routeAwareMeters,
        etaMinutes: minutes,
        etaMethod: isVerified ? "route_geometry_speed" : "approximate_corridor",
        etaLabel: `~${Math.max(1, Math.round(minutes))} min (${isVerified ? "Route est." : "Approx. corridor"})`,
        confidenceNote: isVerified
          ? "Route-aware distance at current live GPS speed (excludes real-time traffic signals)."
          : "Approximate estimate along unverified pilot corridor geometry at current live speed.",
      };
    }

    // No verified route geometry available for both points: do not treat straight-line as road ETA
    return {
      bus,
      straightLineMeters,
      routeAwareMeters: null,
      etaMinutes: null,
      etaMethod: "unavailable",
      etaLabel: "Unavailable (no verified route geometry)",
      confidenceNote:
        "Straight-line distance shown for reference only; verified road/route geometry is required for reliable arrival time.",
    };
  });

  scored.sort((a, b) => {
    const distA = a.routeAwareMeters ?? a.straightLineMeters;
    const distB = b.routeAwareMeters ?? b.straightLineMeters;
    return distA - distB;
  });

  return scored[0] ?? null;
}
