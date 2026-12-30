"use client";

import React, { useState, useEffect, useRef } from "react";
import { Coordinates } from "@/lib/types";
import { EmergencyContact, SafetyAlert } from "@/lib/db/schema";
import { getEmergencyContacts } from "@/services/userService";
import { triggerSafetyAlert, resolveSafetyAlert } from "@/services/safetyAlertService";
import {
  AlertTriangle,
  PhoneCall,
  Share2,
  MessageSquare,
  ShieldAlert,
  CheckCircle2,
  X,
  MapPin,
  Siren,
} from "lucide-react";

interface SafetySosOverlayProps {
  isActiveCommute: boolean;
  alwaysShowButton?: boolean;
  rideId: string;
  userId?: string;
  routeName: string;
  currentPosition: Coordinates;
  routeDistanceMeters: number;
  deviationThresholdMeters?: number;
  onDismissDeviation?: () => void;
}

export default function SafetySosOverlay({
  isActiveCommute,
  alwaysShowButton = true,
  rideId,
  userId = "verified-commuter",
  routeName,
  currentPosition,
  routeDistanceMeters,
  deviationThresholdMeters = 200,
  onDismissDeviation,
}: SafetySosOverlayProps) {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [isHoldingSos, setIsHoldingSos] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [showQuickConfirmSos, setShowQuickConfirmSos] = useState(false);

  const [activeAlert, setActiveAlert] = useState<SafetyAlert | null>(null);
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [checkInSeconds, setCheckInSeconds] = useState(30);
  const checkInOpenedAtRef = useRef<number>(0);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasTriggeredCheckInRef = useRef<boolean>(false);
  const sosModalBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeAlert && sosModalBodyRef.current) {
      sosModalBodyRef.current.scrollTop = 0;
    }
  }, [activeAlert]);

  useEffect(() => {
    queueMicrotask(() => {
      setContacts(getEmergencyContacts(userId));
    });
  }, [userId]);

  useEffect(() => {
    if (!isActiveCommute) {
      hasTriggeredCheckInRef.current = false;
      queueMicrotask(() => {
        setIsCheckInOpen(false);
      });
      return;
    }

    if (
      routeDistanceMeters > deviationThresholdMeters &&
      !hasTriggeredCheckInRef.current &&
      !activeAlert
    ) {
      hasTriggeredCheckInRef.current = true;
      checkInOpenedAtRef.current = Date.now();
      queueMicrotask(() => {
        setCheckInSeconds(30);
        setIsCheckInOpen(true);
      });
    } else if (routeDistanceMeters <= deviationThresholdMeters) {
      hasTriggeredCheckInRef.current = false;
    }
  }, [isActiveCommute, routeDistanceMeters, deviationThresholdMeters, activeAlert]);

  const fireSosAlert = (triggerType: "MANUAL_SOS" | "ROUTE_DEVIATION") => {
    const alert = triggerSafetyAlert({
      rideId,
      userId,
      triggerType,
      currentLat: currentPosition.lat,
      currentLng: currentPosition.lng,
      routeDistanceMeters,
      status: "active",
    });
    setActiveAlert(alert);
    setShowQuickConfirmSos(false);
    setIsCheckInOpen(false);
  };

  useEffect(() => {
    if (!isCheckInOpen) return;

    const timer = setInterval(() => {
      setCheckInSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          fireSosAlert("ROUTE_DEVIATION");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCheckInOpen]);

  const handleConfirmImSafe = () => {
    const elapsedMs = Math.max(500, Date.now() - checkInOpenedAtRef.current);
    triggerSafetyAlert({
      rideId,
      userId,
      triggerType: "ROUTE_DEVIATION",
      currentLat: currentPosition.lat,
      currentLng: currentPosition.lng,
      routeDistanceMeters,
      status: "dismissed",
      checkInResponseTimeMs: elapsedMs,
    });
    setIsCheckInOpen(false);
    onDismissDeviation?.();
  };

  const startHoldSos = () => {
    setIsHoldingSos(true);
    setHoldProgress(10);
    const startTime = Date.now();
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / 1000) * 100));
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
        setIsHoldingSos(false);
        setHoldProgress(0);
        fireSosAlert("MANUAL_SOS");
      }
    }, 50);
  };

  const endHoldSos = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHoldingSos && holdProgress > 0 && holdProgress < 100) {
      setShowQuickConfirmSos(true);
    }
    setIsHoldingSos(false);
    setHoldProgress(0);
  };

  const liveMapPin = `https://maps.google.com/?q=${currentPosition.lat.toFixed(5)},${currentPosition.lng.toFixed(5)}`;
  const trackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/track/${rideId}`
      : `https://sahelimile.vercel.app/track/${rideId}`;

  const sosMessage =
    `🚨 SOS ALERT from SaheliMile\n` +
    `Route: ${routeName}\n` +
    `GPS: ${currentPosition.lat.toFixed(5)}, ${currentPosition.lng.toFixed(5)}\n` +
    `Map: ${liveMapPin}\n` +
    `Tracker: ${trackUrl}`;

  if (!alwaysShowButton && !isActiveCommute && !activeAlert && !isCheckInOpen) return null;

  return (
    <>
      {/* Single Calm Persistent Floating SOS Button */}
      {(alwaysShowButton || isActiveCommute) && !activeAlert && (
        <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2">
          {showQuickConfirmSos && (
            <div className="bg-white rounded-2xl p-3.5 shadow-lg border border-rose-200 max-w-[210px] space-y-2 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                <span>Trigger Emergency SOS?</span>
                <button
                  type="button"
                  onClick={() => setShowQuickConfirmSos(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => fireSosAlert("MANUAL_SOS")}
                className="w-full py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                Confirm SOS
              </button>
            </div>
          )}

          <button
            type="button"
            onPointerDown={startHoldSos}
            onPointerUp={endHoldSos}
            onPointerLeave={endHoldSos}
            className="relative w-14 h-14 rounded-full bg-rose-600/95 hover:bg-rose-600 text-white shadow-lg border-2 border-white flex flex-col items-center justify-center cursor-pointer active:scale-95 select-none transition-transform"
            aria-label="Hold 1s or tap for Emergency SOS"
            title="Hold 1s or tap for Emergency SOS"
          >
            {isHoldingSos && (
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r="24"
                  fill="none"
                  stroke="#FDE047"
                  strokeWidth="3.5"
                  strokeDasharray="151"
                  strokeDashoffset={151 - (151 * holdProgress) / 100}
                />
              </svg>
            )}
            <Siren className="w-4 h-4" />
            <span className="text-[9px] font-black tracking-wider">SOS</span>
          </button>
        </div>
      )}

      {/* 30s Route Deviation Check-In Modal */}
      {isCheckInOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-[#FFFBEB] rounded-3xl max-w-sm w-full p-6 border border-rose-300 shadow-xl text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full">
                {routeDistanceMeters}m Off-Route
              </span>
              <h2 className="text-xl font-black text-slate-900 pt-1">
                Are you safe?
              </h2>
              <p className="text-xs text-slate-600">
                Auto-SOS triggers in <strong>{checkInSeconds}s</strong> if unconfirmed.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmImSafe}
                className="w-full py-3 bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>I&apos;m Safe — Dismiss</span>
              </button>

              <button
                type="button"
                onClick={() => fireSosAlert("ROUTE_DEVIATION")}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Trigger SOS Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Response Modal */}
      {activeAlert && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div
            ref={sosModalBodyRef}
            className="bg-[#FFFBEB] rounded-3xl max-w-md w-full max-h-[88vh] overflow-y-auto p-5 border border-rose-300 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                  <Siren className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-rose-700">
                    {activeAlert.triggerType}
                  </span>
                  <h3 className="text-base font-black text-slate-900">
                    SOS Alert Active
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  resolveSafetyAlert(activeAlert.alertId, "resolved");
                  setActiveAlert(null);
                  onDismissDeviation?.();
                }}
                className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-white rounded-2xl border border-rose-200/70 text-xs flex items-center justify-between">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-600" />
                {activeAlert.currentLat}, {activeAlert.currentLng}
              </span>
              <span className="text-[11px] font-bold text-rose-700">
                Offset {activeAlert.routeDistanceMeters}m
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <a
                href="tel:112"
                className="py-2.5 bg-rose-600 text-white rounded-xl text-center font-bold text-xs flex flex-col items-center gap-0.5"
              >
                <PhoneCall className="w-4 h-4" />
                <span>112</span>
              </a>
              <a
                href="tel:100"
                className="py-2.5 bg-slate-900 text-white rounded-xl text-center font-bold text-xs flex flex-col items-center gap-0.5"
              >
                <PhoneCall className="w-4 h-4" />
                <span>100</span>
              </a>
              <a
                href="tel:1091"
                className="py-2.5 bg-[#0D9488] text-white rounded-xl text-center font-bold text-xs flex flex-col items-center gap-0.5"
              >
                <PhoneCall className="w-4 h-4" />
                <span>1091</span>
              </a>
            </div>

            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 space-y-2">
              <span className="text-[11px] font-bold text-slate-500 block">
                Emergency Contacts ({contacts.length})
              </span>
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{c.name}</div>
                    <div className="text-[10px] text-slate-500">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={`https://wa.me/${c.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                        sosMessage
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>WA</span>
                    </a>
                    <a
                      href={`sms:${c.phone}?body=${encodeURIComponent(sosMessage)}`}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-bold flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>SMS</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                resolveSafetyAlert(activeAlert.alertId, "resolved");
                setActiveAlert(null);
                onDismissDeviation?.();
              }}
              className="w-full py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              Mark Resolved
            </button>
          </div>
        </div>
      )}
    </>
  );
}
