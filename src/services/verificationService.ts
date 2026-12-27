import { readDatabase, writeDatabase } from "@/lib/db/storageAdapter";
import { LivenessChallengeType, VerificationLog } from "@/lib/db/schema";

export function getVerificationLogs(): VerificationLog[] {
  const db = readDatabase();
  return [...db.verification_logs].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Privacy-by-design: Persists ONLY mathematical EAR thresholds, latency, and outcome.
 * Raw face imagery, video frames, or descriptors are NEVER accepted or stored.
 */
export function recordVerificationAttempt(input: {
  userId: string;
  challengeType: LivenessChallengeType | "composite";
  earThreshold: number;
  peakEAR: number;
  minEAR: number;
  processingLatencyMs: number;
  passed: boolean;
  confidenceScore?: number;
  failureReason?: string;
}): VerificationLog {
  const db = readDatabase();
  const entry: VerificationLog = {
    sessionId: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    challengeType: input.challengeType,
    earThreshold: Number(input.earThreshold.toFixed(3)),
    peakEAR: Number(input.peakEAR.toFixed(3)),
    minEAR: Number(input.minEAR.toFixed(3)),
    processingLatencyMs: Math.round(input.processingLatencyMs),
    passed: input.passed,
    confidenceScore: input.confidenceScore,
    failureReason: input.failureReason,
    timestamp: new Date().toISOString(),
  };

  db.verification_logs.unshift(entry);
  writeDatabase(db);
  return entry;
}

export function exportVerificationLogsAsJson(): string {
  const logs = getVerificationLogs();
  return JSON.stringify(logs, null, 2);
}

export function exportVerificationLogsAsCsv(): string {
  const logs = getVerificationLogs();
  const headers = [
    "sessionId",
    "userId",
    "challengeType",
    "earThreshold",
    "peakEAR",
    "minEAR",
    "processingLatencyMs",
    "passed",
    "confidenceScore",
    "failureReason",
    "timestamp",
  ];
  const rows = logs.map((l) =>
    [
      l.sessionId,
      l.userId,
      l.challengeType,
      l.earThreshold,
      l.peakEAR,
      l.minEAR,
      l.processingLatencyMs,
      l.passed,
      l.confidenceScore ?? "",
      `"${(l.failureReason ?? "").replace(/"/g, '""')}"`,
      l.timestamp,
    ].join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}
