import { onValue, ref, type Unsubscribe } from "firebase/database";
import { realtimeDb } from "@/config/firebase";
import type { RawBusPayload } from "@/types/transport";

export interface BusesSnapshotCallback {
  onData: (busesNode: Record<string, RawBusPayload | null>, receivedAtMs: number) => void;
  onError: (error: Error) => void;
}

/**
 * Subscribes strictly read-only to `/buses` in Firebase Realtime Database.
 * Never writes or mutates ESP32 telemetry paths from the frontend.
 */
export function subscribeToBuses(callbacks: BusesSnapshotCallback): Unsubscribe {
  if (!realtimeDb) {
    callbacks.onError(new Error("Firebase Realtime Database is not initialized."));
    return () => {};
  }

  const busesRef = ref(realtimeDb, "buses");
  return onValue(
    busesRef,
    (snapshot) => {
      const val = snapshot.val();
      const normalized =
        val && typeof val === "object"
          ? (val as Record<string, RawBusPayload | null>)
          : {};
      callbacks.onData(normalized, Date.now());
    },
    (error) => {
      callbacks.onError(error);
    }
  );
}

/**
 * Subscribes to Firebase Realtime Database `.info/connected` state
 * for transparent network/disconnection handling.
 */
export function subscribeToFirebaseConnection(
  onStatusChange: (connected: boolean) => void
): Unsubscribe {
  if (!realtimeDb) {
    onStatusChange(false);
    return () => {};
  }
  const connectedRef = ref(realtimeDb, ".info/connected");
  return onValue(
    connectedRef,
    (snap) => {
      onStatusChange(snap.val() === true);
    },
    () => {
      onStatusChange(false);
    }
  );
}
