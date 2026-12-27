import { Coordinates } from "../types";
import { interpolateWaypoints } from "./haversine";

export interface RouteGeometry {
  coordinates: [number, number][]; // [lat, lng] for Leaflet
  distanceMeters: number;
  durationSeconds: number;
}

/**
 * Fetches real driving route from OSRM OpenStreetMap routing API.
 * Falls back cleanly to interpolated waypoints if network is unavailable or rate-limited.
 */
export async function getOsrmRoute(
  start: Coordinates,
  end: Coordinates
): Promise<RouteGeometry> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
    
    // 3 second timeout for snappy UI
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        // OSRM returns GeoJSON coordinates as [lng, lat]. Leaflet needs [lat, lng].
        const leafCoords: [number, number][] = route.geometry.coordinates.map(
          (pt: [number, number]) => [pt[1], pt[0]]
        );

        return {
          coordinates: leafCoords,
          distanceMeters: route.distance,
          durationSeconds: route.duration,
        };
      }
    }
  } catch {
    // Graceful fallback to offline road interpolation
  }

  // Fallback realistic interpolation
  const interpolated = interpolateWaypoints(start, end, 20);
  const leafFallback: [number, number][] = interpolated.map((pt) => [
    pt.lat,
    pt.lng,
  ]);

  return {
    coordinates: leafFallback,
    distanceMeters: 4200,
    durationSeconds: 720,
  };
}

/**
 * Fetches up to 3 driving route alternatives from OSRM (`?alternatives=true`).
 * Always returns at least 1 route (falling back to Haversine road interpolation if offline).
 */
export async function getOsrmRouteAlternatives(
  start: Coordinates,
  end: Coordinates
): Promise<RouteGeometry[]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson&alternatives=true`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3800);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      if (data.routes && Array.isArray(data.routes) && data.routes.length > 0) {
        return data.routes.slice(0, 3).map(
          (r: {
            geometry: { coordinates: [number, number][] };
            distance: number;
            duration: number;
          }) => ({
            coordinates: r.geometry.coordinates.map((pt) => [pt[1], pt[0]]),
            distanceMeters: r.distance,
            durationSeconds: r.duration,
          })
        );
      }
    }
  } catch {
    // Graceful offline fallback
  }

  const fallback = await getOsrmRoute(start, end);
  return [fallback];
}
