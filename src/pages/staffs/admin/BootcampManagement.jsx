import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import { Icon } from "@iconify/react";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";
import CreateMasterClassModal from "../../../components/private/staffs/AdminMasterclassModal.jsx";
import { isReadOnlyStaff } from "../../../utils/roleUtils.js";
import MathRenderer from "../../../components/common/MathRenderer.jsx";
import ParticipantSubjectPerformance from "./ParticipantSubjectPerformance.jsx";
import {
  TRACK_ACCENTS,
  TRACK_BADGE_STYLES,
  formatSubjectDisplayLabel,
  formatDayLabel,
  validateCbtQuestionsBeforeSave,
  getTodayLagosYMD,
  buildSingleDayWindowInputs,
  formatDurationClock,
} from "../../../utils/bootcampUtils.js";

const MATH_SYMBOLS = ["±", "×", "÷", "√", "π", "θ", "°", "²", "³", "½", "¼", "≤", "≥", "≠", "≈", "Δ"];

const createEmptyQuestion = () => ({
  id: null,
  passage_text: "",
  question_text: "",
  image_url: "",
  options: [
    { key: "A", text: "" },
    { key: "B", text: "" },
    { key: "C", text: "" },
    { key: "D", text: "" },
  ],
  correct_option: "A",
  explanation: "",
});

const toLocalDateTimeInput = (isoValue) => {
  if (!isoValue) return "";
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return "";
  const lagosParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .formatToParts(d)
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  const hour = lagosParts.hour === "24" ? "00" : lagosParts.hour;
  return `${lagosParts.year}-${lagosParts.month}-${lagosParts.day}T${hour}:${lagosParts.minute}`;
};

