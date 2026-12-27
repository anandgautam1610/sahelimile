import { readDatabase, writeDatabase } from "@/lib/db/storageAdapter";
import { AlertTriggerType, SafetyAlert } from "@/lib/db/schema";

export function getSafetyAlerts(): SafetyAlert[] {
  const db = readDatabase();
  return [...db.safety_alerts].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export function triggerSafetyAlert(input: {
  rideId: string;
  userId: string;
  triggerType: AlertTriggerType;
  currentLat: number;
  currentLng: number;
  routeDistanceMeters: number;
  status?: "active" | "resolved" | "dismissed";
  checkInResponseTimeMs?: number;
}): SafetyAlert {
  const db = readDatabase();
  const alert: SafetyAlert = {
    alertId: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    rideId: input.rideId,
    userId: input.userId,
    triggerType: input.triggerType,
    currentLat: Number(input.currentLat.toFixed(6)),
    currentLng: Number(input.currentLng.toFixed(6)),
    routeDistanceMeters: Math.round(input.routeDistanceMeters),
    status: input.status || "active",
    checkInResponseTimeMs: input.checkInResponseTimeMs,
    timestamp: new Date().toISOString(),
  };

  db.safety_alerts.unshift(alert);

  // Mark matching active commute session in alert state if active SOS
  if (alert.status === "active") {
    const rideIdx = db.commute_sessions.findIndex((s) => s.rideId === input.rideId);
    if (rideIdx >= 0) {
      db.commute_sessions[rideIdx].status = "alert";
    }
  }

  writeDatabase(db);
  return alert;
}

export function resolveSafetyAlert(
  alertId: string,
  nextStatus: "resolved" | "dismissed"
): SafetyAlert | null {
  const db = readDatabase();
  const idx = db.safety_alerts.findIndex((a) => a.alertId === alertId);
  if (idx < 0) return null;
  db.safety_alerts[idx].status = nextStatus;
  writeDatabase(db);
  return db.safety_alerts[idx];
}
