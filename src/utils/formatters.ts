import { format, formatDistanceToNowStrict } from "date-fns";
import type { TimestampKind } from "@/types/transport";

export function formatClockTime(epochMs: number | null): string {
  if (!epochMs || !Number.isFinite(epochMs)) return "—";
  return format(new Date(epochMs), "HH:mm:ss");
}

export function formatDateTime(epochMs: number | null): string {
  if (!epochMs || !Number.isFinite(epochMs)) return "—";
  return format(new Date(epochMs), "dd MMM yyyy, HH:mm:ss");
}

export function formatRelativeAge(epochMs: number | null): string {
  if (!epochMs || !Number.isFinite(epochMs)) return "No verified timestamp";
  return formatDistanceToNowStrict(new Date(epochMs), { addSuffix: true });
}

export function formatDeviceTimestamp(
  raw: number | string | null,
  kind: TimestampKind,
  epochMs: number | null
): string {
  if (raw === null || raw === undefined) return "Missing";
  if ((kind === "epoch_ms" || kind === "epoch_sec") && epochMs) {
    return formatDateTime(epochMs);
  }
  if (kind === "device_counter") {
    return `Device counter: ${raw}s (ESP32 uptime)`;
  }
  return String(raw);
}

export function formatSpeed(speedKmh: number | null): string {
  if (speedKmh === null || !Number.isFinite(speedKmh)) return "—";
  return `${speedKmh.toFixed(1)} km/h`;
}

export function formatDistanceMeters(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatCoordinate(coord: number | null): string {
  if (coord === null || !Number.isFinite(coord)) return "—";
  return coord.toFixed(6);
}
