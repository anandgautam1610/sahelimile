"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Camera,
  ArrowRight,
  ArrowLeft,
  Mail,
  User,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldAlert,
  Sun,
  Terminal,
  Download,
  Timer,
  Users,
  Lock,
  Phone,
  Building2,
  LogOut,
  Loader2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { setStoredUser, clearStoredUser, UserProfile } from "@/lib/auth";
import { LivenessChallengeType } from "@/lib/db/schema";
import {
  recordVerificationAttempt,
  exportVerificationLogsAsCsv,
  exportVerificationLogsAsJson,
  getVerificationLogs,
} from "@/services/verificationService";
import { upsertUserVerification } from "@/services/userService";
import PrivacyEthicsModal from "@/components/app/PrivacyEthicsModal";
import { resetScrollTop } from "@/lib/scroll";
import { createClient } from "@/utils/supabase/client";
import { fetchUserProfile, upsertUserProfile } from "@/lib/supabase/profiles";

type Step = "credentials" | "profile" | "camera";
type FaceStatus =
  | "loading_model"
  | "align"
  | "low_light"
  | "multiple_faces"
  | "detecting"
  | "verified"
  | "rejected_male"
  | "camera_error";

interface LandmarkPoint {
  x: number;
  y: number;
}

interface ActiveChallenge {
  id: LivenessChallengeType;
  titleEn: string;
  titleHi: string;
  instructionEn: string;
  instructionHi: string;
  durationSec: number;
}

interface DebugEventLog {
  id: string;
  time: string;
  message: string;
  type: "info" | "pass" | "warn" | "fail";
}

const CHALLENGE_POOL: ActiveChallenge[] = [
  {
    id: "blink",
    titleEn: "Blink Three Times",
    titleHi: "3 बार पलकें झपकाएं",
    instructionEn: "Blink your eyes naturally 3 times within 10 seconds",
    instructionHi: "10 सेकंड के भीतर स्वाभाविक रूप से 3 बार पलकें झपकाएं",
    durationSec: 10,
  },
  {
    id: "hold_blink",
    titleEn: "Hold Blink Briefly",
    titleHi: "पलक थोड़ी देर बंद रखें",
    instructionEn: "Close your eyes gently for ~0.5s then open",
    instructionHi: "लगभग 0.5 सेकंड के लिए आँखें बंद करें और फिर खोलें",
    durationSec: 8,
  },
  {
    id: "head_turn_left",
    titleEn: "Slight Head Turn Left",
    titleHi: "सिर हल्का सा बाईं ओर घुमाएं",
    instructionEn: "Turn your head slightly to the left (yaw ≥ 9°)",
    instructionHi: "अपना सिर हल्का सा बाईं ओर घुमाएं (yaw ≥ 9°)",
    durationSec: 8,
  },
  {
    id: "head_turn_right",
    titleEn: "Slight Head Turn Right",
    titleHi: "सिर हल्का सा दाईं ओर घुमाएं",
    instructionEn: "Turn your head slightly to the right (yaw ≤ -9°)",
    instructionHi: "अपना सिर हल्का सा दाईं ओर घुमाएं (yaw ≤ -9°)",
    durationSec: 8,
  },
];

function buildRandomizedChallenges(): ActiveChallenge[] {
  const blinkChallenge = CHALLENGE_POOL[0];
  const secondaryPool = CHALLENGE_POOL.slice(1);
  const pickedSecondary =
    secondaryPool[Math.floor(Math.random() * secondaryPool.length)];
  return [blinkChallenge, pickedSecondary];
}

