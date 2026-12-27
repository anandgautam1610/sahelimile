import { readDatabase, writeDatabase } from "@/lib/db/storageAdapter";
import { CommunityReport, CommunityReportTag, RouteSegment } from "@/lib/db/schema";

export function getCommunityReports(segmentId?: string): CommunityReport[] {
  const db = readDatabase();
  const filtered = segmentId
    ? db.community_reports.filter((r) => r.segmentId === segmentId)
    : db.community_reports;

  return [...filtered].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export function getRouteSegments(): RouteSegment[] {
  const db = readDatabase();
  return db.route_segments;
}

/**
 * Saves a post-ride user safety report and dynamically recalculates
 * the targeted route_segment's lighting, crowd, and community safety scores.
 */
export function submitCommunitySafetyReport(input: {
  segmentId: string;
  userId: string;
  tags: CommunityReportTag[];
  comment: string;
  rating: number; // 1 - 5
}): { report: CommunityReport; updatedSegment: RouteSegment | null } {
  const db = readDatabase();
  const clampedRating = Math.max(1, Math.min(5, Math.round(input.rating)));

  const report: CommunityReport = {
    reportId: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    segmentId: input.segmentId,
    userId: input.userId,
    tags: input.tags,
    comment: input.comment.trim(),
    rating: clampedRating,
    timestamp: new Date().toISOString(),
  };

  db.community_reports.unshift(report);

  let segIdx = db.route_segments.findIndex((s) => s.segmentId === input.segmentId);
  if (segIdx < 0 && db.route_segments.length > 0) {
    segIdx = 0;
  }

  let updatedSegment: RouteSegment | null = null;
  if (segIdx >= 0) {
    const seg = db.route_segments[segIdx];
    const updatedRatings = [...seg.userSafetyRatings, clampedRating];

    let lightingDelta = 0;
    let crowdDelta = 0;
    let cctv = seg.cctvAvailable;

    if (input.tags.includes("Well-lit")) lightingDelta += 4;
    if (input.tags.includes("Isolated")) crowdDelta -= 6;
    if (input.tags.includes("CCTV present")) cctv = true;
    if (input.tags.includes("Harassment reported")) {
      lightingDelta -= 6;
      crowdDelta -= 6;
    }
    if (input.tags.includes("Safe patrol")) {
      crowdDelta += 5;
      lightingDelta += 2;
    }

    const newLighting = Math.max(15, Math.min(100, seg.lightingScore + lightingDelta));
    const newCrowd = Math.max(15, Math.min(100, seg.crowdDensityScore + crowdDelta));
    const avgStars =
      updatedRatings.reduce((acc, r) => acc + r, 0) / updatedRatings.length;
    const communityPct = Math.round((avgStars / 5) * 100);
    const newAvgSafety = Math.round(
      newLighting * 0.3 +
        newCrowd * 0.25 +
        (cctv ? 90 : 35) * 0.2 +
        communityPct * 0.25
    );

    updatedSegment = {
      ...seg,
      lightingScore: newLighting,
      crowdDensityScore: newCrowd,
      cctvAvailable: cctv,
      userSafetyRatings: updatedRatings,
      avgSafetyScore: Math.max(10, Math.min(100, newAvgSafety)),
      updatedAt: new Date().toISOString(),
    };

    db.route_segments[segIdx] = updatedSegment;
  }

  writeDatabase(db);
  return { report, updatedSegment };
}
