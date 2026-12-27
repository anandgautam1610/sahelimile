import { DatabaseCollections } from "./schema";

const DB_STORAGE_KEY = "sahelimile_capstone_db_v1";

export const SEEDED_DATABASE: DatabaseCollections = {
  users: [
    {
      id: "usr-aditi-01",
      name: "Aditi Rao",
      phone: "+91 9826011223",
      email: "aditi.rao@manit.ac.in",
      verifiedStatus: "verified",
      livenessScore: 96,
      emergencyContacts: [
        {
          id: "ec-1",
          name: "Sunita Rao (Mom)",
          relation: "Mother",
          phone: "+919826011001",
          notifyVia: "WhatsApp",
        },
        {
          id: "ec-2",
          name: "Neha Rao (Sister)",
          relation: "Sister",
          phone: "+919425022002",
          notifyVia: "SMS",
        },
        {
          id: "ec-3",
          name: "Women Helpline (MP/National)",
          relation: "Emergency Authority",
          phone: "1091",
          notifyVia: "Call",
        },
      ],
      createdAt: "2026-10-12T08:30:00.000Z",
    },
  ],
  verification_logs: [
    {
      sessionId: "ver-seed-01",
      userId: "usr-aditi-01",
      challengeType: "blink",
      earThreshold: 0.24,
      peakEAR: 0.34,
      minEAR: 0.16,
      processingLatencyMs: 38,
      passed: true,
      confidenceScore: 94,
      timestamp: "2026-11-20T18:12:00.000Z",
    },
    {
      sessionId: "ver-seed-02",
      userId: "usr-aditi-01",
      challengeType: "head_turn_left",
      earThreshold: 0.24,
      peakEAR: 0.32,
      minEAR: 0.18,
      processingLatencyMs: 42,
      passed: true,
      confidenceScore: 91,
      timestamp: "2026-11-21T19:45:00.000Z",
    },
    {
      sessionId: "ver-seed-03",
      userId: "usr-anon-02",
      challengeType: "hold_blink",
      earThreshold: 0.24,
      peakEAR: 0.29,
      minEAR: 0.26,
      processingLatencyMs: 49,
      passed: false,
      confidenceScore: 48,
      failureReason: "Timeout waiting for blink closure",
      timestamp: "2026-11-22T20:10:00.000Z",
    },
    {
      sessionId: "ver-seed-04",
      userId: "usr-priya-03",
      challengeType: "composite",
      earThreshold: 0.24,
      peakEAR: 0.35,
      minEAR: 0.15,
      processingLatencyMs: 35,
      passed: true,
      confidenceScore: 97,
      timestamp: "2026-11-24T21:05:00.000Z",
    },
  ],
  route_segments: [
    {
      segmentId: "seg-rkmp-main",
      areaName: "Rani Kamalapati Main Arterial / Habibganj Underpass",
      latLngBounds: {
        north: 23.224,
        south: 23.213,
        east: 77.445,
        west: 77.433,
        center: { lat: 23.2185, lng: 77.4398 },
      },
      lightingScore: 92,
      crowdDensityScore: 88,
      cctvAvailable: true,
      safeZoneProximityScore: 95,
      userSafetyRatings: [5, 5, 4, 5],
      avgSafetyScore: 91,
      updatedAt: "2026-11-24T12:00:00.000Z",
    },
    {
      segmentId: "seg-arera-10no",
      areaName: "Arera Colony E-6 / 10 Number Market Corridor",
      latLngBounds: {
        north: 23.216,
        south: 23.205,
        east: 77.434,
        west: 77.422,
        center: { lat: 23.2098, lng: 77.4278 },
      },
      lightingScore: 86,
      crowdDensityScore: 80,
      cctvAvailable: true,
      safeZoneProximityScore: 84,
      userSafetyRatings: [5, 4, 5],
      avgSafetyScore: 85,
      updatedAt: "2026-11-24T12:00:00.000Z",
    },
    {
      segmentId: "seg-shahpura-link",
      areaName: "Shahpura Link Road & Bansal Hospital Avenue",
      latLngBounds: {
        north: 23.208,
        south: 23.196,
        east: 77.449,
        west: 77.435,
        center: { lat: 23.2014, lng: 77.4432 },
      },
      lightingScore: 76,
      crowdDensityScore: 68,
      cctvAvailable: true,
      safeZoneProximityScore: 88,
      userSafetyRatings: [4, 4, 5],
      avgSafetyScore: 77,
      updatedAt: "2026-11-24T12:00:00.000Z",
    },
    {
      segmentId: "seg-interior-bypass",
      areaName: "Interior Residential Shortcut / Unlit Sub-Lane",
      latLngBounds: {
        north: 23.214,
        south: 23.199,
        east: 77.432,
        west: 77.418,
        center: { lat: 23.206, lng: 77.424 },
      },
      lightingScore: 34,
      crowdDensityScore: 28,
      cctvAvailable: false,
      safeZoneProximityScore: 35,
      userSafetyRatings: [2, 3, 2],
      avgSafetyScore: 36,
      updatedAt: "2026-11-24T12:00:00.000Z",
    },
    {
      segmentId: "seg-mpnagar-zone1",
      areaName: "MP Nagar Zone 1 Commercial Spine",
      latLngBounds: {
        north: 23.238,
        south: 23.226,
        east: 77.44,
        west: 77.428,
        center: { lat: 23.2325, lng: 77.4342 },
      },
      lightingScore: 90,
      crowdDensityScore: 92,
      cctvAvailable: true,
      safeZoneProximityScore: 86,
      userSafetyRatings: [5, 5, 4],
      avgSafetyScore: 89,
      updatedAt: "2026-11-24T12:00:00.000Z",
    },
  ],
  commute_sessions: [
    {
      rideId: "pilot-ride-01",
      userId: "usr-aditi-01",
      matchedCoCommuters: ["Priya Sharma"],
      source: {
        name: "Rani Kamalapati Railway Station (Gate 1)",
        coordinates: { lat: 23.2185, lng: 77.4398 },
      },
      destination: {
        name: "Arera Colony (E-6 Sector)",
        coordinates: { lat: 23.2098, lng: 77.4278 },
      },
      selectedRouteId: "route-1",
      safetyScore: 89,
      status: "completed",
      startedAt: "2026-11-24T21:18:00.000Z",
      endedAt: "2026-11-24T21:31:00.000Z",
    },
  ],
  safety_alerts: [
    {
      alertId: "alert-seed-01",
      rideId: "pilot-ride-01",
      userId: "usr-aditi-01",
      triggerType: "ROUTE_DEVIATION",
      currentLat: 23.2119,
      currentLng: 77.4321,
      routeDistanceMeters: 238,
      status: "dismissed",
      checkInResponseTimeMs: 4200,
      timestamp: "2026-11-24T21:24:00.000Z",
    },
  ],
  community_reports: [
    {
      reportId: "rep-seed-01",
      segmentId: "seg-rkmp-main",
      userId: "usr-aditi-01",
      tags: ["Well-lit", "CCTV present", "Safe patrol"],
      comment: "RPF help desk and bright LED streetlights right outside Gate 1.",
      rating: 5,
      timestamp: "2026-11-22T21:10:00.000Z",
    },
    {
      reportId: "rep-seed-02",
      segmentId: "seg-interior-bypass",
      userId: "usr-priya-03",
      tags: ["Isolated"],
      comment: "Two streetlights out near the park bend after 9 PM; take 10 No. main road instead.",
      rating: 2,
      timestamp: "2026-11-23T21:40:00.000Z",
    },
  ],
};

