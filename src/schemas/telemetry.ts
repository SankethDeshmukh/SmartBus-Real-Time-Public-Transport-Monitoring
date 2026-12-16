import { z } from "zod";
import type { TimestampKind } from "@/types/transport";

/**
 * Validates raw Firebase payload coming from ESP32 + NEO-6M node.
 * Tolerates numeric strings in case firmware ever serializes values as strings,
 * while strictly validating geographic bounds and finite numbers.
 */
const numericField = z.preprocess((val) => {
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : val;
  }
  return val;
}, z.number().finite());

export const rawBusRecordSchema = z.object({
  latitude: numericField,
  longitude: numericField,
  speed: numericField.optional().default(0),
  timestamp: z.union([numericField, z.string().min(1)]).optional(),
});

export interface ParsedTelemetryResult {
  isValidSchema: boolean;
  hasValidCoordinates: boolean;
  latitude: number | null;
  longitude: number | null;
  speedKmh: number | null;
  rawTimestamp: number | string | null;
  timestampKind: TimestampKind;
  epochMs: number | null;
  issues: string[];
}

const MIN_VALID_EPOCH_SEC = 1_577_836_800; // 2020-01-01T00:00:00Z
const MIN_VALID_EPOCH_MS = 1_577_836_800_000;

export function classifyTimestamp(raw: number | string | undefined | null): {
  kind: TimestampKind;
  epochMs: number | null;
  rawValue: number | string | null;
} {
  if (raw === undefined || raw === null || raw === "") {
    return { kind: "missing", epochMs: null, rawValue: null };
  }

  if (typeof raw === "number" && Number.isFinite(raw)) {
    if (raw >= MIN_VALID_EPOCH_MS) {
      return { kind: "epoch_ms", epochMs: raw, rawValue: raw };
    }
    if (raw >= MIN_VALID_EPOCH_SEC) {
      return { kind: "epoch_sec", epochMs: raw * 1000, rawValue: raw };
    }
    // Observed in live Firebase: e.g. timestamp: 1661 (ESP32 uptime seconds / counter)
    return { kind: "device_counter", epochMs: null, rawValue: raw };
  }

  if (typeof raw === "string") {
    const asNumber = Number(raw);
    if (Number.isFinite(asNumber)) {
      return classifyTimestamp(asNumber);
    }
    const parsedDate = Date.parse(raw);
    if (!Number.isNaN(parsedDate) && parsedDate >= MIN_VALID_EPOCH_MS) {
      return { kind: "epoch_ms", epochMs: parsedDate, rawValue: raw };
    }
    return { kind: "device_counter", epochMs: null, rawValue: raw };
  }

  return { kind: "missing", epochMs: null, rawValue: null };
}

export function validateCoordinates(lat: number, lng: number): {
  valid: boolean;
  reason?: string;
} {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, reason: "Coordinates are non-numeric or NaN" };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { valid: false, reason: "Coordinates out of WGS84 range" };
  }
  // NEO-6M outputs (0, 0) when waiting for satellite fix
  if (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001) {
    return { valid: false, reason: "GPS receiver reports (0, 0) — no satellite fix" };
  }
  return { valid: true };
}

export function parseBusTelemetry(raw: unknown): ParsedTelemetryResult {
  const issues: string[] = [];

  if (!raw || typeof raw !== "object") {
    return {
      isValidSchema: false,
      hasValidCoordinates: false,
      latitude: null,
      longitude: null,
      speedKmh: null,
      rawTimestamp: null,
      timestampKind: "missing",
      epochMs: null,
      issues: ["No telemetry object present in Firebase"],
    };
  }

  const parsed = rawBusRecordSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      isValidSchema: false,
      hasValidCoordinates: false,
      latitude: null,
      longitude: null,
      speedKmh: null,
      rawTimestamp: null,
      timestampKind: "missing",
      epochMs: null,
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "payload"}: ${i.message}`),
    };
  }

  const { latitude, longitude, speed, timestamp } = parsed.data;
  const coordCheck = validateCoordinates(latitude, longitude);
  if (!coordCheck.valid && coordCheck.reason) {
    issues.push(coordCheck.reason);
  }

  const cleanSpeed = Number.isFinite(speed) && speed >= 0 ? speed : 0;
  if (speed < 0) {
    issues.push(`Negative speed value (${speed}) clamped to 0`);
  }

  const ts = classifyTimestamp(timestamp);
  if (ts.kind === "missing") {
    issues.push("Missing timestamp field in telemetry");
  }

  return {
    isValidSchema: true,
    hasValidCoordinates: coordCheck.valid,
    latitude: coordCheck.valid ? latitude : null,
    longitude: coordCheck.valid ? longitude : null,
    speedKmh: cleanSpeed,
    rawTimestamp: ts.rawValue,
    timestampKind: ts.kind,
    epochMs: ts.epochMs,
    issues,
  };
}
