"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter } from "next/navigation";
import { resetScrollTop } from "@/lib/scroll";
import {
  AppTab,
  CoRiderMatch,
  TransitHub,
  CommuteDestination,
  DriverTrustProfile,
  Coordinates,
} from "@/lib/types";
import { ScoredRouteOption } from "@/lib/db/schema";
import {
  PILOT_TRANSIT_HUBS,
  PILOT_DESTINATIONS,
  PILOT_DRIVERS,
} from "@/lib/data/pilotData";
import { createClient } from "@/utils/supabase/client";
import { fetchUserProfile } from "@/lib/supabase/profiles";
import { setStoredUser, clearStoredUser, UserProfile } from "@/lib/auth";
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
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AppTab>("find-match");
  const mainContainerRef = useRef<HTMLElement | null>(null);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [currentMatch, setCurrentMatch] = useState<CoRiderMatch | null>(null);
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
    rideId: "active-ride",
    routeName: `${PILOT_TRANSIT_HUBS[0].shortName} → ${PILOT_DESTINATIONS[0].name}`,
    position: PILOT_TRANSIT_HUBS[0].coordinates,
    distanceMeters: 0,
    isRideEnded: false,
  });

  useEffect(() => {
    let active = true;

    async function verifySupabaseAccess() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authUser) {
          clearStoredUser();
          router.replace("/login");
          return;
        }

        const profile = await fetchUserProfile(supabase, authUser.id);
        if (!active) return;

        if (!profile || profile.is_verified !== true) {
          router.replace("/login");
          return;
        }

        const verifiedUser: UserProfile = {
          id: authUser.id,
          name:
            profile.full_name ||
            (typeof authUser.user_metadata?.full_name === "string"
              ? authUser.user_metadata.full_name
              : "") ||
            authUser.email?.split("@")[0] ||
            "Saheli Commuter",
          email: profile.email || authUser.email || "",
          phone: profile.phone || "",
          organization: profile.organization || "",
          gender: "female",
          verified: true,
          verifiedAt: profile.verified_at || new Date().toISOString(),
          verificationMethod: "face-ai",
          confidence: profile.liveness_score ?? undefined,
        };

        setCurrentUser(verifiedUser);
        setStoredUser(verifiedUser);
        setIsCheckingAuth(false);
      } catch {
        if (!active) return;
        router.replace("/login");
      }
    }

    verifySupabaseAccess();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    resetScrollTop([mainContainerRef.current]);
  }, [activeTab]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    resetScrollTop([mainContainerRef.current]);
  };

  const handleStartRide = (
    match: CoRiderMatch | null,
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

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#FFFBEB] text-slate-600 text-xs font-semibold">
        <Loader2 className="w-8 h-8 animate-spin text-[#0D9488]" />
        <span>Verifying SaheliMile session...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/70 flex justify-center selection:bg-[#0D9488]/20 selection:text-[#0D9488]">
      {/* Centered Spacious Mobile-Frame PWA Shell */}
      <div className="w-full max-w-md min-h-screen bg-[#FFFBEB] shadow-lg border-x border-slate-200/70 flex flex-col relative pb-24">
        <TopBar
          activeHubName={currentHub.shortName || currentHub.name}
          activeCity={currentHub.city || "India"}
          userName={currentUser?.name}
          userEmail={currentUser?.email}
        />

        <main ref={mainContainerRef} data-scroll-container className="flex-1 overflow-y-auto">
          {activeTab === "find-match" && (
            <FindMatchTab
              onStartRide={handleStartRide}
              currentUserId={currentUser?.id}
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
              currentUserId={currentUser?.id}
              currentUserName={currentUser?.name}
              onTelemetryChange={setRideTelemetry}
            />
          )}

          {activeTab === "profile" && <ProfileTab initialUser={currentUser} />}
        </main>

        {/* Single Calm Persistent SOS Button & Deviation Check-In */}
        <SafetySosOverlay
          alwaysShowButton={activeTab === "find-match" || activeTab === "active-ride"}
          isActiveCommute={activeTab === "active-ride" && !rideTelemetry.isRideEnded}
          rideId={rideTelemetry.rideId}
          userId={currentUser?.id}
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
