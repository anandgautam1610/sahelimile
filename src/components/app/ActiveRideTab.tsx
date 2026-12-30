"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { CoRiderMatch, TransitHub, CommuteDestination, DriverTrustProfile, Coordinates } from "@/lib/types";
import { ScoredRouteOption } from "@/lib/db/schema";
import { logAutoReview } from "@/lib/ledger";
import {
  PILOT_TRANSIT_HUBS,
  PILOT_DESTINATIONS,
  PILOT_DRIVERS,
  DEFAULT_PILOT_RIDE,
} from "@/lib/data/pilotData";
import {
  calculatePointToPolylineDistanceMeters,
  interpolateWaypoints,
} from "@/lib/geo/haversine";
import { startCommuteSession, updateCommuteSessionStatus } from "@/services/commuteService";
import { createClient } from "@/utils/supabase/client";
import LeafletMap from "@/components/map/LeafletMap";
import PostRideRouteFeedbackModal from "./PostRideRouteFeedbackModal";
import {
  ShieldCheck,
  CheckCircle2,
  Navigation,
  Share2,
  HeartHandshake,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  MessageSquare,
  Send,
  KeyRound,
  FileText,
  X,
  IndianRupee,
  Play,
  Square,
  Star,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface ActiveRideTabProps {
  currentMatch?: CoRiderMatch | null;
  currentHub?: TransitHub | null;
  currentDest?: CommuteDestination | null;
  currentDriver?: DriverTrustProfile | null;
  selectedRoute?: ScoredRouteOption | null;
  currentUserId?: string;
  currentUserName?: string;
  onTelemetryChange?: (telemetry: {
    rideId: string;
    routeName: string;
    position: Coordinates;
    distanceMeters: number;
    isRideEnded: boolean;
    resetCallback: () => void;
  }) => void;
}

interface QuickMeetMessage {
  id: string;
  sender: "user" | "corider";
  text: string;
  time: string;
}

export default function ActiveRideTab({
  currentMatch,
  currentHub,
  currentDest,
  currentDriver,
  selectedRoute,
  currentUserId,
  currentUserName,
  onTelemetryChange,
}: ActiveRideTabProps) {
  const { language, t } = useLanguage();

  const rider = currentMatch || null;
  const hub = currentHub || PILOT_TRANSIT_HUBS[0];
  const dest = currentDest || PILOT_DESTINATIONS[0];
  const driver = currentDriver || PILOT_DRIVERS[0];
  const effectiveFare = rider ? rider.sharedFare : dest.estimatedSoloFare;

  const [rideId] = useState<string>(() => `ride-${Date.now().toString().slice(-5)}`);
  const [stage, setStage] = useState<"shared-active" | "solo-guardian" | "home-safe">(() =>
    rider ? "shared-active" : "solo-guardian"
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [handoverTimestamp, setHandoverTimestamp] = useState("09:42 PM");
  const [showDriverCard, setShowDriverCard] = useState(false);
  const [showRouteFeedbackModal, setShowRouteFeedbackModal] = useState(false);
  const [isQuickChatOpen, setIsQuickChatOpen] = useState(false);
  const [isSimControlsOpen, setIsSimControlsOpen] = useState(false);
  const [isVouchExpanded, setIsVouchExpanded] = useState(false);
  const [isPostRideVouched, setIsPostRideVouched] = useState(false);
  const [saheliPin] = useState("4829");

  const routePolyline: [number, number][] =
    selectedRoute && selectedRoute.coordinates.length > 1
      ? selectedRoute.coordinates
      : interpolateWaypoints(hub.coordinates, dest.coordinates, 16).map((p) => [
          p.lat,
          p.lng,
        ]);

  const [livePos, setLivePos] = useState<Coordinates>(() => ({
    lat: routePolyline[0][0],
    lng: routePolyline[0][1],
  }));
  const [isSimulatingRide, setIsSimulatingRide] = useState(false);
  const [simStepIdx, setSimStepIdx] = useState(0);
  const [isDeviationSimulated, setIsDeviationSimulated] = useState(false);
  const [isRealGpsActive, setIsRealGpsActive] = useState(false);
  const simIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const gpsWatchRef = useRef<number | null>(null);
  const msgCounterRef = useRef<number>(1);

  const routeDistanceMeters = calculatePointToPolylineDistanceMeters(
    livePos,
    routePolyline
  );

  useEffect(() => {
    const uid = currentUserId || "verified-commuter";
    startCommuteSession({
      rideId,
      userId: uid,
      matchedCoCommuters: rider ? [rider.name] : [],
      source: { name: hub.shortName || hub.name, coordinates: hub.coordinates },
      destination: { name: dest.name, coordinates: dest.coordinates },
      selectedRouteId: selectedRoute?.routeId || "route-1",
      safetyScore: selectedRoute?.safetyScore || 88,
    });

    // Best-effort broadcast to Supabase commute_sessions for real co-rider matching
    async function broadcastSession() {
      try {
        if (!currentUserId) return;
        const supabase = createClient();
        await supabase.from("commute_sessions").upsert(
          {
            ride_id: rideId,
            user_id: currentUserId,
            source_name: hub.shortName || hub.name,
            source_lat: hub.coordinates.lat,
            source_lng: hub.coordinates.lng,
            dest_name: dest.name,
            dest_lat: dest.coordinates.lat,
            dest_lng: dest.coordinates.lng,
            status: "active",
            started_at: new Date().toISOString(),
          },
          { onConflict: "ride_id" }
        );
      } catch {
        // Offline or schema not created yet
      }
    }
    broadcastSession();
  }, [rideId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (routePolyline.length > 0 && !isSimulatingRide && !isRealGpsActive) {
      const startPt = routePolyline[0];
      queueMicrotask(() => {
        setLivePos({ lat: startPt[0], lng: startPt[1] });
      });
    }
  }, [hub.coordinates.lat, hub.coordinates.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isSimulatingRide) {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      return;
    }

    simIntervalRef.current = setInterval(() => {
      setSimStepIdx((prev) => {
        const next = prev + 1 >= routePolyline.length ? 0 : prev + 1;
        const pt = routePolyline[next];
        if (pt && !isDeviationSimulated) {
          setLivePos({ lat: pt[0], lng: pt[1] });
        }
        return next;
      });
    }, 1100);

    return () => {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    };
  }, [isSimulatingRide, isDeviationSimulated, routePolyline]);

  const handleToggleRealGps = () => {
    if (isRealGpsActive) {
      if (gpsWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
      }
      gpsWatchRef.current = null;
      setIsRealGpsActive(false);
      return;
    }
    if (!navigator.geolocation) return;
    setIsSimulatingRide(false);
    setIsDeviationSimulated(false);
    setIsRealGpsActive(true);
    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLivePos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setIsRealGpsActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
  };

  useEffect(() => {
    return () => {
      if (gpsWatchRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
      }
    };
  }, []);

  const handleSimulateDeviation = () => {
    setIsSimulatingRide(false);
    setIsRealGpsActive(false);
    setIsDeviationSimulated(true);
    const midPt = routePolyline[Math.floor(routePolyline.length / 2)] || [
      hub.coordinates.lat,
      hub.coordinates.lng,
    ];
    setLivePos({
      lat: midPt[0] + 0.0026,
      lng: midPt[1] + 0.0026,
    });
  };

  const handleResetToRoute = () => {
    setIsDeviationSimulated(false);
    const pt = routePolyline[Math.min(simStepIdx, routePolyline.length - 1)] || routePolyline[0];
    if (pt) setLivePos({ lat: pt[0], lng: pt[1] });
  };

  // Report live GPS & deviation telemetry up to single app-level SafetySosOverlay
  useEffect(() => {
    onTelemetryChange?.({
      rideId,
      routeName: selectedRoute?.name || `${hub.shortName} → ${dest.name}`,
      position: livePos,
      distanceMeters: routeDistanceMeters,
      isRideEnded: stage === "home-safe",
      resetCallback: handleResetToRoute,
    });
  }, [livePos, routeDistanceMeters, stage, rideId]); // eslint-disable-line react-hooks/exhaustive-deps

  const shareableUrl = "/track/pilot-ride-01";
  const [messages, setMessages] = useState<QuickMeetMessage[]>([
    {
      id: "msg-0",
      sender: "corider",
      text:
        language === "hi"
          ? "नमस्ते! मैं स्टेशन एग्जिट गेट के पास हूं।"
          : "Hi! Heading toward the exit stand now.",
      time: "09:28 PM",
    },
  ]);

  useEffect(() => {
    try {
      const stateToStore = {
        ...DEFAULT_PILOT_RIDE,
        saheliPin,
        driver,
        coRider: rider,
        originHub: hub,
        mainRider: {
          ...DEFAULT_PILOT_RIDE.mainRider,
          name: currentUserName || DEFAULT_PILOT_RIDE.mainRider.name,
          destinationName: dest.name,
        },
        dest,
        distanceRemainingKm: Math.min(1.2, Number((dest.distanceKm * 0.25).toFixed(1))),
        stage,
        handoverTimestamp,
        language,
      };
      localStorage.setItem("sahelimile_active_ride", JSON.stringify(stateToStore));
    } catch {
      // fallback
    }
  }, [stage, driver, rider, hub, dest, handoverTimestamp, saheliPin, language]);

  const handleTriggerHandshake = () => {
    const now = new Date();
    setHandoverTimestamp(now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    setStage("solo-guardian");
  };

  const handleCopyLink = async () => {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${shareableUrl}`
        : `https://sahelimile.vercel.app${shareableUrl}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // ignore
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const fullTrackUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${shareableUrl}`
        : `https://sahelimile.vercel.app${shareableUrl}`;
    const text = `SaheliMile Ride Update • Auto ${driver.maskedPlate} • ${hub.shortName} → ${dest.name} • PIN: ${saheliPin} • Live Link: ${fullTrackUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleSendQuickChip = (chipText: string, replyText: string) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    msgCounterRef.current += 1;
    const seq = msgCounterRef.current;

    setMessages((prev) => [
      ...prev,
      { id: `user-${seq}`, sender: "user", text: chipText, time: timeStr },
    ]);

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: `corider-${seq}`, sender: "corider", text: replyText, time: timeStr },
      ]);
    }, 550);
  };

  const handleQuickVouchAuto = () => {
    logAutoReview({
      plate: driver.rawPlateForVerification,
      driverName: driver.name,
      hubStation: driver.hubStation,
      vehicleType: driver.vehicleType,
      verdict: "safe",
      tags: ["Polite & Respectful", "Followed Safe Route"],
      note: "Verified safe doorstep arrival.",
      commuterBadge: "Verified Saheli Rider",
    });
    setIsPostRideVouched(true);
  };

  return (
    <div className="space-y-4 px-4 pt-4 pb-10">
      {/* 1. Clean 3-Step Stage Bar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              stage === "home-safe"
                ? "bg-emerald-500"
                : stage === "solo-guardian"
                ? "bg-[#F97316] animate-pulse"
                : "bg-[#0D9488] animate-pulse"
            }`}
          />
          <span className="font-extrabold text-slate-900">
            {stage === "shared-active" && t("stage1Title")}
            {stage === "solo-guardian" && t("stage2Title")}
            {stage === "home-safe" && t("homeSafeCelebration")}
          </span>
        </div>

        <span className="text-[11px] font-bold text-slate-500">
          {stage === "shared-active" ? "Step 1/3" : stage === "solo-guardian" ? "Step 2/3" : "Done"}
        </span>
      </div>

      {/* 2. Prominent Map + Route Guard (Progressive Demo Simulator) */}
      {stage !== "home-safe" && (
        <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900 truncate max-w-[210px]">
              {selectedRoute?.name || `${hub.shortName} → ${dest.name}`}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                routeDistanceMeters > 200
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              Offset {routeDistanceMeters}m
            </span>
          </div>

          <LeafletMap
            origin={{ ...hub.coordinates, label: hub.name }}
            userDestination={{ ...dest.coordinates, label: dest.name }}
            routeCoordinates={routePolyline}
            liveUserPosition={livePos}
            className="h-[190px] w-full"
          />

          <button
            type="button"
            onClick={() => setIsSimControlsOpen((p) => !p)}
            className="w-full pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <span>GPS &amp; Route Guard Controls</span>
            {isSimControlsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {isSimControlsOpen && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsDeviationSimulated(false);
                  setIsRealGpsActive(false);
                  setIsSimulatingRide((p) => !p);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  isSimulatingRide
                    ? "bg-slate-900 text-white"
                    : "bg-teal-50 text-[#0D9488] border border-teal-200"
                }`}
              >
                {isSimulatingRide ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isSimulatingRide ? "Stop" : "Simulate Ride"}</span>
              </button>

              <button
                type="button"
                onClick={handleSimulateDeviation}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Simulate Deviation (&gt;200m)</span>
              </button>

              <button
                type="button"
                onClick={handleToggleRealGps}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  isRealGpsActive
                    ? "bg-sky-600 text-white border-sky-600"
                    : "bg-slate-50 text-slate-600 border-slate-200"
                }`}
              >
                {isRealGpsActive ? "GPS On" : "Live GPS"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Compact PIN & Driver Card Row */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <KeyRound className="w-4 h-4 text-[#F97316]" />
            <span>PIN</span>
          </div>
          <span className="font-mono text-base font-black text-slate-900 tracking-widest">
            {saheliPin}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowDriverCard(true)}
          className="bg-amber-50 hover:bg-amber-100/80 rounded-2xl p-3.5 border border-amber-200 text-amber-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#F97316]" />
          <span>{t("showDriverBtn")}</span>
        </button>
      </div>

      {/* STAGE 1: Shared Ride Active (only when matched with a live co-rider) */}
      {stage === "shared-active" && rider && (
        <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={rider.avatar}
                alt={rider.name}
                className="w-10 h-10 rounded-full object-cover border border-slate-200"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-slate-900">{rider.name}</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                </div>
                <p className="text-[11px] text-slate-500">
                  {driver.maskedPlate} • ₹{rider.sharedFare} split
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsQuickChatOpen((p) => !p)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Chat</span>
            </button>
          </div>

          {isQuickChatOpen && (
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-2">
              <div className="space-y-1.5 max-h-28 overflow-y-auto text-[11px]">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <span
                      className={`px-2.5 py-1 rounded-xl ${
                        msg.sender === "user"
                          ? "bg-[#0D9488] text-white"
                          : "bg-white text-slate-800 border border-slate-200"
                      }`}
                    >
                      {msg.text}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSendQuickChip(t("chipGate1"), "On my way to the stand.")}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <span>{t("chipGate1")}</span>
                  <Send className="w-2.5 h-2.5 text-[#0D9488]" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSendQuickChip(t("chip2Mins"), "Noted, sharing pickup spot.")}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                >
                  <span>{t("chip2Mins")}</span>
                  <Send className="w-2.5 h-2.5 text-[#0D9488]" />
                </button>
              </div>
            </div>
          )}

          <button
            onClick={handleTriggerHandshake}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <HeartHandshake className="w-4 h-4" />
            <span>{t("handshakeBtn")}</span>
          </button>
        </div>
      )}

      {/* STAGE 2: Comfort Guardian Mode */}
      {stage === "solo-guardian" && (
        <div className="bg-white rounded-3xl p-4 border border-orange-200 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-[#F97316]">
                {rider
                  ? `Comfort Guardian Active • ${handoverTimestamp}`
                  : "Live Route Guard • Broadcasting for Co-Riders"}
              </span>
              <h4 className="text-sm font-extrabold text-slate-900">
                {rider ? `Final Solo Stretch to ${dest.name}` : `En Route to ${dest.name}`}
              </h4>
            </div>
            <Navigation className="w-5 h-5 text-[#F97316]" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopyLink}
              className="py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? "Copied" : "Copy Link"}</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp Family</span>
            </button>
          </div>

          <button
            onClick={() => {
              setIsSimulatingRide(false);
              updateCommuteSessionStatus(rideId, "completed");
              if (currentUserId) {
                try {
                  const supabase = createClient();
                  supabase
                    .from("commute_sessions")
                    .update({ status: "completed", ended_at: new Date().toISOString() })
                    .eq("ride_id", rideId)
                    .then(() => {});
                } catch {
                  // ignore
                }
              }
              setStage("home-safe");
              setShowRouteFeedbackModal(true);
            }}
            className="w-full bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{t("homeSafeBtn")}</span>
          </button>
        </div>
      )}

      {/* STAGE 3: Safely Home */}
      {stage === "home-safe" && (
        <div className="bg-white rounded-3xl p-6 border border-emerald-200 text-center space-y-4 shadow-xs">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <div>
            <h3 className="text-lg font-black text-slate-900">
              {t("homeSafeCelebration")}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {hub.shortName} → {dest.name} • ₹{effectiveFare} {rider ? "split" : "est."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowRouteFeedbackModal(true)}
              className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 text-amber-600" />
              <span>Rate Route</span>
            </button>

            <button
              type="button"
              onClick={() => setIsVouchExpanded((p) => !p)}
              className="py-2.5 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>{isPostRideVouched ? "Vouched ✓" : "Vouch Auto"}</span>
            </button>
          </div>

          {isVouchExpanded && !isPostRideVouched && (
            <button
              type="button"
              onClick={handleQuickVouchAuto}
              className="w-full py-2.5 bg-[#0D9488] text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              Confirm Safe Ride for {driver.maskedPlate}
            </button>
          )}

          <div className="flex gap-2 pt-1">
            <Link
              href={shareableUrl}
              className="flex-1 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1 border border-slate-200"
            >
              <span>Guardian Log</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              onClick={() => setStage(rider ? "shared-active" : "solo-guardian")}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              {t("startNewRide")}
            </button>
          </div>
        </div>
      )}

      {/* 'Show Driver Card' Modal */}
      {showDriverCard && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFBEB] rounded-3xl max-w-sm w-full p-6 text-[#0F172A] border-2 border-[#0D9488] shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-xl font-black text-slate-900">ड्राईवर को दिखाएं</h3>
                <p className="text-xs text-slate-500">Fixed Meter Fare • Zero Haggling</p>
              </div>
              <button
                onClick={() => setShowDriverCard(false)}
                className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 bg-white p-4 rounded-2xl border border-slate-200 text-xs font-bold">
              <div>📍 {hub.name}</div>
              {rider ? (
                <>
                  <div className="text-[#0D9488]">1️⃣ {rider.destinationName}</div>
                  <div className="text-[#F97316]">2️⃣ {dest.name}</div>
                </>
              ) : (
                <div className="text-[#F97316]">🏁 {dest.name}</div>
              )}
            </div>

            <div className="bg-[#0D9488] text-white p-4 rounded-2xl text-center space-y-1">
              <span className="text-[11px] uppercase font-bold opacity-85">Total Fare</span>
              <div className="text-3xl font-black flex items-center justify-center gap-1">
                <IndianRupee className="w-6 h-6" />
                <span>{rider ? rider.sharedFare * 2 : dest.estimatedSoloFare}</span>
              </div>
              <div className="text-xs font-bold opacity-95">
                {rider
                  ? `₹${rider.sharedFare} + ₹${rider.sharedFare} = ₹${rider.sharedFare * 2}`
                  : `Est. Meter Fare ₹${dest.estimatedSoloFare}`}
              </div>
            </div>

            <button
              onClick={() => setShowDriverCard(false)}
              className="w-full py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              {t("closeCardBtn")}
            </button>
          </div>
        </div>
      )}

      <PostRideRouteFeedbackModal
        isOpen={showRouteFeedbackModal}
        segmentId={selectedRoute?.breakdown.matchedSegmentIds[0] || "seg-rkmp-main"}
        routeName={selectedRoute?.name || `${hub.shortName} → ${dest.name}`}
        userId={currentUserId}
        onClose={() => setShowRouteFeedbackModal(false)}
      />
    </div>
  );
}