function euclideanDistance(p1: LandmarkPoint, p2: LandmarkPoint): number {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function calculateEyeAspectRatio(eyePoints: LandmarkPoint[]): number {
  if (!eyePoints || eyePoints.length < 6) return 0.3;
  const vertical1 = euclideanDistance(eyePoints[1], eyePoints[5]);
  const vertical2 = euclideanDistance(eyePoints[2], eyePoints[4]);
  const horizontal = euclideanDistance(eyePoints[0], eyePoints[3]);
  if (horizontal === 0) return 0.3;
  return (vertical1 + vertical2) / (2.0 * horizontal);
}

function calculateHeadYawDegrees(
  jawPoints: LandmarkPoint[],
  nosePoints: LandmarkPoint[]
): number {
  if (!jawPoints || jawPoints.length < 17 || !nosePoints || nosePoints.length < 4) {
    return 0;
  }
  const leftEdge = jawPoints[0];
  const rightEdge = jawPoints[16];
  const noseTip = nosePoints[3];

  const leftDist = Math.max(1, noseTip.x - leftEdge.x);
  const rightDist = Math.max(1, rightEdge.x - noseTip.x);
  const faceWidth = leftDist + rightDist;
  if (faceWidth <= 0) return 0;

  return Math.round(((leftDist - rightDist) / faceWidth) * 65);
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface FrameGenderRecord {
  gender: string;
  probability: number;
}

export default function LoginPage() {
  const router = useRouter();
  const { language, setLanguage, t } = useLanguage();

  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [step, setStep] = useState<Step>("credentials");
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);

  // Authenticated Supabase User State
  const [authUserId, setAuthUserId] = useState<string>("");
  const [authUserEmail, setAuthUserEmail] = useState<string>("");

  // Form Inputs (never hardcoded)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  // Camera & Face-AI Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const cameraTimerRef = useRef<NodeJS.Timeout | null>(null);
  const luminanceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const faceApiRef = useRef<typeof import("@vladmandic/face-api") | null>(null);

  // Verification States
  const [faceStatus, setFaceStatus] = useState<FaceStatus>("loading_model");
  const [confidenceScore, setConfidenceScore] = useState<number>(0);
  const [blinkCount, setBlinkCount] = useState<number>(0);
  const [leftEar, setLeftEar] = useState<number>(0.3);
  const [rightEar, setRightEar] = useState<number>(0.3);
  const [currentEar, setCurrentEar] = useState<number>(0.3);
  const [movingThreshold, setMovingThreshold] = useState<number>(0.24);
  const [yawDegrees, setYawDegrees] = useState<number>(0);
  const [latencyMs, setLatencyMs] = useState<number>(0);
  const [fps, setFps] = useState<number>(0);
  const [diagnosticText, setDiagnosticText] = useState<{ en: string; hi: string }>({
    en: "Loading AI Vision...",
    hi: "AI विज़न मॉडल लोड हो रहा है...",
  });

  // Randomized Active Liveness Challenges
  const [challenges, setChallenges] = useState<ActiveChallenge[]>(() =>
    buildRandomizedChallenges()
  );
  const [challengeIndex, setChallengeIndex] = useState<number>(0);
  const [challengeCountdown, setChallengeCountdown] = useState<number>(10);

  // Developer / Viva Debug Panel & Privacy Modal
  const [showDebugPanel, setShowDebugPanel] = useState<boolean>(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [debugLogs, setDebugLogs] = useState<DebugEventLog[]>([]);
  const [savedLogsCount, setSavedLogsCount] = useState<number>(0);
  const [hasLoadedModels, setHasLoadedModels] = useState<boolean>(false);

  // Telemetry refs
  const faceStatusRef = useRef<FaceStatus>("loading_model");
  const genderHistoryRef = useRef<FrameGenderRecord[]>([]);
  const missedFramesRef = useRef<number>(0);
  const blinkCountRef = useRef<number>(0);
  const eyesClosedRef = useRef<boolean>(false);
  const eyesClosedStartRef = useRef<number>(0);
  const lastBlinkTimestampRef = useRef<number>(0);
  const peakEarRef = useRef<number>(0.28);
  const minEarRef = useRef<number>(0.28);
  const earHistoryRef = useRef<number[]>([]);
  const latencyHistoryRef = useRef<number[]>([]);
  const lastFrameTimeRef = useRef<number>(0);
  const frameTickCounterRef = useRef<number>(0);
  const challengesRef = useRef<ActiveChallenge[]>(challenges);
  const challengeIndexRef = useRef<number>(0);
  const challengeRemainingRef = useRef<number>(10);
  const attemptLoggedRef = useRef<boolean>(false);

  useEffect(() => {
    faceStatusRef.current = faceStatus;
  }, [faceStatus]);

  useEffect(() => {
    challengesRef.current = challenges;
  }, [challenges]);

  useEffect(() => {
    resetScrollTop();
  }, [step]);

  useEffect(() => {
    queueMicrotask(() => {
      setSavedLogsCount(getVerificationLogs().length);
    });
  }, []);

  // Route authenticated user based on `profiles.is_verified`
  const routeAuthenticatedUser = useCallback(
    async (userId: string, userEmail: string, metaFullName?: string) => {
      const supabase = createClient();
      const profile = await fetchUserProfile(supabase, userId);

      setAuthUserId(userId);
      setAuthUserEmail(userEmail);

      const resolvedName =
        profile?.full_name || metaFullName || userEmail.split("@")[0];

      // If is_verified === true, bypass 3-blink face verification and enter /app directly
      if (profile?.is_verified === true) {
        const verifiedProfile: UserProfile = {
          id: userId,
          name: resolvedName,
          email: profile.email || userEmail,
          phone: profile.phone || undefined,
          organization: profile.organization || undefined,
          gender: "female",
          verified: true,
          verifiedAt: profile.verified_at || "Verified",
          verificationMethod: "face-ai",
          confidence: profile.liveness_score
            ? Number((profile.liveness_score / 100).toFixed(2))
            : undefined,
        };
        setStoredUser(verifiedProfile);
        upsertUserVerification({
          id: userId,
          name: verifiedProfile.name,
          email: verifiedProfile.email,
          phone: verifiedProfile.phone,
          verifiedStatus: "verified",
          livenessScore: profile.liveness_score ?? 95,
        });
        router.replace("/app");
        router.refresh();
        return;
      }

      // Otherwise require profile completion + 3-blink face verification
      if (profile?.full_name || metaFullName) {
        setFullName(profile?.full_name || metaFullName || "");
      }
      if (profile?.phone) setPhone(profile.phone);
      if (profile?.organization) setOrganization(profile.organization);

      setStep("profile");
    },
    [router]
  );

  // Check existing Supabase session on mount
  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;
        if (user && user.email) {
          await routeAuthenticatedUser(
            user.id,
            user.email,
            typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : undefined
          );
        }
      } catch {
        // Unauthenticated or env not yet configured
      } finally {
        if (active) setIsCheckingSession(false);
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [routeAuthenticatedUser]);

  const appendDebugEvent = useCallback(
    (message: string, type: DebugEventLog["type"] = "info") => {
      const time = new Date().toLocaleTimeString([], {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setDebugLogs((prev) => [
        { id: `${Date.now()}-${Math.random()}`, time, message, type },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  const logVerificationOutcome = useCallback(
    (params: {
      passed: boolean;
      confidenceScore?: number;
      failureReason?: string;
      challengeType?: LivenessChallengeType | "composite";
    }) => {
      if (attemptLoggedRef.current) return;
      attemptLoggedRef.current = true;

      const avgLatency =
        latencyHistoryRef.current.length > 0
          ? latencyHistoryRef.current.reduce((a, b) => a + b, 0) /
            latencyHistoryRef.current.length
          : 42;

      recordVerificationAttempt({
        userId: authUserId || authUserEmail || "anonymous",
        challengeType: params.challengeType || "composite",
        earThreshold: movingThreshold,
        peakEAR: peakEarRef.current,
        minEAR: minEarRef.current,
        processingLatencyMs: avgLatency,
        passed: params.passed,
        confidenceScore: params.confidenceScore,
        failureReason: params.failureReason,
      });

      setSavedLogsCount(getVerificationLogs().length);
      appendDebugEvent(
        params.passed
          ? `LOGGED PASS: peakEAR=${peakEarRef.current.toFixed(2)}, minEAR=${minEarRef.current.toFixed(2)}`
          : `LOGGED FAIL (${params.failureReason || "rejected"})`,
        params.passed ? "pass" : "fail"
      );
    },
    [appendDebugEvent, authUserEmail, authUserId, movingThreshold]
  );

  const stopCameraStream = useCallback(() => {
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    if (cameraTimerRef.current) {
      clearInterval(cameraTimerRef.current);
      cameraTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Step 1: Real Supabase Email + Password Sign In / Sign Up
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInfoBanner(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (authMode === "signup" && trimmedName.length < 2) {
      setFormError(
        language === "hi"
          ? "कृपया अपना पूरा नाम दर्ज करें।"
          : "Please enter your full name."
      );
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setFormError(
        language === "hi"
          ? "कृपया एक मान्य ईमेल पता दर्ज करें।"
          : "Please enter a valid email address."
      );
      return;
    }

    if (password.length < 6) {
      setFormError(
        language === "hi"
          ? "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।"
          : "Password must be at least 6 characters."
      );
      return;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (
      !supabaseUrl ||
      !supabaseKey ||
      supabaseUrl.includes("aapka_project_url") ||
      supabaseKey.includes("sb_publishable_aapki_key")
    ) {
      console.error("[SaheliMile Auth] Placeholder or missing Supabase env vars:", {
        hasUrl: Boolean(supabaseUrl),
        urlPreview: supabaseUrl ? supabaseUrl.slice(0, 40) : null,
        hasKey: Boolean(supabaseKey),
      });
      setFormError(
        language === "hi"
          ? ".env.local में अभी भी प्लेसहोल्डर Supabase URL/Key है। कृपया असली प्रोजेक्ट URL और Publishable Key डालकर npm run dev दोबारा चलाएं।"
          : "Supabase is still using placeholder credentials in .env.local (aapka_project_url / sb_publishable_aapki_key). Replace them with your real Project URL and Publishable Key, then restart npm run dev."
      );
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const supabase = createClient();

      if (authMode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          console.error("[SaheliMile Auth] signInWithPassword failed:", {
            name: error.name,
            message: error.message,
            status: error.status,
            code: error.code,
          });
          setFormError(
            error.status
              ? `${error.message} (status ${error.status})`
              : error.message
          );
          return;
        }

        if (data.user) {
          await routeAuthenticatedUser(
            data.user.id,
            data.user.email || trimmedEmail,
            typeof data.user.user_metadata?.full_name === "string"
              ? data.user.user_metadata.full_name
              : undefined
          );
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName,
            },
          },
        });

        if (error) {
          console.error("[SaheliMile Auth] signUp failed:", {
            name: error.name,
            message: error.message,
            status: error.status,
            code: error.code,
          });
          setFormError(
            error.status
              ? `${error.message} (status ${error.status})`
              : error.message
          );
          return;
        }

        if (data.user && !data.session) {
          setInfoBanner(
            language === "hi"
              ? "खाता बन गया! कृपया अपना ईमेल सत्यापित करें और फिर साइन इन करें।"
              : "Account created! Please check your email to confirm your account, then sign in."
          );
          setAuthMode("signin");
          return;
        }

        if (data.user && data.session) {
          await upsertUserProfile(supabase, {
            id: data.user.id,
            email: data.user.email || trimmedEmail,
            full_name: trimmedName,
            is_verified: false,
          });
          await routeAuthenticatedUser(
            data.user.id,
            data.user.email || trimmedEmail,
            trimmedName
          );
        }
      }
    } catch (err) {
      console.error("[SaheliMile Auth] Unexpected auth exception:", err);
      const rawMessage =
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your Supabase configuration.";
      const isNetworkFailure = rawMessage.toLowerCase().includes("failed to fetch");
      setFormError(
        isNetworkFailure
          ? `${rawMessage} — Could not reach ${supabaseUrl}. Verify NEXT_PUBLIC_SUPABASE_URL in .env.local (no quotes or trailing slash) and restart npm run dev.`
          : rawMessage
      );
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Step 2: Profile Completion Submit -> Save unverified profile and proceed to 3-blink camera
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError(
        language === "hi"
          ? "कृपया अपना पूरा नाम दर्ज करें।"
          : "Please enter your full name."
      );
      return;
    }

    setIsSavingProfile(true);
    try {
      const supabase = createClient();
      if (authUserId) {
        const result = await upsertUserProfile(supabase, {
          id: authUserId,
          email: authUserEmail || email.trim().toLowerCase(),
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          organization: organization.trim() || null,
          is_verified: false,
        });
        if (!result.ok && result.errorMessage) {
          setFormError(result.errorMessage);
          return;
        }
      }

      const freshChallenges = buildRandomizedChallenges();
      setChallenges(freshChallenges);
      challengesRef.current = freshChallenges;
      setChallengeIndex(0);
      challengeIndexRef.current = 0;
      setChallengeCountdown(freshChallenges[0].durationSec);
      challengeRemainingRef.current = freshChallenges[0].durationSec;
      setStep("camera");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    stopCameraStream();
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    clearStoredUser();
    setAuthUserId("");
    setAuthUserEmail("");
    setStep("credentials");
  };

  const checkVideoLowLight = (video: HTMLVideoElement): boolean => {
    try {
      if (!luminanceCanvasRef.current) {
        luminanceCanvasRef.current = document.createElement("canvas");
        luminanceCanvasRef.current.width = 32;
        luminanceCanvasRef.current.height = 32;
      }
      const ctx = luminanceCanvasRef.current.getContext("2d", {
        willReadFrequently: true,
      });
      if (!ctx) return false;
      ctx.drawImage(video, 0, 0, 32, 32);
      const frame = ctx.getImageData(0, 0, 32, 32).data;
      let totalLum = 0;
      for (let i = 0; i < frame.length; i += 4) {
        totalLum += 0.299 * frame[i] + 0.587 * frame[i + 1] + 0.114 * frame[i + 2];
      }
      return totalLum / (frame.length / 4) < 38;
    } catch {
      return false;
    }
  };

  // Real-time Detection Loop with Randomized Liveness Challenges & Supabase Profile Verification
  const startDetectionLoop = useCallback(
    (faceapi: typeof import("@vladmandic/face-api")) => {
      if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);

      detectionIntervalRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) {
          return;
        }

        const tStart = performance.now();
        frameTickCounterRef.current += 1;

        try {
          const allDetections = await faceapi
            .detectAllFaces(
              videoRef.current,
              new faceapi.TinyFaceDetectorOptions({
                inputSize: 224,
                scoreThreshold: 0.42,
              })
            )
            .withFaceLandmarks(true)
            .withAgeAndGender();

          const frameLatency = Math.max(1, Math.round(performance.now() - tStart));
          setLatencyMs(frameLatency);
          latencyHistoryRef.current.push(frameLatency);
          if (latencyHistoryRef.current.length > 30) {
            latencyHistoryRef.current.shift();
          }

          const nowMs = performance.now();
          if (lastFrameTimeRef.current > 0) {
            const deltaSec = (nowMs - lastFrameTimeRef.current) / 1000;
            if (deltaSec > 0) {
              setFps(Math.min(30, Math.round(1 / deltaSec)));
            }
          }
          lastFrameTimeRef.current = nowMs;

          if (allDetections.length > 1) {
            setFaceStatus("multiple_faces");
            setDiagnosticText({
              en: `Multiple faces detected (${allDetections.length}) — solo commuter only`,
              hi: `एक से अधिक चेहरे (${allDetections.length}) — केवल एक यात्री फ्रेम में रहें`,
            });
            appendDebugEvent(`Multiple faces (${allDetections.length}) blocked`, "warn");
            return;
          }

          if (allDetections.length === 0) {
            missedFramesRef.current += 1;
            const isDim =
              frameTickCounterRef.current % 5 === 0 &&
              checkVideoLowLight(videoRef.current);

            if (isDim || missedFramesRef.current > 10) {
              setFaceStatus("low_light");
              setDiagnosticText({
                en: isDim
                  ? "Poor lighting detected — move closer to light"
                  : "No face in frame — align inside circle",
                hi: isDim
                  ? "रोशनी कम है — कृपया उजाले में आएं"
                  : "चेहरा फ्रेम में नहीं है — सर्कल के बीच रखें",
              });

              if (missedFramesRef.current > 35) {
                genderHistoryRef.current = [];
              }
            }
            return;
          }

          const detection = allDetections[0];
          missedFramesRef.current = 0;

          genderHistoryRef.current.push({
            gender: detection.gender,
            probability: detection.genderProbability,
          });
          if (genderHistoryRef.current.length > 5) {
            genderHistoryRef.current.shift();
          }

          const frames = genderHistoryRef.current;
          let femaleProbSum = 0;
          let maleProbSum = 0;
          for (const f of frames) {
            if (f.gender === "female") {
              femaleProbSum += f.probability;
              maleProbSum += 1 - f.probability;
            } else {
              maleProbSum += f.probability;
              femaleProbSum += 1 - f.probability;
            }
          }
          const avgFemaleProb = femaleProbSum / frames.length;
          const avgMaleProb = maleProbSum / frames.length;
          const femaleConfidencePct = Math.round(avgFemaleProb * 100);
          setConfidenceScore(femaleConfidencePct);

          if (frames.length >= 5 && avgMaleProb >= 0.72) {
            setFaceStatus("rejected_male");
            setDiagnosticText({
              en: "SaheliMile is exclusively verified for women commuters.",
              hi: "सहेलीमाइल केवल महिला यात्रियों के लिए विशेष रूप से सत्यापित है।",
            });
            blinkCountRef.current = 0;
            setBlinkCount(0);
            logVerificationOutcome({
              passed: false,
              confidenceScore: femaleConfidencePct,
              failureReason: "Male gender detected above 72% threshold",
              challengeType: challengesRef.current[challengeIndexRef.current]?.id || "blink",
            });
            stopCameraStream();
            return;
          }

          const isFemaleVerified = avgFemaleProb >= 0.58;

          if (detection.landmarks) {
            const leftEye = detection.landmarks.getLeftEye();
            const rightEye = detection.landmarks.getRightEye();
            const jaw = detection.landmarks.getJawOutline();
            const nose = detection.landmarks.getNose();

            const lEar = calculateEyeAspectRatio(leftEye);
            const rEar = calculateEyeAspectRatio(rightEye);
            const avgEar = (lEar + rEar) / 2;

            setLeftEar(Number(lEar.toFixed(3)));
            setRightEar(Number(rEar.toFixed(3)));
            setCurrentEar(Number(avgEar.toFixed(3)));

            peakEarRef.current = Math.max(peakEarRef.current, avgEar);
            minEarRef.current = Math.min(minEarRef.current, avgEar);

            earHistoryRef.current.push(avgEar);
            if (earHistoryRef.current.length > 20) earHistoryRef.current.shift();
            const sortedEar = [...earHistoryRef.current].sort((a, b) => b - a);
            const openBaseline = sortedEar[Math.min(2, sortedEar.length - 1)] || 0.3;
            const adaptiveThresh = Number(
              Math.max(0.21, Math.min(0.25, openBaseline * 0.78)).toFixed(3)
            );
            setMovingThreshold(adaptiveThresh);

            const yaw = calculateHeadYawDegrees(jaw, nose);
            setYawDegrees(yaw);

            const now = Date.now();
            let holdDurationCompleted = false;

            if (!eyesClosedRef.current && avgEar < adaptiveThresh) {
              eyesClosedRef.current = true;
              eyesClosedStartRef.current = now;
            } else if (eyesClosedRef.current && avgEar >= adaptiveThresh + 0.02) {
              const closedMs = now - eyesClosedStartRef.current;
              eyesClosedRef.current = false;

              if (now - lastBlinkTimestampRef.current >= 120) {
                lastBlinkTimestampRef.current = now;
                if (isFemaleVerified) {
                  blinkCountRef.current = Math.min(5, blinkCountRef.current + 1);
                  setBlinkCount(blinkCountRef.current);
                  appendDebugEvent(
                    `Blink detected (${closedMs}ms, minEAR=${avgEar.toFixed(2)})`,
                    "info"
                  );
                }
              }
              if (closedMs >= 320 && isFemaleVerified) {
                holdDurationCompleted = true;
              }
            } else if (
              eyesClosedRef.current &&
              now - eyesClosedStartRef.current >= 380 &&
              isFemaleVerified
            ) {
              holdDurationCompleted = true;
            }

            setFaceStatus("detecting");

            const activeChallenge = challengesRef.current[challengeIndexRef.current];
            let challengeSatisfied = false;

            if (activeChallenge && isFemaleVerified) {
              if (activeChallenge.id === "blink") {
                challengeSatisfied = blinkCountRef.current >= 3;
              } else if (activeChallenge.id === "hold_blink") {
                challengeSatisfied = holdDurationCompleted;
              } else if (activeChallenge.id === "head_turn_left") {
                challengeSatisfied = yaw >= 9;
              } else if (activeChallenge.id === "head_turn_right") {
                challengeSatisfied = yaw <= -9;
              }
            }

            if (challengeSatisfied) {
              appendDebugEvent(`Challenge passed: ${activeChallenge.titleEn}`, "pass");

              if (challengeIndexRef.current + 1 < challengesRef.current.length) {
                const nextIdx = challengeIndexRef.current + 1;
                challengeIndexRef.current = nextIdx;
                setChallengeIndex(nextIdx);
                const nextSec = challengesRef.current[nextIdx].durationSec;
                challengeRemainingRef.current = nextSec;
                setChallengeCountdown(nextSec);
              } else {
                setFaceStatus("verified");
                setDiagnosticText({
                  en: `Verified Female Commuter (${femaleConfidencePct}%) • Saving profile...`,
                  hi: `महिला सत्यापन पूर्ण (${femaleConfidencePct}%) • प्रोफ़ाइल सहेजी जा रही है...`,
                });
                logVerificationOutcome({
                  passed: true,
                  confidenceScore: femaleConfidencePct,
                  challengeType: "composite",
                });
                stopCameraStream();

                const resolvedName = fullName.trim() || "Verified Commuter";
                const resolvedEmail = authUserEmail || email.trim().toLowerCase();
                const verifiedAt = new Date().toISOString();

                const supabase = createClient();
                await upsertUserProfile(supabase, {
                  id: authUserId,
                  email: resolvedEmail,
                  full_name: resolvedName,
                  phone: phone.trim() || null,
                  organization: organization.trim() || null,
                  is_verified: true,
                  liveness_score: femaleConfidencePct,
                  verified_at: verifiedAt,
                });

                upsertUserVerification({
                  id: authUserId,
                  name: resolvedName,
                  email: resolvedEmail,
                  phone: phone.trim() || undefined,
                  verifiedStatus: "verified",
                  livenessScore: femaleConfidencePct,
                });

                const user: UserProfile = {
                  id: authUserId,
                  name: resolvedName,
                  email: resolvedEmail,
                  phone: phone.trim() || undefined,
                  organization: organization.trim() || undefined,
                  gender: "female",
                  verified: true,
                  verifiedAt: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                  verificationMethod: "face-ai",
                  confidence: Number(avgFemaleProb.toFixed(2)),
                };
                setStoredUser(user);

                setTimeout(() => {
                  router.replace("/app");
                  router.refresh();
                }, 1100);
              }
            } else if (activeChallenge) {
              if (isFemaleVerified) {
                const blinkProgress =
                  activeChallenge.id === "blink"
                    ? ` (${Math.min(3, blinkCountRef.current)}/3)`
                    : "";
                setDiagnosticText({
                  en: `${activeChallenge.titleEn}${blinkProgress} • ${challengeRemainingRef.current}s`,
                  hi: `${activeChallenge.titleHi}${blinkProgress} • ${challengeRemainingRef.current}s`,
                });
              } else {
                setDiagnosticText({
                  en: "Face Detected • Evaluating presence...",
                  hi: "चेहरा पहचाना गया • जांच जारी...",
                });
              }
            }
          }
        } catch (err) {
          console.error("Detection error:", err);
        }
      }, 120);
    },
    [
      appendDebugEvent,
      authUserEmail,
      authUserId,
      email,
      fullName,
      logVerificationOutcome,
      organization,
      phone,
      router,
      stopCameraStream,
    ]
  );

  const startCamera = useCallback(
    async (faceapi: typeof import("@vladmandic/face-api")) => {
      try {
        setFaceStatus("align");
        setDiagnosticText({
          en: "Align your face inside the circular frame",
          hi: "अपने चेहरे को सर्कल के बीच में रखें",
        });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 480 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        mediaStreamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            appendDebugEvent("Camera stream started (facingMode: user)", "info");
            startDetectionLoop(faceapi);
          };
        }
      } catch (err) {
        console.error("Camera access error:", err);
        setFaceStatus("camera_error");
        setDiagnosticText({
          en: "Camera permission denied or unavailable",
          hi: "कैमरा अनुमति अस्वीकृत हुई या उपलब्ध नहीं",
        });
        appendDebugEvent("Camera access denied/unavailable", "warn");
      }
    },
    [appendDebugEvent, startDetectionLoop]
  );

  // Step 3: Initialize Face-API Models & Camera
  useEffect(() => {
    if (step !== "camera") return;

    let isMounted = true;
    attemptLoggedRef.current = false;

    cameraTimerRef.current = setInterval(() => {
      if (faceStatusRef.current === "detecting" || faceStatusRef.current === "align") {
        challengeRemainingRef.current -= 1;
        setChallengeCountdown(Math.max(0, challengeRemainingRef.current));

        if (challengeRemainingRef.current <= 0) {
          const currentChal = challengesRef.current[challengeIndexRef.current];
          appendDebugEvent(
            `Challenge window expired (${currentChal?.titleEn || "liveness"}) — retrying`,
            "warn"
          );
          challengeRemainingRef.current = currentChal?.durationSec || 10;
          setChallengeCountdown(challengeRemainingRef.current);
        }
      }
    }, 1000);

    async function initFaceAIAndCamera() {
      try {
        setFaceStatus("loading_model");
        setDiagnosticText({
          en: "Loading AI Vision Models...",
          hi: "AI विज़न मॉडल लोड हो रहा है...",
        });

        blinkCountRef.current = 0;
        eyesClosedRef.current = false;
        lastBlinkTimestampRef.current = 0;
        genderHistoryRef.current = [];
        missedFramesRef.current = 0;
        peakEarRef.current = 0.28;
        minEarRef.current = 0.28;
        earHistoryRef.current = [];
        latencyHistoryRef.current = [];
        setBlinkCount(0);

        const faceapi = await import("@vladmandic/face-api");
        faceApiRef.current = faceapi;
        if (isMounted) setHasLoadedModels(true);

        try {
          await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
            faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
            faceapi.nets.ageGenderNet.loadFromUri("/models"),
          ]);
          appendDebugEvent("Loaded AI weights from /public/models", "pass");
        } catch {
          await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(
              "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/"
            ),
            faceapi.nets.faceLandmark68TinyNet.loadFromUri(
              "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/"
            ),
            faceapi.nets.ageGenderNet.loadFromUri(
              "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/"
            ),
          ]);
          appendDebugEvent("Loaded AI weights from CDN", "info");
        }

        if (!isMounted) return;
        await startCamera(faceapi);
      } catch (err) {
        console.error("Error loading face-api models or camera:", err);
        if (isMounted) {
          setFaceStatus("camera_error");
          setDiagnosticText({
            en: "Camera unavailable or blocked",
            hi: "कैमरा उपलब्ध नहीं है या अनुमति अस्वीकृत है",
          });
        }
      }
    }

    initFaceAIAndCamera();

    return () => {
      isMounted = false;
      stopCameraStream();
    };
  }, [step, appendDebugEvent, startCamera, stopCameraStream]);

  const handleReshuffleChallenges = () => {
    const next = buildRandomizedChallenges();
    setChallenges(next);
    challengesRef.current = next;
    challengeIndexRef.current = 0;
    setChallengeIndex(0);
    blinkCountRef.current = 0;
    setBlinkCount(0);
    challengeRemainingRef.current = next[0].durationSec;
    setChallengeCountdown(next[0].durationSec);
    attemptLoggedRef.current = false;
    appendDebugEvent("Randomized active liveness challenge refreshed", "info");
  };

  const activeChallenge = challenges[challengeIndex] || challenges[0];

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#FFFBEB] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#0D9488]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBEB] text-[#0F172A] flex flex-col justify-between selection:bg-[#0D9488]/20 selection:text-[#0D9488]">
      {/* Top Bar */}
      <div className="max-w-md w-full mx-auto px-4 pt-6 pb-2 flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-teal-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === "hi" ? "मुख्य पृष्ठ" : "Home"}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="text-[10px] font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer"
          >
            <Lock className="w-3 h-3 text-[#0D9488]" />
            <span>{language === "hi" ? "गोपनीयता" : "Privacy"}</span>
          </button>

          <div className="flex items-center bg-white/80 rounded-full p-0.5 border border-amber-200">
            <button
              onClick={() => setLanguage("en")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                language === "en" ? "bg-[#0D9488] text-white" : "text-slate-600"
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage("hi")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                language === "hi" ? "bg-[#0D9488] text-white" : "text-slate-600"
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>
      </div>

      {/* Main Card */}
      <main className="max-w-md w-full mx-auto px-4 py-4 flex-1 flex flex-col justify-center">
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200/80 space-y-5">
          {/* Brand Header */}
          <div className="text-center space-y-1">
            <div className="w-12 h-12 rounded-2xl bg-[#0D9488] mx-auto overflow-hidden border border-slate-200">
              <img src="/icon-192.png" alt="SaheliMile" className="w-full h-full object-cover" />
            </div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">
              Saheli<span className="text-[#0D9488]">Mile</span>
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              {t("loginSubtitle")}
            </p>
          </div>

          {infoBanner && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488] flex-shrink-0 mt-0.5" />
              <span>{infoBanner}</span>
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* ================= STEP 1: SUPABASE AUTH CREDENTIALS ================= */}
          {step === "credentials" && (
            <div className="space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setAuthMode("signin");
                  }}
                  className={`flex-1 py-2 rounded-xl transition-all cursor-pointer ${
                    authMode === "signin"
                      ? "bg-white text-slate-900 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {t("signInTab")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setAuthMode("signup");
                  }}
                  className={`flex-1 py-2 rounded-xl transition-all cursor-pointer ${
                    authMode === "signup"
                      ? "bg-white text-slate-900 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {t("createAccountTab")}
                </button>
              </div>

              <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
                {authMode === "signup" && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">
                      {t("fullNameLabel")} *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t("fullNamePlaceholder")}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    {t("emailLabel")} *
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("emailPlaceholder")}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    {t("passwordLabel")} *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("passwordPlaceholder")}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-9 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="w-full py-3.5 px-4 bg-[#0D9488] hover:bg-[#0f766e] disabled:opacity-60 text-white font-bold text-xs rounded-2xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmittingAuth ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {authMode === "signin" ? t("signInTab") : t("createAccountTab")}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* ================= STEP 2: COMPLETE PROFILE BEFORE 3-BLINK VERIFICATION ================= */}
          {step === "profile" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0D9488]">
                    Step 1 of 2 • Verification Required
                  </span>
                  <h3 className="text-base font-black text-slate-900">
                    Complete Your Profile
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-[11px] font-bold text-slate-500 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    {t("fullNameLabel")} *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t("fullNamePlaceholder")}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Phone Number
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    College / Workplace
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="University or organization name"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full py-3.5 px-4 bg-[#0D9488] hover:bg-[#0f766e] disabled:opacity-60 text-white font-bold text-xs rounded-2xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSavingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Proceed to 3-Blink Verification</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* ================= STEP 3: MANDATORY 3-BLINK ACTIVE LIVENESS CAMERA ================= */}
          {step === "camera" && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#0D9488]">
                    <span>Step {challengeIndex + 1} of {challenges.length}</span>
                    <span className="text-slate-300">•</span>
                    <span className="flex items-center gap-1 font-mono text-slate-500">
                      <Timer className="w-3 h-3" />
                      {challengeCountdown}s
                    </span>
                  </div>
                  <h3 className="text-base font-black text-slate-900">
                    {language === "hi" ? activeChallenge.titleHi : activeChallenge.titleEn}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReshuffleChallenges}
                    className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center cursor-pointer"
                    title="New challenge"
                    aria-label="New challenge"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDebugPanel((prev) => !prev)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors border ${
                      showDebugPanel
                        ? "bg-slate-900 text-teal-300 border-slate-900"
                        : "bg-slate-100 hover:bg-slate-200/80 text-slate-600 border-transparent"
                    }`}
                    title="Developer / Viva Debug Panel"
                    aria-label="Toggle debug panel"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Centered Camera Frame */}
              <div className="relative mx-auto w-56 h-56 flex items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full transition-all duration-300 ${
                    faceStatus === "verified"
                      ? "ring-4 ring-emerald-500"
                      : faceStatus === "rejected_male"
                      ? "ring-4 ring-rose-500"
                      : faceStatus === "multiple_faces" || faceStatus === "low_light"
                      ? "ring-4 ring-amber-400"
                      : faceStatus === "detecting"
                      ? "ring-4 ring-[#0D9488]"
                      : "ring-2 ring-slate-200"
                  }`}
                />

                <div className="w-52 h-52 rounded-full overflow-hidden bg-slate-900 relative flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover -scale-x-100"
                  />

                  {faceStatus === "verified" && (
                    <div className="absolute inset-0 bg-emerald-600/90 flex flex-col items-center justify-center text-white space-y-1">
                      <CheckCircle2 className="w-12 h-12 text-white" />
                      <span className="text-xs font-extrabold">{t("verifiedFemaleCommuter")}</span>
                    </div>
                  )}

                  {faceStatus === "rejected_male" && (
                    <div className="absolute inset-0 bg-rose-950/95 flex flex-col items-center justify-center text-white p-4 text-center space-y-1.5">
                      <ShieldAlert className="w-10 h-10 text-rose-400" />
                      <p className="text-[11px] text-rose-100 leading-snug">
                        {t("exclusiveWomenNoticeShort")}
                      </p>
                    </div>
                  )}

                  {faceStatus === "loading_model" && (
                    <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-300 gap-2">
                      <RefreshCw className="w-7 h-7 text-teal-400 animate-spin" />
                      <span className="text-[11px] font-semibold">Loading AI Vision...</span>
                    </div>
                  )}

                  {faceStatus === "camera_error" && (
                    <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-slate-300 p-4 text-center gap-2">
                      <Camera className="w-7 h-7 text-rose-400" />
                      <span className="text-[11px]">{t("cameraPermissionError")}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Progress Dots & Active Status */}
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  {challenges.map((chal, idx) => {
                    const done = idx < challengeIndex || faceStatus === "verified";
                    const active = idx === challengeIndex && faceStatus !== "verified";
                    return (
                      <span
                        key={chal.id}
                        className={`h-2 rounded-full transition-all ${
                          done
                            ? "w-6 bg-emerald-500"
                            : active
                            ? "w-6 bg-[#0D9488]"
                            : "w-2 bg-slate-200"
                        }`}
                      />
                    );
                  })}
                </div>
                <p className="text-xs font-medium text-slate-600">
                  {diagnosticText[language]}
                </p>
              </div>

              {faceStatus === "multiple_faces" && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>One person in frame please.</span>
                </div>
              )}

              {faceStatus === "low_light" && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>{t("lowLightWarning")}</span>
                </div>
              )}

              {faceStatus === "rejected_male" && (
                <div className="p-3 bg-rose-50 rounded-2xl border border-rose-200 text-center space-y-2">
                  <p className="text-xs font-semibold text-rose-900">{t("exclusiveWomenNotice")}</p>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="text-xs font-bold text-rose-700 underline cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              )}

              {showDebugPanel && (
                <div className="p-3.5 rounded-2xl bg-slate-950 text-slate-200 font-mono text-[10px] space-y-2.5 border border-slate-800">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="bg-slate-900 p-2 rounded-lg">
                      <span className="text-slate-400 block">L / R EAR</span>
                      <span className="text-teal-300 font-bold">
                        {leftEar.toFixed(3)} / {rightEar.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded-lg">
                      <span className="text-slate-400 block">Avg / Thresh</span>
                      <span className="text-orange-300 font-bold">
                        {currentEar.toFixed(3)} / {movingThreshold.toFixed(3)}
                      </span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded-lg">
                      <span className="text-slate-400 block">Latency / FPS</span>
                      <span className="text-emerald-300 font-bold">
                        {latencyMs} ms ({fps} FPS)
                      </span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded-lg">
                      <span className="text-slate-400 block">Yaw / Female</span>
                      <span className="text-sky-300 font-bold">
                        {yawDegrees}° / {confidenceScore}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800">
                    <span>Blinks: {blinkCount} • Logs: {savedLogsCount}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            "sahelimile-verification-logs.csv",
                            exportVerificationLogsAsCsv(),
                            "text/csv"
                          )
                        }
                        className="px-2 py-0.5 rounded bg-teal-900/70 text-teal-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-2.5 h-2.5" />
                        CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            "sahelimile-verification-logs.json",
                            exportVerificationLogsAsJson(),
                            "application/json"
                          )
                        }
                        className="px-2 py-0.5 rounded bg-orange-900/70 text-orange-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-2.5 h-2.5" />
                        JSON
                      </button>
                    </div>
                  </div>

                  <div className="max-h-20 overflow-y-auto space-y-1 border-t border-slate-800 pt-1.5">
                    {debugLogs.length === 0 ? (
                      <div className="text-slate-500">Waiting for frames...</div>
                    ) : (
                      debugLogs.map((ev) => (
                        <div
                          key={ev.id}
                          className={
                            ev.type === "pass"
                              ? "text-emerald-400"
                              : ev.type === "fail"
                              ? "text-rose-400"
                              : ev.type === "warn"
                              ? "text-amber-300"
                              : "text-slate-300"
                          }
                        >
                          [{ev.time}] {ev.message}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setStep("profile");
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{language === "hi" ? "प्रोफ़ाइल संपादित करें" : "Edit Profile"}</span>
                </button>

                {faceStatus === "camera_error" && hasLoadedModels && (
                  <button
                    type="button"
                    onClick={() => {
                      if (faceApiRef.current) startCamera(faceApiRef.current);
                    }}
                    className="text-xs font-bold text-[#0D9488] underline cursor-pointer"
                  >
                    {t("startCameraBtn")}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto px-4 py-4 text-center text-[11px] text-slate-400">
        Supabase Auth • On-device 3-Blink AI Verification
      </footer>

      <PrivacyEthicsModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </div>
  );
}
