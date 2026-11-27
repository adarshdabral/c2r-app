import { useCallback, useState } from "react";
import * as Location from "expo-location";

export type Coords = { lat: number; lng: number };

/** Reject after `ms` so a location request with no GPS fix cannot hang forever. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Location timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/**
 * Geolocation via expo-location — the RN replacement for navigator.geolocation.
 * Requests foreground permission on demand and returns the current position.
 * Falls back to the last known position when a fresh fix takes too long.
 */
export function useLocation() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = useCallback(async (): Promise<Coords | null> => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Location permission denied");
        return null;
      }

      let pos: Location.LocationObject | null = null;
      try {
        pos = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          10000
        );
      } catch {
        // GPS may never return a fix indoors — use the OS's cached position.
        pos = await Location.getLastKnownPositionAsync({}).catch(() => null);
      }

      if (!pos) {
        setError("Could not get your location. Turn on location services and try again.");
        return null;
      }

      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCoords(next);
      return next;
    } catch {
      setError("Could not get your location");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { coords, loading, error, request };
}
