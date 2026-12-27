"use client";

import React from "react";
import { ShieldCheck, Lock, EyeOff, FileCode2, X, CheckCircle2 } from "lucide-react";

interface PrivacyEthicsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PrivacyEthicsModal({
  isOpen,
  onClose,
}: PrivacyEthicsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-[#FFFBEB] rounded-3xl max-w-md w-full p-6 text-[#0F172A] border-2 border-[#0D9488] shadow-2xl space-y-4">
        <div className="flex items-start justify-between border-b border-amber-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#0D9488] text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#0D9488]">
                Privacy-by-Design & AI Ethics
              </span>
              <h3 className="text-base font-black text-slate-900">
                Zero Biometric Image Storage
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 flex items-center justify-center text-slate-700 cursor-pointer"
            aria-label="Close privacy modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
          <div className="p-3 bg-white rounded-2xl border border-amber-200/80 flex items-start gap-2.5">
            <EyeOff className="w-4 h-4 text-[#0D9488] flex-shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 block">
                100% On-Device Edge Inference
              </strong>
              All webcam frames stay strictly inside your browser&apos;s WebGL/WASM memory
              via <code>@vladmandic/face-api</code>. No video stream, selfie, or facial
              embedding is ever uploaded to any server.
            </div>
          </div>

          <div className="p-3 bg-white rounded-2xl border border-amber-200/80 flex items-start gap-2.5">
            <FileCode2 className="w-4 h-4 text-[#F97316] flex-shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 block">
                Mathematical Telemetry Only
              </strong>
              <code>verification_logs</code> only records anonymized scalar metrics:
              <code>earThreshold</code>, <code>peakEAR</code>, <code>minEAR</code>,
              <code>processingLatencyMs</code>, and boolean pass/fail status.
            </div>
          </div>

          <div className="p-3 bg-white rounded-2xl border border-amber-200/80 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 block">
                Masked Identifiers & Ephemeral SOS Sharing
              </strong>
              Auto registration plates are privacy-masked (e.g. <code>MP-04-XX-4821</code>)
              and location links are shared exclusively with user-approved emergency contacts.
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-900 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0D9488] flex-shrink-0" />
          <span>Compliant with DPDP Act Data Minimization Principles</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-[#0F172A] hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl cursor-pointer transition-colors"
        >
          Understood
        </button>
      </div>
    </div>
  );
}
