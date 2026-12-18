import { useEffect, useLayoutEffect, useState, useMemo, useCallback, useRef } from "react";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";
import axios from "axios";
import { Icon } from "@iconify/react";
import { useNavigate, useLocation } from "react-router-dom";
import TutorPostClassReportModal from "../../../components/private/Tutor/TutorPostClassReportModal";
import { isAdminStaff } from "../../../utils/roleUtils";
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



export default function TutorCalendar() {
  const navigate = useNavigate();
  const API_BASE_URL = process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test" || "http://localhost:8000";
  const token = localStorage.getItem("staff_token");

  // Logged-in tutor identification for calendar scoping
  const staffInfo = useMemo(() => {
    try {
      const raw = localStorage.getItem("staff_info");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);
  const currentStaffId = staffInfo?.id ? Number(staffInfo.id) : null;

  const isAssignedToMe = useCallback((session) => {
    if (!session) return false;
    if (!currentStaffId) return true;
    if (session.staff_id && Number(session.staff_id) === currentStaffId) return true;
    if (session.tutor_id && Number(session.tutor_id) === currentStaffId) return true;
    const staffs = session.class?.staffs || session.staffs || [];
    if (Array.isArray(staffs) && staffs.some(st => Number(st.id) === currentStaffId)) return true;
    if (session.tutor?.id && Number(session.tutor.id) === currentStaffId) return true;
    return true;
  }, [currentStaffId]);

  const getSessionTutorName = useCallback((session) => {
    if (!session) return "Assigned Faculty";
    if (session.tutor_name) return session.tutor_name;
    if (session.tutor && typeof session.tutor === "object") {
      const name = `${session.tutor.firstname || ""} ${session.tutor.surname || ""}`.trim();
      if (name) return name;
    }
    const staffs = session.class?.staffs || session.staffs || [];
    if (Array.isArray(staffs)) {
      const tutor = staffs.find(st => (st.role || "").toLowerCase() === "tutor");
      if (tutor) {
        return `${tutor.firstname || ""} ${tutor.surname || ""}`.trim();
      }
    }
    return "Peer Faculty";
  }, []);

  const handleJoinClass = useCallback((s) => {
    if (!s || !isAssignedToMe(s)) return;
    if (s.id) {
      navigate(`/classroom/${s.id}`);
      return;
    }
  }, [isAssignedToMe, navigate]);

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

  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackSession, setFeedbackSession] = useState(null);
  const location = useLocation();
  const staffName = localStorage.getItem("staff_name") || "Tutor";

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
      const res = await axios.get(`${API_BASE_URL}/api/tutor/classes/schedule?all=true`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const flatList = getFlatSessions(res.data || {});
      setSessions(flatList);
    } catch (error) {
      console.error("Failed to fetch tutor calendar schedule:", error);
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, token]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  // Check for feedback query parameter or sessionStorage upon leaving class
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const feedbackSessionId =
      searchParams.get("feedback_session") ||
      location.state?.completedSessionId ||
      sessionStorage.getItem("just_completed_class_session_id");

    if (feedbackSessionId) {
      sessionStorage.removeItem("just_completed_class_session_id");

      const staffRole = localStorage.getItem("staff_role") || "";
      if (isAdminStaff(staffRole)) {
        return;
      }

      const session = sessions.find((s) => String(s.id) === String(feedbackSessionId));
      if (session) {
        setFeedbackSession({
          id: session.id,
          class_id: session.class_id || session.id,
          class_title: session.class?.title || session.title || "Masterclass",
          subject: (typeof session.subject === "object" ? session.subject?.name : session.subject) || "General Subject",
          topic: session.topic || session.title || "Lesson Session",
          date: session.session_date ? new Date(session.session_date).toLocaleDateString() : new Date().toLocaleDateString(),
          time: `${session.starts_at || 'TBD'} - ${session.ends_at || 'TBD'}`,
          tutor_name: staffName,
          present_count: session.attendances?.length ?? 0,
          total_students: 20,
        });
      } else {
        setFeedbackSession({
          id: feedbackSessionId,
          class_id: feedbackSessionId,
          class_title: "Master Class",
          subject: "Live Masterclass",
          topic: "Class Lesson",
          date: new Date().toLocaleDateString(),
          time: "Just Concluded",
          tutor_name: staffName,
          present_count: 0,
          total_students: 20,
        });
      }

      setFeedbackModalOpen(true);

      if (location.search || location.state?.promptPostClassReport) {
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [location.search, location.state, sessions, navigate, location.pathname, staffName]);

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

  // Generate Month Grid Days (42 cells, Monday-first)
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
    const dayIndex = (start.getDay() + 6) % 7; // Monday = 0, ..., Sunday = 6
    start.setDate(start.getDate() - dayIndex);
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

                          <div className="flex flex-col gap-1 overflow-y-auto max-h-[80px] pr-0.5 animate-fade-in">
                            {daySessions.slice(0, 3).map((s, sIdx) => {
                              const isMine = isAssignedToMe(s);
                              const cancelled = isSessionCancelled(s);
                              const proposed = isSessionProposed(s);
                              const hasRec = hasSessionRecording(s);

                              return (
                                <button
                                  key={s.id || sIdx}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!cancelled) setSelectedSession(s);
                                  }}
                                  disabled={cancelled}
                                  className={`w-full text-left px-2 py-1 text-[10px] font-bold rounded border transition-opacity flex items-center justify-between gap-1 ${
                                    cancelled
                                      ? "bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 line-through opacity-75 cursor-not-allowed select-none"
                                      : proposed
                                      ? "bg-white text-amber-900 border-amber-400 dark:bg-[#09314F] dark:text-[#E5C378] dark:border-[#BFA15F] hover:opacity-85"
                                      : "bg-white text-emerald-900 border-emerald-500/80 dark:bg-[#09314F] dark:text-emerald-300 dark:border-emerald-500/60 hover:opacity-85"
                                  }`}
                                >
                                  <div className="flex items-center gap-1 min-w-0 flex-1">
                                    {isMine && !cancelled && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 inline-block shadow-xs" title="Assigned to you" />
                                    )}
                                    <span className="truncate">{s.class?.title || s.title}</span>
                                  </div>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {cancelled && (
                                      <span className="text-[8px] font-black uppercase text-rose-600 dark:text-rose-400 no-underline">
                                        CAN
                                      </span>
                                    )}
                                    {proposed && (
                                      <span className="text-[8px] font-black uppercase text-amber-700 dark:text-[#E5C378]">
                                        PROP
                                      </span>
                                    )}
                                    {hasRec && (
                                      <Icon icon="lucide:play-circle" className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400 shrink-0" title="Recording uploaded" />
                                    )}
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
                              const isMine = isAssignedToMe(s);
                              const cancelled = isSessionCancelled(s);
                              const proposed = isSessionProposed(s);
                              return (
                                <button
                                   key={s.id || sIdx}
                                   onClick={() => !cancelled && setSelectedSession(s)}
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
                                     <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                                       {isMine && !cancelled && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 inline-block" title="Assigned to you" />}
                                       <span className={cancelled ? "line-through" : ""}>{s.class?.title || s.title}</span>
                                     </div>
                                     <div className="flex items-center gap-1 shrink-0">
                                       <ClassSessionStatusBadge session={s} size="xs" showScheduled={false} />
                                       {isMine ? (
                                         <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                                           Yours
                                         </span>
                                       ) : (
                                         <span className="text-[9px] font-medium opacity-70 truncate max-w-[100px] shrink-0">
                                           {getSessionTutorName(s)}
                                         </span>
                                       )}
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
                                  const isMine = isAssignedToMe(s);
                                  const cancelled = isSessionCancelled(s);
                                  const proposed = isSessionProposed(s);
                                  return (
                                    <button
                                      key={s.id || sIdx}
                                      onClick={() => !cancelled && setSelectedSession(s)}
                                      disabled={cancelled}
                                      className={`w-full text-left p-1 text-[9px] font-bold rounded border truncate transition-all flex items-center justify-between gap-1 ${
                                        cancelled
                                          ? "opacity-75 line-through bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60 cursor-not-allowed select-none"
                                          : proposed
                                          ? "bg-white border-amber-400 text-amber-900 dark:bg-[#09314F] dark:text-[#E5C378] dark:border-[#BFA15F] hover:opacity-90"
                                          : "bg-white border-emerald-400 text-emerald-900 dark:bg-[#09314F] dark:text-emerald-300 dark:border-emerald-500/60 hover:opacity-90"
                                      }`}
                                    >
                                      <div className="flex items-center gap-1 truncate flex-1">
                                        {isMine && !cancelled && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 inline-block" title="Assigned to you" />}
                                        <span className="truncate">{s.class?.title || s.title}</span>
                                      </div>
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
                          const isMine = isAssignedToMe(s);
                          const cancelled = isSessionCancelled(s);
                          return (
                            <div
                              key={s.id || sIdx}
                              onClick={() => !cancelled && setSelectedSession(s)}
                              className={`flex flex-col p-4 rounded-2xl border shadow-sm transition-all ${cardStyles.cardBg} ${cardStyles.cardBorder} ${
                                cancelled
                                  ? "opacity-80 cursor-not-allowed select-none"
                                  : "active:scale-[0.98] cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                                <SubjectBadge session={s} />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <ClassSessionStatusBadge session={s} size="xs" showScheduled={false} />
                                  {isMine ? (
                                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                                      Your Class
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 opacity-75 shrink-0">
                                      {getSessionTutorName(s)}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <h4 className={`text-sm font-extrabold leading-snug truncate ${cardStyles.titleClass}`}>
                                {s.class?.title || s.title || "Master Class"}
                              </h4>
                              {s.starts_at && (
                                <div className={`text-xs font-semibold mt-1.5 flex items-center justify-between ${cardStyles.timeText}`}>
                                  <p className="flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full ${cancelled ? "bg-rose-500" : cardStyles.isProposed ? "bg-amber-500" : "bg-emerald-500"}`} />
                                    {formatTimeRange(s.starts_at, s.ends_at)}
                                  </p>
                                  {hasSessionRecording(s) && (
                                    <span className="flex items-center gap-1 text-[10px] font-bold text-purple-650 dark:text-purple-400">
                                      <Icon icon="lucide:play-circle" className="w-3.5 h-3.5" /> Recording
                                    </span>
                                  )}
                                </div>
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
                onClick={() => setSelectedDateModal(null)}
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
                  const isMine = isAssignedToMe(s);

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
                          <div className="flex items-center gap-1.5">
                            {isMine ? (
                              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                                Your Class
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 opacity-80" title="Assigned Faculty">
                                Faculty: {getSessionTutorName(s)}
                              </span>
                            )}
                            <ClassSessionStatusBadge session={s} size="xs" showScheduled={true} />
                          </div>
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
                            <div className="text-center py-2 text-xs font-bold text-gray-400 dark:text-gray-500 italic">
                              Class Ended (No Video Uploaded)
                            </div>
                          )
                        ) : !isMine ? (
                          <div className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-black/5 dark:bg-white/5 rounded-xl text-center text-xs font-bold text-gray-500 dark:text-gray-400">
                            <Icon icon="solar:user-bold" className="w-4 h-4 opacity-60 text-[#C5A97A]" />
                            <span>Assigned to {getSessionTutorName(s)}</span>
                          </div>
                        ) : (
                          (s.class_link || s.id) ? (
                            <div className="grid grid-cols-2 gap-2 w-full">
                              <button
                                onClick={() => {
                                  setSelectedDateModal(null);
                                  handleJoinClass(s);
                                }}
                                className={`py-2.5 px-3 active:scale-95 text-white font-black text-[11px] rounded-xl shadow-sm flex items-center justify-center gap-1.5 uppercase tracking-wider transition-all ${
                                  cardStyles.isProposed ? "bg-[#BFA15F] hover:bg-[#a98e4f] text-[#09314F]" : "bg-[#09314F] hover:bg-[#1a4a75]"
                                }`}
                                title="Join In-App Classroom"
                              >
                                <Icon icon="lucide:monitor" className="w-3.5 h-3.5" />
                                <span>Join in App</span>
                              </button>
                              <button
                                onClick={() => {
                                  const joinUrl = s.zoom_join_url || s.class_link;
                                  if (joinUrl) {
                                    window.open(joinUrl, '_blank', 'noopener,noreferrer');
                                  }
                                  setSelectedDateModal(null);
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
                                className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-[11px] rounded-xl shadow-sm flex items-center justify-center gap-1.5 uppercase tracking-wider transition-all"
                                title="Launch via Zoom Desktop App in a new tab"
                              >
                                <Icon icon="logos:zoom" className="w-3.5 h-3.5" />
                                <span>In Zoom App</span>
                              </button>
                            </div>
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
                onClick={() => setSelectedDateModal(null)}
                className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20 text-gray-700 dark:text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ====== DETAIL MODAL (Tutor View - Join links only) ====== */}
      {selectedSession && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setSelectedSession(null)} />
          <div className="relative bg-white dark:bg-[#092238] rounded-[32px] p-8 md:p-10 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200 border border-slate-100 dark:border-white/5">
            <h2 className="text-2xl font-black text-[#0F2843] dark:text-white mb-8">Session Details</h2>
            
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-black/25 rounded-2xl p-4 border border-slate-100 dark:border-white/5">
                <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <p className="text-xs text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">Class Title</p>
                  <div className="flex items-center gap-1.5">
                    <ClassSessionStatusBadge session={selectedSession} size="xs" showScheduled={true} />
                    {isAssignedToMe(selectedSession) ? (
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                        Your Class
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 opacity-80">
                        Faculty: {getSessionTutorName(selectedSession)}
                      </span>
                    )}
                  </div>
                </div>
                <p className={`text-[15px] font-black text-slate-800 dark:text-white ${isSessionCancelled(selectedSession) ? "line-through text-rose-700 dark:text-rose-400" : ""}`}>
                  {selectedSession.class?.title || selectedSession.title || "Master Class"}
                </p>
              </div>

              {/* Status Alert Banners */}
              {isSessionCancelled(selectedSession) && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                  <Icon icon="lucide:alert-triangle" className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>This class session was cancelled by administration. Live attendance is disabled.</span>
                </div>
              )}
              {isSessionProposed(selectedSession) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl flex items-center gap-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <Icon icon="lucide:clock" className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>This class session has been rescheduled. Please review the updated schedule.</span>
                </div>
              )}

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

              {/* Class Join Link */}
              <div className="flex items-center gap-4 text-slate-700 dark:text-white pb-2 border-b border-slate-100 dark:border-white/5">
                <Icon icon="mdi:link" className="w-5 h-5 shrink-0 text-[#C5A97A]" />
                {isSessionCancelled(selectedSession) ? (
                  <span className="text-[13px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                    <Icon icon="lucide:ban" className="w-4 h-4 text-rose-500" />
                    Session Cancelled · Link Inactive
                  </span>
                ) : selectedSession.class_link || selectedSession.id ? (
                  <span className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <Icon icon="solar:shield-check-bold" className="w-4 h-4 text-emerald-500" />
                    In-App Secure Classroom · Protected
                  </span>
                ) : (
                  <span className="text-[14px] font-bold text-slate-300 dark:text-slate-600 italic">No link assigned</span>
                )}
              </div>

              {/* Class Video Recording Link */}
              <div className="flex items-center justify-between text-slate-700 dark:text-white">
                <div className="flex items-center gap-4">
                  <Icon icon="mdi:video" className="w-5 h-5 shrink-0 text-[#C5A97A]" />
                  {selectedSession.recording_link ? (
                    <a
                      href={selectedSession.recording_link}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[14px] font-bold text-blue-500 hover:text-blue-600 underline truncate max-w-[200px]"
                    >
                      Recorded Session link
                    </a>
                  ) : (
                    <span className="text-[14px] font-bold text-slate-300 dark:text-slate-600 italic">No recording uploaded</span>
                  )}
                </div>
                {hasSessionRecording(selectedSession) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 flex items-center gap-1">
                    <Icon icon="lucide:check-circle-2" className="w-3 h-3 text-purple-600" />
                    Uploaded
                  </span>
                )}
              </div>

              {/* Action Button: Cancelled, Recorded Class if past, else Join Class */}
              <div className="pt-4 border-t border-slate-100 dark:border-white/5">
                {isSessionCancelled(selectedSession) ? (
                  <div className="py-3 px-4 bg-rose-100/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl text-center text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-2">
                    <Icon icon="lucide:ban" className="w-4 h-4 text-rose-500" />
                    <span>Class Cancelled · Attendance & Joining Closed</span>
                  </div>
                ) : isPastSession(selectedSession) ? (
                  (selectedSession.recording_link || selectedSession.recording_url) ? (
                    <a
                      href={selectedSession.recording_link || selectedSession.recording_url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest text-center flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all active:scale-98"
                    >
                      <Icon icon="lucide:play-circle" className="w-4 h-4" />
                      Watch Recorded Class
                    </a>
                  ) : (
                    <div className="text-center py-2 text-xs font-bold text-slate-400 dark:text-slate-500 italic">
                      Class Ended (No Recording Uploaded)
                    </div>
                  )
                ) : !isAssignedToMe(selectedSession) ? (
                  <div className="flex items-center justify-center gap-2 py-3 px-4 bg-slate-100 dark:bg-black/25 rounded-2xl text-center text-xs font-bold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/5">
                    <Icon icon="solar:user-bold" className="w-4 h-4 opacity-60 text-[#C5A97A]" />
                    <span>Assigned Faculty: <strong className="text-slate-700 dark:text-slate-200">{getSessionTutorName(selectedSession)}</strong></span>
                  </div>
                ) : (
                  (selectedSession.class_link || selectedSession.id) ? (
                    <div className="space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">Choose Launch Method</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => {
                            setSelectedSession(null);
                            handleJoinClass(selectedSession);
                          }}
                          className="py-3 px-3 bg-[#0F2843] hover:bg-[#1a4a75] active:scale-95 text-white rounded-2xl font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-1.5 shadow-md transition-all"
                        >
                          <Icon icon="lucide:monitor" className="w-4 h-4 text-[#C5A97A]" />
                          <span>Join in App</span>
                        </button>
                        <button
                          onClick={() => {
                            const link = selectedSession.zoom_join_url || selectedSession.class_link;
                            const sessionId = selectedSession.id;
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
                                class_schedule_id: sessionId,
                                topic: selectedSession.class?.title || selectedSession.title,
                                subject: selectedSession.subject_name || selectedSession.subject?.name,
                              }
                            });
                          }}
                          className="py-3 px-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-2xl font-black text-xs uppercase tracking-wider text-center flex items-center justify-center gap-1.5 shadow-md transition-all"
                        >
                          <Icon icon="logos:zoom" className="w-4 h-4" />
                          <span>In Zoom App</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-2 text-xs font-bold text-slate-400 dark:text-slate-500 italic">
                      Class Link Pending
                    </div>
                  )
                )}
              </div>
            </div>

            <button
              onClick={() => setSelectedSession(null)}
              className="mt-6 w-full py-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-white font-extrabold rounded-2xl transition-all text-xs uppercase tracking-wider"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ====== POST-CLASS TUTOR REPORT POPUP MODAL ====== */}
      <TutorPostClassReportModal 
        isOpen={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
        sessionDetails={feedbackSession}
        onSubmitSuccess={() => {
          setFeedbackModalOpen(false);
          fetchSchedule();
        }}
      />
    </StaffDashboardLayout>
  );
}
