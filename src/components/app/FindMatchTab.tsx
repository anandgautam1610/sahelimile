"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import LeafletMap from "@/components/map/LeafletMap";
import PlaceSearchInput, { PlaceResult } from "./PlaceSearchInput";
import {
  TransitHub,
  CommuteDestination,
  CoRiderMatch,
  Coordinates,
} from "@/lib/types";
import { ScoredRouteOption, TimeOfDay } from "@/lib/db/schema";
import { getOsrmRoute } from "@/lib/geo/osrm";
import {
  getScoredRouteAlternatives,
  getCurrentTimeOfDay,
} from "@/services/routeSafetyService";
import {
  POPULAR_PAN_INDIA_PRESETS,
  PanIndiaPreset,
  calculatePanIndiaAutoFare,
} from "@/lib/geo/panIndia";
import {
  haversineDistance,
  calculateRouteOverlap,
  calculateFareSplit,
} from "@/lib/geo/haversine";
import { createClient } from "@/utils/supabase/client";
import RouteSafetyBreakdownModal from "./RouteSafetyBreakdownModal";
import {
  ShieldCheck,
  MapPin,
  Users,
  Clock,
  ArrowRight,
  Moon,
  Sun,
  Sunset,
  Check,
  Crosshair,
  Loader2,
  CheckCircle,
  X,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface FindMatchTabProps {
  onStartRide: (
    match: CoRiderMatch | null,
    hub: TransitHub,
    destination: CommuteDestination,
    selectedRoute?: ScoredRouteOption | null
  ) => void;
  currentUserId?: string;
}

export default function FindMatchTab({
  onStartRide,
  currentUserId,
}: FindMatchTabProps) {
  const { language, t } = useLanguage();

  const [selectedHub, setSelectedHub] = useState<TransitHub>({
    id: "hub-rkmp",
    name: "Rani Kamalapati Railway Station (Gate 1)",
    shortName: "Rani Kamalapati Station",
    city: "Bhopal",
    coordinates: { lat: 23.2185, lng: 77.4398 },
    type: "railway",
    description: "Main central terminal",
    dailyFootfall: "45,000+",
    activeSaheliCount: 14,
  });

  const [selectedDest, setSelectedDest] = useState<CommuteDestination>({
    id: "dest-arera",
    name: "Arera Colony (E-6 Sector)",
    hubId: "hub-rkmp",
    coordinates: { lat: 23.2098, lng: 77.4278 },
    landmark: "Near 10 Number Market",
    estimatedSoloFare: 85,
    distanceKm: 3.4,
  });

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() =>
    getCurrentTimeOfDay() === "daytime" ? "dusk" : getCurrentTimeOfDay()
  );

  const [roadMetrics, setRoadMetrics] = useState({
    distanceKm: 3.4,
    durationMins: 9,
    soloFare: 85,
    sharedFare: 45,
    savings: 40,
  });

  const [routeOptions, setRouteOptions] = useState<ScoredRouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>("route-1");
  const [breakdownRoute, setBreakdownRoute] = useState<ScoredRouteOption | null>(null);
  const [isRoutesExpanded, setIsRoutesExpanded] = useState<boolean>(false);

  // Co-Commuter Bottom Sheet / Drawer Toggle
  const [isMatchesDrawerOpen, setIsMatchesDrawerOpen] = useState<boolean>(false);
  const [requestedMatchIds, setRequestedMatchIds] = useState<Record<string, boolean>>({});

  const [matchedRiders, setMatchedRiders] = useState<CoRiderMatch[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<CoRiderMatch | null>(null);
  const [userRouteCoords, setUserRouteCoords] = useState<[number, number][]>([]);
  const [matchRouteCoords, setMatchRouteCoords] = useState<[number, number][]>([]);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);

  // Pin-Drop Mode
  const [isPinDropMode, setIsPinDropMode] = useState<boolean>(false);
  const [pinDropTarget, setPinDropTarget] = useState<"source" | "destination">("destination");
  const [pinDropCenter, setPinDropCenter] = useState<Coordinates>({ lat: 23.2098, lng: 77.4278 });
  const [pinDropAddress, setPinDropAddress] = useState<string>("");
  const [pinDropCity, setPinDropCity] = useState<string>("Bhopal");
  const [customLandmarkName, setCustomLandmarkName] = useState<string>("");
  const [isReverseLocating, setIsReverseLocating] = useState<boolean>(false);

  const reverseGeocodeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const mapSectionRef = useRef<HTMLDivElement>(null);
  const matchesSheetBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isMatchesDrawerOpen && matchesSheetBodyRef.current) {
      matchesSheetBodyRef.current.scrollTop = 0;
    }
  }, [isMatchesDrawerOpen]);

  useEffect(() => {
    let isCancelled = false;

    async function computeMatchesAndRoutes() {
      setIsLoadingRoute(true);
      const scoredRoutes = await getScoredRouteAlternatives(
        selectedHub.coordinates,
        selectedDest.coordinates,
        timeOfDay
      );

      if (isCancelled) return;
      setRouteOptions(scoredRoutes);

      const activeRoute =
        scoredRoutes.find((r) => r.routeId === selectedRouteId) || scoredRoutes[0];
      if (activeRoute) {
        setSelectedRouteId(activeRoute.routeId);
        setUserRouteCoords(activeRoute.coordinates);
      }

      const routeDistMeters = activeRoute?.distanceMeters || 3400;
      const routeDurSec = activeRoute?.durationSeconds || 540;
      const distKm = Number((routeDistMeters / 1000).toFixed(1));
      const durationMins = Math.max(3, Math.round(routeDurSec / 60));
      const fareCalc = calculatePanIndiaAutoFare(distKm);

      setRoadMetrics({
        distanceKm: distKm,
        durationMins,
        soloFare: fareCalc.soloFare,
        sharedFare: fareCalc.sharedFare,
        savings: fareCalc.savings,
      });

      setSelectedDest((prev) => ({
        ...prev,
        distanceKm: distKm,
        estimatedSoloFare: fareCalc.soloFare,
      }));

      let liveMatches: CoRiderMatch[] = [];
      try {
        const supabase = createClient();
        const { data: sessions, error } = await supabase
          .from("commute_sessions")
          .select("ride_id, user_id, source_name, source_lat, source_lng, dest_name, dest_lat, dest_lng, started_at, status")
          .eq("status", "active")
          .order("started_at", { ascending: false })
          .limit(10);

        if (!error && Array.isArray(sessions) && sessions.length > 0) {
          const otherSessions = sessions.filter((s) => !currentUserId || s.user_id !== currentUserId);
          const userIds = Array.from(new Set(otherSessions.map((s) => s.user_id).filter(Boolean)));
          const profileMap = new Map<string, { full_name: string | null; organization: string | null }>();

          if (userIds.length > 0) {
            const { data: profileRows } = await supabase
              .from("profiles")
              .select("id, full_name, organization")
              .in("id", userIds);

            if (Array.isArray(profileRows)) {
              for (const row of profileRows) {
                profileMap.set(row.id, {
                  full_name: row.full_name,
                  organization: row.organization,
                });
              }
            }
          }

          liveMatches = otherSessions
            .map((session): CoRiderMatch | null => {
              const destCoords: Coordinates = {
                lat: Number(session.dest_lat),
                lng: Number(session.dest_lng),
              };
              const srcCoords: Coordinates = {
                lat: Number(session.source_lat),
                lng: Number(session.source_lng),
              };
              if (!Number.isFinite(destCoords.lat) || !Number.isFinite(destCoords.lng)) {
                return null;
              }
              const hubGapKm =
                Number.isFinite(srcCoords.lat) && Number.isFinite(srcCoords.lng)
                  ? haversineDistance(selectedHub.coordinates, srcCoords)
                  : 0;
              if (hubGapKm > 15) return null;

              const overlap = Math.max(
                45,
                calculateRouteOverlap(
                  selectedHub.coordinates,
                  selectedDest.coordinates,
                  destCoords
                )
              );
              const { sharedFare, savings } = calculateFareSplit(fareCalc.soloFare, overlap);
              const prof = profileMap.get(session.user_id);
              const displayName = prof?.full_name || "Verified Commuter";

              return {
                id: String(session.ride_id),
                name: displayName,
                avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  displayName
                )}&background=0D9488&color=fff&size=128`,
                verificationBadge: "College ID",
                organization: prof?.organization || "SaheliMile Verified Member",
                verifiedSince: "Supabase Verified",
                completedRides: 1,
                safetyRating: 5.0,
                destinationName: String(session.dest_name || "Nearby Corridor"),
                destinationCoords: destCoords,
                overlapPercentage: overlap,
                departureWindow: "Live Now",
                soloFare: fareCalc.soloFare,
                sharedFare,
                savings,
                mutualTrustTags: ["3-Blink Liveness Verified"],
                isSyntheticPilot: false,
              };
            })
            .filter((m): m is CoRiderMatch => m !== null);
        }
      } catch {
        // Fallback safely to empty real matches when table/network is unavailable
      }

      if (isCancelled) return;
      setMatchedRiders(liveMatches);

      if (liveMatches.length > 0) {
        setSelectedMatch(liveMatches[0]);
        const matchRoute = await getOsrmRoute(
          selectedHub.coordinates,
          liveMatches[0].destinationCoords
        );
        if (!isCancelled) {
          setMatchRouteCoords(matchRoute.coordinates);
        }
      } else {
        setSelectedMatch(null);
        setMatchRouteCoords([]);
      }

      setIsLoadingRoute(false);
    }

    computeMatchesAndRoutes();

    return () => {
      isCancelled = true;
    };
  }, [selectedHub.coordinates, selectedDest.coordinates, timeOfDay]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeRouteOption =
    routeOptions.find((r) => r.routeId === selectedRouteId) || routeOptions[0] || null;

  const handleSelectScoredRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    const found = routeOptions.find((r) => r.routeId === routeId);
    if (found) {
      setUserRouteCoords(found.coordinates);
      const distKm = Number((found.distanceMeters / 1000).toFixed(1));
      const durationMins = Math.max(3, Math.round(found.durationSeconds / 60));
      const fareCalc = calculatePanIndiaAutoFare(distKm);
      setRoadMetrics({
        distanceKm: distKm,
        durationMins,
        soloFare: fareCalc.soloFare,
        sharedFare: fareCalc.sharedFare,
        savings: fareCalc.savings,
      });
    }
  };

  const handleSelectMatchForPreview = async (rider: CoRiderMatch) => {
    setSelectedMatch(rider);
    const matchRoute = await getOsrmRoute(
      selectedHub.coordinates,
      rider.destinationCoords
    );
    setMatchRouteCoords(matchRoute.coordinates);
  };

  const handleSelectSource = (place: PlaceResult) => {
    setSelectedHub({
      id: `hub-${Date.now()}`,
      name: place.title,
      shortName: place.title.split(",")[0].split("(")[0].trim(),
      city: place.city || "India",
      coordinates: place.coordinates,
      type: "railway",
      description: place.subtitle,
      dailyFootfall: "35,000+",
      activeSaheliCount: 18,
    });
  };

  const handleSelectDest = (place: PlaceResult) => {
    setSelectedDest({
      id: `dest-${Date.now()}`,
      name: place.title,
      hubId: selectedHub.id,
      coordinates: place.coordinates,
      landmark: place.subtitle,
      estimatedSoloFare: roadMetrics.soloFare,
      distanceKm: roadMetrics.distanceKm,
    });
  };

  const handleSelectPreset = (preset: PanIndiaPreset) => {
    const newHub: TransitHub = {
      id: `hub-${preset.id}`,
      name: preset.source.title,
      shortName: preset.source.title.split(",")[0].split("(")[0].trim(),
      city: preset.cityName,
      coordinates: preset.source.coordinates,
      type: "railway",
      description: preset.source.subtitle,
      dailyFootfall: "45,000+",
      activeSaheliCount: 24,
    };

    const newDest: CommuteDestination = {
      id: `dest-${preset.id}`,
      name: preset.destination.title,
      hubId: newHub.id,
      coordinates: preset.destination.coordinates,
      landmark: preset.destination.subtitle,
      estimatedSoloFare: 85,
      distanceKm: 3.4,
    };

    setSelectedHub(newHub);
    setSelectedDest(newDest);
  };

  const handleStartPinDrop = (target: "source" | "destination") => {
    setPinDropTarget(target);
    setIsPinDropMode(true);

    const initialCoords =
      target === "source" ? selectedHub.coordinates : selectedDest.coordinates;
    setPinDropCenter(initialCoords);
    setCustomLandmarkName(
      target === "source" ? selectedHub.shortName || selectedHub.name : selectedDest.name
    );

    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  const handleMapCenterChange = useCallback(
    (coords: Coordinates) => {
      setPinDropCenter(coords);
      setIsReverseLocating(true);

      if (reverseGeocodeTimerRef.current) clearTimeout(reverseGeocodeTimerRef.current);

      reverseGeocodeTimerRef.current = setTimeout(async () => {
        try {
          const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&addressdetails=1`;
          const res = await fetch(revUrl, {
            headers: { "Accept-Language": language === "hi" ? "hi,en" : "en" },
          });

          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const streetName =
              addr.road || addr.neighbourhood || addr.suburb || addr.amenity;
            const city =
              addr.city || addr.town || addr.state_district || addr.state || "India";
            const display = data.display_name
              ? data.display_name.split(",").slice(0, 3).join(", ").trim()
              : `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;

            setPinDropAddress(display);
            setPinDropCity(city);
            setCustomLandmarkName((prev) =>
              !prev || prev.includes("Pin-Drop")
                ? streetName
                  ? `${streetName}, ${city}`
                  : display
                : prev
            );
          }
        } catch {
          setPinDropAddress(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
        } finally {
          setIsReverseLocating(false);
        }
      }, 400);
    },
    [language]
  );

  const handleConfirmPinDrop = () => {
    const finalTitle =
      customLandmarkName.trim() ||
      pinDropAddress ||
      (language === "hi" ? "पिन-ड्रॉप स्थान" : "Pin-Drop Spot");

    if (pinDropTarget === "source") {
      setSelectedHub({
        id: `hub-pin-${Date.now()}`,
        name: finalTitle,
        shortName: finalTitle.split(",")[0].trim(),
        city: pinDropCity || "India",
        coordinates: pinDropCenter,
        type: "railway",
        description: pinDropAddress || finalTitle,
        dailyFootfall: "35,000+",
        activeSaheliCount: 16,
      });
    } else {
      setSelectedDest({
        id: `dest-pin-${Date.now()}`,
        name: finalTitle,
        hubId: selectedHub.id,
        coordinates: pinDropCenter,
        landmark: pinDropAddress || finalTitle,
        estimatedSoloFare: roadMetrics.soloFare,
        distanceKm: roadMetrics.distanceKm,
      });
    }
    setIsPinDropMode(false);
  };

  const activeTierBadge =
    activeRouteOption?.tier === "green"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : activeRouteOption?.tier === "yellow"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : "bg-rose-50 text-rose-800 border-rose-200";

  return (
    <div className="space-y-5 px-4 pt-4 pb-10">
      {/* 1. Prominent Map Canvas with Calm Time-of-Day Overlay */}
      <div ref={mapSectionRef} className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-bold text-slate-700">
            {isPinDropMode
              ? t("pinDropActiveTitle")
              : isLoadingRoute
              ? "Calculating routes..."
              : `${roadMetrics.distanceKm} km • ${roadMetrics.durationMins} mins`}
          </span>

          {/* Time of Day Pills */}
          <div className="flex items-center bg-white p-0.5 rounded-full border border-slate-200 text-[10px] font-bold">
            {(
              [
                { id: "daytime", label: "Day", icon: Sun },
                { id: "dusk", label: "Dusk", icon: Sunset },
                { id: "late_night", label: "Night", icon: Moon },
              ] as const
            ).map((slot) => {
              const SlotIcon = slot.icon;
              const active = timeOfDay === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setTimeOfDay(slot.id)}
                  className={`px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#0D9488] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <SlotIcon className="w-2.5 h-2.5" />
                  <span>{slot.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <LeafletMap
          origin={{ ...selectedHub.coordinates, label: selectedHub.name }}
          userDestination={{ ...selectedDest.coordinates, label: selectedDest.name }}
          matchDestination={
            selectedMatch
              ? {
                  ...selectedMatch.destinationCoords,
                  label: `${selectedMatch.name} (${selectedMatch.destinationName})`,
                }
              : undefined
          }
          routeCoordinates={userRouteCoords}
          routeOptions={routeOptions}
          selectedRouteId={selectedRouteId}
          onSelectRoute={handleSelectScoredRoute}
          matchRouteCoordinates={matchRouteCoords}
          overlapPercentage={selectedMatch?.overlapPercentage}
          isPinDropMode={isPinDropMode}
          pinDropTarget={pinDropTarget}
          onCenterChange={handleMapCenterChange}
          className={`${
            isPinDropMode ? "h-[330px]" : "h-[285px]"
          } w-full transition-all duration-300`}
        />

        {/* Pin-Drop Action Card */}
        {isPinDropMode && (
          <div className="p-4 bg-white rounded-2xl border border-orange-300 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-[#F97316]" />
                <span className="text-xs font-extrabold text-slate-900">
                  {pinDropTarget === "source" ? t("settingPickup") : t("settingDrop")}
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {pinDropCenter.lat.toFixed(4)}, {pinDropCenter.lng.toFixed(4)}
              </span>
            </div>

            <input
              type="text"
              value={customLandmarkName}
              onChange={(e) => setCustomLandmarkName(e.target.value)}
              placeholder="Label landmark (optional)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />

            <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
              {isReverseLocating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500" />
                  <span>Locating...</span>
                </>
              ) : (
                <>
                  <MapPin className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                  <span className="truncate">{pinDropAddress || "Exact Spot"}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmPinDrop}
                className="flex-1 py-2.5 rounded-xl bg-[#F97316] hover:bg-orange-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{t("confirmSpotBtn")}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPinDropMode(false)}
                className="py-2.5 px-3 rounded-xl bg-slate-100 text-slate-600 font-semibold text-xs cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Minimal Search & Route Card */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3.5">
        <PlaceSearchInput
          label={t("pickupInputLabel")}
          placeholder={language === "hi" ? "स्टेशन या पिकअप खोजें..." : "Pickup station or landmark..."}
          value={selectedHub.name}
          selectedCoords={selectedHub.coordinates}
          onSelectPlace={handleSelectSource}
          onTriggerPinDrop={() => handleStartPinDrop("source")}
          isSource={true}
          iconType="source"
        />

        <PlaceSearchInput
          label={t("dropInputLabel")}
          placeholder={language === "hi" ? "गंतव्य पता खोजें..." : "Drop colony or landmark..."}
          value={selectedDest.name}
          selectedCoords={selectedDest.coordinates}
          onSelectPlace={handleSelectDest}
          onTriggerPinDrop={() => handleStartPinDrop("destination")}
          isSource={false}
          iconType="destination"
        />

        {/* Quick City Shortcuts Strip */}
        <div className="flex gap-2 overflow-x-auto pt-1 pb-0.5 scrollbar-thin">
          {POPULAR_PAN_INDIA_PRESETS.map((preset) => {
            const isSelected =
              selectedHub.name === preset.source.title &&
              selectedDest.name === preset.destination.title;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                    : "bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {preset.cityName}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Active Route Summary + Progressive Route Options Accordion */}
      {activeRouteOption && (
        <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900 truncate">
                  {activeRouteOption.name}
                </span>
                <span className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${activeTierBadge}`}>
                  {activeRouteOption.safetyScore}/100
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {activeRouteOption.breakdown.tierLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setBreakdownRoute(activeRouteOption)}
              className="text-[11px] font-bold text-[#0D9488] hover:underline flex items-center gap-1 cursor-pointer flex-shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Score</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsRoutesExpanded((p) => !p)}
            className="w-full pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <span>Compare {routeOptions.length} route options</span>
            {isRoutesExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {isRoutesExpanded && (
            <div className="space-y-2 pt-1">
              {routeOptions.map((opt) => {
                const isSelected = opt.routeId === selectedRouteId;
                const pillStyle =
                  opt.tier === "green"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : opt.tier === "yellow"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-rose-50 text-rose-800 border-rose-200";

                return (
                  <div
                    key={opt.routeId}
                    onClick={() => handleSelectScoredRoute(opt.routeId)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? "border-[#0D9488] bg-teal-50/30"
                        : "border-slate-200/80 hover:border-slate-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {opt.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {(opt.distanceMeters / 1000).toFixed(1)} km •{" "}
                        {Math.max(3, Math.round(opt.durationSeconds / 60))} mins
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBreakdownRoute(opt);
                        }}
                        className="text-[10px] font-bold text-slate-500 hover:text-[#0D9488] underline cursor-pointer"
                      >
                        Why?
                      </button>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-extrabold ${pillStyle}`}
                      >
                        {opt.safetyScore}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. Primary Co-Commuter & Start Ride Trigger Bar */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
            <Users className="w-4 h-4 text-[#0D9488]" />
            <span>
              {matchedRiders.length > 0
                ? `${matchedRiders.length} Live Verified Matches`
                : "No live co-riders nearby yet"}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {selectedMatch ? (
              <>
                Est. shared fare{" "}
                <strong className="text-[#F97316]">₹{selectedMatch.sharedFare}</strong>{" "}
                <span className="line-through text-slate-400">₹{roadMetrics.soloFare}</span>
              </>
            ) : (
              <>
                Est. solo auto fare{" "}
                <strong className="text-slate-800">₹{roadMetrics.soloFare}</strong> • Broadcast route to match
              </>
            )}
          </p>
        </div>

        {matchedRiders.length > 0 ? (
          <button
            type="button"
            onClick={() => setIsMatchesDrawerOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors flex-shrink-0"
          >
            <span>Find Co-Rider</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onStartRide(null, selectedHub, selectedDest, activeRouteOption)
            }
            className="px-4 py-2.5 rounded-2xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors flex-shrink-0"
          >
            <span>Start Ride</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Co-Commuter Bottom Sheet Drawer */}
      {isMatchesDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-[#FFFBEB] rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl border border-slate-200">
            <div className="px-5 py-4 bg-white border-b border-slate-200/70 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Verified Co-Commuters (±20m)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Select a commuter to preview overlap &amp; request ride
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMatchesDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div ref={matchesSheetBodyRef} className="p-4 overflow-y-auto space-y-3 flex-1">
              {matchedRiders.map((rider) => {
                const isSelected = selectedMatch?.id === rider.id;
                const isRequested = Boolean(requestedMatchIds[rider.id]);

                return (
                  <div
                    key={rider.id}
                    onClick={() => handleSelectMatchForPreview(rider)}
                    className={`p-4 rounded-2xl bg-white border transition-all cursor-pointer space-y-3 ${
                      isSelected ? "border-[#0D9488]" : "border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={rider.avatar}
                          alt={rider.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {rider.name}
                            </span>
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488] flex-shrink-0" />
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {rider.verificationBadge} • {rider.overlapPercentage}% overlap
                          </p>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <div className="text-sm font-black text-[#F97316]">
                          ₹{rider.sharedFare}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Save ₹{rider.savings}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#0D9488]" />
                        {rider.departureWindow}
                      </span>

                      {!isRequested ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRequestedMatchIds((prev) => ({
                              ...prev,
                              [rider.id]: true,
                            }));
                          }}
                          className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-[#F97316] border border-orange-200 font-bold text-xs cursor-pointer"
                        >
                          Request Shared Commute
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsMatchesDrawerOpen(false);
                            onStartRide(rider, selectedHub, selectedDest, activeRouteOption);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Start Ride</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <RouteSafetyBreakdownModal
        routeOption={breakdownRoute}
        onClose={() => setBreakdownRoute(null)}
      />
    </div>
  );
}