function cloneSeed(): DatabaseCollections {
  return JSON.parse(JSON.stringify(SEEDED_DATABASE)) as DatabaseCollections;
}

export function readDatabase(): DatabaseCollections {
  if (typeof window === "undefined") {
    return cloneSeed();
  }
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) {
      const seed = cloneSeed();
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<DatabaseCollections>;
    const seed = cloneSeed();
    return {
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : seed.users,
      verification_logs: Array.isArray(parsed.verification_logs)
        ? parsed.verification_logs
        : seed.verification_logs,
      route_segments:
        Array.isArray(parsed.route_segments) && parsed.route_segments.length > 0
          ? parsed.route_segments
          : seed.route_segments,
      commute_sessions: Array.isArray(parsed.commute_sessions)
        ? parsed.commute_sessions
        : seed.commute_sessions,
      safety_alerts: Array.isArray(parsed.safety_alerts)
        ? parsed.safety_alerts
        : seed.safety_alerts,
      community_reports: Array.isArray(parsed.community_reports)
        ? parsed.community_reports
        : seed.community_reports,
    };
  } catch {
    return cloneSeed();
  }
}

export function writeDatabase(db: DatabaseCollections): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.error("Failed to persist SaheliMile database:", err);
  }
}

export function resetDatabase(): DatabaseCollections {
  const seed = cloneSeed();
  writeDatabase(seed);
  return seed;
}
