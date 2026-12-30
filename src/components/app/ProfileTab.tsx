"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Building,
  Lock,
  LogOut,
  Camera,
  Phone,
  Save,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { getStoredUser, setStoredUser, clearStoredUser, UserProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/client";
import { fetchUserProfile, upsertUserProfile } from "@/lib/supabase/profiles";

interface ProfileTabProps {
  initialUser?: UserProfile | null;
}

interface GuardianContact {
  name: string;
  phone: string;
}

const GUARDIAN_STORAGE_KEY = "sahelimile_guardian_contacts";

export default function ProfileTab({ initialUser }: ProfileTabProps) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(initialUser || null);
  const [fullName, setFullName] = useState(initialUser?.name || "");
  const [phone, setPhone] = useState(initialUser?.phone || "");
  const [organization, setOrganization] = useState(initialUser?.organization || "");
  const [guardians, setGuardians] = useState<GuardianContact[]>(() => {
    if (typeof window === "undefined") return [{ name: "", phone: "" }];
    try {
      const raw = localStorage.getItem(GUARDIAN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GuardianContact[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore invalid JSON
    }
    return [{ name: "", phone: "" }];
  });
  const [isLoading, setIsLoading] = useState(!initialUser);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const stored = getStoredUser();
    if (stored && active) {
      queueMicrotask(() => {
        if (!active) return;
        setUser(stored);
        setFullName((prev) => prev || stored.name);
        setPhone((prev) => prev || stored.phone || "");
        setOrganization((prev) => prev || stored.organization || "");
        setIsLoading(false);
      });
    }

    async function loadFromSupabase() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser || !active) {
          setIsLoading(false);
          return;
        }

        const profile = await fetchUserProfile(supabase, authUser.id);
        if (!active) return;

        const loaded: UserProfile = {
          id: authUser.id,
          name:
            profile?.full_name ||
            (typeof authUser.user_metadata?.full_name === "string"
              ? authUser.user_metadata.full_name
              : "") ||
            authUser.email?.split("@")[0] ||
            "Saheli Commuter",
          email: profile?.email || authUser.email || "",
          phone: profile?.phone || "",
          organization: profile?.organization || "",
          gender: "female",
          verified: profile ? profile.is_verified === true : Boolean(stored?.verified),
          verifiedAt: profile?.verified_at || stored?.verifiedAt || new Date().toISOString(),
          verificationMethod: "face-ai",
          confidence: profile?.liveness_score ?? stored?.confidence,
        };

        setUser(loaded);
        setFullName(loaded.name);
        setPhone(loaded.phone || "");
        setOrganization(loaded.organization || "");
        if (loaded.verified) {
          setStoredUser(loaded);
        }
      } catch {
        // Offline / local fallback already handled above
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadFromSupabase();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSaving(true);
    setSaveMessage(null);
    setSaveError(null);

    try {
      const cleanedName = fullName.trim() || user.name;
      const cleanedPhone = phone.trim();
      const cleanedOrg = organization.trim();

      const supabase = createClient();
      const result = await upsertUserProfile(supabase, {
        id: user.id,
        email: user.email,
        full_name: cleanedName,
        phone: cleanedPhone || null,
        organization: cleanedOrg || null,
        is_verified: user.verified,
        liveness_score: user.confidence ?? null,
        verified_at: user.verifiedAt,
      });

      if (!result.ok) {
        setSaveError(result.errorMessage || "Could not update Supabase profile.");
      } else {
        const updated: UserProfile = {
          ...user,
          name: cleanedName,
          phone: cleanedPhone,
          organization: cleanedOrg,
        };
        setUser(updated);
        setStoredUser(updated);
        try {
          localStorage.setItem(GUARDIAN_STORAGE_KEY, JSON.stringify(guardians));
        } catch {
          // ignore storage quota errors
        }
        setSaveMessage("Profile saved cleanly.");
        setTimeout(() => setSaveMessage(null), 2500);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore network error
    }
    clearStoredUser();
    router.replace("/login");
    router.refresh();
  };

  if (isLoading && !user) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-xs">
        <Loader2 className="w-6 h-6 animate-spin text-[#0D9488]" />
        <span>Loading verified commuter profile...</span>
      </div>
    );
  }

  const displayName = user?.name || "Saheli Commuter";
  const initials =
    displayName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "SM";

  return (
    <div className="space-y-4 px-4 pt-4 pb-8">
      {/* Profile Summary Card */}
      <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-200/80">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0D9488] to-[#F97316] p-0.5 flex items-center justify-center flex-shrink-0">
            <div className="w-full h-full rounded-2xl bg-teal-50 flex items-center justify-center text-teal-800 text-xl font-black">
              {initials}
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-900 truncate">
                {displayName}
              </h3>
              {user?.verified && (
                <span className="text-[10px] font-extrabold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200 flex items-center gap-0.5">
                  <ShieldCheck className="w-3 h-3 text-teal-600" />
                  Liveness Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium truncate">
              {organization || "SaheliMile Verified Commuter"}
            </p>
            <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5 truncate">
              <span className="truncate">{user?.email || "Signed in via Supabase"}</span>
              {user?.confidence && (
                <>
                  <span>•</span>
                  <span className="text-emerald-600 font-bold">
                    {Math.round(user.confidence * 100)}% AI Confidence
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Verification Status */}
      <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-2.5">
        <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
          Security &amp; Verification
        </span>

        <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-teal-700" />
            <div>
              <span className="font-bold text-slate-800 text-xs block">
                3-Blink EAR Liveness Check
              </span>
              <span className="text-[10px] text-slate-500">
                Synced to Supabase profiles ({user?.verified ? "is_verified = true" : "Pending"})
              </span>
            </div>
          </div>
          <span className="text-[10px] font-bold text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full">
            {user?.verified ? "Verified" : "Unverified"}
          </span>
        </div>
      </div>

      {/* Editable Commuter Details & Guardian Contact */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/80 space-y-3"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
            Commuter Details &amp; Guardian
          </span>
        </div>

        <div className="space-y-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                College / Workplace
              </label>
              <div className="relative">
                <Building className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Optional organization"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Primary Emergency Guardian (Local Device)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={guardians[0]?.name || ""}
                onChange={(e) =>
                  setGuardians([{ name: e.target.value, phone: guardians[0]?.phone || "" }])
                }
                placeholder="Guardian name"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0D9488]"
              />
              <input
                type="tel"
                value={guardians[0]?.phone || ""}
                onChange={(e) =>
                  setGuardians([{ name: guardians[0]?.name || "", phone: e.target.value }])
                }
                placeholder="+91 phone"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 focus:outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>
        </div>

        {saveMessage && (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{saveMessage}</span>
          </div>
        )}

        {saveError && (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{saveError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>Save Profile</span>
        </button>
      </form>

      {/* Emergency Helplines */}
      <div className="bg-rose-50/70 rounded-2xl p-3.5 border border-rose-200/80 flex items-center justify-between text-xs">
        <div>
          <span className="font-bold text-rose-950 block">National Women Helpline</span>
          <span className="text-[10px] text-rose-700">24×7 Toll-Free • Emergency 112 / 1091</span>
        </div>
        <a
          href="tel:1091"
          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-[11px]"
        >
          Call 1091
        </a>
      </div>

      {/* Account Controls */}
      <div className="pt-1 space-y-2">
        <button
          type="button"
          onClick={() => router.push("/login")}
          className="w-full py-2.5 px-4 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100/80 text-teal-800 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 text-teal-600" />
          <span>Re-verify Face AI Identity</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full py-2.5 px-4 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-600" />
          <span>Log Out of SaheliMile</span>
        </button>
      </div>
    </div>
  );
}
