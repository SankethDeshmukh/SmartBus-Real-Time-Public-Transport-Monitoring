import type { BusDatabaseId, BusRouteAssignment, RouteDefinition } from "@/types/transport";

const ROUTES_STORAGE_KEY = "bsm_configured_routes_v1";
const ASSIGNMENTS_STORAGE_KEY = "bsm_bus_assignments_v1";

/**
 * Pilot test corridors used purely as configurable reference templates around
 * Belagavi landmarks and the observed BUS01 field-test location (15.807035, 74.485494).
 *
 * Explicitly tagged `unverified_pilot` — NOT claimed as official NWKRTC Belagavi schedules.
 * Verified official routes can be added/edited/imported in Route Monitoring.
 */
export const DEFAULT_PILOT_ROUTES: RouteDefinition[] = [
  {
    id: "pilot-south-cbt",
    code: "PILOT-01",
    name: "Udyambag – Tilakwadi – CBT (Pilot Corridor)",
    origin: "Udyambag Industrial Area",
    destination: "Central Bus Terminus (CBT)",
    directionLabelForward: "Udyambag → CBT",
    directionLabelReverse: "CBT → Udyambag",
    expectedIntervalMinutes: 20,
    verificationStatus: "unverified_pilot",
    notes:
      "Unverified pilot telemetry corridor covering BUS01 field-test coordinates near Tilakwadi/Udyambag. Replace with verified official stop survey data.",
    stops: [
      { id: "p1-s1", name: "Udyambag", latitude: 15.8072, longitude: 74.4856, sequence: 1 },
      { id: "p1-s2", name: "3rd Railway Gate / Tilakwadi", latitude: 15.8225, longitude: 74.4945, sequence: 2 },
      { id: "p1-s3", name: "RPD Cross", latitude: 15.8336, longitude: 74.5015, sequence: 3 },
      { id: "p1-s4", name: "Bogarves / Station Road", latitude: 15.8482, longitude: 74.5062, sequence: 4 },
      { id: "p1-s5", name: "Central Bus Terminus (CBT)", latitude: 15.8576, longitude: 74.5059, sequence: 5 },
    ],
  },
  {
    id: "pilot-cbt-kle",
    code: "PILOT-02",
    name: "CBT – Channamma Circle – KLE / Nehru Nagar (Pilot Corridor)",
    origin: "Central Bus Terminus (CBT)",
    destination: "KLE / Nehru Nagar",
    directionLabelForward: "CBT → KLE / Nehru Nagar",
    directionLabelReverse: "KLE / Nehru Nagar → CBT",
    expectedIntervalMinutes: 25,
    verificationStatus: "unverified_pilot",
    notes:
      "Unverified pilot reference corridor for north-bound monitoring demonstration. Edit or replace with verified official Belagavi route details.",
    stops: [
      { id: "p2-s1", name: "Central Bus Terminus (CBT)", latitude: 15.8576, longitude: 74.5059, sequence: 1 },
      { id: "p2-s2", name: "Rani Channamma Circle", latitude: 15.8606, longitude: 74.5071, sequence: 2 },
      { id: "p2-s3", name: "Club Road / Civil Hospital", latitude: 15.8698, longitude: 74.5112, sequence: 3 },
      { id: "p2-s4", name: "KLE / Nehru Nagar", latitude: 15.8842, longitude: 74.5174, sequence: 4 },
    ],
  },
];

export const DEFAULT_BUS_ASSIGNMENTS: Record<BusDatabaseId, BusRouteAssignment> = {
  BUS01: { routeId: "pilot-south-cbt", direction: "forward" },
  BUS02: { routeId: "pilot-south-cbt", direction: "forward" },
};

export function loadStoredRoutes(): RouteDefinition[] {
  try {
    const raw = localStorage.getItem(ROUTES_STORAGE_KEY);
    if (!raw) return DEFAULT_PILOT_ROUTES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_PILOT_ROUTES;
  } catch {
    return DEFAULT_PILOT_ROUTES;
  }
}

export function saveStoredRoutes(routes: RouteDefinition[]): void {
  try {
    localStorage.setItem(ROUTES_STORAGE_KEY, JSON.stringify(routes));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadStoredAssignments(): Record<BusDatabaseId, BusRouteAssignment> {
  try {
    const raw = localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
    if (!raw) return DEFAULT_BUS_ASSIGNMENTS;
    const parsed = JSON.parse(raw);
    return {
      BUS01: parsed?.BUS01 ?? DEFAULT_BUS_ASSIGNMENTS.BUS01,
      BUS02: parsed?.BUS02 ?? DEFAULT_BUS_ASSIGNMENTS.BUS02,
    };
  } catch {
    return DEFAULT_BUS_ASSIGNMENTS;
  }
}

export function saveStoredAssignments(
  assignments: Record<BusDatabaseId, BusRouteAssignment>
): void {
  try {
    localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(assignments));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
