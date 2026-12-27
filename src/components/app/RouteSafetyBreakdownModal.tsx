"use client";

import React, { useEffect, useRef } from "react";
import { ScoredRouteOption } from "@/lib/db/schema";
import { getCommunityReports } from "@/services/communityReportService";
import {
  X,
  ShieldCheck,
  Sun,
  Moon,
  Sunset,
  Lightbulb,
  Users,
  Video,
  Star,
  Clock,
  Info,
} from "lucide-react";

interface RouteSafetyBreakdownModalProps {
  routeOption: ScoredRouteOption | null;
  onClose: () => void;
}

export default function RouteSafetyBreakdownModal({
  routeOption,
  onClose,
}: RouteSafetyBreakdownModalProps) {
  const modalBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (routeOption && modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
  }, [routeOption]);

  if (!routeOption) return null;

  const { breakdown } = routeOption;
  const reports = getCommunityReports().filter((r) =>
    breakdown.matchedSegmentIds.includes(r.segmentId)
  );

  const tierColors =
    breakdown.tier === "green"
      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
      : breakdown.tier === "yellow"
      ? "bg-amber-100 text-amber-900 border-amber-300"
      : "bg-rose-100 text-rose-900 border-rose-300";

  const factors = [
    {
      label: "Street Lighting Quality",
      weight: "30%",
      score: breakdown.lightingScore,
      icon: Lightbulb,
      barColor: "bg-amber-500",
    },
    {
      label: "Crowd Density & Activity",
      weight: "25%",
      score: breakdown.crowdScore,
      icon: Users,
      barColor: "bg-teal-600",
    },
    {
      label: "CCTV & Safe-Zone Proximity",
      weight: "25%",
      score: breakdown.cctvSafeZoneScore,
      icon: Video,
      barColor: "bg-sky-600",
    },
    {
      label: "Community Safety Ratings",
      weight: "20%",
      score: breakdown.communityRatingScore,
      icon: Star,
      barColor: "bg-orange-500",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div
        ref={modalBodyRef}
        className="bg-[#FFFBEB] rounded-3xl max-w-md w-full max-h-[88vh] overflow-y-auto p-5 text-[#0F172A] border-2 border-[#0D9488] shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between border-b border-amber-200 pb-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
              Explainable Safety Engine
            </span>
            <h3 className="text-base font-black text-slate-900 mt-0.5">
              {routeOption.name}
            </h3>
            <p className="text-[11px] text-slate-600">{routeOption.corridorSummary}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 flex items-center justify-center text-slate-700 cursor-pointer flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Final Score Hero Card */}
        <div className={`p-4 rounded-2xl border-2 flex items-center justify-between ${tierColors}`}>
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider opacity-80">
              Composite Safety Score
            </div>
            <div className="text-3xl font-black mt-0.5">
              {breakdown.finalScore}
              <span className="text-sm font-bold opacity-75"> / 100</span>
            </div>
            <div className="text-xs font-extrabold mt-0.5">{breakdown.tierLabel}</div>
          </div>

          <div className="text-right space-y-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-black bg-white/80 px-2.5 py-1 rounded-full">
              {breakdown.timeOfDay === "daytime" ? (
                <Sun className="w-3 h-3 text-amber-600" />
              ) : breakdown.timeOfDay === "dusk" ? (
                <Sunset className="w-3 h-3 text-orange-600" />
              ) : (
                <Moon className="w-3 h-3 text-indigo-700" />
              )}
              <span>
                {breakdown.timeOfDay === "daytime"
                  ? "Daytime"
                  : breakdown.timeOfDay === "dusk"
                  ? "Dusk"
                  : "Late Night"}{" "}
                ({breakdown.timeMultiplier}x)
              </span>
            </span>
            <div className="text-[10px] font-mono opacity-80 flex items-center justify-end gap-1">
              <Clock className="w-3 h-3" />
              <span>Scored in {breakdown.computationTimeMs} ms</span>
            </div>
          </div>
        </div>

        {/* Weighted Factors Breakdown */}
        <div className="bg-white rounded-2xl p-4 border border-amber-200/80 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-500">
            <span>Weighted Factor Breakdown</span>
            <span>Base: {breakdown.weightedBaseScore}/100</span>
          </div>

          {factors.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>{f.label}</span>
                    <span className="text-[10px] text-slate-400 font-semibold">
                      ({f.weight})
                    </span>
                  </span>
                  <span className="font-black text-slate-900">{f.score}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${f.barColor}`}
                    style={{ width: `${f.score}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Formula Explanation */}
        <div className="p-3 bg-teal-50 rounded-2xl border border-teal-200 text-[11px] text-teal-950 space-y-1.5">
          <div className="font-extrabold flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Deterministic Scoring Formula</span>
          </div>
          <code className="block text-[10px] bg-white/80 p-2 rounded-xl border border-teal-100 font-mono text-slate-800">
            Score = round((0.30·Light + 0.25·Crowd + 0.25·CCTV + 0.20·Reports) × TimeFactor)
          </code>
          <ul className="space-y-0.5 text-[10px] text-teal-900 pl-3 list-disc">
            {breakdown.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>

        {/* Community Reports Feed */}
        {reports.length > 0 && (
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2">
            <span className="text-[10px] font-black uppercase text-slate-500">
              Recent Segment Reports ({reports.length})
            </span>
            {reports.slice(0, 2).map((rep) => (
              <div
                key={rep.reportId}
                className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-[11px] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-600">
                    {"★".repeat(rep.rating)}
                    {"☆".repeat(5 - rep.rating)}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {rep.tags.map((tg) => (
                      <span
                        key={tg}
                        className="text-[9px] font-bold bg-teal-50 text-teal-800 px-1.5 py-0.2 rounded border border-teal-200"
                      >
                        {tg}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-slate-600 leading-snug">{rep.comment}</p>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-[#0F172A] hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
        >
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          <span>Close Breakdown</span>
        </button>
      </div>
    </div>
  );
}
