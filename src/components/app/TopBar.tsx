"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  MapPin,
  ArrowLeft,
  Shield,
  Phone,
  Navigation,
  X,
  CheckCircle2,
  Lock,
  LogOut,
  BarChart3,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { PILOT_SAFE_HAVENS } from "@/lib/data/pilotData";
import { getStoredUser, clearStoredUser, UserProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/client";
import { fetchUserProfile } from "@/lib/supabase/profiles";
import PrivacyEthicsModal from "./PrivacyEthicsModal";

interface TopBarProps {
  activeHubName: string;
  activeCity?: string;
  userName?: string;
  userEmail?: string;
}

export default function TopBar({
  activeHubName,
  activeCity,
  userName,
  userEmail,
}: TopBarProps) {
  const router = useRouter();
  const { language, setLanguage, t } = useLanguage();
  const [isSafeHavensOpen, setIsSafeHavensOpen] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [user, setUser] = useState<Pick<UserProfile, "name" | "email">>(() => ({
    name: userName || "Saheli Commuter",
    email: userEmail || "",
  }));
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const safeHavensBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (userName || userEmail) {
      queueMicrotask(() => {
        setUser((prev) => ({
          name: userName || prev.name,
          email: userEmail || prev.email,
        }));
      });
    }
  }, [userName, userEmail]);

  useEffect(() => {
    if (isSafeHavensOpen && safeHavensBodyRef.current) {
      safeHavensBodyRef.current.scrollTop = 0;
    }
  }, [isSafeHavensOpen]);

  useEffect(() => {
    let active = true;
    const stored = getStoredUser();
    if (stored && active) {
      queueMicrotask(() => {
        setUser({ name: stored.name, email: stored.email });
      });
    }

    async function loadSupabaseUser() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser || !active) return;
        const profile = await fetchUserProfile(supabase, authUser.id);
        if (!active) return;
        const displayName =
          profile?.full_name ||
          (typeof authUser.user_metadata?.full_name === "string"
            ? authUser.user_metadata.full_name
            : "") ||
          authUser.email?.split("@")[0] ||
          "Saheli Commuter";
        setUser({
          name: displayName,
          email: profile?.email || authUser.email || "",
        });
      } catch {
        // Fallback to stored user if offline
      }
    }

    loadSupabaseUser();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore network error on signout
    }
    clearStoredUser();
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/70">
        <div className="px-4 py-3 flex items-center justify-between gap-2">
          {/* Left: Home & Brand Hub */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200/80 flex items-center justify-center text-slate-600 transition-colors flex-shrink-0"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>

            <div className="w-8 h-8 rounded-xl overflow-hidden border border-slate-200 flex-shrink-0">
              <img src="/icon-192.png" alt="SaheliMile" className="w-full h-full object-cover" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-slate-900 text-sm tracking-tight">
                  Saheli<span className="text-[#0D9488]">Mile</span>
                </span>
                <span className="text-[10px] bg-teal-50 text-[#0D9488] font-bold px-1.5 py-0.5 rounded-md truncate max-w-[70px]">
                  {activeCity || t("bhopalHub")}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium truncate max-w-[140px]">
                <MapPin className="w-3 h-3 text-[#0D9488] flex-shrink-0" />
                <span className="truncate">{activeHubName}</span>
              </div>
            </div>
          </div>

          {/* Right: Compact Controls */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Safe Havens Shield Icon */}
            <button
              type="button"
              onClick={() => setIsSafeHavensOpen(true)}
              className="w-7 h-7 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center justify-center transition-colors cursor-pointer"
              title="24x7 Safe Havens"
              aria-label="Open Safe Havens"
            >
              <Shield className="w-3.5 h-3.5" />
            </button>

            {/* Language Compact Toggle */}
            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "hi" : "en")}
              className="px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200/70 text-[10px] font-bold text-slate-700 cursor-pointer transition-colors"
              title="Switch EN / हिंदी"
            >
              {language === "en" ? "हिंदी" : "EN"}
            </button>

            {/* User Avatar + Progressive Menu (Metrics, Privacy, Logout) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="w-8 h-8 rounded-full bg-[#0D9488] text-white font-extrabold text-xs flex items-center justify-center cursor-pointer ring-2 ring-teal-100"
                title={user.name}
              >
                {user.name.charAt(0).toUpperCase()}
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-200 p-3.5 space-y-2.5 z-50 animate-in fade-in zoom-in-95">
                  <div className="border-b border-slate-100 pb-2.5 space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">{user.name}</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{user.email}</div>
                  </div>

                  <Link
                    href="/evaluation"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="w-full py-2 px-3 rounded-xl bg-teal-50/70 hover:bg-teal-100/70 text-[#0D9488] text-xs font-bold flex items-center gap-2 transition-colors"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Viva Metrics (/evaluation)</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setIsPrivacyOpen(true);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Privacy &amp; AI Ethics</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t("logoutBtn")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 24x7 Safe-Havens Modal */}
      {isSafeHavensOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[82vh] overflow-hidden flex flex-col shadow-xl border border-slate-200">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-rose-400" />
                <div>
                  <h3 className="text-sm font-extrabold">{t("safeHavensTitle")}</h3>
                  <p className="text-[11px] text-slate-300">24×7 Verified Emergency Zones</p>
                </div>
              </div>
              <button
                onClick={() => setIsSafeHavensOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div ref={safeHavensBodyRef} className="p-4 overflow-y-auto space-y-3 flex-1">
              {PILOT_SAFE_HAVENS.map((haven) => (
                <div
                  key={haven.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900">
                        {language === "hi" ? haven.nameHi : haven.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {language === "hi" ? haven.locationDetailsHi : haven.locationDetails}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-[#F97316] bg-orange-50 px-2 py-0.5 rounded-lg flex-shrink-0">
                      {haven.distanceMeters}m
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                    <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {t("cctvMonitored")}
                    </span>

                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${haven.phone}`}
                        className="py-1 px-3 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{haven.phone}</span>
                      </a>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          haven.googleMapsQuery
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-slate-200/80 hover:bg-slate-300 text-slate-700 rounded-lg"
                        title="Directions"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <PrivacyEthicsModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
      />
    </>
  );
}
