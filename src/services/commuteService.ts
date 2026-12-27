import { readDatabase, writeDatabase } from "@/lib/db/storageAdapter";
import { CommuteSession } from "@/lib/db/schema";
import { Coordinates } from "@/lib/types";

export function getCommuteSessions(): CommuteSession[] {
  const db = readDatabase();
  return [...db.commute_sessions].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}

export function startCommuteSession(input: {
  rideId?: string;
  userId: string;
  matchedCoCommuters: string[];
  source: { name: string; coordinates: Coordinates };
  destination: { name: string; coordinates: Coordinates };
  selectedRouteId: string;
  safetyScore: number;
}): CommuteSession {
  const db = readDatabase();
  const session: CommuteSession = {
    rideId: input.rideId || `ride-${Date.now()}`,
    userId: input.userId,
    matchedCoCommuters: input.matchedCoCommuters,
    source: input.source,
    destination: input.destination,
    selectedRouteId: input.selectedRouteId,
    safetyScore: input.safetyScore,
    status: "active",
    startedAt: new Date().toISOString(),
  };

  db.commute_sessions.unshift(session);
  writeDatabase(db);
  return session;
}

export function updateCommuteSessionStatus(
  rideId: string,
  status: "active" | "completed" | "alert"
): CommuteSession | null {
  const db = readDatabase();
  const idx = db.commute_sessions.findIndex((s) => s.rideId === rideId);
  if (idx < 0) return null;

  const updated: CommuteSession = {
    ...db.commute_sessions[idx],
    status,
    endedAt: status === "completed" ? new Date().toISOString() : db.commute_sessions[idx].endedAt,
  };
  db.commute_sessions[idx] = updated;
  writeDatabase(db);
  return updated;
}
