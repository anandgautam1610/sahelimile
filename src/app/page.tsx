"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import RouteOverlapPreview from "@/components/landing/RouteOverlapPreview";
import InteractiveGuideModal from "@/components/guide/InteractiveGuideModal";
import {
  ArrowRight,
  Sparkles,
  QrCode,
  HeartHandshake,
  ExternalLink,
  Download,
  Eye,
  Crosshair,
  FileText,
  ShieldAlert,
  BookOpen,
  Mail,
  User,
  AtSign,
} from "lucide-react";
import { getStoredUser, setStoredUser } from "@/lib/auth";
import { createClient } from "@/utils/supabase/client";
import { fetchUserProfile } from "@/lib/supabase/profiles";
import { useLanguage } from "@/context/LanguageContext";

export default function LandingPage() {
  const { language, setLanguage } = useLanguage();
  const [isVerified, setIsVerified] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  // Guide Modal State
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [guideInitialStep, setGuideInitialStep] = useState(0);

  const openGuideAtStep = (stepIdx: number) => {
    setGuideInitialStep(stepIdx);
    setIsGuideOpen(true);
  };

  useEffect(() => {
    let active = true;
    const stored = getStoredUser();
    if (stored && stored.verified) {
      queueMicrotask(() => {
        if (active) {
          setIsVerified(true);
          setUserName(stored.name);
        }
      });
    }

    async function checkSupabaseSession() {
      try {
        const supabase = createClient();
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser || !active) return;
        const profile = await fetchUserProfile(supabase, authUser.id);
        if (!active) return;
        if (profile?.is_verified === true) {
          const displayName =
            profile.full_name ||
            authUser.email?.split("@")[0] ||
            "Saheli Commuter";
          setIsVerified(true);
          setUserName(displayName);
          setStoredUser({
            id: authUser.id,
            name: displayName,
            email: profile.email || authUser.email || "",
            phone: profile.phone || "",
            organization: profile.organization || "",
            gender: "female",
            verified: true,
            verifiedAt: profile.verified_at || new Date().toISOString(),
            verificationMethod: "face-ai",
            confidence: profile.liveness_score ?? undefined,
          });
        }
      } catch {
        // Ignore when offline or env placeholders are active
      }
    }

    checkSupabaseSession();
    return () => {
      active = false;
    };
  }, []);

  const primaryTarget = isVerified ? "/app" : "/login";

  // 6 Micro-Feature Showcase Cards Definition
  const FEATURE_SHOWCASE_ITEMS = [
    {
      step: 1,
      badge: language === "hi" ? "बायोमेट्रिक सुरक्षा" : "Biometric AI",
      title:
        language === "hi"
          ? "एंटी-स्पूफिंग 3-ब्लिंक फेस वेरिफिकेशन"
          : "Anti-Spoofing 3-Blink Face AI Login",
      desc:
        language === "hi"
          ? "68 फेशियल लैंडमार्क और EAR डिटेक्शन द्वारा 3 बार पलक झपकाने की पुष्टि। फोटो स्पूफिंग पूरी तरह ब्लॉक और डेटा 100% ऑन-डिवाइस।"
          : "Real front-camera Eye Aspect Ratio (EAR) 3-blink detection that blocks static photo spoofing while keeping biometric data 100% client-side.",
      icon: Eye,
      accentBg: "bg-teal-50 text-[#0D9488] border-teal-200",
      route: "/login",
    },
    {
      step: 2,
      badge: language === "hi" ? "अखिल भारतीय खोज" : "Pan-India Dual Search",
      title:
        language === "hi"
          ? "डुअल फ़ज़ी सर्च व मैप पिन-ड्रॉप"
          : "Pan-India Dual Search & Map Pin-Drop",
      desc:
        language === "hi"
          ? "फ़ोटॉन + नोमिनेटिम इंजन से स्थानीय मिठाई दुकानों व मेट्रो गेटों की खोज, 1-टैप GPS पिकअप और रैपिडो-स्टाइल इंटरैक्टिव पिन-ड्रॉप।"
          : "Parallel Photon + OSM Nominatim search for hyper-local shops, 1-tap live GPS pickup, and Rapido-style interactive crosshair pin-drop.",
      icon: Crosshair,
      accentBg: "bg-orange-50 text-[#F97316] border-orange-200",
      route: "/app",
    },
    {
      step: 3,
      badge: language === "hi" ? "उचित किराया" : "Fair Pricing & Routing",
      title:
        language === "hi"
          ? "OSRM सड़क रूट व 'ड्राईवर को दिखाएं' कार्ड"
          : "Real-Road OSRM Routing & 'Show Driver Card'",
      desc:
        language === "hi"
          ? "सड़क मार्ग के आधार पर 50/50 तय किराया, गेट पर पहचान हेतु 4-अंकीय सहेली पिन और मोलभाव खत्म करने वाला द्विभाषी ड्राईवर कार्ड।"
          : "Exact road distance via OSRM, 50/50 fair meter split, 4-digit mutual Saheli PIN, and a large Hindi/English driver card that stops haggling.",
      icon: FileText,
      accentBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      route: "/app",
    },
    {
      step: 4,
      badge: language === "hi" ? "कम्युनिटी लेजर" : "Community Trust",
      title:
        language === "hi"
          ? "कम्युनिटी ऑटो सुरक्षा लेजर (Crowdsourced)"
          : "Crowdsourced Community Auto Ledger",
      desc:
        language === "hi"
          ? "बिना किसी फिजिकल QR स्टिकर के किसी भी ऑटो प्लेट (MP-04-4821) की सुरक्षा जांचें और यात्रा के बाद 1-टैप व्यवहार रेटिंग लेजर में जोड़ें।"
          : "Search any auto registration plate before boarding to view masked numbers & ratings, and log safety reviews with zero physical QR stickers on Day 1.",
      icon: QrCode,
      accentBg: "bg-amber-50 text-amber-700 border-amber-200",
      route: "/app",
    },
    {
      step: 5,
      badge: language === "hi" ? "ट्रिप हैंडशेक" : "Handover & Live View",
      title:
        language === "hi"
          ? "सेफ-ड्रॉप हैंडशेक व लाइव गार्डियन ट्रैकिंग"
          : "Safe-Drop Handshake & Live Guardian View",
      desc:
        language === "hi"
          ? "पहली सहेली के उतरते ही कम्फर्ट गार्डियन मोड चालू होता है। परिजनों के लिए 1-टैप व्हाट्सएप लाइव ट्रैकिंग लिंक (/track/pilot-ride-01)।"
          : "2-stage trip progression with timestamped handover alert when Rider 1 drops, plus 1-tap WhatsApp live tracking for family and guardians.",
      icon: HeartHandshake,
      accentBg: "bg-teal-50 text-teal-800 border-teal-200",
      route: "/track/pilot-ride-01",
    },
    {
      step: 6,
      badge: language === "hi" ? "आपातकालीन बैकअप" : "Emergency & Offline",
      title:
        language === "hi"
          ? "24×7 सेफ-हेवन शील्ड, हिंदी UX व ऑफलाइन कैश"
          : "24×7 Safe-Havens, Bilingual UX & Offline Cache",
      desc:
        language === "hi"
          ? "निकटतम RPF/थाना सेफ-हेवन की 1-टैप कॉल सूची, एक क्लिक में हिंदी भाषा बदलाव और कमजोर नेटवर्क में ट्रिप सेव रखने वाला ऑफलाइन कैश।"
          : "Nearest RPF/police 24×7 shelter lookup with 1-tap call, instant EN | हिंदी switching, and full localStorage offline trip persistence.",
      icon: ShieldAlert,
      accentBg: "bg-rose-50 text-rose-700 border-rose-200",
      route: "/app",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFBEB] text-[#0F172A] flex flex-col selection:bg-[#0D9488]/20 selection:text-[#0D9488]">
      {/* Calm Navigation Header */}
      <header className="sticky top-0 z-50 bg-[#FFFBEB]/95 backdrop-blur-md border-b border-amber-200/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0D9488] flex items-center justify-center overflow-hidden border border-slate-200/50">
              <img src="/icon-192.png" alt="SaheliMile Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-[#0F172A]">
                Saheli<span className="text-[#0D9488]">Mile</span>
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#problem" className="hover:text-[#0D9488] transition-colors">
              {language === "hi" ? "सर्वे डेटा" : "Research"}
            </a>
            <a href="#features-guide" className="hover:text-[#0D9488] transition-colors">
              {language === "hi" ? "फ़ीचर गाइड" : "Features"}
            </a>
            <a href="#how-it-works" className="hover:text-[#0D9488] transition-colors">
              {language === "hi" ? "प्रक्रिया" : "How It Works"}
            </a>
            <a href="#contact" className="hover:text-[#0D9488] transition-colors">
              {language === "hi" ? "संपर्क" : "Contact"}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {/* Bilingual Switcher */}
            <div className="flex items-center bg-white p-0.5 rounded-full border border-slate-200 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  language === "en" ? "bg-[#0D9488] text-white" : "text-slate-600"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  language === "hi" ? "bg-[#0D9488] text-white" : "text-slate-600"
                }`}
              >
                हिंदी
              </button>
            </div>

            <Link
              href="/login"
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#0D9488] px-3.5 py-2 rounded-full border border-slate-200 bg-white transition-colors"
            >
              <span>
                {isVerified
                  ? language === "hi"
                    ? "सत्यापित"
                    : "Verified"
                  : language === "hi"
                  ? "लॉगिन"
                  : "Verify"}
              </span>
            </Link>

            <Link
              href={primaryTarget}
              className="inline-flex items-center gap-1.5 bg-[#0D9488] hover:bg-[#0f766e] text-white text-xs sm:text-sm font-bold py-2.5 px-4 sm:px-5 rounded-full transition-colors"
            >
              <span>{language === "hi" ? "ऐप खोलें" : "Launch App"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Spacious Hero Section */}
        <section className="pt-12 sm:pt-20 pb-20 sm:pb-28 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <span className="inline-block text-xs font-bold text-[#0F766E] bg-teal-50 px-3.5 py-1 rounded-full border border-teal-200/70">
                  {language === "hi"
                    ? "महिला यात्रियों के लिए सुरक्षित साझा अंतिम मील सफर"
                    : "Safe, Shared Last-Mile Mobility for Women"}
                </span>

                <h1 className="text-3xl sm:text-5xl font-extrabold text-[#0F172A] tracking-tight leading-[1.15]">
                  {language === "hi" ? (
                    <>
                      घर तक आपका सुरक्षित, साझा{" "}
                      <span className="text-[#0D9488]">अंतिम मील सफर।</span>
                    </>
                  ) : (
                    <>
                      Your Safe, Shared{" "}
                      <span className="text-[#0D9488]">Last-Mile Home.</span>
                    </>
                  )}
                </h1>

                <p className="text-base sm:text-lg text-slate-600 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  {language === "hi"
                    ? "सहेलीमाइल एक ही रूट पर जाने वाली सत्यापित महिलाओं को कम्युनिटी-रेटेड ऑटो, 50% तय किराए और लाइव सेफ्टी ट्रैकिंग के साथ जोड़ता है।"
                    : "Connect with verified women co-commuters exiting transit hubs along overlapping corridors, complete with fair fare splitting and live route protection."}
                </p>

                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <Link
                    href={primaryTarget}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0D9488] hover:bg-[#0f766e] text-white font-bold text-sm py-3.5 px-7 rounded-2xl transition-colors"
                  >
                    <span>
                      {isVerified
                        ? language === "hi"
                          ? `${userName?.split(" ")[0]} के रूप में जारी रखें`
                          : `Continue as ${userName?.split(" ")[0]}`
                        : language === "hi"
                        ? "सत्यापन शुरू करें"
                        : "Get Started"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => openGuideAtStep(0)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm py-3.5 px-6 rounded-2xl border border-slate-200 cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#0D9488]" />
                    <span>{language === "hi" ? "गाइड देखें" : "Product Tour"}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <RouteOverlapPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Research Section (N = 13 Verified Commuters) */}
        <section id="problem" className="py-20 bg-white border-y border-amber-200/40 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="text-xs font-bold text-[#F97316] bg-orange-50 px-3 py-1 rounded-full border border-orange-200/70">
                {language === "hi"
                  ? "प्राथमिक पायलट सर्वे (N = 13 सत्यापित यात्री)"
                  : "Primary Pilot Survey (N = 13 Verified Commuters)"}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {language === "hi"
                  ? "अंतिम 1.5 किमी का जमीनी डेटा"
                  : "Field Data Behind the Last-Mile Gap"}
              </h2>
              <a
                href="https://docs.google.com/forms/d/1edAnanUOB2yZp5y3EvPWA6jCQDE4mMzCH29rsy0SAQ4/viewform"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline"
              >
                <span>
                  {language === "hi" ? "Google फॉर्म सर्वे देखें" : "View Live Survey"}
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* 4 Clean Quantitative Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2">
                <div className="text-3xl font-black text-slate-900">92.4%</div>
                <h3 className="text-xs font-extrabold text-slate-800">
                  {language === "hi" ? "रात 8 बाद सफर में बदलाव" : "Post-8 PM Route Shifts"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "कम रोशनी के कारण 12/13 यात्री रास्ता बदलते हैं।"
                    : "12/13 alter routes due to dark streets."}
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2">
                <div className="text-3xl font-black text-[#0D9488]">77.0%</div>
                <h3 className="text-xs font-extrabold text-slate-800">
                  {language === "hi" ? "साझा ऑटो अपनाने को तैयार" : "Shared Auto Readiness"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "10/13 सत्यापित सह-यात्री व 50% छूट के पक्ष में।"
                    : "10/13 prefer verified peer-paired autos."}
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2">
                <div className="text-3xl font-black text-emerald-700">38.5%</div>
                <h3 className="text-xs font-extrabold text-slate-800">
                  {language === "hi" ? "छोटी दूरी के लिए इनकार" : "Short-Hop Refusals"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "स्टेशन गेट पर 5/13 ने ऑटो इनकार की समस्या बताई।"
                    : "5/13 face driver refusals at hubs."}
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2">
                <div className="text-3xl font-black text-rose-700">53.9%</div>
                <h3 className="text-xs font-extrabold text-slate-800">
                  {language === "hi" ? "जवाबदेही व रोशनी की कमी" : "Visibility & Lighting Gap"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "7/13 ने लाइव ट्रैकिंग व रोशनी को जरूरी माना।"
                    : "7/13 cite accountability & unlit roads."}
                </p>
              </div>
            </div>

            {/* Concise Commuter Quotes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 italic">
                “{language === "hi"
                  ? "ड्राइवर सत्यापन, लाइव ट्रिप ट्रैकिंग और आपातकालीन सहायता महिला यात्रियों को अधिक सुरक्षित महसूस कराएगी।"
                  : "Driver verification, live trip tracking, and emergency support would help female commuters feel safer while travelling."}”
                <span className="block not-italic font-bold text-slate-900 mt-2">
                  — Primary Survey Respondent
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 italic">
                “{language === "hi"
                  ? "सत्यापित सह-यात्रियों और कम्युनिटी-रेटेड ऑटो से अंतिम मील सुरक्षा का समाधान शानदार है।"
                  : "Solving last-mile safety with verified co-passengers and community-rated autos is brilliant."}”
                <span className="block not-italic font-bold text-slate-900 mt-2">
                  — Primary Survey Respondent
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Tour Section */}
        <section id="features-guide" className="py-20 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {language === "hi" ? "मुख्य सुरक्षा फ़ीचर्स" : "Core Safety Modules"}
              </h2>
              <p className="text-sm text-slate-600">
                {language === "hi"
                  ? "किसी भी कार्ड पर क्लिक करके इंटरैक्टिव गाइड देखें।"
                  : "Select any module below for an interactive walkthrough."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURE_SHOWCASE_ITEMS.map((item, idx) => {
                const IconComp = item.icon;
                return (
                  <div
                    key={item.step}
                    onClick={() => openGuideAtStep(idx)}
                    className="p-6 rounded-3xl bg-white border border-slate-200/80 hover:border-[#0D9488] transition-colors cursor-pointer flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <IconComp className="w-5 h-5 text-[#0D9488]" />
                        <span className="text-[11px] font-bold text-slate-400">0{item.step}</span>
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {item.desc}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#0D9488] flex items-center gap-1">
                      <span>{language === "hi" ? "देखें" : "Explore"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Simple 3-Step Flow */}
        <section id="how-it-works" className="py-20 bg-white border-t border-amber-200/40 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto space-y-12">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {language === "hi" ? "यह कैसे काम करता है" : "How It Works"}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2.5">
                <span className="text-xs font-black text-[#0D9488]">STEP 01</span>
                <h3 className="text-base font-bold text-slate-900">
                  {language === "hi" ? "रूट और सहेली मिलान" : "Match Overlapping Routes"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "समान मार्ग वाली सत्यापित सह-यात्रियों और ग्रीन-रेटेड सुरक्षित कॉरिडोर से जुड़ें।"
                    : "Pair with verified co-commuters along Green-scored safer corridors."}
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2.5">
                <span className="text-xs font-black text-[#F97316]">STEP 02</span>
                <h3 className="text-base font-bold text-slate-900">
                  {language === "hi" ? "ऑटो नंबर और तय किराया" : "Verify Auto & Split Fare"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "कम्युनिटी लेजर में प्लेट जांचें और बिना मोलभाव 50/50 किराया कार्ड दिखाएं।"
                    : "Check plates in the Community Ledger and show the fixed split card."}
                </p>
              </div>

              <div className="p-6 rounded-3xl bg-[#FFFBEB] border border-amber-200/70 space-y-2.5">
                <span className="text-xs font-black text-emerald-700">STEP 03</span>
                <h3 className="text-base font-bold text-slate-900">
                  {language === "hi" ? "सेफ-ड्रॉप और SOS शील्ड" : "Safe-Drop & Route Guard"}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {language === "hi"
                    ? "200मी रूट विचलन जांच व 1-टैप गार्डियन ट्रैकिंग के साथ घर पहुंचें।"
                    : "Live 200m deviation guard and WhatsApp Guardian link until safely home."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Contact & Pilot Support */}
        <section id="contact" className="py-20 px-4 sm:px-6 border-t border-amber-200/40">
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {language === "hi" ? "संपर्क और पायलट सहायता" : "Contact & Pilot Support"}
              </h2>
              <p className="text-sm text-slate-600">
                {language === "hi"
                  ? "पायलट फीडबैक या साझेदारी के लिए सीधे संपर्क करें।"
                  : "Reach out for pilot feedback or city transit partnerships."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 space-y-2">
                <User className="w-5 h-5 text-[#0D9488]" />
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  {language === "hi" ? "संस्थापक और पायलट लीड" : "Founders & Pilot Leads"}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {language === "hi" ? "आनंद गौतम और वंशज सक्सेना" : "Anand Gautam & Vanshaj Saxena"}
                </h3>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <Mail className="w-5 h-5 text-[#F97316]" />
                  <h3 className="text-sm font-extrabold text-slate-900 break-all">
                    sahelimile@gmail.com
                  </h3>
                </div>
                <a
                  href="mailto:sahelimile@gmail.com"
                  className="inline-flex items-center justify-center gap-1.5 bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-xs py-2 px-4 rounded-xl w-fit"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{language === "hi" ? "ईमेल भेजें" : "Send Email"}</span>
                </a>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <AtSign className="w-5 h-5 text-[#0D9488]" />
                  <h3 className="text-sm font-extrabold text-slate-900">@sahelimile</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://instagram.com/sahelimile"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs py-2 px-3 rounded-xl"
                  >
                    <span>Instagram</span>
                  </a>
                  <a
                    href="https://x.com/Sahelimile"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-slate-900 text-white font-bold text-xs py-2 px-3 rounded-xl"
                  >
                    <span>X (Twitter)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-auto bg-[#0F172A] text-slate-400 py-12 px-4 sm:px-6 text-xs">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          {/* Col 1: Brand & Lead */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white font-extrabold text-base">
              <img
                src="/icon-192.png"
                alt="SaheliMile Logo"
                className="w-6 h-6 rounded-md object-cover"
              />
              <span>SaheliMile</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-xs">
              {language === "hi"
                ? "महिलाओं की सुरक्षित, साझा अंतिम-मील यात्रा के लिए एक B.Tech कैपस्टोन वेब एप्लिकेशन।"
                : "A standalone women's last-mile commute safety web application & B.Tech Capstone Project."}
            </p>
            <div className="pt-1 text-[11px] text-slate-300">
              <span className="text-slate-500 block">
                {language === "hi"
                  ? "संस्थापक और पायलट लीड:"
                  : "Founders & Pilot Leads:"}
              </span>
              <span className="font-bold text-white text-xs">
                {language === "hi"
                  ? "आनंद गौतम और वंशज सक्सेना"
                  : "Anand Gautam & Vanshaj Saxena"}
              </span>
            </div>
          </div>

          {/* Col 2: Contact & Social */}
          <div>
            <h4 className="text-slate-200 font-bold mb-3 uppercase tracking-wider text-[11px]">
              {language === "hi" ? "संपर्क और सोशल" : "Contact & Support"}
            </h4>
            <div className="space-y-2.5">
              <a
                href="mailto:sahelimile@gmail.com"
                className="flex items-center gap-2 text-slate-300 hover:text-teal-400 transition-colors group"
              >
                <Mail className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
                <span className="truncate group-hover:underline">
                  sahelimile@gmail.com
                </span>
              </a>
              <a
                href="https://instagram.com/sahelimile"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-slate-300 hover:text-pink-400 transition-colors group"
              >
                <svg
                  className="w-3.5 h-3.5 fill-none stroke-current text-pink-400 flex-shrink-0"
                  viewBox="0 0 24 24"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>
                  Instagram:{" "}
                  <span className="font-semibold text-white">@sahelimile</span>
                </span>
              </a>
              <a
                href="https://x.com/Sahelimile"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-slate-300 hover:text-sky-400 transition-colors group"
              >
                <svg
                  className="w-3.5 h-3.5 fill-current text-sky-400 flex-shrink-0"
                  viewBox="0 0 24 24"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>
                  X (Twitter):{" "}
                  <span className="font-semibold text-white">@Sahelimile</span>
                </span>
              </a>
            </div>
          </div>

          {/* Col 3: Design System & Brand Kit */}
          <div>
            <h4 className="text-slate-200 font-bold mb-3 uppercase tracking-wider text-[11px]">
              {language === "hi"
                ? "डिज़ाइन सिस्टम व ब्रांड किट"
                : "Design System & Brand Kit"}
            </h4>
            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#0D9488]" />
                <span>Primary Brand Teal: #0D9488</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#F97316]" />
                <span>Accent Warm Coral: #F97316</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FFFBEB] border border-slate-600" />
                <span>Background Cream: #FFFBEB</span>
              </div>
            </div>
          </div>

          {/* Col 4: Project Resources */}
          <div>
            <h4 className="text-slate-200 font-bold mb-3 uppercase tracking-wider text-[11px]">
              {language === "hi" ? "प्रोजेक्ट संसाधन" : "Project Resources"}
            </h4>
            <div className="space-y-2">
              <a
                href="https://github.com/anandgautam1610/sahelimile.git"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {language === "hi" ? "गिटहब रिपॉजिटरी" : "GitHub Repository"}
                </span>
              </a>
              <a
                href="/SaheliMile_Brand_Kit.pdf"
                target="_blank"
                download
                className="flex items-center gap-1.5 hover:text-white transition-colors text-teal-400 font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {language === "hi"
                    ? "ब्रांड किट डाउनलोड (PDF)"
                    : "Download Brand Kit (PDF)"}
                </span>
              </a>
              <a
                href="https://docs.google.com/forms/d/1edAnanUOB2yZp5y3EvPWA6jCQDE4mMzCH29rsy0SAQ4/viewform"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-white transition-colors text-amber-300 font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {language === "hi"
                    ? "प्राथमिक कम्यूटर सर्वे (Google फॉर्म)"
                    : "Primary Commuter Survey (Google Form)"}
                </span>
              </a>
              <Link
                href="/app"
                className="block hover:text-white transition-colors"
              >
                {language === "hi"
                  ? "पायलट PWA वेब ऐप (/app)"
                  : "Pilot PWA Web App (/app)"}
              </Link>
              <Link
                href="/evaluation"
                className="block hover:text-white transition-colors text-emerald-300 font-semibold"
              >
                {language === "hi"
                  ? "कैपस्टोन मूल्यांकन डैशबोर्ड (/evaluation)"
                  : "Capstone Evaluation Metrics (/evaluation)"}
              </Link>
              <button
                type="button"
                onClick={() => openGuideAtStep(0)}
                className="flex items-center gap-1.5 text-orange-400 hover:text-orange-300 font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {language === "hi"
                    ? "इंटरैक्टिव फ़ीचर गाइड (6 स्टेप्स)"
                    : "Interactive Feature Guide (6 Steps)"}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto py-3 text-center text-slate-300 text-[11px] border-b border-slate-800/80 mb-6 font-semibold">
          {language === "hi"
            ? "लाइव पैन-इंडिया रूटिंग • सत्यापित N=13 यात्री पायलट"
            : "Live Pan-India Routing • Verified N=13 Commuter Pilot"}
        </div>

        <div className="max-w-6xl mx-auto pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-400 text-[11px]">
          <span>
            {language === "hi"
              ? "© 2026 सहेलीमाइल • Next.js, Leaflet और OpenStreetMap द्वारा निर्मित"
              : "© 2026 SaheliMile • Built with Next.js, Leaflet, and OpenStreetMap"}
          </span>
          <span className="font-semibold text-teal-400">
            {language === "hi" ? "B.Tech कैपस्टोन प्रोजेक्ट" : "B.Tech Capstone Project"}
          </span>
        </div>
      </footer>

      {/* 6-Step Interactive Feature Walkthrough Modal with explicit lang passed */}
      <InteractiveGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        initialStep={guideInitialStep}
        lang={language}
      />
    </div>
  );
}
