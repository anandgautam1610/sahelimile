"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  computeEvaluationMetrics,
  runSyntheticBenchmark,
  exportFullReportAsCsv,
  exportFullReportAsJson,
  CapstoneEvaluationMetrics,
  SyntheticBenchmarkResult,
} from "@/services/evaluationService";
import { getVerificationLogs } from "@/services/verificationService";
import { getSafetyAlerts } from "@/services/safetyAlertService";
import { resetDatabase } from "@/lib/db/storageAdapter";
import { VerificationLog, SafetyAlert } from "@/lib/db/schema";
import PrivacyEthicsModal from "@/components/app/PrivacyEthicsModal";
import {
  ArrowLeft,
  BarChart3,
  Play,
  Lock,
  RefreshCw,
  FileSpreadsheet,
  FileJson,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function EvaluationDashboardPage() {
  const [metrics, setMetrics] = useState<CapstoneEvaluationMetrics | null>(null);
  const [verLogs, setVerLogs] = useState<VerificationLog[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [benchmark, setBenchmark] = useState<SyntheticBenchmarkResult | null>(null);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [showRawLogs, setShowRawLogs] = useState(false);

  const loadAll = () => {
    setMetrics(computeEvaluationMetrics());
    setVerLogs(getVerificationLogs());
    setAlerts(getSafetyAlerts());
  };

  useEffect(() => {
    queueMicrotask(() => {
      loadAll();
    });
  }, []);

  const handleRunBenchmark = () => {
    setBenchmark(runSyntheticBenchmark(60));
    loadAll();
  };

  const handleResetSeed = () => {
    resetDatabase();
    setBenchmark(null);
    loadAll();
  };

  return (
    <div className="min-h-screen bg-[#FFFBEB] text-[#0F172A] selection:bg-[#0D9488]/20 selection:text-[#0D9488]">
      {/* Calm Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-5xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200/70 flex items-center justify-center text-slate-600 transition-colors"
              aria-label="Back to app"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#0D9488]" />
              <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Capstone Evaluation
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPrivacyOpen(true)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Privacy</span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  "sahelimile-capstone-report.csv",
                  exportFullReportAsCsv(),
                  "text/csv"
                )
              }
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  "sahelimile-capstone-report.json",
                  exportFullReportAsJson(),
                  "application/json"
                )
              }
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-[#F97316]" />
              <span>JSON</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8 sm:py-10 space-y-8">
        {/* Crisp 4 KPI Cards (Big Number + 2-3 Word Label) */}
        {metrics && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 block">
                Liveness Pass Rate
              </span>
              <div className="text-3xl sm:text-4xl font-black text-slate-900">
                {metrics.liveness.passRatePct}%
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 block">
                Avg Vision Latency
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#0D9488]">
                {metrics.liveness.avgLatencyMs}ms
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 block">
                Scoring Speed
              </span>
              <div className="text-3xl sm:text-4xl font-black text-[#F97316]">
                {metrics.routeSafety.avgComputeTimeMs}ms
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 block">
                Deviation Accuracy
              </span>
              <div className="text-3xl sm:text-4xl font-black text-emerald-700">
                {metrics.emergency.deviationDetectionAccuracyPct}%
              </div>
            </div>
          </section>
        )}

        {/* Clean Benchmark Control Card */}
        <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Synthetic Evaluation Benchmark
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Runs 60 deterministic scoring &amp; Haversine deviation test cases.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunBenchmark}
                className="px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Synthetic Benchmark</span>
              </button>
              <button
                type="button"
                onClick={handleResetSeed}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-slate-600 cursor-pointer"
                title="Reset seeded data"
                aria-label="Reset seeded data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {benchmark && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50">
                <span className="text-[11px] text-slate-500 block">Assertions Passed</span>
                <span className="text-base font-black text-emerald-700 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {benchmark.passedCases}/{benchmark.testedCases}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50">
                <span className="text-[11px] text-slate-500 block">Safety Avg</span>
                <span className="text-base font-black text-slate-900 mt-0.5 block">
                  {benchmark.safetyScoringAvgMs} ms
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50">
                <span className="text-[11px] text-slate-500 block">Haversine Avg</span>
                <span className="text-base font-black text-slate-900 mt-0.5 block">
                  {benchmark.haversineDeviationAvgMs} ms
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50">
                <span className="text-[11px] text-slate-500 block">200m Accuracy</span>
                <span className="text-base font-black text-[#0D9488] mt-0.5 block">
                  {benchmark.deviationClassificationAccuracyPct}%
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Spacious SVG Chart: Day vs Late-Night Safety Scores */}
        {metrics && (
          <section className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Day vs. Late-Night Route Safety
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Day avg {metrics.routeSafety.dayAvgScore}/100 • Night avg {metrics.routeSafety.nightAvgScore}/100
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
                  Daytime
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                  Late Night
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 720 225"
                className="w-full min-w-[540px] h-56"
                role="img"
                aria-label="Bar chart comparing Daytime and Late Night safety scores"
              >
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = 175 - val * 1.4;
                  return (
                    <g key={val}>
                      <line
                        x1="45"
                        y1={y}
                        x2="700"
                        y2={y}
                        stroke="#F1F5F9"
                      />
                      <text
                        x="36"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#94A3B8"
                        fontWeight="600"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {metrics.routeSafety.segmentComparison.map((seg, idx) => {
                  const groupWidth =
                    645 / Math.max(1, metrics.routeSafety.segmentComparison.length);
                  const baseX = 55 + idx * groupWidth + groupWidth * 0.18;
                  const dayHeight = seg.dayScore * 1.4;
                  const nightHeight = seg.nightScore * 1.4;

                  return (
                    <g key={seg.areaName}>
                      <rect
                        x={baseX}
                        y={175 - dayHeight}
                        width="26"
                        height={dayHeight}
                        rx="6"
                        fill="#0D9488"
                      />
                      <text
                        x={baseX + 13}
                        y={169 - dayHeight}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#0F766E"
                      >
                        {seg.dayScore}
                      </text>

                      <rect
                        x={baseX + 32}
                        y={175 - nightHeight}
                        width="26"
                        height={nightHeight}
                        rx="6"
                        fill="#F97316"
                      />
                      <text
                        x={baseX + 45}
                        y={169 - nightHeight}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#C2410C"
                      >
                        {seg.nightScore}
                      </text>

                      <text
                        x={baseX + 29}
                        y="198"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#475569"
                      >
                        {seg.areaName.slice(0, 16)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>
        )}

        {/* Progressive Disclosure Accordion for Raw Logs */}
        {metrics && (
          <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <button
              type="button"
              onClick={() => setShowRawLogs((p) => !p)}
              className="w-full flex items-center justify-between text-sm font-extrabold text-slate-900 cursor-pointer"
            >
              <span>
                Telemetry &amp; Alert Logs ({verLogs.length} verification • {alerts.length} alerts)
              </span>
              {showRawLogs ? (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {showRawLogs && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                <div className="overflow-x-auto">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block mb-2">
                    verification_logs
                  </span>
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400">
                        <th className="py-2 pr-2">Challenge</th>
                        <th className="py-2 pr-2">Peak/Min EAR</th>
                        <th className="py-2 pr-2">Latency</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {verLogs.slice(0, 6).map((log) => (
                        <tr key={log.sessionId}>
                          <td className="py-2 pr-2 font-semibold">{log.challengeType}</td>
                          <td className="py-2 pr-2 font-mono text-slate-600">
                            {log.peakEAR}/{log.minEAR}
                          </td>
                          <td className="py-2 pr-2 font-mono text-slate-600">
                            {log.processingLatencyMs}ms
                          </td>
                          <td className="py-2">
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                log.passed
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {log.passed ? "PASS" : "FAIL"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block mb-2">
                    safety_alerts
                  </span>
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400">
                        <th className="py-2 pr-2">Trigger</th>
                        <th className="py-2 pr-2">Offset</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {alerts.slice(0, 6).map((al) => (
                        <tr key={al.alertId}>
                          <td className="py-2 pr-2 font-semibold">{al.triggerType}</td>
                          <td className="py-2 pr-2 font-mono text-slate-600">
                            {al.routeDistanceMeters}m
                          </td>
                          <td className="py-2">
                            <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-slate-100 text-slate-700">
                              {al.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <PrivacyEthicsModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />
    </div>
  );
}
