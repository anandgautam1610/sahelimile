"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { resetScrollTop } from "@/lib/scroll";
import { AppTab, CoRiderMatch, TransitHub, CommuteDestination, DriverTrustProfile, Coordinates } from "@/lib/types";
import { ScoredRouteOption } from "@/lib/db/schema";
import { PILOT_TRANSIT_HUBS, PILOT_DESTINATIONS, PILOT_MATCHED_RIDERS, PILOT_DRIVERS } from "@/lib/data/pilotData";
import TopBar from "@/components/app/TopBar";
import BottomNav from "@/components/app/BottomNav";
import FindMatchTab from "@/components/app/FindMatchTab";
import AutoTrustTab from "@/components/app/AutoTrustTab";
import ActiveRideTab from "@/components/app/ActiveRideTab";
import ProfileTab from "@/components/app/ProfileTab";
import SafetySosOverlay from "@/components/app/SafetySosOverlay";
import { LanguageProvider } from "@/context/LanguageContext";
import { Loader2 } from "lucide-react";

function MobileAppShell() {
  const searchParams = useSearchParams();
  const demoParam = searchParams.get("demo");

  const [activeTab, setActiveTab] = useState<AppTab>("find-match");
  const mainContainerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    resetScrollTop([mainContainerRef.current]);
  }, [activeTab]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    resetScrollTop([mainContainerRef.current]);
  };
  const [isPilotMode, setIsPilotMode] = useState<boolean>(true);
  const [currentMatch, setCurrentMatch] = useState<CoRiderMatch | null>(
    PILOT_MATCHED_RIDERS[0]
  );
  const [currentHub, setCurrentHub] = useState<TransitHub>(PILOT_TRANSIT_HUBS[0]);
  const [currentDest, setCurrentDest] = useState<CommuteDestination>(
    PILOT_DESTINATIONS[0]
  );
  const [currentDriver, setCurrentDriver] = useState<DriverTrustProfile>(
    PILOT_DRIVERS[0]
  );
  const [currentRoute, setCurrentRoute] = useState<ScoredRouteOption | null>(null);
  const [hasActiveRide, setHasActiveRide] = useState<boolean>(false);

  // App-wide single SOS telemetry state
  const [rideTelemetry, setRideTelemetry] = useState<{
    rideId: string;
    routeName: string;
    position: Coordinates;
    distanceMeters: number;
    isRideEnded: boolean;
    resetCallback?: () => void;
  }>({
    rideId: "pilot-ride-01",
    routeName: `${PILOT_TRANSIT_HUBS[0].shortName} → ${PILOT_DESTINATIONS[0].name}`,
    position: PILOT_TRANSIT_HUBS[0].coordinates,
    distanceMeters: 0,
    isRideEnded: false,
  });

  const handleStartRide = (
    match: CoRiderMatch,
    hub: TransitHub,
    dest: CommuteDestination,
    selectedRoute?: ScoredRouteOption | null
  ) => {
    setCurrentMatch(match);
    setCurrentHub(hub);
    setCurrentDest(dest);
    setCurrentRoute(selectedRoute || null);
    setHasActiveRide(true);
    setActiveTab("active-ride");
    resetScrollTop([mainContainerRef.current]);
  };

  const handleSelectAuto = (driver: DriverTrustProfile) => {
    setCurrentDriver(driver);
    setHasActiveRide(true);
    setActiveTab("active-ride");
    resetScrollTop([mainContainerRef.current]);
  };

  const handleResetDemo = () => {
    setCurrentHub(PILOT_TRANSIT_HUBS[0]);
    setCurrentDest(PILOT_DESTINATIONS[0]);
    setCurrentMatch(PILOT_MATCHED_RIDERS[0]);
    setCurrentDriver(PILOT_DRIVERS[0]);
    setHasActiveRide(false);
    setActiveTab("find-match");
    resetScrollTop([mainContainerRef.current]);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 flex justify-center selection:bg-[#0D9488]/20 selection:text-[#0D9488]">
      {/* Centered Spacious Mobile-Frame PWA Shell */}
      <div className="w-full max-w-md min-h-screen bg-[#FFFBEB] shadow-lg border-x border-slate-200/70 flex flex-col relative pb-24">
        <TopBar
          activeHubName={currentHub.shortName || currentHub.name}
          activeCity={currentHub.city || "India"}
          isPilotMode={isPilotMode}
          onTogglePilot={() => setIsPilotMode((prev) => !prev)}
        />

        <main ref={mainContainerRef} data-scroll-container className="flex-1 overflow-y-auto">
          {activeTab === "find-match" && (
            <FindMatchTab
              onStartRide={handleStartRide}
              triggerInstantDemo={demoParam === "true"}
            />
          )}

          {activeTab === "auto-trust" && (
            <AutoTrustTab onSelectAutoForRide={handleSelectAuto} />
          )}

          {activeTab === "active-ride" && (
            <ActiveRideTab
              currentMatch={currentMatch}
              currentHub={currentHub}
              currentDest={currentDest}
              currentDriver={currentDriver}
              selectedRoute={currentRoute}
              isDemoVivaMode={isPilotMode}
              onTelemetryChange={setRideTelemetry}
            />
          )}

          {activeTab === "profile" && (
            <ProfileTab onResetDemo={handleResetDemo} />
          )}
        </main>

        {/* Single Calm Persistent SOS Button & Deviation Check-In */}
        <SafetySosOverlay
          alwaysShowButton={activeTab === "find-match" || activeTab === "active-ride"}
          isActiveCommute={activeTab === "active-ride" && !rideTelemetry.isRideEnded}
          rideId={rideTelemetry.rideId}
          routeName={rideTelemetry.routeName}
          currentPosition={rideTelemetry.position}
          routeDistanceMeters={rideTelemetry.distanceMeters}
          deviationThresholdMeters={200}
          onDismissDeviation={rideTelemetry.resetCallback}
        />

        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          activeRideBadge={hasActiveRide}
        />
      </div>
    </div>
  );
}

export default function AppPage() {
  return (
    <LanguageProvider>
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#FFFBEB]">
            <Loader2 className="w-8 h-8 animate-spin text-[#0D9488]" />
          </div>
        }
      >
        <MobileAppShell />
      </Suspense>
    </LanguageProvider>
  );
}
