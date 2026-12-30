"use client";

import React, { useState } from "react";
import { CommunityReportTag, RouteSegment } from "@/lib/db/schema";
import { submitCommunitySafetyReport } from "@/services/communityReportService";
import { Star, ShieldCheck, CheckCircle2, X } from "lucide-react";

const SAFETY_REPORT_TAGS: CommunityReportTag[] = [
  "Well-lit",
  "Isolated",
  "CCTV present",
  "Harassment reported",
  "Safe patrol",
];

interface PostRideRouteFeedbackModalProps {
  isOpen: boolean;
  segmentId?: string;
  routeName?: string;
  userId?: string;
  onClose: () => void;
  onSubmitted?: (updatedSegment: RouteSegment | null) => void;
}

export default function PostRideRouteFeedbackModal({
  isOpen,
  segmentId = "seg-rkmp-main",
  routeName = "Selected Commute Corridor",
  userId = "verified-commuter",
  onClose,
  onSubmitted,
}: PostRideRouteFeedbackModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<CommunityReportTag[]>([
    "Well-lit",
    "Safe patrol",
  ]);
  const [comment, setComment] = useState<string>("");
  const [submittedSeg, setSubmittedSeg] = useState<RouteSegment | null>(null);

  if (!isOpen) return null;

  const toggleTag = (tag: CommunityReportTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { updatedSegment } = submitCommunitySafetyReport({
      segmentId,
      userId,
      tags: selectedTags,
      comment:
        comment.trim() ||
        `Rated ${rating}/5 safety score along ${routeName}.`,
      rating,
    });
    setSubmittedSeg(updatedSegment);
    onSubmitted?.(updatedSegment);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-[#FFFBEB] rounded-3xl max-w-md w-full p-5 text-[#0F172A] border-2 border-[#0D9488] shadow-2xl space-y-4">
        <div className="flex items-start justify-between border-b border-amber-200 pb-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
              Dynamic Route Safety Feedback
            </span>
            <h3 className="text-base font-black text-slate-900 mt-0.5">
              Rate Route Safety
            </h3>
            <p className="text-[11px] text-slate-600 truncate max-w-[270px]">
              {routeName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!submittedSeg ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* 1-5 Star Rating */}
            <div className="bg-white p-3.5 rounded-2xl border border-amber-200/80 text-center space-y-2">
              <span className="text-[11px] font-bold text-slate-600 block">
                How safe did this route feel? ({rating}/5 Stars)
              </span>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= rating
                          ? "text-amber-500 fill-amber-400"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Safety Tags */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 block">
                Observed Street & Patrol Conditions:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SAFETY_REPORT_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  const isRisk = tag === "Isolated" || tag === "Harassment reported";
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? isRisk
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-[#0D9488] text-white border-[#0D9488]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {active ? "✓ " : "+ "}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 block">
                Quick Observation (updates route score live):
              </label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g., Well-lit near Habibganj junction, active police patrol..."
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#0D9488] hover:bg-teal-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Submit & Recalculate Route Score</span>
            </button>
          </form>
        ) : (
          <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl text-center space-y-2.5">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h4 className="text-sm font-black text-emerald-950">
              Route Segment Score Updated!
            </h4>
            <p className="text-xs text-emerald-900">
              <strong>{submittedSeg.areaName}</strong> updated to{" "}
              <span className="font-black text-emerald-700">
                {submittedSeg.avgSafetyScore}/100
              </span>{" "}
              in <code>route_segments</code> & <code>community_reports</code>.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
