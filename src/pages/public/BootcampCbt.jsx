import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { Icon } from "@iconify/react";
import logo from "../../assets/images/tutorial_logo.webp";
import { formatDurationClock } from "../../utils/bootcampUtils.js";
import MathRenderer from "../../components/common/MathRenderer.jsx";
import BootcampLeaderboardPanel from "../../components/public/BootcampLeaderboardPanel.jsx";
import BootcampExamIndemnityCard from "../../components/public/BootcampExamIndemnityCard.jsx";

const CREDENTIALS_KEY = "bootcamp_cbt_credentials";

export default function BootcampCbt() {
  const { token } = useParams();
  const navigate = useNavigate();
  const API_BASE_URL =
    process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test" || "http://localhost:8000";

  // Page meta + CBT info
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState("");
  const [cbt, setCbt] = useState(null);

  // Flow stage: "gate" | "passcode" | "portal" | "test"
  const [stage, setStage] = useState("gate");
  const [portalTab, setPortalTab] = useState("practice"); // "practice" | "leaderboard"
  const [authTab, setAuthTab] = useState("register"); // "register" | "login"

  // Auth form fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Authenticated participant state
  const [participant, setParticipant] = useState(null);
  const [issuedPin, setIssuedPin] = useState("");
  const [pinCopied, setPinCopied] = useState(false);
  const [attempt, setAttempt] = useState(null);
  const [alreadyTakenToday, setAlreadyTakenToday] = useState(false);
  const [todayAttempt, setTodayAttempt] = useState(null);
  const [record, setRecord] = useState(null);
  const [leaderboard, setLeaderboard] = useState({
    top_three: [],
    entries: [],
    my_entry: null,
    total_participants: 0,
  });
  const [review, setReview] = useState([]);
  const [showReview, setShowReview] = useState(false);
  const [indemnityAccepted, setIndemnityAccepted] = useState(false);
  const [showIndemnityModal, setShowIndemnityModal] = useState(false);

  // Test runner state
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startingTest, setStartingTest] = useState(false);
  const [submittingTest, setSubmittingTest] = useState(false);
  const [warningMsg, setWarningMsg] = useState("");
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const answersRef = useRef(answers);
  const submittingRef = useRef(false);
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Mark page noindex so unlisted CBT stays hidden from search engines
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  // Prefill saved credentials if this browser previously registered
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CREDENTIALS_KEY) || "null");
      if (saved?.phone && saved?.pin) {
        setPhone(saved.phone);
        setPin(saved.pin);
        setAuthTab("login");
      }
    } catch {}
  }, []);

  const fetchCbtMeta = useCallback(async () => {
    if (!token) return;
    setLoadingMeta(true);
    setMetaError("");
    try {
      const res = await axios.get(`${API_BASE_URL}/api/public/bootcamp/cbt/${token}`, {
        headers: { Accept: "application/json" },
      });
      setCbt(res.data?.data || null);
    } catch (err) {
      setMetaError(
        err.response?.data?.message || "This Bootcamp CBT link is invalid or unavailable."
      );
      setCbt(null);
    } finally {
      setLoadingMeta(false);
    }
  }, [API_BASE_URL, token]);

  useEffect(() => {
    fetchCbtMeta();
  }, [fetchCbtMeta]);

  const persistCredentials = (phoneVal, pinVal) => {
    try {
      localStorage.setItem(
        CREDENTIALS_KEY,
        JSON.stringify({ phone: phoneVal.trim(), pin: pinVal.trim() })
      );
    } catch {}
  };

  const applySessionPayload = (data) => {
    if (data.cbt) setCbt(data.cbt);
    if (data.participant) setParticipant(data.participant);
    setAttempt(data.attempt || null);
    setAlreadyTakenToday(Boolean(data.already_taken_today));
    setTodayAttempt(data.today_attempt || null);
    setRecord(data.record || null);
    setLeaderboard(
      data.leaderboard || { top_three: [], entries: [], my_entry: null, total_participants: 0 }
    );
    setReview(Array.isArray(data.review) ? data.review : []);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (!fullName.trim() || !phone.trim()) {
      setAuthError("Please enter both your full name and phone number.");
      return;
    }

    setAuthLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/public/bootcamp/cbt/${token}/register`,
        { full_name: fullName.trim(), phone: phone.trim() },
        { headers: { Accept: "application/json" } }
      );
      const data = res.data?.data || {};
      const newPin = data.secret_pin || "";
      setPin(newPin);
      setIssuedPin(newPin);
      persistCredentials(phone.trim(), newPin);
      applySessionPayload(data);
      setStage("passcode");
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) {
        setAuthTab("login");
      }
      setAuthError(
        err.response?.data?.message || "Could not complete registration. Please check your details."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    if (!phone.trim() || pin.trim().length !== 4) {
      setAuthError("Enter your phone number and 4-digit secret PIN.");
      return;
    }

    setAuthLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/public/bootcamp/cbt/${token}/login`,
        { phone: phone.trim(), pin: pin.trim() },
        { headers: { Accept: "application/json" } }
      );
      const data = res.data?.data || {};
      persistCredentials(phone.trim(), pin.trim());
      applySessionPayload(data);
      setStage("portal");
    } catch (err) {
      setAuthError(
        err.response?.data?.message || "Phone number or 4-digit secret PIN is incorrect."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const resolveMediaUrl = useCallback(
    (url) => {
      if (!url) return "";
      if (/^https?:\/\//i.test(url)) return url;
      return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
    },
    [API_BASE_URL]
  );

  const answersStorageKey = `bootcamp_cbt_answers_${token}_${phone.trim()}`;

  const handleStartTest = async () => {
    setAuthError("");
    setStartingTest(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/public/bootcamp/cbt/${token}/start`,
        { phone: phone.trim(), pin: pin.trim() },
        { headers: { Accept: "application/json" } }
      );
      const data = res.data?.data || {};
      const loadedQuestions = Array.isArray(data.questions) ? data.questions : [];
      let cachedAnswers = {};
      try {
        cachedAnswers = JSON.parse(sessionStorage.getItem(answersStorageKey) || "{}");
      } catch {}
      setQuestions(loadedQuestions);
      setCurrentIdx(0);
      setAnswers(cachedAnswers && typeof cachedAnswers === "object" ? cachedAnswers : {});
      answersRef.current = cachedAnswers && typeof cachedAnswers === "object" ? cachedAnswers : {};
      setRemainingSeconds(Number(data.remaining_seconds || 1200));
      setStage("test");
    } catch (err) {
      setAuthError(
        err.response?.data?.message || "Unable to start this CBT right now."
      );
    } finally {
      setStartingTest(false);
    }
  };

  const handleSubmitTest = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmittingTest(true);
    setShowSubmitConfirm(false);

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/public/bootcamp/cbt/${token}/submit`,
        {
          phone: phone.trim(),
          pin: pin.trim(),
          answers: answersRef.current,
        },
        { headers: { Accept: "application/json" } }
      );
      try {
        sessionStorage.removeItem(answersStorageKey);
      } catch {}
      const data = res.data?.data || {};
      applySessionPayload(data);
      setStage("portal");
    } catch (err) {
      setAuthError(
        err.response?.data?.message || "Failed to submit CBT. Please try again."
      );
    } finally {
      submittingRef.current = false;
      setSubmittingTest(false);
    }
  }, [API_BASE_URL, token, phone, pin, answersStorageKey]);

  // Countdown timer during active CBT
  useEffect(() => {
    if (stage !== "test") return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitTest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [stage, handleSubmitTest]);

  // Tab switch warning during test
  useEffect(() => {
    if (stage !== "test") return;
    const onBlur = () => {
      setWarningMsg("Warning: Leaving this CBT screen is monitored.");
      setTimeout(() => setWarningMsg(""), 4000);
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [stage]);

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers((prev) => {
      const next = { ...prev, [String(questionId)]: optionKey };
      answersRef.current = next;
      try {
        sessionStorage.setItem(answersStorageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleRequestStartTest = () => {
    if (indemnityAccepted) {
      handleStartTest();
      return;
    }
    setShowIndemnityModal(true);
  };

  const handleAgreeIndemnityAndStart = () => {
    setIndemnityAccepted(true);
    setShowIndemnityModal(false);
    handleStartTest();
  };

  const handleCopyPin = () => {
    if (!issuedPin) return;
    navigator.clipboard.writeText(issuedPin);
    setPinCopied(true);
    setTimeout(() => setPinCopied(false), 2500);
  };

  // --- LOADING / ERROR STATES ---
  if (loadingMeta) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-darkMode text-gray-900 dark:text-white flex flex-col items-center justify-center p-6 transition-colors">
        <div className="w-12 h-12 border-4 border-[#09314F]/20 border-t-[#09314F] dark:border-[#BB9E7F]/30 dark:border-t-[#BB9E7F] rounded-full animate-spin mb-4" />
        <p className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-300">
          Loading Bootcamp CBT...
        </p>
      </div>
    );
  }

  if (metaError || !cbt) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-darkMode text-gray-900 dark:text-white flex items-center justify-center p-4 transition-colors">
        <div className="w-full max-w-md bg-white dark:bg-[#09314F] border border-gray-200 dark:border-red-500/30 rounded-[28px] p-8 text-center shadow-xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
            <Icon icon="lucide:link-2-off" className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-black text-[#09314F] dark:text-white">Invalid CBT Link</h1>
          <p className="text-xs text-gray-500 dark:text-gray-300 leading-relaxed">{metaError}</p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="w-full py-3 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-[#BB9E7F] dark:hover:bg-[#d6b796] dark:text-[#09314F] font-black text-xs uppercase tracking-wider rounded-2xl transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const timerMins = Math.floor(remainingSeconds / 60);
  const timerSecs = remainingSeconds % 60;
  const navItems = [
    {
      id: "practice",
      label: "Exam Practice",
      icon: "lucide:clipboard-check",
    },
    {
      id: "leaderboard",
      label: "Leaderboard",
      icon: "lucide:trophy",
      badge: leaderboard.my_entry?.rank ? `#${leaderboard.my_entry.rank}` : null,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-darkMode text-gray-900 dark:text-gray-100 flex flex-col font-sans relative overflow-x-hidden transition-colors">
      {/* Header */}
      <header className="w-full bg-white/95 dark:bg-[#09314F]/95 backdrop-blur-md border-b border-gray-200/80 dark:border-white/10 px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={logo}
            alt="Tutorial Center"
            className="h-9 w-auto object-contain shrink-0 rounded-xl bg-white p-0.5"
          />
          <div className="border-l border-gray-200 dark:border-white/20 pl-3 min-w-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#09314F] dark:text-[#BB9E7F] block">
              Bootcamp CBT • {cbt.subject_label}
            </span>
            <h1 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white truncate">
              {cbt.title}
            </h1>
          </div>
        </div>

        {stage === "test" && (
          <div
            className={`flex items-center gap-2 border px-3.5 py-2 rounded-2xl shrink-0 transition ${
              remainingSeconds <= 60
                ? "bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-300 animate-pulse"
                : remainingSeconds <= 300
                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300"
                : "bg-slate-50 dark:bg-white/10 border-gray-200 dark:border-white/20 text-[#09314F] dark:text-white"
            }`}
          >
            <Icon icon="lucide:clock" className="w-4 h-4 shrink-0" />
            <span className="font-mono text-sm sm:text-base font-black">
              {String(timerMins).padStart(2, "0")}:{String(timerSecs).padStart(2, "0")}
            </span>
          </div>
        )}

        {participant && stage === "portal" && (
          <div className="text-right hidden sm:block">
            <span className="text-[10px] uppercase font-black tracking-wider text-gray-400 dark:text-[#BB9E7F] block">
              Candidate
            </span>
            <span className="text-xs font-black text-[#09314F] dark:text-white">
              {participant.full_name}
            </span>
          </div>
        )}
      </header>

      {warningMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-rose-600 text-white px-5 py-2.5 rounded-full shadow-2xl text-xs font-black flex items-center gap-2">
          <Icon icon="lucide:alert-triangle" className="w-4 h-4" />
          {warningMsg}
        </div>
      )}

      <main
        className={`flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 relative z-10 ${
          stage === "portal" ? "pb-24 md:pb-8" : ""
        }`}
      >
        {/* ── STAGE 1: PHONE + NAME + SECRET PIN GATE ────────────────────────── */}
        {stage === "gate" && (
          <div className="max-w-lg mx-auto mt-4 bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[28px] p-6 sm:p-8 shadow-xl space-y-6">
            <div className="text-center space-y-2.5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#09314F]/8 dark:bg-[#BB9E7F]/15 border border-[#09314F]/15 dark:border-[#BB9E7F]/30 text-[#09314F] dark:text-[#BB9E7F] text-[10px] font-black uppercase tracking-widest">
                {cbt.subject_label} • {cbt.questions_count} Questions • {cbt.duration_minutes} Mins
              </span>
              <h2 className="text-2xl font-black text-[#09314F] dark:text-white tracking-tight">
                {cbt.title}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-300 leading-relaxed">
                Register once with your name and phone number to get your 4-digit secret PIN, or sign in as a returning Bootcamp student to view your record and take the CBT.
              </p>
            </div>

            {/* Auth Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-black/30 rounded-2xl border border-gray-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthError("");
                }}
                className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  authTab === "register"
                    ? "bg-[#09314F] text-white dark:bg-[#BB9E7F] dark:text-[#09314F] shadow-sm"
                    : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                New Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError("");
                }}
                className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  authTab === "login"
                    ? "bg-[#09314F] text-white dark:bg-[#BB9E7F] dark:text-[#09314F] shadow-sm"
                    : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                Returning Student
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-400/40 text-rose-700 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
                <Icon icon="lucide:alert-circle" className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authTab === "register" ? (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name..."
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/15 text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#09314F]/20 dark:focus:ring-[#BB9E7F]/30 focus:border-[#09314F] dark:focus:border-[#BB9E7F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 08012345678"
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/15 text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#09314F]/20 dark:focus:ring-[#BB9E7F]/30 focus:border-[#09314F] dark:focus:border-[#BB9E7F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-gradient-to-r dark:from-[#BB9E7F] dark:to-[#d6b796] dark:text-[#09314F] font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg disabled:opacity-60 transition"
                >
                  {authLoading ? "Registering..." : "Register & Get Secret PIN"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 08012345678"
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/15 text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#09314F]/20 dark:focus:ring-[#BB9E7F]/30 focus:border-[#09314F] dark:focus:border-[#BB9E7F]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-300 mb-1.5">
                    4-Digit Secret PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="••••"
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200 dark:border-white/15 text-lg font-mono tracking-[0.5em] text-center text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#09314F]/20 dark:focus:ring-[#BB9E7F]/30 focus:border-[#09314F] dark:focus:border-[#BB9E7F]"
                  />
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5">
                    Forgot your PIN? Message the Bootcamp Admin on WhatsApp using your registered phone number to reset it.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-gradient-to-r dark:from-[#BB9E7F] dark:to-[#d6b796] dark:text-[#09314F] font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg disabled:opacity-60 transition"
                >
                  {authLoading ? "Checking..." : "Continue to My Record & CBT"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ── STAGE 2: SECRET PASSCODE SCREENSHOT CARD ──────────────────────── */}
        {stage === "passcode" && (
          <div className="max-w-md mx-auto mt-6 bg-white dark:bg-[#09314F] border-2 border-[#09314F]/20 dark:border-[#BB9E7F]/60 rounded-[28px] p-7 text-center shadow-xl space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <Icon icon="lucide:shield-check" className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#09314F] dark:text-[#BB9E7F]">
                Save Your Bootcamp Pass
              </span>
              <h2 className="text-xl font-black text-gray-900 dark:text-white mt-1">
                {participant?.full_name}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-300 mt-1">
                Take a screenshot or copy this 4-digit secret PIN. You will need it with your phone number for future Bootcamp CBTs.
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-black/35 border border-gray-200 dark:border-white/15 rounded-2xl py-5 px-4">
              <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">
                Your Secret PIN
              </span>
              <p className="text-4xl font-mono font-black tracking-[0.4em] text-[#09314F] dark:text-[#BB9E7F]">
                {issuedPin}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleCopyPin}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border border-gray-200 dark:border-white/20 text-gray-800 dark:text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition"
              >
                <Icon icon={pinCopied ? "lucide:check" : "lucide:copy"} className="w-4 h-4" />
                {pinCopied ? "PIN Copied!" : "Copy PIN"}
              </button>
              <button
                type="button"
                onClick={() => setStage("portal")}
                className="flex-1 py-3 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-[#BB9E7F] dark:text-[#09314F] rounded-2xl text-xs font-black uppercase tracking-wider transition"
              >
                I Have Saved It →
              </button>
            </div>
          </div>
        )}

        {/* ── STAGE 3: PORTAL SHELL (SIDEBAR ON LAPTOP + BOTTOM NAVBAR ON PHONE) ── */}
        {stage === "portal" && (
          <div className="flex flex-col md:flex-row gap-6 items-start">
            {/* Laptop / Desktop Sidebar */}
            <aside
              aria-label="Bootcamp navigation"
              className="hidden md:flex md:flex-col w-64 shrink-0 sticky top-24 bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[28px] p-4 shadow-sm space-y-4"
            >
              <div className="px-2 pt-1 pb-3 border-b border-gray-100 dark:border-white/10">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-[#BB9E7F] block">
                  Candidate
                </span>
                <p className="text-sm font-black text-[#09314F] dark:text-white truncate mt-0.5">
                  {participant?.full_name}
                </p>
                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-300 truncate">
                  {cbt.subject_label}
                </p>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const isActive = portalTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPortalTab(item.id)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                        isActive
                          ? "bg-[#09314F] text-white dark:bg-[#BB9E7F] dark:text-[#09314F] shadow-md"
                          : "text-gray-600 hover:bg-slate-100 hover:text-[#09314F] dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon icon={item.icon} className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            isActive
                              ? "bg-white/20 text-white dark:bg-[#09314F]/20 dark:text-[#09314F]"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Main Section Content */}
            <div className="flex-1 min-w-0 w-full space-y-6">
              {authError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-400/40 text-rose-700 dark:text-rose-200 text-xs font-bold">
                  {authError}
                </div>
              )}

              {portalTab === "practice" ? (
                <>
                  {/* Action / Current CBT Card */}
                  <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/15 rounded-[28px] p-6 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#09314F]/8 dark:bg-[#BB9E7F]/15 text-[10px] font-black uppercase tracking-widest text-[#09314F] dark:text-[#BB9E7F]">
                        {cbt.subject_label} • {cbt.exam_date || cbt.cbt_date}
                      </span>
                      <h2 className="text-xl sm:text-2xl font-black text-[#09314F] dark:text-white mt-2">
                        Welcome, {participant?.full_name}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-300 mt-1 leading-relaxed">
                        {attempt?.is_completed
                          ? `You completed this CBT with ${attempt.score} / ${attempt.total_questions} points in ${formatDurationClock(attempt.time_taken_seconds)}. Come back for the next scheduled exam!`
                          : alreadyTakenToday
                          ? `You have already taken and submitted an exam today${todayAttempt?.title ? ` (${todayAttempt.title}: ${todayAttempt.score}/${todayAttempt.total_questions} pts)` : ""}. You cannot take another exam until the next scheduled exam.`
                          : cbt.is_open
                          ? `${cbt.questions_count} questions • ${cbt.duration_minutes} minutes • 1 point per correct answer.`
                          : cbt.closed_reason === "not_started" && cbt.starts_at
                          ? `This CBT is scheduled to open at ${new Date(cbt.starts_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" })} (WAT).`
                          : cbt.closed_reason === "expired" && cbt.expires_at
                          ? `This CBT closed at ${new Date(cbt.expires_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" })} (WAT).`
                          : "This CBT is currently paused by Admin."}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {attempt?.is_completed ? (
                        <button
                          type="button"
                          onClick={() => setShowReview((p) => !p)}
                          className="px-5 py-3 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-white/10 dark:hover:bg-white/20 dark:border dark:border-white/20 rounded-2xl text-xs font-black uppercase tracking-wider shadow-sm transition"
                        >
                          {showReview ? "Hide Answers" : "Review My Answers"}
                        </button>
                      ) : alreadyTakenToday ? (
                        <span className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-400/40 text-amber-700 dark:text-amber-200 text-xs font-black uppercase">
                          Already Taken Today
                        </span>
                      ) : cbt.is_open ? (
                        <button
                          type="button"
                          disabled={startingTest || cbt.questions_count === 0}
                          onClick={handleRequestStartTest}
                          className="px-6 py-3.5 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-gradient-to-r dark:from-[#BB9E7F] dark:to-[#e0c09e] dark:text-[#09314F] font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg disabled:opacity-50 transition"
                        >
                          {startingTest ? "Starting..." : "Start CBT Now"}
                        </button>
                      ) : (
                        <span className="px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/20 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-200 text-xs font-black uppercase">
                          CBT Closed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Exam Information Summary */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                        Questions
                      </span>
                      <p className="text-lg font-black text-[#09314F] dark:text-white mt-1">
                        {cbt.questions_count} Items
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                        Time Limit
                      </span>
                      <p className="text-lg font-black text-[#09314F] dark:text-white mt-1">
                        {cbt.duration_minutes} Minutes
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                        Scoring
                      </span>
                      <p className="text-lg font-black text-[#09314F] dark:text-white mt-1">
                        1 pt / Correct
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 shadow-sm">
                      <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                        Attempt Policy
                      </span>
                      <p className="text-lg font-black text-[#09314F] dark:text-white mt-1">
                        1 Exam / Day
                      </p>
                    </div>
                  </div>

                  {/* Exam Indemnity & Integrity Form */}
                  <BootcampExamIndemnityCard
                    mode="inline"
                    accepted={indemnityAccepted || Boolean(attempt?.is_completed)}
                    onToggleAccepted={
                      attempt?.is_completed || alreadyTakenToday
                        ? undefined
                        : setIndemnityAccepted
                    }
                  />

                  {attempt?.is_completed && (
                    <section
                      aria-label="Your answer breakdown"
                      className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/15 rounded-[28px] p-5 sm:p-6 shadow-sm"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                        <h3 className="text-sm font-black text-[#09314F] dark:text-white">
                          Answer breakdown
                        </h3>
                        <span className="text-xs text-gray-500 dark:text-gray-300">
                          {attempt.total_questions} total questions
                        </span>
                      </div>
                      {attempt.answer_breakdown ? (
                        <dl className="grid grid-cols-3 gap-2 text-center">
                          {[
                            [
                              "Correct",
                              "correct",
                              "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200",
                            ],
                            [
                              "Wrong",
                              "wrong",
                              "bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200",
                            ],
                            [
                              "Skipped",
                              "skipped",
                              "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200",
                            ],
                          ].map(([label, field, color]) => (
                            <div key={field} className={`rounded-xl p-2.5 ${color}`}>
                              <dt className="text-xs font-semibold">{label}</dt>
                              <dd className="text-xl font-black tabular-nums">
                                {attempt.answer_breakdown[field]}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                          The answer breakdown is unavailable for this attempt.
                        </p>
                      )}
                    </section>
                  )}

                  {/* My Subject Record: This CBT & Previous CBT */}
                  <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[28px] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black uppercase tracking-wider text-[#09314F] dark:text-[#BB9E7F]">
                        Your {record?.subject_label || cbt.subject_label} Record
                      </h3>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold">
                        Previous CBT & This CBT
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-gray-200/70 dark:border-white/10">
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 block">
                          Previous CBT
                        </span>
                        {record?.last_week ? (
                          <div className="mt-1.5">
                            <p className="text-2xl font-black text-[#09314F] dark:text-white">
                              {record.last_week.score} / {record.last_week.total_questions}{" "}
                              <span className="text-xs font-bold text-[#BB9E7F]">pts</span>
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              {record.last_week.title} •{" "}
                              {formatDurationClock(record.last_week.time_taken_seconds)}
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm font-bold text-gray-400 mt-2">
                            No previous score recorded
                          </p>
                        )}
                      </div>

                      <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-400/30">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                          This CBT
                        </span>
                        {record?.this_week ? (
                          <div className="mt-1.5">
                            <p className="text-2xl font-black text-emerald-900 dark:text-white">
                              {record.this_week.score} / {record.this_week.total_questions}{" "}
                              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300">pts</span>
                            </p>
                            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-200/80 mt-0.5">
                              {record.this_week.title} •{" "}
                              {formatDurationClock(record.this_week.time_taken_seconds)}
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm font-bold text-gray-500 dark:text-gray-300 mt-2">
                            Not completed yet
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Optional Post-Submit Answer Review */}
                  {showReview && review.length > 0 && (
                    <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[28px] p-6 shadow-sm space-y-4">
                      <h3 className="text-sm font-black uppercase tracking-wider text-[#09314F] dark:text-[#BB9E7F]">
                        Answer Review
                      </h3>
                      <div className="space-y-4">
                        {review.map((q) => (
                          <div
                            key={q.id}
                            className={`p-4 sm:p-5 rounded-2xl border ${
                              q.is_correct
                                ? "bg-emerald-50/70 border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/40"
                                : "bg-rose-50/70 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/40"
                            }`}
                          >
                            <p
                              className={`text-xs font-black uppercase mb-1.5 ${
                                q.is_correct
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              Question {q.number} •{" "}
                              {q.is_correct ? "Correct (+1 pt)" : "Incorrect"}
                            </p>
                            <div className="text-sm font-bold text-gray-900 dark:text-white mb-2.5 leading-relaxed">
                              <MathRenderer text={q.question_text} />
                            </div>
                            <p className="text-xs text-gray-600 dark:text-gray-300">
                              Your Answer:{" "}
                              <strong className="text-gray-900 dark:text-white">
                                {q.selected_option || "Skipped"}
                              </strong>{" "}
                              • Correct Answer:{" "}
                              <strong className="text-emerald-700 dark:text-emerald-300">
                                {q.correct_option}
                              </strong>
                            </p>
                            {q.explanation && (
                              <div className="text-xs text-gray-600 dark:text-gray-300 mt-2 pt-2 border-t border-black/5 dark:border-white/10 leading-relaxed">
                                <span className="font-bold text-gray-800 dark:text-gray-200">Explanation: </span>
                                <MathRenderer text={q.explanation} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <BootcampLeaderboardPanel cbt={cbt} leaderboard={leaderboard} />
              )}
            </div>
          </div>
        )}

        {/* ── STAGE 4: ACTIVE CBT RUNNER ─────────────────────────────────────── */}
        {stage === "test" && currentQuestion && (
          <div className="space-y-5">
            {/* Progress & Navigator */}
            <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[24px] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-gray-500 dark:text-gray-300">
                <span className="text-[#09314F] dark:text-[#BB9E7F] font-black uppercase tracking-wider">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <span>
                  {answeredCount} / {questions.length} Answered
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, idx) => {
                  const isAnswered = answers[String(q.id)] !== undefined;
                  const isActive = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-9 h-9 rounded-xl text-xs font-black border transition-all ${
                        isActive
                          ? "bg-[#09314F] text-white border-[#09314F] dark:bg-[#BB9E7F] dark:text-[#09314F] dark:border-[#BB9E7F] shadow-md ring-2 ring-[#09314F]/15 dark:ring-[#BB9E7F]/30"
                          : isAnswered
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-500/25 dark:text-emerald-200 dark:border-emerald-400/50"
                          : "bg-slate-50 text-gray-500 border-gray-200 hover:bg-gray-100 dark:bg-white/5 dark:text-gray-400 dark:border-white/10"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question Card */}
            <div className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/10 rounded-[28px] p-6 sm:p-8 shadow-lg space-y-5">
              {currentQuestion.passage_text && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-gray-200/80 dark:border-white/10 text-xs sm:text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#09314F] dark:text-[#BB9E7F] block mb-1">
                    Passage / Instruction
                  </span>
                  <MathRenderer text={currentQuestion.passage_text} />
                </div>
              )}

              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-relaxed">
                <MathRenderer text={currentQuestion.question_text} />
              </h2>

              {currentQuestion.image_url && (
                <img
                  src={resolveMediaUrl(currentQuestion.image_url)}
                  alt={`Question ${currentIdx + 1}`}
                  className="max-h-64 rounded-2xl border border-gray-200 dark:border-white/15 object-contain bg-slate-50 dark:bg-white/5 p-2"
                />
              )}

              <div className="space-y-3">
                {(currentQuestion.options || []).map((opt) => {
                  const selected = answers[String(currentQuestion.id)] === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectOption(currentQuestion.id, opt.key)}
                      className={`w-full text-left p-4 rounded-2xl border flex items-center gap-3.5 transition-all ${
                        selected
                          ? "bg-[#09314F]/5 border-[#09314F] text-[#09314F] ring-2 ring-[#09314F]/10 dark:bg-[#BB9E7F]/20 dark:border-[#BB9E7F] dark:text-white dark:ring-[#BB9E7F]/20 shadow-sm"
                          : "bg-slate-50 border-gray-200/80 text-gray-800 hover:border-gray-300 dark:bg-white/5 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/10"
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 transition ${
                          selected
                            ? "bg-[#09314F] text-white dark:bg-[#BB9E7F] dark:text-[#09314F]"
                            : "bg-white border border-gray-200 text-gray-700 dark:border-transparent dark:bg-white/10 dark:text-gray-300"
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm font-semibold flex-1">
                        <MathRenderer text={opt.text} className="exam-option" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="pt-5 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
                  className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-gray-700 dark:bg-white/10 dark:hover:bg-white/15 dark:text-gray-200 text-xs font-bold disabled:opacity-40 transition"
                >
                  ← Previous
                </button>

                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((p) => Math.min(questions.length - 1, p + 1))}
                    className="px-5 py-2.5 rounded-2xl bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-[#BB9E7F] dark:text-[#09314F] text-xs font-black uppercase tracking-wider shadow-sm transition"
                  >
                    Next →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirm(true)}
                    className="px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-sm transition"
                  >
                    Submit CBT
                  </button>
                )}
              </div>
            </div>

            {currentIdx < questions.length - 1 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(true)}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-sm transition"
                >
                  Finish & Submit Early
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile / Phone Bottom Navbar */}
      {stage === "portal" && (
        <nav
          aria-label="Mobile bootcamp navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#09314F]/95 backdrop-blur-lg border-t border-gray-200/80 dark:border-white/10 grid grid-cols-2 px-3 py-2 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]"
        >
          {navItems.map((item) => {
            const isActive = portalTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPortalTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl transition-all ${
                  isActive
                    ? "bg-[#09314F]/10 text-[#09314F] dark:bg-[#BB9E7F]/20 dark:text-[#BB9E7F] font-black"
                    : "text-gray-500 dark:text-gray-300 font-bold"
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon icon={item.icon} className="w-5 h-5" />
                  {item.badge && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#09314F] text-[9px] font-black">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] tracking-wide">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Exam Integrity / Indemnity Notice Modal */}
      <BootcampExamIndemnityCard
        mode="modal"
        isOpen={showIndemnityModal}
        onClose={() => setShowIndemnityModal(false)}
        onAgreeAndStart={handleAgreeIndemnityAndStart}
        startingTest={startingTest}
      />

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#09314F] border border-gray-200 dark:border-white/15 rounded-[28px] p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-[#09314F] dark:text-white">Submit CBT?</h3>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              You answered <strong>{answeredCount}</strong> out of{" "}
              <strong>{questions.length}</strong> questions. Once submitted, you cannot retake this CBT.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-gray-700 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white text-xs font-bold transition"
              >
                Review
              </button>
              <button
                type="button"
                disabled={submittingTest}
                onClick={handleSubmitTest}
                className="flex-1 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase transition"
              >
                {submittingTest ? "Submitting..." : "Confirm Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