const toLagosOffsetIsoString = (localInput) => {
  if (!localInput) return null;
  const trimmed = String(localInput).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00+01:00`;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const formatLagosClockLabel = (isoValue) => {
  if (!isoValue) return "";
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    timeZone: "Africa/Lagos",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const buildInitialQuestions = (count = 20) =>
  Array.from({ length: count }, () => createEmptyQuestion());

export default function BootcampManagement() {
  const API_BASE_URL =
    process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test" || "http://localhost:8000";
  const token = localStorage.getItem("staff_token");
  const staffRole = (localStorage.getItem("staff_role") || "").toLowerCase().trim();
  const canViewSubjectPerformance = staffRole === "admin" || staffRole === "coo";
  const isReadOnly = isReadOnlyStaff(staffRole);

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    }),
    [token]
  );

  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // --- MIRRORED MASTER CLASS SCHEDULES STATE ---
  const [bootcampSchedules, setBootcampSchedules] = useState([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [apiLoadError, setApiLoadError] = useState("");
  const [allPlatformSubjects, setAllPlatformSubjects] = useState([]);
  const [addScheduleModalOpen, setAddScheduleModalOpen] = useState(false);
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [selectedClassScheduleId, setSelectedClassScheduleId] = useState("");

  // --- CLASS LINK JOIN ANALYTICS MODAL ---
  const [joinsModal, setJoinsModal] = useState(null);
  const [joinsLoading, setJoinsLoading] = useState(false);
  const [joinsDateFilter, setJoinsDateFilter] = useState(() => getTodayLagosYMD());

  const [availableSchedulesToMirror, setAvailableSchedulesToMirror] = useState([]);
  const [availableLoading, setAvailableLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [showClassModal, setShowClassModal] = useState(false);

  // --- CBT STATE ---
  const [cbts, setCbts] = useState([]);
  const [cbtsLoading, setCbtsLoading] = useState(true);
  const [activeSubjectFilter, setActiveSubjectFilter] = useState("all");
  const [activeSectionTab, setActiveSectionTab] = useState("cbts"); // "cbts" | "participants"

  // --- CBT EDITOR MODAL ---
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCbtId, setEditingCbtId] = useState(null);
  const [savingCbt, setSavingCbt] = useState(false);
  const [cbtForm, setCbtForm] = useState(() => {
    const todayYmd = getTodayLagosYMD();
    const win = buildSingleDayWindowInputs(todayYmd);
    return {
      title: "Day 1 - Bootcamp CBT",
      subject_id: "",
      exam_date: todayYmd,
      duration_minutes: 20,
      starts_at: win.starts_at,
      expires_at: win.expires_at,
      is_active: true,
    };
  });
  const [cbtQuestions, setCbtQuestions] = useState(() => buildInitialQuestions(20));
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [uploadingImgIdx, setUploadingImgIdx] = useState(null);

  // --- CBT RESULTS MODAL ---
  const [resultsModalCbt, setResultsModalCbt] = useState(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  // --- PARTICIPANTS & PIN RESET ---
  const [participants, setParticipants] = useState([]);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [participantSearch, setParticipantSearch] = useState("");
  const [expandedPerformanceId, setExpandedPerformanceId] = useState(null);
  const [resetPinResult, setResetPinResult] = useState(null);

  // --- FETCH MIRRORED BOOTCAMP SCHEDULES & PLATFORM SUBJECTS ---
  const fetchBootcampSchedules = useCallback(async () => {
    setSchedulesLoading(true);
    try {
      const [bcRes, allSubRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/admin/bootcamp/schedules`, { headers: authHeaders }),
        axios.get(`${API_BASE_URL}/api/subjects`, { headers: { Accept: "application/json" } }),
      ]);
      setBootcampSchedules(Array.isArray(bcRes.data?.data) ? bcRes.data.data : []);
      const subList = allSubRes.data?.subjects || allSubRes.data?.data || [];
      setAllPlatformSubjects(Array.isArray(subList) ? subList : []);
      setApiLoadError("");
    } catch (err) {
      console.error("Failed to fetch Bootcamp schedules:", err);
      const status = err.response?.status;
      setApiLoadError(
        status === 404
          ? `Bootcamp API returned 404 at ${API_BASE_URL}. Pull tutorialcenter-back-live, run php artisan migrate --force && php artisan route:clear, or point REACT_APP_API_URL to the live Bootcamp backend.`
          : err.response?.data?.message || "Failed to load Bootcamp schedules."
      );
      setBootcampSchedules([]);
    } finally {
      setSchedulesLoading(false);
    }
  }, [API_BASE_URL, authHeaders]);

  // --- FETCH AVAILABLE MASTER CLASS SCHEDULES ON DEMAND (MODAL ONLY) ---
  const fetchAvailableSchedules = useCallback(async () => {
    setAvailableLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/available-schedules`, {
        headers: authHeaders,
      });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setAvailableSchedulesToMirror(list);
      setSelectedClassScheduleId(list[0]?.class_schedule_id ? String(list[0].class_schedule_id) : "");
      return list;
    } catch (err) {
      console.error("Failed to fetch available schedules for Bootcamp:", err);
      setAvailableSchedulesToMirror([]);
      return [];
    } finally {
      setAvailableLoading(false);
    }
  }, [API_BASE_URL, authHeaders]);

  // --- FETCH CBTS ---
  const fetchCbts = useCallback(async () => {
    setCbtsLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/cbts`, {
        headers: authHeaders,
      });
      setCbts(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      console.error("Failed to fetch Bootcamp CBTs:", err);
      const status = err.response?.status;
      if (status === 404) {
        setApiLoadError(
          `Bootcamp API returned 404 at ${API_BASE_URL}. Pull tutorialcenter-back-live, run php artisan migrate --force && php artisan route:clear, or point REACT_APP_API_URL to the live Bootcamp backend.`
        );
      }
      setCbts([]);
    } finally {
      setCbtsLoading(false);
    }
  }, [API_BASE_URL, authHeaders]);

  // --- FETCH PARTICIPANTS ---
  const fetchParticipants = useCallback(
    async (search = "") => {
      setParticipantsLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/participants`, {
          headers: authHeaders,
          params: search ? { search } : {},
        });
        setParticipants(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch (err) {
        console.error("Failed to fetch Bootcamp participants:", err);
        setParticipants([]);
      } finally {
        setParticipantsLoading(false);
      }
    },
    [API_BASE_URL, authHeaders]
  );

  useEffect(() => {
    fetchBootcampSchedules();
    fetchCbts();
  }, [fetchBootcampSchedules, fetchCbts]);

  useEffect(() => {
    if (activeSectionTab === "participants") {
      fetchParticipants(participantSearch);
    }
  }, [activeSectionTab, participantSearch, fetchParticipants]);

  const bootcampClassCards = useMemo(() => {
    return bootcampSchedules.map((card, idx) => ({
      card: {
        ...card,
        class_title: card.class_title || card.label || "Master Class",
        tutor_name: card.tutor_name || "Assigned Tutor",
        schedule_text: card.schedule_text || formatDayLabel(card.day_of_week),
        join_stats: card.join_stats || {
          unique_students: 0,
          total_clicks: 0,
          rejoins: 0,
          rejoining_students: 0,
        },
      },
      accent: TRACK_ACCENTS[idx % TRACK_ACCENTS.length],
      badgeBg: TRACK_BADGE_STYLES[idx % TRACK_BADGE_STYLES.length],
    }));
  }, [bootcampSchedules]);

  const mirroredSubjects = useMemo(() => {
    const map = new Map();
    bootcampClassCards.forEach(({ card }) => {
      if (card.subject_id && !map.has(String(card.subject_id))) {
        map.set(String(card.subject_id), {
          subject_id: card.subject_id,
          label: card.label,
        });
      }
    });
    return Array.from(map.values());
  }, [bootcampClassCards]);

  const otherPlatformSubjects = useMemo(() => {
    const mirroredSubIds = new Set(mirroredSubjects.map((s) => Number(s.subject_id)));
    return allPlatformSubjects.filter((s) => !mirroredSubIds.has(Number(s.id)));
  }, [allPlatformSubjects, mirroredSubjects]);

  const openAddScheduleModal = () => {
    setSelectedClassScheduleId("");
    setAddScheduleModalOpen(true);
    fetchAvailableSchedules();
  };

  const handleMirrorSchedule = async (e) => {
    e.preventDefault();
    if (!selectedClassScheduleId) {
      showToast("error", "Please select a Master Class schedule to mirror.");
      return;
    }
    setAddingSchedule(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/admin/bootcamp/schedules`,
        { class_schedule_id: Number(selectedClassScheduleId) },
        { headers: authHeaders }
      );
      showToast("success", "Class schedule added to Bootcamp!");
      setAddScheduleModalOpen(false);
      fetchBootcampSchedules();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to add schedule to Bootcamp.");
    } finally {
      setAddingSchedule(false);
    }
  };

  const handleRemoveBootcampSchedule = async (card) => {
    if (
      !window.confirm(
        `Remove "${card.label} (${formatDayLabel(card.day_of_week)})" from Bootcamp? The Master Class schedule and past CBT scores will not be deleted.`
      )
    ) {
      return;
    }
    try {
      await axios.delete(`${API_BASE_URL}/api/admin/bootcamp/schedules/${card.id}`, {
        headers: authHeaders,
      });
      showToast("success", `"${card.label}" removed from Bootcamp.`);
      fetchBootcampSchedules();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to remove Bootcamp schedule.");
    }
  };

  const copyText = (text, key, label = "Link copied!") => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    showToast("success", label);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const getPublicCbtUrl = (accessToken) => {
    const origin = process.env.REACT_APP_FRONTEND_URL || window.location.origin;
    return `${origin}/bootcamp/cbt/${accessToken}`;
  };

  const getTrackedClassUrl = (joinToken) => {
    const origin = process.env.REACT_APP_FRONTEND_URL || window.location.origin;
    return `${origin}/bootcamp/class/${joinToken}`;
  };

  const handleOpenClassJoins = async (card, dateOverride = null) => {
    const targetDate = dateOverride || joinsDateFilter || getTodayLagosYMD();
    setJoinsDateFilter(targetDate);
    setJoinsLoading(true);
    setJoinsModal({
      schedule: card,
      summary: card.join_stats || {
        date: targetDate,
        unique_students: 0,
        total_clicks: 0,
        rejoins: 0,
        rejoining_students: 0,
      },
      joins: [],
    });
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/schedules/${card.id}/joins`, {
        headers: authHeaders,
        params: { date: targetDate },
      });
      setJoinsModal({
        schedule: card,
        summary: res.data?.data?.summary || {
          date: targetDate,
          unique_students: 0,
          total_clicks: 0,
          rejoins: 0,
          rejoining_students: 0,
        },
        joins: Array.isArray(res.data?.data?.joins) ? res.data.data.joins : [],
      });
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to load class join stats.");
    } finally {
      setJoinsLoading(false);
    }
  };

  const handleRegenerateClassToken = async (card) => {
    if (
      !window.confirm(
        `Refresh the tracked class link for "${card.label}"? Previous class links will stop working, while join counts stay safe.`
      )
    ) {
      return;
    }
    try {
      await axios.post(
        `${API_BASE_URL}/api/admin/bootcamp/schedules/${card.id}/regenerate-token`,
        {},
        { headers: authHeaders }
      );
      showToast("success", `New tracked class link generated for ${card.label}.`);
      fetchBootcampSchedules();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Could not refresh class link.");
    }
  };

  // --- CBT EDITOR HANDLERS ---
  const openCreateCbt = (defaultSubjectId = null) => {
    const fallbackSub =
      mirroredSubjects.find((s) => Number(s.subject_id) === Number(defaultSubjectId)) ||
      mirroredSubjects[0] ||
      allPlatformSubjects[0];
    const resolvedSubjectId = defaultSubjectId || fallbackSub?.subject_id || fallbackSub?.id || "";
    const resolvedLabel =
      fallbackSub?.label || (fallbackSub ? formatSubjectDisplayLabel(fallbackSub) : "Bootcamp CBT");
    const nextNum =
      cbts.filter((c) => Number(c.subject_id) === Number(resolvedSubjectId)).length + 1;
    const todayYmd = getTodayLagosYMD();
    const win = buildSingleDayWindowInputs(todayYmd);
    setEditingCbtId(null);
    setCbtForm({
      title: `CBT ${nextNum} - ${resolvedLabel}`,
      subject_id: resolvedSubjectId ? String(resolvedSubjectId) : "",
      exam_date: todayYmd,
      duration_minutes: 20,
      starts_at: win.starts_at,
      expires_at: win.expires_at,
      is_active: true,
    });
    setCbtQuestions(buildInitialQuestions(20));
    setActiveQuestionIdx(0);
    setEditorOpen(true);
  };

  const handleExamDateChange = (nextDateYmd) => {
    setCbtForm((prev) => {
      const startTimePart = prev.starts_at?.includes("T")
        ? prev.starts_at.split("T")[1]
        : "00:00";
      const endTimePart = prev.expires_at?.includes("T")
        ? prev.expires_at.split("T")[1]
        : "23:59";
      return {
        ...prev,
        exam_date: nextDateYmd,
        starts_at: nextDateYmd ? `${nextDateYmd}T${startTimePart}` : "",
        expires_at: nextDateYmd ? `${nextDateYmd}T${endTimePart}` : "",
      };
    });
  };

  const openEditCbt = async (cbt) => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/cbts/${cbt.id}`, {
        headers: authHeaders,
      });
      const detail = res.data?.data;
      const loadedCbt = detail?.cbt || cbt;
      const loadedQuestions = (detail?.questions || []).map((q) => ({
        id: q.id || null,
        passage_text: q.passage_text || "",
        question_text: q.question_text || "",
        image_url: q.image_url || "",
        options:
          Array.isArray(q.options) && q.options.length > 0
            ? q.options
            : createEmptyQuestion().options,
        correct_option: q.correct_option || "A",
        explanation: q.explanation || "",
      }));

      while (loadedQuestions.length < 20) {
        loadedQuestions.push(createEmptyQuestion());
      }

      setEditingCbtId(cbt.id);
      setCbtForm({
        title: loadedCbt.title || "",
        subject_id: loadedCbt.subject_id ? String(loadedCbt.subject_id) : "",
        exam_date: loadedCbt.exam_date || loadedCbt.cbt_date || getTodayLagosYMD(),
        duration_minutes: loadedCbt.duration_minutes || 20,
        starts_at: toLocalDateTimeInput(loadedCbt.starts_at),
        expires_at: toLocalDateTimeInput(loadedCbt.expires_at),
        is_active: Boolean(loadedCbt.is_active),
      });
      setCbtQuestions(loadedQuestions);
      setActiveQuestionIdx(0);
      setEditorOpen(true);
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to load CBT details.");
    }
  };

  const updateQuestion = (idx, patch) => {
    setCbtQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const updateQuestionOption = (qIdx, optIdx, text) => {
    setCbtQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = q.options.map((opt, j) =>
          j === optIdx ? { ...opt, text } : opt
        );
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleUploadQuestionImage = async (qIdx, file) => {
    if (!file) return;
    setUploadingImgIdx(qIdx);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await axios.post(`${API_BASE_URL}/api/admin/bootcamp/upload-image`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });
      if (res.data?.url) {
        updateQuestion(qIdx, { image_url: res.data.url });
        showToast("success", "Image attached to question.");
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to upload image.");
    } finally {
      setUploadingImgIdx(null);
    }
  };

  const handleSaveCbt = async (e) => {
    e.preventDefault();
    if (!cbtForm.title.trim()) {
      showToast("error", "Please enter a CBT title.");
      return;
    }
    if (!cbtForm.subject_id) {
      showToast("error", "Please select a Bootcamp subject.");
      return;
    }
    if (!cbtForm.exam_date) {
      showToast("error", "Please pick the exam date.");
      return;
    }
    if (cbtForm.starts_at && cbtForm.expires_at && cbtForm.expires_at < cbtForm.starts_at) {
      showToast("error", "Closes At time must be after Opens At time.");
      return;
    }

    const qValidation = validateCbtQuestionsBeforeSave(cbtQuestions);
    if (!qValidation.valid) {
      showToast("error", qValidation.error);
      return;
    }

    setSavingCbt(true);
    try {
      const payload = {
        title: cbtForm.title.trim(),
        subject_id: Number(cbtForm.subject_id),
        exam_date: cbtForm.exam_date,
        duration_minutes: Number(cbtForm.duration_minutes) || 20,
        starts_at: toLagosOffsetIsoString(cbtForm.starts_at),
        expires_at: toLagosOffsetIsoString(cbtForm.expires_at),
        is_active: Boolean(cbtForm.is_active),
        questions: qValidation.questions,
      };

      if (editingCbtId) {
        await axios.put(`${API_BASE_URL}/api/admin/bootcamp/cbts/${editingCbtId}`, payload, {
          headers: authHeaders,
        });
        showToast("success", "Bootcamp CBT updated!");
      } else {
        await axios.post(`${API_BASE_URL}/api/admin/bootcamp/cbts`, payload, {
          headers: authHeaders,
        });
        showToast("success", "Bootcamp CBT created! Copy the unlisted link to share.");
      }

      setEditorOpen(false);
      fetchCbts();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to save CBT.");
    } finally {
      setSavingCbt(false);
    }
  };

  const handleToggleActive = async (cbt) => {
    try {
      await axios.patch(
        `${API_BASE_URL}/api/admin/bootcamp/cbts/${cbt.id}/toggle-active`,
        {},
        { headers: authHeaders }
      );
      showToast("success", cbt.is_active ? "CBT link paused." : "CBT link activated.");
      fetchCbts();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Could not update status.");
    }
  };

  const handleRegenerateToken = async (cbt) => {
    if (!window.confirm("Generate a brand-new unlisted CBT link? The old link will stop working.")) {
      return;
    }
    try {
      await axios.post(
        `${API_BASE_URL}/api/admin/bootcamp/cbts/${cbt.id}/regenerate-token`,
        {},
        { headers: authHeaders }
      );
      showToast("success", "New unlisted CBT link generated.");
      fetchCbts();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Could not regenerate link.");
    }
  };

  const handleDeleteCbt = async (cbt) => {
    if (!window.confirm(`Delete "${cbt.title}" and all its attempts?`)) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/admin/bootcamp/cbts/${cbt.id}`, {
        headers: authHeaders,
      });
      showToast("success", "Bootcamp CBT deleted.");
      fetchCbts();
    } catch (err) {
      showToast("error", err.response?.data?.message || "Could not delete CBT.");
    }
  };

  const handleOpenResults = async (cbt) => {
    setResultsLoading(true);
    setResultsModalCbt({ cbt, attempts: [] });
    try {
      const res = await axios.get(`${API_BASE_URL}/api/admin/bootcamp/cbts/${cbt.id}`, {
        headers: authHeaders,
      });
      setResultsModalCbt({
        cbt: res.data?.data?.cbt || cbt,
        attempts: res.data?.data?.attempts || [],
      });
    } catch (err) {
      showToast("error", "Failed to load CBT results.");
      setResultsModalCbt(null);
    } finally {
      setResultsLoading(false);
    }
  };

  const handleResetParticipantPin = async (participant) => {
    if (!window.confirm(`Generate a new 4-digit secret PIN for ${participant.full_name} (${participant.phone_raw})?`)) {
      return;
    }
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/bootcamp/participants/${participant.id}/reset-pin`,
        {},
        { headers: authHeaders }
      );
      setResetPinResult(res.data?.data);
      showToast("success", `New PIN generated for ${participant.full_name}.`);
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to reset PIN.");
    }
  };

  const filteredCbts = useMemo(() => {
    if (activeSubjectFilter === "all") return cbts;
    return cbts.filter((c) => String(c.subject_id) === String(activeSubjectFilter));
  }, [cbts, activeSubjectFilter]);

  const filterSubjects = useMemo(() => {
    const map = new Map();
    mirroredSubjects.forEach((b, idx) => {
      map.set(String(b.subject_id), {
        subject_id: b.subject_id,
        label: b.label,
        badgeBg: TRACK_BADGE_STYLES[idx % TRACK_BADGE_STYLES.length],
      });
    });
    cbts.forEach((c) => {
      if (c.subject_id && !map.has(String(c.subject_id))) {
        map.set(String(c.subject_id), {
          subject_id: c.subject_id,
          label: c.subject_label || "Subject",
          badgeBg: TRACK_BADGE_STYLES[map.size % TRACK_BADGE_STYLES.length],
        });
      }
    });
    return Array.from(map.values());
  }, [mirroredSubjects, cbts]);

  const activeQuestion = cbtQuestions[activeQuestionIdx] || cbtQuestions[0];
  const populatedCount = useMemo(
    () => cbtQuestions.filter((q) => q.question_text.trim() !== "").length,
    [cbtQuestions]
  );

  return (
    <StaffDashboardLayout pagetitle="Bootcamp">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-[250] px-5 py-3.5 rounded-2xl shadow-2xl text-white flex items-center gap-2.5 text-sm font-bold ${
            toast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          <Icon
            icon={toast.type === "success" ? "lucide:check-circle" : "lucide:alert-circle"}
            className="w-5 h-5 shrink-0"
          />
          <span>{toast.message}</span>
        </div>
      )}

      <div className="max-w-[1550px] mx-auto p-4 sm:p-6 lg:p-8 space-y-7 text-gray-900 dark:text-gray-100">
        {/* ── HEADER (Light-first Tutorial Center Portal style + Dark mode) ── */}
        <div className="bg-white dark:bg-[#09314F] rounded-[28px] p-6 sm:p-7 shadow-sm border border-gray-200/80 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-[#09314F]/8 dark:bg-[#BB9E7F]/20 text-[#09314F] dark:text-[#BB9E7F] border border-[#09314F]/15 dark:border-[#BB9E7F]/30 rounded-full text-[10px] font-black uppercase tracking-widest">
                Bootcamp Operations
              </span>
              <span className="text-xs text-gray-500 dark:text-white/75 font-semibold">
                Live Group Classes & Unlisted 1-Day CBTs
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#09314F] dark:text-white">
              Bootcamp Command Center
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-300 mt-1 max-w-2xl">
              Manage Bootcamp subjects, share paid group class join links, publish 1-day 20+ question CBTs, and manage participant access PINs.
            </p>
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddScheduleModal}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border border-gray-200 dark:border-white/20 text-[#09314F] dark:text-white rounded-2xl text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all"
              >
                <Icon icon="lucide:calendar-check" className="w-4 h-4 text-[#09314F] dark:text-[#BB9E7F]" />
                Add Schedule
              </button>
              <button
                type="button"
                onClick={() => setShowClassModal(true)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border border-gray-200 dark:border-white/20 text-[#09314F] dark:text-white rounded-2xl text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 transition-all"
              >
                <Icon icon="lucide:calendar-plus" className="w-4 h-4 text-[#09314F] dark:text-[#BB9E7F]" />
                Schedule New Class
              </button>
              <button
                type="button"
                onClick={() => openCreateCbt()}
                className="px-5 py-2.5 bg-[#09314F] hover:bg-[#124b78] text-white dark:bg-[#BB9E7F] dark:hover:bg-white dark:text-[#09314F] rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md transition-all"
              >
                <Icon icon="lucide:file-plus-2" className="w-4 h-4" />
                Create Bootcamp CBT
              </button>
            </div>
          )}
        </div>

        {/* ── COHESIVE OVERVIEW KPI STRIP ───────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#09314F] rounded-2xl p-4 border border-gray-200/80 dark:border-white/10 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#09314F]/8 dark:bg-white/10 text-[#09314F] dark:text-[#BB9E7F] flex items-center justify-center shrink-0">
              <Icon icon="lucide:video" className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                Mirrored Classes
              </span>
              <span className="text-xl font-black text-[#09314F] dark:text-white">
                {bootcampClassCards.length}
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#09314F] rounded-2xl p-4 border border-gray-200/80 dark:border-white/10 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Icon icon="lucide:user-plus" className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                Joined Today
              </span>
              <span className="text-xl font-black text-[#09314F] dark:text-white">
                {bootcampClassCards.reduce((sum, item) => sum + (item.card.join_stats?.unique_students ?? 0), 0)}
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#09314F] rounded-2xl p-4 border border-gray-200/80 dark:border-white/10 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Icon icon="lucide:clipboard-check" className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                Live CBTs
              </span>
              <span className="text-xl font-black text-[#09314F] dark:text-white">
                {cbts.filter((c) => c.is_open).length}{" "}
                <span className="text-xs font-bold text-gray-400">/ {cbts.length}</span>
              </span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#09314F] rounded-2xl p-4 border border-gray-200/80 dark:border-white/10 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Icon icon="lucide:award" className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                CBT Submissions
              </span>
              <span className="text-xl font-black text-[#09314F] dark:text-white">
                {cbts.reduce((sum, c) => sum + (Number(c.submitted_attempts_count) || 0), 0)}
              </span>
            </div>
          </div>
        </div>

        {apiLoadError && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl p-4 flex items-start justify-between gap-3 text-xs font-bold text-rose-800 dark:text-rose-200">
            <div className="flex items-start gap-2.5">
              <Icon icon="lucide:alert-triangle" className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{apiLoadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiLoadError("")}
              className="text-rose-500 hover:text-rose-700 font-black"
              aria-label="Dismiss error banner"
            >
              ×
            </button>
          </div>
        )}

        {/* ── TOP SECTION: MIRRORED MASTER CLASS SCHEDULES ──────────────────── */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-[#09314F] dark:text-white flex items-center gap-2">
                <Icon icon="lucide:video" className="w-5 h-5 text-[#E83831]" />
                Bootcamp Live Class Schedules ({bootcampClassCards.length})
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Mirrors live schedules from Master Classes directly. Copy Class Link shares a tracked gateway counting unique joiners vs rejoins.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={openAddScheduleModal}
                  className="px-3.5 py-2 bg-[#09314F] dark:bg-[#195382] hover:bg-[#124b78] dark:hover:bg-[#21669e] text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Icon icon="lucide:plus" className="w-3.5 h-3.5" />
                  Mirror Schedule
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchBootcampSchedules()}
                className="px-3.5 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-1.5"
              >
                <Icon icon="lucide:refresh-cw" className={`w-3.5 h-3.5 ${schedulesLoading ? "animate-spin" : ""}`} />
                Refresh Classes
              </button>
            </div>
          </div>

          {schedulesLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-56 bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 animate-pulse"
                />
              ))}
            </div>
          ) : bootcampClassCards.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-10 text-center">
              <Icon icon="lucide:calendar-clock" className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-2.5" />
              <h3 className="text-sm font-black text-gray-800 dark:text-white">
                No Master Class Schedules Mirrored Yet
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
                Pick any already-scheduled group Master Class to mirror its tutor, schedule, and live join link directly into Bootcamp.
              </p>
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={openAddScheduleModal}
                  className="mt-4 px-5 py-2.5 bg-[#09314F] dark:bg-[#195382] text-white rounded-xl text-xs font-black uppercase tracking-wider"
                >
                  Mirror First Schedule
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {bootcampClassCards.map(({ card, accent }) => (
                <div
                  key={card.id}
                  className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className={`bg-gradient-to-r ${accent} p-4 text-white flex items-start justify-between gap-2`}>
                      <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/80 block">
                          {formatDayLabel(card.day_of_week)}
                        </span>
                        <h3 className="text-base font-black leading-tight mt-0.5 truncate" title={card.label}>
                          {card.label}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-1 rounded-lg bg-white/15 text-[10px] font-black uppercase">
                          {card.exam_tag}
                        </span>
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBootcampSchedule(card)}
                            className="p-1.5 rounded-lg bg-black/20 hover:bg-rose-600 text-white/85 hover:text-white transition-colors"
                            title={`Remove ${card.label} from Bootcamp`}
                            aria-label={`Remove ${card.label}`}
                          >
                            <Icon icon="lucide:trash-2" className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                          Class Title
                        </p>
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {card.class_title}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-gray-800/70 px-3 py-2 rounded-xl border border-gray-100 dark:border-gray-700">
                        <Icon icon="lucide:user-check" className="w-4 h-4 text-[#09314F] dark:text-[#BB9E7F] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] text-gray-400 block leading-none">Tutor</span>
                          <span className="font-extrabold truncate block">{card.tutor_name}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <Icon icon="lucide:clock" className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="font-semibold truncate">{card.schedule_text}</span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2.5">
                    {/* Tracked Class Attendance Summary Pill Row */}
                    <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-gray-800/70 px-3 py-2 rounded-xl border border-gray-100 dark:border-gray-700 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-black text-[#09314F] dark:text-white">
                          {card.join_stats?.unique_students ?? 0} Joined
                        </span>
                        <span className="text-gray-300 dark:text-gray-600">•</span>
                        <span className="font-bold text-amber-700 dark:text-amber-300">
                          {card.join_stats?.rejoins ?? 0} Rejoins
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenClassJoins(card)}
                        className="text-[10px] font-black uppercase tracking-wider text-[#09314F] dark:text-[#BB9E7F] hover:underline shrink-0"
                      >
                        View Log
                      </button>
                    </div>

                    {card.join_link ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              card.join_token ? getTrackedClassUrl(card.join_token) : card.join_link,
                              `class-${card.id}`,
                              `${card.label} tracked class link copied!`
                            )
                          }
                          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                            copiedId === `class-${card.id}`
                              ? "bg-emerald-600 text-white"
                              : "bg-[#09314F] hover:bg-[#124b78] dark:bg-[#195382] dark:hover:bg-[#21669e] text-white"
                          }`}
                        >
                          <Icon
                            icon={copiedId === `class-${card.id}` ? "lucide:check" : "lucide:copy"}
                            className="w-4 h-4"
                          />
                          {copiedId === `class-${card.id}` ? "Copied!" : "Copy Class Link"}
                        </button>
                        {!isReadOnly && card.join_token && (
                          <button
                            type="button"
                            onClick={() => handleRegenerateClassToken(card)}
                            className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                            title="Refresh tracked class link"
                          >
                            <Icon icon="lucide:refresh-cw" className="w-4 h-4" />
                          </button>
                        )}
                        <a
                          href={card.join_link}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                          title="Open raw Zoom/Meet room"
                        >
                          <Icon icon="lucide:external-link" className="w-4 h-4" />
                        </a>
                      </div>
                    ) : (
                      <div className="text-center py-2 text-[11px] font-bold text-gray-400 bg-gray-50 dark:bg-gray-800/40 rounded-xl">
                        No Zoom/Meet link set yet
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── SECTION TABS: CBTs vs PARTICIPANTS ─────────────────────────────── */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSectionTab("cbts")}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeSectionTab === "cbts"
                    ? "bg-[#09314F] dark:bg-[#195382] text-white shadow-md"
                    : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
                }`}
              >
                <Icon icon="lucide:clipboard-list" className="w-4 h-4" />
                Bootcamp CBTs ({cbts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSectionTab("participants")}
                className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeSectionTab === "participants"
                    ? "bg-[#09314F] dark:bg-[#195382] text-white shadow-md"
                    : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
                }`}
              >
                <Icon icon="lucide:users" className="w-4 h-4" />
                Participants & PIN Reset
              </button>
            </div>

            {activeSectionTab === "cbts" && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveSubjectFilter("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    activeSubjectFilter === "all"
                      ? "bg-[#BB9E7F] text-[#09314F]"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  All Subjects
                </button>
                {filterSubjects.map((sub) => (
                  <button
                    key={sub.subject_id}
                    type="button"
                    onClick={() => setActiveSubjectFilter(String(sub.subject_id))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      String(activeSubjectFilter) === String(sub.subject_id)
                        ? "bg-[#BB9E7F] text-[#09314F]"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* TAB 1: CBT LIST */}
          {activeSectionTab === "cbts" && (
            <>
              {cbtsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-44 bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredCbts.length === 0 ? (
                <div className="bg-white dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800 p-12 text-center">
                  <Icon icon="lucide:file-question" className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <h3 className="text-base font-black text-gray-800 dark:text-white">
                    No Bootcamp CBTs Created Yet
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
                    Create a 1-day CBT (default 20 questions, expandable anytime) to get an unlisted public link to share with Bootcamp students.
                  </p>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => openCreateCbt()}
                      className="mt-4 px-5 py-2.5 bg-[#09314F] dark:bg-[#195382] hover:bg-[#124b78] dark:hover:bg-[#21669e] text-white rounded-xl text-xs font-black uppercase tracking-wider"
                    >
                      Create First CBT
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {filteredCbts.map((cbt) => {
                    const publicUrl = getPublicCbtUrl(cbt.access_token);
                    const subMeta = filterSubjects.find(
                      (s) => String(s.subject_id) === String(cbt.subject_id)
                    );

                    return (
                      <div
                        key={cbt.id}
                        className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                                    subMeta?.badgeBg || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700"
                                  }`}
                                >
                                  {cbt.subject_label}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                    cbt.is_open
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : "bg-gray-200 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                                  }`}
                                >
                                  {cbt.is_open ? "Live Link" : "Paused / Closed"}
                                </span>
                                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
                                  Exam Date: {cbt.exam_date || cbt.cbt_date}
                                  {(cbt.starts_at || cbt.expires_at) &&
                                    ` (${cbt.starts_at ? formatLagosClockLabel(cbt.starts_at) : "Anytime"} – ${
                                      cbt.expires_at ? formatLagosClockLabel(cbt.expires_at) : "No expiry"
                                    } WAT)`}
                                </span>
                              </div>
                              <h3 className="text-lg font-black text-[#09314F] dark:text-white">
                                {cbt.title}
                              </h3>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-black text-[#09314F] dark:text-[#BB9E7F] block">
                                {cbt.questions_count} Qs
                              </span>
                              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                                {cbt.duration_minutes} mins
                              </span>
                            </div>
                          </div>

                          {/* Stats strip */}
                          <div className="grid grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-800/60 p-3 rounded-2xl border border-gray-100 dark:border-gray-800 text-xs">
                            <div>
                              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 block">
                                Submissions
                              </span>
                              <span className="font-black text-gray-900 dark:text-white">
                                {cbt.submitted_attempts_count} students
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 block">
                                Current #1
                              </span>
                              <span className="font-black text-amber-600 dark:text-amber-400 truncate block">
                                {cbt.top_scorer
                                  ? `${cbt.top_scorer.full_name} (${cbt.top_scorer.score}/${cbt.top_scorer.total_questions})`
                                  : "No submissions yet"}
                              </span>
                            </div>
                          </div>

                          {/* Unlisted Link Box */}
                          <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-black/30 rounded-xl border border-gray-200 dark:border-gray-800">
                            <Icon icon="lucide:lock" className="w-4 h-4 text-[#BB9E7F] shrink-0" />
                            <input
                              type="text"
                              readOnly
                              value={publicUrl}
                              className="bg-transparent text-xs font-mono text-gray-700 dark:text-gray-200 w-full focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                copyText(publicUrl, `cbt-${cbt.id}`, "Unlisted CBT link copied!")
                              }
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase shrink-0 transition-all ${
                                copiedId === `cbt-${cbt.id}`
                                  ? "bg-emerald-600 text-white"
                                  : "bg-[#09314F] dark:bg-[#195382] text-white hover:opacity-90"
                              }`}
                            >
                              {copiedId === `cbt-${cbt.id}` ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                          <button
                            type="button"
                            onClick={() => handleOpenResults(cbt)}
                            className="px-3.5 py-2 bg-blue-50 dark:bg-blue-950/40 text-[#09314F] dark:text-blue-300 rounded-xl text-xs font-extrabold flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                          >
                            <Icon icon="lucide:trophy" className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                            Results ({cbt.submitted_attempts_count})
                          </button>

                          {!isReadOnly && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => openEditCbt(cbt)}
                                className="px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-bold hover:bg-gray-200 dark:hover:bg-gray-700"
                              >
                                Edit Questions
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(cbt)}
                                className="px-3 py-2 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/50"
                              >
                                {cbt.is_active ? "Pause" : "Activate"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegenerateToken(cbt)}
                                className="p-2 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-xl hover:text-[#09314F] dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700"
                                title="Regenerate unlisted link"
                              >
                                <Icon icon="lucide:refresh-ccw" className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCbt(cbt)}
                                className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl hover:bg-rose-100 dark:hover:bg-rose-900/50"
                                title="Delete CBT"
                              >
                                <Icon icon="lucide:trash-2" className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 2: PARTICIPANTS & PIN RESET */}
          {activeSectionTab === "participants" && (
            <div className="space-y-4">
              {resetPinResult && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase text-emerald-800 dark:text-emerald-300">
                      New 4-Digit Secret PIN Ready
                    </p>
                    <p className="text-sm font-bold text-gray-800 dark:text-white mt-0.5">
                      {resetPinResult.full_name} ({resetPinResult.phone_raw}) →{" "}
                      <span className="font-mono text-lg font-black text-emerald-700 dark:text-emerald-300 bg-white dark:bg-black/40 px-2.5 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-700">
                        {resetPinResult.new_pin}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          resetPinResult.new_pin,
                          "reset-pin",
                          "Secret PIN copied to clipboard!"
                        )
                      }
                      className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase hover:bg-emerald-700"
                    >
                      Copy PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetPinResult(null)}
                      className="px-3 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:w-80">
                    <Icon
                      icon="lucide:search"
                      className="w-4 h-4 text-gray-400 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      placeholder="Search name or phone number..."
                      value={participantSearch}
                      onChange={(e) => {
                        setExpandedPerformanceId(null);
                        setParticipantSearch(e.target.value);
                      }}
                      className="w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none"
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                    {participants.length} registered participants
                  </span>
                </div>

                {participantsLoading ? (
                  <div className="p-10 text-center text-xs font-bold text-gray-500 dark:text-gray-400">
                    Loading participants...
                  </div>
                ) : participants.length === 0 ? (
                  <div className="p-10 text-center text-xs font-bold text-gray-500 dark:text-gray-400">
                    No registered Bootcamp CBT participants yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-black text-[10px] tracking-wider border-b border-gray-100 dark:border-gray-800">
                          <th className="py-3.5 px-5">Student Name</th>
                          <th className="py-3.5 px-5">Phone Number</th>
                          <th className="py-3.5 px-5 text-center">CBTs Taken</th>
                          <th className="py-3.5 px-5 text-center">Total Points</th>
                          {(canViewSubjectPerformance || !isReadOnly) && (
                            <th className="py-3.5 px-5 text-right">Actions</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {participants.map((p) => (
                          <React.Fragment key={p.id}>
                            <tr className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30">
                              <td className="py-3.5 px-5 font-bold text-gray-900 dark:text-white">
                                {p.full_name}
                              </td>
                              <td className="py-3.5 px-5 font-mono text-gray-600 dark:text-gray-300">
                                {p.phone_raw}
                              </td>
                              <td className="py-3.5 px-5 text-center font-bold text-gray-800 dark:text-gray-200">
                                {p.completed_cbts_count}
                              </td>
                              <td className="py-3.5 px-5 text-center font-black text-[#09314F] dark:text-[#BB9E7F]">
                                {p.total_points} pts
                              </td>
                              {(canViewSubjectPerformance || !isReadOnly) && (
                                <td className="py-3.5 px-5">
                                  <div className="flex flex-wrap justify-end gap-2">
                                    {canViewSubjectPerformance && (
                                      <button
                                        type="button"
                                        aria-expanded={expandedPerformanceId === p.id}
                                        aria-controls={expandedPerformanceId === p.id ? "bootcamp-subject-performance-" + p.id : undefined}
                                        aria-label={"Subject results for " + p.full_name}
                                        onClick={() => setExpandedPerformanceId((previous) => previous === p.id ? null : p.id)}
                                        className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-900/30 text-sky-900 dark:text-sky-200 font-extrabold text-[11px]"
                                      >
                                        {expandedPerformanceId === p.id ? "Hide results" : "Subject results"}
                                      </button>
                                    )}
                                    {!isReadOnly && (
                                      <button
                                        type="button"
                                        onClick={() => handleResetParticipantPin(p)}
                                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 rounded-lg font-extrabold text-[11px]"
                                      >
                                        Reset PIN
                                      </button>
                                    )}
                                  </div>
                                </td>
                              )}
                            </tr>
                            {canViewSubjectPerformance && expandedPerformanceId === p.id && (
                              <tr>
                                <td colSpan={5} className="p-3 sm:p-5">
                                  <ParticipantSubjectPerformance
                                    participant={p}
                                    apiBaseUrl={API_BASE_URL}
                                    authHeaders={authHeaders}
                                  />
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ── MODAL: CREATE / EDIT CBT + 20+ QUESTIONS ─────────────────────────── */}
      {editorOpen && (
        <div className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <form
            onSubmit={handleSaveCbt}
            className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-5xl max-h-[92vh] border border-gray-200 dark:border-gray-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#09314F] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-lg font-black">
                  {editingCbtId ? "Edit Bootcamp CBT" : "Create Bootcamp CBT"}
                </h3>
                <p className="text-xs text-white/75">
                  1-day CBT schedule with 20 default questions — add extra slots as needed ({populatedCount} filled).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <Icon icon="lucide:x" className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* CBT Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-gray-50 dark:bg-gray-800/50 p-4 rounded-2xl border border-gray-200 dark:border-gray-800">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    CBT Title
                  </label>
                  <input
                    type="text"
                    required
                    value={cbtForm.title}
                    onChange={(e) => setCbtForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. CBT 1 - JAMB Use of English"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Subject
                  </label>
                  <select
                    required
                    value={cbtForm.subject_id}
                    onChange={(e) =>
                      setCbtForm((p) => ({ ...p, subject_id: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-900 dark:text-white"
                  >
                    {!cbtForm.subject_id && (
                      <option value="">Select a subject...</option>
                    )}
                    {mirroredSubjects.length > 0 && (
                      <optgroup label="Mirrored Bootcamp Subjects">
                        {mirroredSubjects.map((b) => (
                          <option key={`bc-${b.subject_id}`} value={String(b.subject_id)}>
                            {b.label}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherPlatformSubjects.length > 0 && (
                      <optgroup label="Other Platform Subjects">
                        {otherPlatformSubjects.map((s) => (
                          <option key={`plat-${s.id}`} value={String(s.id)}>
                            {formatSubjectDisplayLabel(s)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bootcamp-cbt-exam-date"
                    className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1"
                  >
                    Exam Date (1-Day Test)
                  </label>
                  <input
                    id="bootcamp-cbt-exam-date"
                    type="date"
                    required
                    value={cbtForm.exam_date}
                    onChange={(e) => handleExamDateChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-900 dark:text-white dark:[color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Timer (Minutes)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={cbtForm.duration_minutes}
                    onChange={(e) =>
                      setCbtForm((p) => ({ ...p, duration_minutes: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-bold text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bootcamp-cbt-opens-at"
                    className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1"
                  >
                    Opens At (1-Day Window)
                  </label>
                  <input
                    id="bootcamp-cbt-opens-at"
                    type="datetime-local"
                    value={cbtForm.starts_at}
                    onChange={(e) => setCbtForm((p) => ({ ...p, starts_at: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-900 dark:text-white dark:[color-scheme:dark]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bootcamp-cbt-closes-at"
                    className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1"
                  >
                    Closes At (Auto-Expiry)
                  </label>
                  <input
                    id="bootcamp-cbt-closes-at"
                    type="datetime-local"
                    value={cbtForm.expires_at}
                    onChange={(e) => setCbtForm((p) => ({ ...p, expires_at: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-900 dark:text-white dark:[color-scheme:dark]"
                  />
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 cursor-pointer px-3.5 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl w-full">
                    <input
                      type="checkbox"
                      checked={cbtForm.is_active}
                      onChange={(e) =>
                        setCbtForm((p) => ({ ...p, is_active: e.target.checked }))
                      }
                      className="rounded text-[#09314F] dark:[color-scheme:dark]"
                    />
                    <span className="text-xs font-extrabold text-gray-800 dark:text-white">
                      Link Active Immediately
                    </span>
                  </label>
                </div>

                <p className="sm:col-span-2 lg:col-span-4 text-[11px] text-gray-500 dark:text-gray-400">
                  Selecting an <strong>Exam Date</strong> automatically sets the open window to that single day (12:00 AM – 11:59 PM). Adjust times or clear <em>Closes At</em> if you prefer keeping the link open until paused manually.
                </p>
              </div>

              {/* Question Number Navigator */}
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#09314F] dark:text-white">
                    Questions ({cbtQuestions.length} Slots • {populatedCount} Ready)
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCbtQuestions((prev) => [...prev, createEmptyQuestion()]);
                        setActiveQuestionIdx(cbtQuestions.length);
                      }}
                      className="px-3 py-1.5 bg-[#09314F] dark:bg-[#195382] hover:bg-[#124b78] dark:hover:bg-[#21669e] text-white rounded-xl text-xs font-bold flex items-center gap-1"
                    >
                      <Icon icon="lucide:plus" className="w-3.5 h-3.5" /> Add Question
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCbtQuestions((prev) => [...prev, ...buildInitialQuestions(5)])
                      }
                      className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl text-xs font-bold"
                    >
                      +5 Slots
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {cbtQuestions.map((q, idx) => {
                    const isFilled = q.question_text.trim() !== "";
                    const isCurrent = idx === activeQuestionIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveQuestionIdx(idx)}
                        className={`w-9 h-9 rounded-xl text-xs font-black transition-all border ${
                          isCurrent
                            ? "bg-[#09314F] dark:bg-[#BB9E7F] text-white dark:text-[#09314F] border-[#09314F] dark:border-[#BB9E7F] scale-105 shadow-md"
                            : isFilled
                            ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700"
                            : "bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Question Editor Card */}
              {activeQuestion && (
                <div className="p-5 rounded-3xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/30 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-[#09314F] dark:text-white">
                      Question #{activeQuestionIdx + 1}
                    </span>
                    {cbtQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCbtQuestions((prev) =>
                            prev.filter((_, i) => i !== activeQuestionIdx)
                          );
                          setActiveQuestionIdx((prev) => Math.max(0, prev - 1));
                        }}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Remove Slot
                      </button>
                    )}
                  </div>

                  {/* Quick Math Symbols */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black uppercase text-gray-500 dark:text-gray-400 mr-1">
                      Insert Symbol:
                    </span>
                    {MATH_SYMBOLS.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() =>
                          updateQuestion(activeQuestionIdx, {
                            question_text: activeQuestion.question_text + sym,
                          })
                        }
                        className="px-2 py-1 text-xs font-bold bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                      Passage / Instruction (Optional — useful for English)
                    </label>
                    <textarea
                      rows="2"
                      value={activeQuestion.passage_text}
                      onChange={(e) =>
                        updateQuestion(activeQuestionIdx, { passage_text: e.target.value })
                      }
                      placeholder="Optional comprehension passage or instruction..."
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                      Question Text
                    </label>
                    <textarea
                      rows="3"
                      value={activeQuestion.question_text}
                      onChange={(e) =>
                        updateQuestion(activeQuestionIdx, { question_text: e.target.value })
                      }
                      placeholder="Enter question..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                    />
                    {activeQuestion.question_text && (
                      <div className="mt-2 p-2.5 rounded-xl bg-blue-50/70 dark:bg-white/5 border border-blue-100 dark:border-white/10 text-xs text-gray-900 dark:text-white flex items-start gap-2">
                        <span className="font-black text-blue-700 dark:text-[#BB9E7F] text-[10px] uppercase tracking-wider mt-0.5 shrink-0">
                          Live Math Preview:
                        </span>
                        <div className="flex-1 font-medium">
                          <MathRenderer text={activeQuestion.question_text} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Optional Diagram Image */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <label className="px-3 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5">
                      <Icon icon="lucide:image" className="w-4 h-4 text-[#09314F] dark:text-[#BB9E7F]" />
                      <span>
                        {uploadingImgIdx === activeQuestionIdx ? "Uploading..." : "Attach Image"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadQuestionImage(activeQuestionIdx, e.target.files?.[0])
                        }
                      />
                    </label>
                    {activeQuestion.image_url && (
                      <div className="flex items-center gap-2">
                        <img
                          src={activeQuestion.image_url}
                          alt="Question diagram"
                          className="h-10 w-10 object-cover rounded-lg border border-gray-200 dark:border-gray-700"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuestion(activeQuestionIdx, { image_url: "" })}
                          className="text-xs font-bold text-rose-500 dark:text-rose-400"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Options A-D */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeQuestion.options.map((opt, optIdx) => {
                      const isCorrect = activeQuestion.correct_option === opt.key;
                      return (
                        <div
                          key={opt.key}
                          className={`p-3 rounded-2xl border flex items-center gap-2.5 ${
                            isCorrect
                              ? "bg-emerald-50/70 border-emerald-400 dark:bg-emerald-950/30 dark:border-emerald-600"
                              : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(activeQuestionIdx, { correct_option: opt.key })
                            }
                            className={`w-8 h-8 rounded-xl text-xs font-black shrink-0 ${
                              isCorrect
                                ? "bg-emerald-600 text-white"
                                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                            }`}
                            title="Mark as correct option"
                          >
                            {opt.key}
                          </button>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) =>
                              updateQuestionOption(activeQuestionIdx, optIdx, e.target.value)
                            }
                            placeholder={`Option ${opt.key}...`}
                            className="flex-1 bg-transparent text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                      Explanation (Optional — shown after student submits)
                    </label>
                    <input
                      type="text"
                      value={activeQuestion.explanation}
                      onChange={(e) =>
                        updateQuestion(activeQuestionIdx, { explanation: e.target.value })
                      }
                      placeholder="Brief solution or explanation (supports LaTeX $...$)..."
                      className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                    />
                    {activeQuestion.explanation && /(\$|\\)/.test(activeQuestion.explanation) && (
                      <div className="mt-2 p-2.5 rounded-xl bg-blue-50/70 dark:bg-white/5 border border-blue-100 dark:border-white/10 text-xs text-gray-900 dark:text-white flex items-start gap-2">
                        <span className="font-black text-blue-700 dark:text-[#BB9E7F] text-[10px] uppercase tracking-wider mt-0.5 shrink-0">
                          Explanation Preview:
                        </span>
                        <div className="flex-1">
                          <MathRenderer text={activeQuestion.explanation} />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3 bg-gray-50 dark:bg-gray-900 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeQuestionIdx === 0}
                  onClick={() => setActiveQuestionIdx((p) => Math.max(0, p - 1))}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 text-xs font-bold disabled:opacity-40"
                >
                  Previous Q
                </button>
                <button
                  type="button"
                  disabled={activeQuestionIdx >= cbtQuestions.length - 1}
                  onClick={() =>
                    setActiveQuestionIdx((p) => Math.min(cbtQuestions.length - 1, p + 1))
                  }
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 text-xs font-bold disabled:opacity-40"
                >
                  Next Q
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCbt}
                  className="px-6 py-2.5 bg-[#09314F] hover:bg-[#124b78] dark:bg-[#195382] dark:hover:bg-[#21669e] text-white rounded-xl text-xs font-black uppercase tracking-wider disabled:opacity-60"
                >
                  {savingCbt ? "Saving..." : editingCbtId ? "Save Changes" : "Publish CBT"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: CBT RESULTS & LEADERBOARD ─────────────────────────────────── */}
      {resultsModalCbt && (
        <div className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-4xl max-h-[85vh] border border-gray-200 dark:border-gray-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 bg-[#09314F] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#BB9E7F]">
                  {resultsModalCbt.cbt?.subject_label}
                </span>
                <h3 className="text-lg font-black">{resultsModalCbt.cbt?.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setResultsModalCbt(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <Icon icon="lucide:x" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {resultsLoading ? (
                <p className="text-center py-8 text-xs font-bold text-gray-500 dark:text-gray-400">
                  Loading leaderboard...
                </p>
              ) : resultsModalCbt.attempts.length === 0 ? (
                <p className="text-center py-8 text-xs font-bold text-gray-500 dark:text-gray-400">
                  No completed submissions yet for this CBT.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[630px] text-left text-xs">
                    <caption className="sr-only">Bootcamp CBT results by student</caption>
                    <thead>
                      <tr className="text-gray-500 dark:text-gray-400 uppercase font-black text-[10px] border-b border-gray-100 dark:border-gray-800">
                        <th scope="col" className="py-2.5 pr-3">Rank</th>
                        <th className="py-2.5 pr-3">Name</th>
                        <th className="py-2.5 pr-3">Phone</th>
                        <th scope="col" className="py-2.5 pr-3 text-center whitespace-nowrap">Points / Total</th>
                        <th scope="col" className="py-2.5 pr-3 text-center">Correct</th>
                        <th scope="col" className="py-2.5 pr-3 text-center">Wrong</th>
                        <th scope="col" className="py-2.5 pr-3 text-center">Skipped</th>
                        <th scope="col" className="py-2.5 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {resultsModalCbt.attempts.map((a) => (
                        <tr key={a.id}>
                          <td className="py-3 pr-3 font-black text-[#09314F] dark:text-[#BB9E7F]">
                            #{a.rank}
                          </td>
                          <td className="py-3 pr-3 font-bold text-gray-900 dark:text-white">
                            {a.full_name}
                          </td>
                          <td className="py-3 pr-3 font-mono text-gray-500 dark:text-gray-400">
                            {a.phone}
                          </td>
                          <td className="py-3 pr-3 text-center font-black text-emerald-600 dark:text-emerald-400">
                            {a.score} / {a.total_questions}
                          </td>
                          <td className="py-3 pr-3 text-center font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {a.answer_breakdown?.correct ?? a.score}
                          </td>
                          {["wrong", "skipped"].map((field) => (
                            <td key={field} className="py-3 pr-3 text-center font-bold tabular-nums text-gray-700 dark:text-gray-200">
                              {a.answer_breakdown?.[field] ?? <span aria-label="Not available">—</span>}
                            </td>
                          ))}
                          <td className="py-3 text-right font-mono text-gray-500 dark:text-gray-400">
                            {formatDurationClock(a.time_taken_seconds)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-[11px] text-gray-600 dark:text-gray-300">
                    A dash means the answer count is unavailable. Zero means none.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: MIRROR MASTER CLASS SCHEDULE ──────────────────────────────── */}
      {addScheduleModalOpen && (
        <div className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleMirrorSchedule}
            className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-md border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#09314F] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Add Schedule to Bootcamp</h3>
                <p className="text-[11px] text-white/75">
                  Select an already-scheduled group Master Class to mirror its tutor and join link.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddScheduleModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              >
                <Icon icon="lucide:x" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {availableLoading ? (
                <div className="py-6 text-center text-xs font-bold text-gray-500">
                  Loading available Master Class schedules...
                </div>
              ) : availableSchedulesToMirror.length === 0 ? (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 space-y-3">
                  <p>
                    All active group Master Class schedules are already mirrored in Bootcamp (or none exist yet).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAddScheduleModalOpen(false);
                      setShowClassModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#09314F] text-white text-xs font-black uppercase tracking-wider"
                  >
                    Create New Master Class Schedule
                  </button>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="bootcamp-mirror-schedule-select"
                    className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1"
                  >
                    Master Class Schedule
                  </label>
                  <select
                    id="bootcamp-mirror-schedule-select"
                    required
                    value={selectedClassScheduleId}
                    onChange={(e) => setSelectedClassScheduleId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-900 dark:text-white"
                  >
                    {availableSchedulesToMirror.map((sched) => (
                      <option key={sched.class_schedule_id} value={String(sched.class_schedule_id)}>
                        {`${sched.label} • ${sched.schedule_text} (${sched.tutor_name})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                {!availableLoading && availableSchedulesToMirror.length > 0 && (
                  <button
                    type="submit"
                    disabled={addingSchedule}
                    className="px-5 py-2.5 bg-[#09314F] hover:bg-[#124b78] dark:bg-[#195382] dark:hover:bg-[#21669e] text-white rounded-xl text-xs font-black uppercase tracking-wider disabled:opacity-60"
                  >
                    {addingSchedule ? "Adding..." : "Mirror in Bootcamp"}
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: CLASS JOIN & REJOIN LOGS ──────────────────────────────────── */}
      {joinsModal && (
        <div className="fixed inset-0 z-[210] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-gray-200 dark:border-gray-800">
            <div className="bg-[#09314F] px-6 py-4 text-white flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#BB9E7F] block">
                  Tracked Class Attendance
                </span>
                <h3 className="text-lg font-black">{joinsModal.schedule?.label}</h3>
              </div>
              <button
                type="button"
                onClick={() => setJoinsModal(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <Icon icon="lucide:x" className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-3">
                    <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300 block">
                      Unique Students
                    </span>
                    <span className="text-xl font-black text-emerald-900 dark:text-white">
                      {joinsModal.summary?.unique_students ?? 0}
                    </span>
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-2xl p-3">
                    <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-300 block">
                      Rejoins
                    </span>
                    <span className="text-xl font-black text-amber-900 dark:text-white">
                      {joinsModal.summary?.rejoins ?? 0}
                    </span>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-2xl p-3">
                    <span className="text-[10px] font-black uppercase text-blue-700 dark:text-blue-300 block">
                      Total Clicks
                    </span>
                    <span className="text-xl font-black text-blue-900 dark:text-white">
                      {joinsModal.summary?.total_clicks ?? 0}
                    </span>
                  </div>
                  <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 rounded-2xl p-3">
                    <span className="text-[10px] font-black uppercase text-purple-700 dark:text-purple-300 block">
                      Students Rejoined
                    </span>
                    <span className="text-xl font-black text-purple-900 dark:text-white">
                      {joinsModal.summary?.rejoining_students ?? 0}
                    </span>
                  </div>
                </div>

                <div className="w-full sm:w-auto">
                  <label
                    htmlFor="bootcamp-joins-date"
                    className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1"
                  >
                    Session Date
                  </label>
                  <input
                    id="bootcamp-joins-date"
                    type="date"
                    value={joinsDateFilter}
                    onChange={(e) => handleOpenClassJoins(joinsModal.schedule, e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-900 dark:text-white dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              {joinsLoading ? (
                <div className="py-10 text-center text-xs font-bold text-gray-500">Loading join log...</div>
              ) : joinsModal.joins.length === 0 ? (
                <div className="py-10 text-center bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
                  <p className="text-xs font-bold text-gray-500 dark:text-gray-400">
                    No student join clicks recorded on {joinsDateFilter}.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase text-gray-500 dark:text-gray-400">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Clicks</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Last Click</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {joinsModal.joins.map((j) => (
                        <tr key={j.id}>
                          <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{j.full_name}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300 font-semibold">{j.phone}</td>
                          <td className="px-4 py-3 font-black">{j.click_count}</td>
                          <td className="px-4 py-3">
                            {j.rejoin_count > 0 ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-black">
                                1st join + {j.rejoin_count} rejoin{j.rejoin_count === 1 ? "" : "s"}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-black">
                                1st Join Only
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                            {j.last_joined_at
                              ? new Date(j.last_joined_at).toLocaleTimeString([], {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: SCHEDULE MASTER CLASS ─────────────────────────────────────── */}
      {showClassModal && (
        <CreateMasterClassModal
          onClose={() => setShowClassModal(false)}
          onSuccess={() => {
            setShowClassModal(false);
            fetchBootcampSchedules();
            fetchAvailableSchedules();
            showToast("success", "Class schedule created! You can now add it to Bootcamp.");
          }}
        />
      )}
    </StaffDashboardLayout>
  );
}
