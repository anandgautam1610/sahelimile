import { Coordinates } from "../types";

/**
 * Computes Haversine distance in kilometers between two geographical coordinates
 */
export function haversineDistance(c1: Coordinates, c2: Coordinates): number {
  const R = 6371; // Earth radius in km
  const dLat = ((c2.lat - c1.lat) * Math.PI) / 180;
  const dLon = ((c2.lng - c1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((c1.lat * Math.PI) / 180) *
      Math.cos((c2.lat * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Linearly interpolates waypoints between start and end coordinates
 */
export function interpolateWaypoints(
  start: Coordinates,
  end: Coordinates,
  steps = 15
): Coordinates[] {
  const points: Coordinates[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Add small realistic curvature so it looks like city road geometry
    const curveOffset = Math.sin(t * Math.PI) * 0.0018;
    points.push({
      lat: start.lat + (end.lat - start.lat) * t + curveOffset * 0.5,
      lng: start.lng + (end.lng - start.lng) * t - curveOffset,
    });
  }
  return points;
}

/**
 * Calculates geometric route overlap percentage between two destination trajectories
 * originating from the same transit hub.
 * 
 * Returns percentage (e.g. 78 for 78%)
 */
export function calculateRouteOverlap(
  hub: Coordinates,
  userDest: Coordinates,
  matchDest: Coordinates
): number {
  const userDist = haversineDistance(hub, userDest);
  const matchDist = haversineDistance(hub, matchDest);
  const destToDest = haversineDistance(userDest, matchDest);

  if (userDist === 0 || matchDist === 0) return 0;

  // Approximate common corridor via angular proximity & distance ratio
  // Cosine rule on the triangle formed by Hub, Dest1, Dest2
  const cosAngle =
    (userDist * userDist + matchDist * matchDist - destToDest * destToDest) /
    (2 * userDist * matchDist);
  const clampedCos = Math.max(-1, Math.min(1, cosAngle));
  const angleRad = Math.acos(clampedCos);

  // If diverging by less than ~25 degrees and moving in same directional corridor
  const angleDeg = (angleRad * 180) / Math.PI;

  let baseOverlap = 0;
  if (angleDeg < 45) {
    const sharedCorridorDist = Math.min(userDist, matchDist) * Math.cos(angleRad);
    const maxDist = Math.max(userDist, matchDist);
    baseOverlap = Math.min(95, Math.max(20, (sharedCorridorDist / maxDist) * 100));
  } else {
    // Large angle divergence means low overlap
    baseOverlap = Math.max(10, 50 - angleDeg);
  }

  return Math.round(baseOverlap);
}

/**
 * Calculates shared fare split based on base fare, total distance, and overlap
 */
export function calculateFareSplit(
  soloFare: number,
  overlapPercentage: number
): { sharedFare: number; savings: number } {
  // Shared route portion gets 50% discount; unshared portion paid proportionally
  const overlapRatio = Math.max(0, Math.min(1, overlapPercentage / 100));
  const sharedDiscountFactor = 0.5; // Split common leg 50/50
  const effectiveFare = soloFare * (1 - overlapRatio * sharedDiscountFactor);
  
  const roundedShared = Math.round(effectiveFare / 5) * 5; // Round to nearest ₹5
  const savings = Math.max(0, soloFare - roundedShared);

  return {
    sharedFare: roundedShared,
    savings,
  };
}

/**
 * Computes minimum perpendicular distance (in meters) from a GPS point
 * to a route polyline using local equirectangular projection + Haversine refinement.
 */
export function calculatePointToPolylineDistanceMeters(
  point: Coordinates,
  polyline: [number, number][]
): number {
  if (!polyline || polyline.length === 0) return 0;
  if (polyline.length === 1) {
    return haversineDistance(point, { lat: polyline[0][0], lng: polyline[0][1] }) * 1000;
  }

  let minDistanceMeters = Infinity;
  const latRad = (point.lat * Math.PI) / 180;
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos(latRad);

  const px = point.lng * metersPerDegLng;
  const py = point.lat * metersPerDegLat;

  for (let i = 0; i < polyline.length - 1; i++) {
    const aLat = polyline[i][0];
    const aLng = polyline[i][1];
    const bLat = polyline[i + 1][0];
    const bLng = polyline[i + 1][1];

    const ax = aLng * metersPerDegLng;
    const ay = aLat * metersPerDegLat;
    const bx = bLng * metersPerDegLng;
    const by = bLat * metersPerDegLat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    }

    const closestLat = aLat + t * (bLat - aLat);
    const closestLng = aLng + t * (bLng - aLng);
    const distMeters = haversineDistance(point, { lat: closestLat, lng: closestLng }) * 1000;

    if (distMeters < minDistanceMeters) {
      minDistanceMeters = distMeters;
    }
  }

  return Math.round(minDistanceMeters);
}
