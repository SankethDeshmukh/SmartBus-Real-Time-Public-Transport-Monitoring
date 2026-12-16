import type { BusDatabaseId, BusRegistryEntry, ThresholdConfig } from "@/types/transport";

export const APP_IDENTITY = {
  name: "BELAGAVI SMART MOBILITY",
  subtitle: "Real-Time Public Transportation Monitoring System",
  city: "Belagavi, Karnataka, India",
} as const;

/** Default map center for Belagavi city */
export const BELAGAVI_CENTER: [number, number] = [15.8497, 74.4977];
export const BELAGAVI_DEFAULT_ZOOM = 13;

/** Registered physical fleet nodes */
export const BUS_REGISTRY: Record<BusDatabaseId, BusRegistryEntry> = {
  BUS01: {
    dbId: "BUS01",
    displayName: "BUS1",
    hardwareLabel: "ESP32 + NEO-6M (Unit 01)",
    accentColor: "#0284c7", // Sky-600
  },
  BUS02: {
    dbId: "BUS02",
    displayName: "BUS2",
    hardwareLabel: "ESP32 + NEO-6M (Unit 02)",
    accentColor: "#7c3aed", // Violet-600
  },
};

export const REGISTERED_BUS_IDS: BusDatabaseId[] = ["BUS01", "BUS02"];

const envStale = Number(import.meta.env.VITE_STALE_THRESHOLD_SECONDS);

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  staleThresholdSeconds: Number.isFinite(envStale) && envStale >= 4 ? envStale : 15,
  bunchingDistanceMeters: 350,
  bunchingHeadwayMinutes: 3,
  gpsDriftNoiseMeters: 12,
  defaultExpectedIntervalMinutes: 20,
  longGapWarningMinutes: 30,
  longGapCriticalMinutes: 55,
};

/**
 * Known Belagavi reference stops for passenger fallback when browser geolocation is denied.
 * Coordinates are approximate public city landmarks for user reference positioning only.
 */
export const BELAGAVI_REFERENCE_LOCATIONS: Array<{
  id: string;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
}> = [
  {
    id: "ref-cbt",
    name: "Central Bus Terminus (CBT)",
    area: "Belagavi City Center",
    latitude: 15.8576,
    longitude: 74.5059,
  },
  {
    id: "ref-chennamma",
    name: "Rani Channamma Circle",
    area: "Central Belagavi",
    latitude: 15.8606,
    longitude: 74.5071,
  },
  {
    id: "ref-tilakwadi-rpd",
    name: "RPD Cross / Tilakwadi",
    area: "Tilakwadi South",
    latitude: 15.8336,
    longitude: 74.5015,
  },
  {
    id: "ref-udyambag",
    name: "Udyambag Industrial Area",
    area: "South Belagavi",
    latitude: 15.8108,
    longitude: 74.4926,
  },
  {
    id: "ref-kle",
    name: "KLE / Nehru Nagar",
    area: "North Belagavi",
    latitude: 15.8842,
    longitude: 74.5174,
  },
  {
    id: "ref-railway",
    name: "Belagavi Railway Station",
    area: "Station Road",
    latitude: 15.8482,
    longitude: 74.5094,
  },
];
