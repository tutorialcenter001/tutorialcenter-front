import { useEffect, useLayoutEffect, useState, useMemo, useCallback, useRef } from "react";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";
import axios from "axios";
import { Icon } from "@iconify/react";
import { useNavigate } from "react-router-dom";
import { sortSessionsEarliestFirst } from "../../../utils/sessionSort.js";
import ClassSessionStatusBadge, {
  isSessionCancelled,
  isSessionProposed,
  hasSessionRecording,
  getSessionCardStyles,
  SubjectBadge,
} from "../../../components/common/ClassSessionStatusBadge.jsx";

// SVG Icons to match premium look
const ChevronLeftIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
  </svg>
);

const BackIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
  </svg>
);

// Official Tutorial Center African Time Zone (West Africa Time / UTC+1)
const AFRICAN_TIMEZONE = "Africa/Lagos";

// Helper to get African Date in YYYY-MM-DD format strictly tied to Africa/Lagos
const getAfricanDateYMD = (dateInput = new Date()) => {
  if (!dateInput) return "";
  if (typeof dateInput === "string") {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
  }
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: AFRICAN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
};

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);



export default function CourseAdvisorCalendar() {
  const navigate = useNavigate();
  const API_BASE_URL = process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test" || "http://localhost:8000";
  const token = localStorage.getItem("staff_token");

  const [joiningSessionId, setJoiningSessionId] = useState(null);

  const handleJoinClass = useCallback((s) => {
    if (!s) return;
    const link = s.class_link || s.recording_link;
    if (!link && !s.id) return;

    const isZoom = link ? (link.includes("zoom.us") || link.includes("zoom")) : true;
    if (isZoom && s.id) {
      setJoiningSessionId((prev) => (prev === s.id ? null : s.id));
    } else if (link) {
      window.open(link, '_blank');
      navigate('/staffs/meet', {
        state: {
          class_link: link,
          class_schedule_id: s.id,
          alreadyOpened: true
        }
      });
    }
  }, [navigate]);

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("month");
  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedMobileDate, setSelectedMobileDate] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedDateModal, setSelectedDateModal] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleJoinClassRoom = useCallback((s) => {
    if (!s?.id) return;
    setSelectedSession(null);
    navigate(`/classroom/${s.id}`);
  }, [navigate]);

  const isPastSession = useCallback((session) => {
    if (!session || !session.session_date) return false;
    const now = new Date();
    const sDate = new Date(session.session_date);
    const sessionDay = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (sessionDay < today) return true;
    if (sessionDay > today) return false;

    const timeStr = session.ends_at || session.starts_at;
    if (timeStr) {
      const parts = timeStr.split(":");
      const sessionEndTime = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate(), parseInt(parts[0], 10), parseInt(parts[1], 10));
      if (sessionEndTime < now) return true;
    }
    return false;
  }, []);

  // Video Recording parameters
  const [videoLink, setVideoLink] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const calendarScrollRef = useRef(null);

  // Helper to flatten tiered schedule API response
  const getFlatSessions = (data) => {
    const list = [];
    const pushSession = (s, parentClass = null) => {
      if (!s || !s.id) return;
      if (list.some(item => item.id === s.id)) return;
      
      const source = parentClass || s.class || s;
      const rawDate = s.session_date || s.date || s.scheduled_date || s.start_date || s.created_at;
      const dateStr = rawDate ? getAfricanDateYMD(rawDate) : getAfricanDateYMD();

      const rawSubject = source.subject || s.subject;
      const subjectName = typeof rawSubject === "object" ? rawSubject?.name : rawSubject;

      list.push({
        ...s,
        id: s.id,
        is_private: Boolean(source.is_private || s.is_private),
        private_student: source.private_student || source.privateStudent || s.private_student,
        session_date: dateStr,
        starts_at: s.starts_at ? String(s.starts_at).substring(0, 5) : (s.start_time ? String(s.start_time).substring(0, 5) : "10:00"),
        ends_at: s.ends_at ? String(s.ends_at).substring(0, 5) : (s.end_time ? String(s.end_time).substring(0, 5) : "11:30"),
        topic: s.title || source.title || `${subjectName || "Master Class"}`,
        class: source,
        subject: subjectName || source.title || "Class",
      });
    };

    const processClassItem = (cls) => {
      if (!cls) return;
      let extractedCount = 0;
      if (Array.isArray(cls.schedules)) {
        cls.schedules.forEach(sched => {
          if (Array.isArray(sched.sessions)) {
            sched.sessions.forEach(session => {
              pushSession(session, cls);
              extractedCount++;
            });
          }
        });
      }
      if (extractedCount === 0) {
        pushSession(cls);
      }
    };

    if (Array.isArray(data)) {
      data.forEach(item => {
        if (item.schedules || item.subject_id) {
          processClassItem(item);
        } else {
          pushSession(item);
        }
      });
    } else if (data && typeof data === 'object') {
      if (Array.isArray(data.sessions)) data.sessions.forEach(s => pushSession(s));
      if (Array.isArray(data.classes)) data.classes.forEach(processClassItem);
      if (Array.isArray(data.today_classes)) data.today_classes.forEach(s => pushSession(s));
      if (Array.isArray(data.upcoming_sessions)) data.upcoming_sessions.forEach(s => pushSession(s));
      if (Array.isArray(data.past_sessions)) data.past_sessions.forEach(s => pushSession(s));
      if (Array.isArray(data.history)) data.history.forEach(s => pushSession(s));
      if (data.next_class) pushSession(data.next_class);
      if (data.week_schedule && typeof data.week_schedule === 'object') {
        Object.values(data.week_schedule).forEach(arr => {
          if (Array.isArray(arr)) arr.forEach(s => pushSession(s));
        });
      }
    }
    return list;
  };

  // Fetch schedule data
  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/advisor/classes/schedule?all=true`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const flatList = getFlatSessions(res.data || {});
      setSessions(flatList);
    } catch (error) {
      console.error("Failed to fetch advisor calendar schedule:", error);
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, token]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  // Save updated video recording link
  const handleSaveVideoLink = async () => {
    if (!selectedSession) return;
    setSaveLoading(true);

    // Ensure link starts with http:// or https:// to satisfy Laravel's 'required|url' validator
    let formattedLink = (videoLink || "").trim();
    if (formattedLink && !/^https?:\/\//i.test(formattedLink)) {
      formattedLink = "https://" + formattedLink;
    }

    const payload = {
      session_id: selectedSession.id,
      class_session_id: selectedSession.id,
      class_id: selectedSession.class_id || selectedSession.id,
      id: selectedSession.id,
      recording_link: formattedLink,
      recording_url: formattedLink,
      video_url: formattedLink
    };
    const headers = { 
      Authorization: `Bearer ${token}`,
      Accept: "application/json" 
    };

    try {
      const endpoints = [
        `${API_BASE_URL}/api/staffs/classes/session/recording`,
        `${API_BASE_URL}/api/advisor/classes/session/recording`,
        `${API_BASE_URL}/api/staff/classes/session/recording`,
      ];
      let saved = false;
      let lastError = null;

      for (const endpoint of endpoints) {
        try {
          await axios.post(endpoint, payload, { headers });
          saved = true;
          break;
        } catch (err) {
          lastError = err;
          if (err?.response?.status && err.response.status !== 404) {
            break;
          }
        }
      }

      if (!saved && lastError) {
        throw lastError;
      }
      
      setToast({ type: "success", message: "Recording link updated successfully!" });
      setSelectedSession(null);
      fetchSchedule();
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error("Save recording error:", error);
      const backendMsg = error?.response?.data?.message || error?.response?.data?.error || "Failed to update recording link.";
      setToast({ type: "error", message: backendMsg });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setSaveLoading(false);
    }
  };

  // Scroll active hour into view for Week/Day views
  useLayoutEffect(() => {
    if (loading || viewMode === "month") return;
    const currentHour = new Date().getHours();
    requestAnimationFrame(() => {
      const container = calendarScrollRef.current;
      const rowElement = document.getElementById(`hour-row-${currentHour}`);
      if (container && rowElement) {
        container.scrollTop = Math.max(0, rowElement.offsetTop - 60);
      }
    });
  }, [loading, viewMode, currentDate]);

  const isToday = (d) => {
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  };

  const isSameDay = (d1, d2) => {
    if (!d1 || !d2) return false;
    return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
  };

  // Generate Month Grid Days (42 cells)
  const generateMonthDays = useCallback((baseDate) => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const firstDayRaw = new Date(year, month, 1).getDay();
    const firstDayIndex = (firstDayRaw + 6) % 7; // Monday = 0, ..., Sunday = 6
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Prev Month lead days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      d.setHours(0, 0, 0, 0);
      days.push({ date: d, isCurrentMonth: false });
    }

    // Current Month days
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      d.setHours(0, 0, 0, 0);
      days.push({ date: d, isCurrentMonth: true });
    }

    // Next Month trail days
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      d.setHours(0, 0, 0, 0);
      days.push({ date: d, isCurrentMonth: false });
    }

    return days;
  }, []);

  const monthDays = useMemo(() => generateMonthDays(currentDate), [currentDate, generateMonthDays]);

  // Generate Week Days (7 days, Monday-first)
  const weekDays = useMemo(() => {
    const start = new Date(currentDate);
    const day = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [currentDate]);

  // Sessions Filtering (earliest to latest)
  const getSessionsForDate = useCallback((date) => {
    const targetYMD = getAfricanDateYMD(date);
    return sortSessionsEarliestFirst(
      sessions.filter((s) => {
        return getAfricanDateYMD(s.session_date) === targetYMD;
      })
    );
  }, [sessions]);

  const getSessionsForDateAndHour = useCallback((date, hour) => {
    const targetYMD = getAfricanDateYMD(date);
    return sortSessionsEarliestFirst(
      sessions.filter((s) => {
        if (getAfricanDateYMD(s.session_date) !== targetYMD) return false;
        const startHour = parseInt((s.starts_at || "00:00").split(":")[0], 10);
        return startHour === hour;
      })
    );
  }, [sessions]);

  const handlePrev = () => {
    if (viewMode === "month") {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setMonth(d.getMonth() - 1);
        return d;
      });
    } else if (viewMode === "week") {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setDate(d.getDate() - 7);
        return d;
      });
    } else {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setDate(d.getDate() - 1);
        return d;
      });
    }
  };

  const handleNext = () => {
    if (viewMode === "month") {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setMonth(d.getMonth() + 1);
        return d;
      });
    } else if (viewMode === "week") {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setDate(d.getDate() + 7);
        return d;
      });
    } else {
      setCurrentDate(prev => {
        const d = new Date(prev);
        d.setDate(d.getDate() + 1);
        return d;
      });
    }
  };

  const handleToday = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setCurrentDate(today);
  };

  const formatHour = (h) => {
    const suffix = h >= 12 ? "PM" : "AM";
    const hr = h % 12 === 0 ? 12 : h % 12;
    return `${hr} ${suffix}`;
  };

  const formatTimeRange = (start, end) => {
    if (!start) return "";
    const format = (t) => {
      const [h, m] = t.split(":");
      const hour = parseInt(h, 10);
      const suffix = hour >= 12 ? "PM" : "AM";
      const hr = hour % 12 === 0 ? 12 : hour % 12;
      return `${hr}:${m} ${suffix}`;
    };
    return `${format(start)}${end ? ` - ${format(end)}` : ""}`;
  };

  const formatFullDate = (d) => {
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  };

  return (
    <StaffDashboardLayout pagetitle="Calendar">
      {toast && (
        <div className={`fixed top-8 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-2xl text-white font-bold text-sm ${toast.type === "success" ? "bg-[#10B981]" : "bg-[#EF4444] animate-bounce"}`}>
          {toast.message}
          <button onClick={() => setToast(null)} className="ml-4 hover:opacity-70">×</button>
        </div>
      )}

      <div className="max-w-[1600px] xl:px-10 mx-auto w-full min-h-screen px-4 md:px-0 py-6">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          
          {/* ====== MAIN CALENDAR CONTAINER ====== */}
          <div className="flex-1 w-full bg-white dark:bg-[#09314F]/40 dark:backdrop-blur-md rounded-2xl md:rounded-3xl border border-gray-100 dark:border-[#1a4a75]/30 shadow-sm overflow-hidden flex flex-col min-h-[75vh]">
            
            {/* ====== DESKTOP HEADER & VIEW SWITCHER ====== */}
            <div className="hidden lg:flex items-center justify-between p-4 border-b border-gray-100 dark:border-[#1a4a75]/30">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-extrabold text-[#09314F] dark:text-white capitalize">
                  {currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </h2>
                <div className="flex items-center gap-1 bg-gray-50 dark:bg-black/20 p-1 rounded-xl border border-gray-100 dark:border-[#1a4a75]/30">
                  <button
                    onClick={handlePrev}
                    className="p-1.5 hover:bg-white dark:hover:bg-white/10 rounded-lg text-gray-500 dark:text-gray-300 transition-all shadow-sm border border-transparent"
                  >
                    <ChevronLeftIcon />
                  </button>
                  <button
                    onClick={handleToday}
                    className="px-3 py-1 text-[10px] font-black uppercase text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-white/10 rounded-lg transition-all"
                  >
                    Today
                  </button>
                  <button
                    onClick={handleNext}
                    className="p-1.5 hover:bg-white dark:hover:bg-white/10 rounded-lg text-gray-500 dark:text-gray-300 transition-all shadow-sm border border-transparent"
                  >
                    <ChevronRightIcon />
                  </button>
                </div>
              </div>

              {/* View Dropdown Selector */}
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#09314F] border border-gray-200 dark:border-[#1a4a75] rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 shadow-sm hover:bg-gray-50 dark:hover:bg-[#1a4a75]/50 transition-all"
                >
                  <span className="capitalize">{viewMode}</span>
                  <ChevronDownIcon />
                </button>
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-36 bg-white dark:bg-[#09314F] border border-gray-200 dark:border-[#1a4a75] rounded-xl shadow-lg z-30 overflow-hidden py-1">
                    {["month", "week", "day"].map((mode) => (
                      <button
                        key={mode}
                        onClick={() => {
                          setViewMode(mode);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2 text-xs font-bold capitalize transition-colors ${
                          viewMode === mode 
                            ? "bg-gray-100 dark:bg-[#1a4a75] text-[#09314F] dark:text-white" 
                            : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5"
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ====== MOBILE HEADER ====== */}
            {!selectedMobileDate ? (
              <div className="flex lg:hidden items-center justify-between p-4 border-b border-gray-100 dark:border-[#1a4a75]/30">
                <h2 className="text-base font-extrabold text-[#09314F] dark:text-white capitalize">
                  {currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </h2>
                <div className="flex items-center gap-1 bg-gray-50 dark:bg-black/20 p-1 rounded-xl border border-gray-100 dark:border-[#1a4a75]/30">
                  <button
                    onClick={handlePrev}
                    className="p-1.5 hover:bg-white dark:hover:bg-white/10 rounded-lg text-gray-500 dark:text-gray-300"
                  >
                    <ChevronLeftIcon />
                  </button>
                  <button
                    onClick={handleToday}
                    className="px-2 py-1 text-[9px] font-black uppercase text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-white/10 rounded-lg transition-all"
                  >
                    Today
                  </button>
                  <button
                    onClick={handleNext}
                    className="p-1.5 hover:bg-white dark:hover:bg-white/10 rounded-lg text-gray-500 dark:text-gray-300"
                  >
                    <ChevronRightIcon />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex lg:hidden items-center gap-3 p-4 border-b border-gray-100 dark:border-[#1a4a75]/30 bg-gray-50/50 dark:bg-black/10">
                <button
                  onClick={() => setSelectedMobileDate(null)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-300 transition-all active:scale-95"
                >
                  <BackIcon />
                </button>
                <div>
                  <h3 className="text-sm font-extrabold text-[#09314F] dark:text-white">
                    {formatFullDate(selectedMobileDate)}
                  </h3>
                  <span className="text-[10px] text-gray-400 dark:text-blue-300 font-bold uppercase tracking-wide">
                    Day Timeline
                  </span>
                </div>
              </div>
            )}

            {/* ====== DESKTOP VIEWS ====== */}
            <div className="hidden lg:flex flex-col flex-1">
              
              {/* DESKTOP MONTH VIEW */}
              {viewMode === "month" && (
                <div className="flex flex-col flex-1">
                  <div className="grid grid-cols-7 border-b border-gray-100 dark:border-[#1a4a75]/30 bg-gray-50/50 dark:bg-black/10">
                    {DAYS_OF_WEEK.map((d, i) => (
                      <div key={i} className="py-2.5 text-center text-xs font-extrabold text-gray-500 dark:text-blue-200">
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 grid-rows-6 flex-1 divide-x divide-y divide-gray-100 dark:divide-[#1a4a75]/20 border-l border-t-0 border-gray-100 dark:border-[#1a4a75]/20 min-h-[500px]">
                    {monthDays.map(({ date, isCurrentMonth }, idx) => {
                      const daySessions = getSessionsForDate(date);
                      const isCurToday = isToday(date);
                      const isFocused = isSameDay(date, currentDate);

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            setCurrentDate(date);
                            setSelectedDateModal(date);
                          }}
                          className={`p-2 flex flex-col gap-1 min-h-[90px] transition-all cursor-pointer relative group ${
                            !isCurrentMonth ? "bg-gray-50/30 dark:bg-black/5" : ""
                          } ${isFocused ? "bg-blue-50/20 dark:bg-blue-950/10" : "hover:bg-gray-50/50 dark:hover:bg-white/5"}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span
                              className={`text-xs font-bold h-6 w-6 flex items-center justify-center rounded-full ${
                                isCurToday 
                                  ? "bg-[#C5A97A] text-white font-extrabold" 
                                  : isCurrentMonth
                                    ? "text-gray-700 dark:text-gray-200"
                                    : "text-gray-300 dark:text-gray-600"
                              }`}
                            >
                              {date.getDate()}
                            </span>
                            {daySessions.length > 0 && (
                              <span className="text-[10px] text-gray-400 dark:text-blue-300 font-bold">
                                {daySessions.length} {daySessions.length === 1 ? "class" : "classes"}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-col gap-1 overflow-y-auto max-h-[80px] pr-0.5">
                            {daySessions.slice(0, 3).map((s, sIdx) => {
                              const cancelled = isSessionCancelled(s);
                              const proposed = isSessionProposed(s);
                              const hasRec = hasSessionRecording(s);
                              return (
                                <button
                                  key={s.id || sIdx}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (cancelled) return;
                                    setSelectedSession(s);
                                    setVideoLink(s.recording_link || "");
                                  }}
                                  disabled={cancelled}
                                  className={`w-full text-left px-2 py-1 text-[10px] font-bold rounded border truncate transition-all flex items-center justify-between gap-1 ${
                                    cancelled
                                      ? "opacity-75 line-through bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 cursor-not-allowed select-none"
                                      : proposed
                                      ? "bg-white border-amber-400 text-amber-900 dark:bg-[#09314F] dark:text-[#E5C378] dark:border-[#BFA15F] hover:opacity-90"
                                      : "bg-white border-emerald-400 text-emerald-900 dark:bg-[#09314F] dark:text-emerald-300 dark:border-emerald-500/60 hover:opacity-90"
                                  }`}
                                >
                                  <span className="truncate flex-1">{s.class?.title || s.title}</span>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {cancelled && <span className="text-[8px] font-black text-rose-600 uppercase">CAN</span>}
                                    {proposed && !cancelled && <span className="text-[8px] font-black text-amber-700 dark:text-[#E5C378] uppercase">PROP</span>}
                                    {hasRec && <Icon icon="lucide:play-circle" className="w-2.5 h-2.5 text-purple-600 shrink-0" />}
                                  </div>
                                </button>
                              );
                            })}
                            {daySessions.length > 3 && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCurrentDate(date);
                                  setViewMode("day");
                                }}
                                className="text-[9px] font-bold text-gray-400 dark:text-blue-400 hover:underline text-left mt-0.5 pl-1"
                              >
                                +{daySessions.length - 3} more
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DESKTOP WEEK & DAY VIEWS */}
              {(viewMode === "week" || viewMode === "day") && (
                <div className="flex flex-col flex-1 overflow-hidden">
                  <div className={`grid ${viewMode === "day" ? "grid-cols-[80px_1fr]" : "grid-cols-[80px_repeat(7,1fr)]"} border-b border-gray-100 dark:border-[#1a4a75]/30 bg-gray-50/50 dark:bg-black/10`}>
                    <div className="py-3 text-center text-[10px] font-black uppercase text-gray-400 dark:text-blue-300 border-r border-gray-100 dark:border-[#1a4a75]/30">
                      Time
                    </div>
                    {viewMode === "day" ? (
                      <div className="p-3 text-center transition-all bg-[#09314F]/10 dark:bg-[#09314F]/40">
                        <div className="text-xs font-extrabold text-[#09314F] dark:text-white uppercase">
                          {currentDate.toLocaleDateString("en-US", { weekday: "long" })}
                        </div>
                        <div className="text-lg font-black text-[#09314F] dark:text-white mt-0.5">
                          {currentDate.getDate()} {currentDate.toLocaleDateString("default", { month: "long" })}
                        </div>
                      </div>
                    ) : (
                      weekDays.map((date, idx) => {
                        const curToday = isToday(date);
                        return (
                          <div
                            key={idx}
                            onClick={() => setCurrentDate(date)}
                            className={`p-2.5 text-center border-r border-gray-100 dark:border-[#1a4a75]/30 last:border-0 cursor-pointer hover:bg-gray-100/30 transition-all ${
                              curToday ? "bg-[#09314F]/5 dark:bg-[#09314F]/30" : ""
                            }`}
                          >
                            <div className="text-[10px] font-bold text-gray-400 dark:text-blue-200 uppercase">
                              {DAYS_OF_WEEK[date.getDay()]}
                            </div>
                            <div className={`text-sm font-extrabold mt-0.5 ${
                              curToday ? "text-[#C5A97A] dark:text-blue-400" : "text-gray-700 dark:text-gray-200"
                            }`}>
                              {date.getDate()}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div ref={calendarScrollRef} className="flex-1 overflow-y-auto max-h-[60vh] divide-y divide-gray-100 dark:divide-[#1a4a75]/10">
                    {HOURS.map((hour) => (
                      <div key={hour} id={`hour-row-${hour}`} className={`grid ${viewMode === "day" ? "grid-cols-[80px_1fr]" : "grid-cols-[80px_repeat(7,1fr)]"} min-h-[64px]`}>
                        <div className="p-2 text-[10px] font-bold text-gray-400 dark:text-blue-300 uppercase flex items-start justify-center pt-3 border-r border-gray-100 dark:border-[#1a4a75]/30 bg-gray-50/10 dark:bg-black/5">
                          {formatHour(hour)}
                        </div>

                        {viewMode === "day" ? (
                          <div className="p-1 relative border-r border-gray-100 dark:border-[#1a4a75]/10 bg-white dark:bg-transparent flex flex-col gap-1">
                            {getSessionsForDateAndHour(currentDate, hour).map((s, sIdx) => {
                              const cancelled = isSessionCancelled(s);
                              const proposed = isSessionProposed(s);
                              return (
                                <button
                                  key={s.id || sIdx}
                                  onClick={() => {
                                    if (cancelled) return;
                                    setSelectedSession(s);
                                    setVideoLink(s.recording_link || "");
                                  }}
                                  disabled={cancelled}
                                  className={`w-full text-left p-2.5 rounded-xl border shadow-sm transition-all ${
                                    cancelled
                                      ? "bg-rose-50/90 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 opacity-80 cursor-not-allowed select-none line-through"
                                      : proposed
                                      ? "bg-white text-amber-900 border-amber-400 dark:bg-[#09314F] dark:text-[#E5C378] dark:border-[#BFA15F] hover:shadow-md cursor-pointer"
                                      : "bg-white text-emerald-900 border-emerald-500/80 dark:bg-[#09314F] dark:text-emerald-300 dark:border-emerald-500/60 hover:shadow-md cursor-pointer"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className={`text-xs font-extrabold truncate ${cancelled ? "line-through opacity-75" : ""}`}>
                                      {s.class?.title || s.title}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {s.is_private && (
                                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500 text-white shadow-xs">
                                          1-on-1
                                        </span>
                                      )}
                                      <ClassSessionStatusBadge session={s} size="xs" showScheduled={false} />
                                    </div>
                                  </div>
                                  {s.starts_at && (
                                    <div className="text-[9px] opacity-80 mt-1 font-semibold flex items-center justify-between">
                                      <span>{formatTimeRange(s.starts_at, s.ends_at)}</span>
                                      {hasSessionRecording(s) && (
                                        <span className="flex items-center gap-0.5 text-purple-600 dark:text-purple-400 font-bold">
                                          <Icon icon="lucide:play-circle" className="w-3 h-3" /> Recording
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          weekDays.map((date, idx) => {
                            const curToday = isToday(date);
                            const cellSessions = getSessionsForDateAndHour(date, hour);
                            return (
                              <div
                                key={idx}
                                className={`p-0.5 relative border-r border-gray-100 dark:border-[#1a4a75]/10 last:border-0 flex flex-col gap-1 ${
                                  curToday ? "bg-blue-50/10 dark:bg-white/5" : ""
                                }`}
                              >
                                {cellSessions.map((s, sIdx) => {
                                  const cancelled = isSessionCancelled(s);
                                  const proposed = isSessionProposed(s);
                                  return (
                                    <button
                                      key={s.id || sIdx}
                                      onClick={() => {
                                        if (cancelled) return;
                                        setSelectedSession(s);
                                        setVideoLink(s.recording_link || "");
                                      }}
                                      disabled={cancelled}
                                      className={`w-full text-left p-1 text-[9px] font-bold rounded border truncate transition-all flex items-center justify-between gap-1 ${
                                        cancelled
                                          ? "opacity-75 line-through bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 cursor-not-allowed select-none"
                                          : proposed
                                          ? "bg-white border-amber-400 text-amber-900 dark:bg-[#09314F] dark:text-[#E5C378] dark:border-[#BFA15F] hover:opacity-90"
                                          : "bg-white border-emerald-400 text-emerald-900 dark:bg-[#09314F] dark:text-emerald-300 dark:border-emerald-500/60 hover:opacity-90"
                                      }`}
                                    >
                                      <span className="truncate flex-1">{s.class?.title || s.title}</span>
                                      <div className="flex items-center gap-0.5 shrink-0">
                                        {cancelled && <span className="text-[8px] font-black text-rose-600 uppercase">CAN</span>}
                                        {proposed && !cancelled && <span className="text-[8px] font-black text-amber-700 dark:text-[#E5C378] uppercase">PROP</span>}
                                        {hasSessionRecording(s) && <Icon icon="lucide:play-circle" className="w-2.5 h-2.5 text-purple-600 shrink-0" />}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ====== MOBILE VIEWS ====== */}
            <div className="flex lg:hidden flex-col flex-1">
              {!selectedMobileDate ? (
                <div className="flex flex-col flex-1">
                  <div className="grid grid-cols-7 border-b border-gray-100 dark:border-[#1a4a75]/30 bg-gray-50/50 dark:bg-black/10">
                    {DAYS_OF_WEEK.map((d, i) => (
                      <div key={i} className="py-2 text-center text-[10px] font-bold text-gray-500 dark:text-blue-200">
                        {d[0]}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 grid-rows-6 flex-1 divide-x divide-y divide-gray-100 dark:divide-[#1a4a75]/10 border-l border-t-0 border-gray-100 dark:border-[#1a4a75]/10 min-h-[380px]">
                    {monthDays.map(({ date, isCurrentMonth }, idx) => {
                      const daySessions = getSessionsForDate(date);
                      const curToday = isToday(date);
                      const isFocused = isSameDay(date, currentDate);

                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            setCurrentDate(date);
                            setSelectedMobileDate(date);
                          }}
                          className={`p-1 flex flex-col justify-between items-center min-h-[65px] transition-all relative ${
                            !isCurrentMonth ? "bg-gray-50/20 dark:bg-black/5" : ""
                          } ${isFocused ? "bg-blue-50/30 dark:bg-blue-950/20" : ""}`}
                        >
                          <span
                            className={`text-xs font-bold h-6 w-6 flex items-center justify-center rounded-full mt-0.5 ${
                              curToday 
                                ? "bg-[#C5A97A] text-white font-extrabold" 
                                : isCurrentMonth
                                  ? "text-gray-700 dark:text-gray-200"
                                  : "text-gray-300 dark:text-gray-600"
                            }`}
                          >
                            {date.getDate()}
                          </span>

                          <div className="flex gap-0.5 justify-center flex-wrap max-w-full pb-1">
                            {daySessions.slice(0, 3).map((s, sIdx) => {
                              const cancelled = isSessionCancelled(s);
                              const proposed = isSessionProposed(s);
                              const dotColor = cancelled ? "bg-rose-500" : proposed ? "bg-amber-500" : "bg-emerald-500";
                              return (
                                <span
                                  key={sIdx}
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}
                                />
                              );
                            })}
                            {daySessions.length > 3 && (
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400 shrink-0" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col bg-white dark:bg-transparent min-h-[400px]">
                  {loading ? (
                    <div className="flex flex-col items-center justify-center py-16 flex-1">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#09314F] dark:border-white" />
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto max-h-[55vh] p-4 space-y-4">
                      {getSessionsForDate(selectedMobileDate).length > 0 ? (
                        getSessionsForDate(selectedMobileDate).map((s, sIdx) => {
                          const cardStyles = getSessionCardStyles(s);
                          const cancelled = isSessionCancelled(s);
                          return (
                            <div
                              key={s.id || sIdx}
                              onClick={() => {
                                if (cancelled) return;
                                setSelectedSession(s);
                                setVideoLink(s.recording_link || "");
                              }}
                              className={`flex flex-col p-4 rounded-2xl border ${cardStyles.cardBg} ${cardStyles.cardBorder} shadow-sm transition-all ${
                                cancelled ? "cursor-not-allowed opacity-80" : "active:scale-[0.98] cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                                <SubjectBadge session={s} />
                                <ClassSessionStatusBadge session={s} size="xs" showScheduled={false} />
                              </div>
                              <h4 className={`text-sm font-extrabold leading-snug ${cardStyles.titleClass}`}>
                                {s.class?.title || s.title || "Master Class"}
                              </h4>
                              {s.starts_at && (
                                <p className={`text-xs font-semibold mt-1.5 flex items-center gap-1.5 ${cardStyles.timeText}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${cancelled ? "bg-rose-500" : cardStyles.isProposed ? "bg-amber-500" : "bg-emerald-500"}`} />
                                  {formatTimeRange(s.starts_at, s.ends_at)}
                                </p>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <p className="text-sm font-bold text-gray-400 dark:text-gray-500">
                            No classes scheduled for this day
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* ====== DAY SCHEDULES POPUP GRID MODAL ====== */}
      {selectedDateModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#092238] border border-gray-100 dark:border-white/10 rounded-3xl p-6 md:p-8 w-full max-w-3xl shadow-2xl relative flex flex-col max-h-[85vh]">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-white/10 mb-6">
              <div>
                <h2 className="text-lg md:text-xl font-extrabold text-[#09314F] dark:text-white flex items-center gap-2">
                  <Icon icon="mdi:calendar" className="w-5 h-5 text-[#C5A97A]" />
                  {selectedDateModal.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                </h2>
                <p className="text-xs font-bold text-gray-400 dark:text-blue-300 mt-1">
                  {getSessionsForDate(selectedDateModal).length} {getSessionsForDate(selectedDateModal).length === 1 ? "Class Session" : "Class Sessions"} Scheduled
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedDateModal(null);
                  setJoiningSessionId(null);
                }}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-all"
              >
                <Icon icon="lucide:x" className="w-5 h-5" />
              </button>
            </div>

            {/* Grid of Cards */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 md:space-y-0 md:grid md:grid-cols-2 md:gap-4 custom-scrollbar">
              {getSessionsForDate(selectedDateModal).length > 0 ? (
                getSessionsForDate(selectedDateModal).map((s, idx) => {
                  const cardStyles = getSessionCardStyles(s);
                  const past = isPastSession(s);
                  const cancelled = isSessionCancelled(s);
                  const recUrl = s.recording_link || s.recording_url || s.recorded_url || s.video_url;

                  return (
                    <div
                      key={s.id || idx}
                      className={`p-5 rounded-2xl border flex flex-col justify-between shadow-sm transition-all space-y-4 ${cardStyles.cardBg} ${cardStyles.cardBorder} ${
                        cancelled
                          ? "cursor-not-allowed opacity-85 select-none"
                          : cardStyles.cardHover
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                          <SubjectBadge session={s} />
                          <ClassSessionStatusBadge session={s} size="xs" showScheduled={true} />
                        </div>
                        
                        <h3 className={`text-base font-extrabold leading-snug ${cardStyles.titleClass}`}>
                          {s.class?.title || s.title || "Master Class"}
                        </h3>

                        {s.starts_at && (
                          <div className={`flex items-center gap-1.5 text-xs font-semibold mt-2 ${cardStyles.timeText}`}>
                            <Icon icon="mdi:clock" className="w-3.5 h-3.5 shrink-0" />
                            <span>{formatTimeRange(s.starts_at, s.ends_at)}</span>
                          </div>
                        )}
                      </div>

                      {/* Action Button */}
                      <div className="pt-3 border-t border-black/5 dark:border-white/10">
                        {cancelled ? (
                          <div className={cardStyles.actionButtonClass}>
                            Session Cancelled
                          </div>
                        ) : past ? (
                          recUrl ? (
                            <a
                              href={recUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full py-2.5 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-2 uppercase tracking-wider transition-all"
                            >
                              <Icon icon="lucide:play-circle" className="w-4 h-4" />
                              Watch Recorded Class
                            </a>
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedDateModal(null);
                                setSelectedSession(s);
                                setVideoLink(s.recording_link || "");
                              }}
                              className="w-full py-2.5 px-4 bg-purple-700 hover:bg-purple-800 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-2 uppercase tracking-wider transition-all"
                            >
                              <Icon icon="lucide:upload" className="w-4 h-4" />
                              Upload Recording
                            </button>
                          )
                        ) : (
                          s.class_link ? (
                            joiningSessionId === s.id ? (
                              <div className="flex flex-col gap-2 w-full animate-in fade-in duration-200">
                                <button 
                                  onClick={() => {
                                    if (s.id) navigate(`/classroom/${s.id}`);
                                  }}
                                  className={`w-full py-2.5 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 ${
                                    cardStyles.isProposed ? "bg-[#BFA15F] hover:bg-[#a98e4f] text-[#09314F]" : "bg-[#09314F] hover:bg-[#1a4a75]"
                                  }`}
                                  title="Join In-App Classroom"
                                >
                                  <Icon icon="lucide:monitor" className="w-4 h-4" />
                                  <span>Join in App</span>
                                </button>
                                <button 
                                  onClick={() => {
                                    const joinUrl = s.zoom_join_url || s.class_link;
                                    if (joinUrl) {
                                      window.open(joinUrl, '_blank', 'noopener,noreferrer');
                                    }
                                    navigate('/staffs/meet/app', {
                                      state: {
                                        class_link: joinUrl,
                                        zoom_meeting_id: s.zoom_meeting_id,
                                        zoom_meeting_password: s.zoom_meeting_password,
                                        zoom_join_url: s.zoom_join_url,
                                        class_schedule_id: s.id,
                                        topic: s.class?.title || s.title,
                                        subject: s.subject_name || s.subject?.name,
                                      }
                                    });
                                  }}
                                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-2"
                                  title="Launch via Zoom Desktop App in a new tab"
                                >
                                  <Icon icon="logos:zoom" className="w-4 h-4" />
                                  <span>In Zoom App</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setJoiningSessionId(null)}
                                  className="text-[10px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 font-semibold py-0.5 text-center transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  handleJoinClass(s);
                                }}
                                className={cardStyles.actionButtonClass}
                              >
                                <Icon icon="logos:zoom" className="w-4 h-4" />
                                Start Class Now
                              </button>
                            )
                          ) : (
                            <div className="text-center py-2 text-xs font-bold text-gray-400 dark:text-gray-500 italic">
                              Class Link Pending
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="col-span-2 py-12 text-center text-gray-400 dark:text-gray-500 font-bold text-sm">
                  No classes scheduled for this date.
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => {
                  setSelectedDateModal(null);
                  setJoiningSessionId(null);
                }}
                className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ====== DETAIL MODAL (With Update Recording manager) ====== */}
      {selectedSession && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSelectedSession(null)} />
          <div className="relative bg-white dark:bg-[#092238] rounded-[32px] p-8 md:p-10 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 border border-slate-100 dark:border-white/5">
            <h2 className="text-2xl font-black text-[#0F2843] dark:text-white mb-8">Session Details</h2>
            
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-black/25 rounded-2xl p-4 border border-slate-100 dark:border-white/5">
                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider mb-1">Class Title</p>
                <p className="text-[15px] font-black text-slate-800 dark:text-white">
                  {selectedSession.class?.title || selectedSession.title || "Master Class"}
                </p>
              </div>

              <div className="flex items-center gap-4 text-slate-700 dark:text-white">
                <Icon icon="mdi:calendar" className="w-5 h-5 shrink-0 text-[#C5A97A]" />
                <span className="text-[14px] font-bold">
                  {new Date(selectedSession.session_date).toLocaleDateString("en-US", { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <div className="flex items-center gap-4 text-slate-700 dark:text-white">
                <Icon icon="mdi:clock" className="w-5 h-5 shrink-0 text-[#C5A97A]" />
                <span className="text-[14px] font-bold">
                  {formatTimeRange(selectedSession.starts_at, selectedSession.ends_at)}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-black/25 rounded-2xl p-4 border border-slate-100 dark:border-white/5">
                <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider mb-3">Join Class</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleJoinClassRoom(selectedSession)}
                    disabled={!selectedSession.id}
                    className="flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0F2843] hover:bg-[#1a4a75] disabled:bg-slate-200 dark:disabled:bg-white/5 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:cursor-not-allowed text-white font-black text-[11px] uppercase tracking-wider text-center leading-tight transition-all active:scale-95 shadow-sm"
                  >
                    <Icon icon="lucide:monitor" className="w-4 h-4 text-[#C5A97A]" />
                    Join in App
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const link = selectedSession?.zoom_join_url || selectedSession?.class_link;
                      if (!link && !selectedSession?.id) return;
                      if (link) {
                        window.open(link, '_blank', 'noopener,noreferrer');
                      }
                      setSelectedSession(null);
                      navigate('/staffs/meet/app', {
                        state: {
                          class_link: link,
                          zoom_meeting_id: selectedSession.zoom_meeting_id,
                          zoom_meeting_password: selectedSession.zoom_meeting_password,
                          zoom_join_url: selectedSession.zoom_join_url,
                          class_schedule_id: selectedSession.id,
                          topic: selectedSession.class?.title || selectedSession.title,
                          subject: selectedSession.subject_name || selectedSession.subject?.name,
                        }
                      });
                    }}
                    disabled={!selectedSession?.class_link && !selectedSession?.id}
                    className="flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-white/5 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:cursor-not-allowed text-white font-black text-[11px] uppercase tracking-wider text-center leading-tight transition-all active:scale-95 shadow-sm"
                  >
                    <Icon icon="logos:zoom" className="w-4 h-4" />
                    In Zoom App
                  </button>
                </div>
                {!selectedSession.id && (
                  <p className="mt-3 text-[11px] font-bold text-slate-400 dark:text-slate-500 italic text-center">No link assigned</p>
                )}
              </div>

              {/* Video Recording Manager */}
              <div className="border-t border-slate-100 dark:border-white/5 pt-6 mt-6">
                <label className="block text-xs font-black text-[#0F2843] dark:text-blue-300 uppercase tracking-widest mb-3">
                  Upload Recording Link
                </label>
                <div className="relative group mb-4">
                  <Icon icon="mdi:video" className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-[#0F2843] transition-colors" />
                  <input
                    type="text"
                    placeholder="https://youtube.com/watch?v=..."
                    value={videoLink}
                    onChange={(e) => setVideoLink(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-2xl text-[14px] font-bold text-[#1F2937] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F2843]/10 focus:border-[#0F2843] transition-all"
                  />
                </div>

                <button
                  onClick={handleSaveVideoLink}
                  disabled={saveLoading}
                  className="w-full bg-[#0F2843] text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#E83831] disabled:bg-slate-300 transition-all flex items-center justify-center gap-2 active:scale-98"
                >
                  {saveLoading && <Icon icon="line-md:loading-twotone-loop" className="w-4 h-4" />}
                  Save Recording Link
                </button>
              </div>
            </div>

            <button
              onClick={() => setSelectedSession(null)}
              className="mt-6 w-full py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-white font-extrabold rounded-2xl transition-all text-xs uppercase tracking-wider"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </StaffDashboardLayout>
  );
}
