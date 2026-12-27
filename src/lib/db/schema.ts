import { Coordinates } from "@/lib/types";

export interface EmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  notifyVia: "WhatsApp" | "SMS" | "Call";
}

export interface DbUser {
  id: string;
  name: string;
  phone: string;
  email: string;
  verifiedStatus: "verified" | "pending" | "rejected";
  livenessScore: number; // 0 - 100
  emergencyContacts: EmergencyContact[];
  createdAt: string;
}

export type LivenessChallengeType =
  | "blink"
  | "hold_blink"
  | "head_turn_left"
  | "head_turn_right";

export interface VerificationLog {
  sessionId: string;
  userId: string;
  challengeType: LivenessChallengeType | "composite";
  earThreshold: number;
  peakEAR: number;
  minEAR: number;
  processingLatencyMs: number;
  passed: boolean;
  confidenceScore?: number;
  failureReason?: string;
  timestamp: string;
}

export interface RouteSegment {
  segmentId: string;
  areaName: string;
  latLngBounds: {
    north: number;
    south: number;
    east: number;
    west: number;
    center: Coordinates;
  };
  lightingScore: number; // 0 - 100
  crowdDensityScore: number; // 0 - 100
  cctvAvailable: boolean;
  safeZoneProximityScore: number; // 0 - 100
  userSafetyRatings: number[]; // array of 1 - 5 star ratings
  avgSafetyScore: number; // 0 - 100 computed score
  updatedAt: string;
}

export interface CommuteSession {
  rideId: string;
  userId: string;
  matchedCoCommuters: string[];
  source: {
    name: string;
    coordinates: Coordinates;
  };
  destination: {
    name: string;
    coordinates: Coordinates;
  };
  selectedRouteId: string;
  safetyScore: number;
  status: "active" | "completed" | "alert";
  startedAt: string;
  endedAt?: string;
}

export type AlertTriggerType = "MANUAL_SOS" | "ROUTE_DEVIATION";

export interface SafetyAlert {
  alertId: string;
  rideId: string;
  userId: string;
  triggerType: AlertTriggerType;
  currentLat: number;
  currentLng: number;
  routeDistanceMeters: number;
  status: "active" | "resolved" | "dismissed";
  checkInResponseTimeMs?: number;
  timestamp: string;
}

export type CommunityReportTag =
  | "Well-lit"
  | "Isolated"
  | "CCTV present"
  | "Harassment reported"
  | "Safe patrol";

export interface CommunityReport {
  reportId: string;
  segmentId: string;
  userId: string;
  tags: CommunityReportTag[];
  comment: string;
  rating: number; // 1 - 5
  timestamp: string;
}

export type TimeOfDay = "daytime" | "dusk" | "late_night";

export interface RouteScoreBreakdown {
  timeOfDay: TimeOfDay;
  timeMultiplier: number;
  lightingScore: number;
  crowdScore: number;
  cctvSafeZoneScore: number;
  communityRatingScore: number;
  weightedBaseScore: number;
  finalScore: number; // 0 - 100
  tier: "green" | "yellow" | "red";
  tierLabel: "Recommended / Safer Route" | "Moderate Caution" | "High Caution / Avoid Late at Night";
  computationTimeMs: number;
  matchedSegmentIds: string[];
  notes: string[];
}

export interface ScoredRouteOption {
  routeId: string;
  name: string;
  corridorSummary: string;
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  safetyScore: number;
  breakdown: RouteScoreBreakdown;
  tier: "green" | "yellow" | "red";
  isSyntheticAlternative?: boolean;
}

export interface DatabaseCollections {
  users: DbUser[];
  verification_logs: VerificationLog[];
  route_segments: RouteSegment[];
  commute_sessions: CommuteSession[];
  safety_alerts: SafetyAlert[];
  community_reports: CommunityReport[];
}
