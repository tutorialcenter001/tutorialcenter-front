import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { Icon } from "@iconify/react";
import StudentPaymentsRecovery from "./StudentPaymentsRecovery.jsx";
import JambEnrollmentRepairPanel from "./JambEnrollmentRepairPanel.jsx";
import { isReadOnlyStaff } from "../../../utils/roleUtils.js";


/**
 * Reusable input for the student profile matching the Staff profile style
 */
const ModalInput = ({ 
  label, 
  icon, 
  value, 
  name, 
  onChange, 
  disabled, 
  type = "text", 
  placeholder = "", 
  isSelect = false, 
  options = [],
  className = "" 
}) => {
  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`}>
      <label className="text-[11px] font-bold text-black dark:text-white opacity-80 ml-1">{label}</label>
      <div className="relative group/input">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-black dark:text-white opacity-80 z-10">
          <Icon icon={icon} className="w-5 h-5" />
        </div>
        
        {isSelect ? (
          <select
            name={name}
            value={value || ""}
            onChange={onChange}
            disabled={disabled}
            className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl pl-12 pr-10 py-3.5 text-sm font-semibold text-black dark:text-white focus:ring-2 focus:ring-[#0F2843]/10 dark:focus:ring-white/10 focus:border-[#0F2843] dark:focus:border-gray-400 transition-all appearance-none disabled:bg-gray-50/50 dark:disabled:bg-gray-800/50"
          >
            <option value="" disabled className="text-black dark:bg-[#1a1a2e] dark:text-white">{placeholder || `Select ${label}`}</option>
            {options.map(opt => (
              <option key={opt.value} value={opt.value} className="text-black dark:bg-[#1a1a2e] dark:text-white">{opt.label}</option>
            ))}
          </select>
        ) : (
          <input
            type={type}
            name={name}
            value={value || ""}
            onChange={onChange}
            disabled={disabled}
            placeholder={placeholder}
            className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl pl-12 pr-10 py-3.5 text-sm font-semibold text-black dark:text-white focus:ring-2 focus:ring-[#0F2843]/10 dark:focus:ring-white/10 focus:border-[#0F2843] dark:focus:border-gray-400 transition-all disabled:bg-gray-50/50 dark:disabled:bg-gray-800/50"
          />
        )}

        {/* Right side icons */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {isSelect ? (
            <Icon icon="heroicons:chevron-down" className="w-4 h-4 text-gray-400" />
          ) : (
            <Icon icon="lucide:lock" className="w-4 h-4 text-gray-300 group-hover/input:text-gray-400 transition-colors" />
          )}
        </div>
      </div>
    </div>
  );
};

export default function AdminStudentViewModal({ studentId, onClose, onUpdate, isOpen = true }) {
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [profilePictureFile, setProfilePictureFile] = useState(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState(null);

  const [allCourses, setAllCourses] = useState([]);
  const [allSubjects, setAllSubjects] = useState([]);
  const [allGuardians, setAllGuardians] = useState([]);
  const [allAdvisors, setAllAdvisors] = useState([]);

  // Modals for adding Guardian / Advisor
  const [showGuardianModal, setShowGuardianModal] = useState(false);
  const [guardianMode, setGuardianMode] = useState("existing"); // "existing" | "new"
  const [selectedGuardianId, setSelectedGuardianId] = useState("");
  const [guardianRelationship, setGuardianRelationship] = useState("parent");
  const [newGuardianForm, setNewGuardianForm] = useState({
    firstname: "",
    surname: "",
    email: "",
    tel: "",
    gender: "male",
    date_of_birth: "",
    location: "",
    address: "",
  });

  const [showAdvisorModal, setShowAdvisorModal] = useState(false);
  const [selectedAdvisorId, setSelectedAdvisorId] = useState("");
  const [advisorRole, setAdvisorRole] = useState("advisor");
  const [actionLoading, setActionLoading] = useState(false);

  // Subject Management modal state (Administrator only: Add, Substitute, Remove)
  const [jambRepairTarget, setJambRepairTarget] = useState(null);
  const [subjectModalAction, setSubjectModalAction] = useState(null); // 'swap' | 'add' | 'remove' | null
  const [targetCourseForSubject, setTargetCourseForSubject] = useState(null);
  const [targetSubjectToActOn, setTargetSubjectToActOn] = useState(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [subjectActionReason, setSubjectActionReason] = useState("");

  const API_BASE_URL = process.env.REACT_APP_API_URL || "http://tutorialcenter-back.test" || "http://localhost:8000";
  const token = localStorage.getItem("staff_token");
  const staffRole = (localStorage.getItem("staff_role") || "").toLowerCase();
  const isAdmin = staffRole === "admin";
  const isPreview = isReadOnlyStaff(staffRole);

  const isAdvisor = staffRole === "advisor" || staffRole === "course_advisor" || staffRole === "course advisor";
  const apiPrefix = isAdvisor ? "advisor" : "admin";

  // Fetch courses, subjects, guardians, and advisors directory (only when modal opens)
  useEffect(() => {
    if (!isOpen || !studentId) return;

    const fetchDirectories = async () => {
      try {
        const subjectsUrl = isAdvisor ? `${API_BASE_URL}/api/subjects` : `${API_BASE_URL}/api/admin/subjects/all`;
        const guardiansUrl = `${API_BASE_URL}/api/${apiPrefix}/guardians/all`;
        const advisorsUrl = `${API_BASE_URL}/api/${apiPrefix}/advisors/all`;

        const [cRes, sRes, gRes, aRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/courses`).catch(() => ({ data: [] })),
          axios.get(subjectsUrl, {
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => ({ data: [] })),
          axios.get(guardiansUrl, {
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => ({ data: [] })),
          axios.get(advisorsUrl, {
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => ({ data: [] })),
        ]);

        const rawCourses = cRes.data?.courses || cRes.data?.data || cRes.data || [];
        const rawSubjects = sRes.data?.subjects || sRes.data?.data || sRes.data || [];
        const rawGuardians = gRes.data?.guardians || gRes.data?.data || gRes.data || [];
        const rawAdvisors = aRes.data?.advisors || aRes.data?.data || aRes.data || [];

        setAllCourses(Array.isArray(rawCourses) ? rawCourses : []);
        setAllSubjects(Array.isArray(rawSubjects) ? rawSubjects : []);
        setAllGuardians(Array.isArray(rawGuardians) ? rawGuardians : []);
        setAllAdvisors(Array.isArray(rawAdvisors) ? rawAdvisors : []);
      } catch (err) {
        console.warn("Failed to load reference directories:", err);
      }
    };
    fetchDirectories();
  }, [isOpen, studentId, API_BASE_URL, token, isAdvisor, apiPrefix]);

  // Fetch full student details
  const fetchStudentDetails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/${apiPrefix}/students/${studentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const data = res.data?.student || res.data?.data || res.data;
      setStudent(data);
      setEditForm({
        firstname: data.information?.firstname || data.firstname || "",
        surname: data.information?.surname || data.surname || "",
        email: data.information?.email || data.email || "",
        tel: data.information?.tel || data.tel || "",
        department: data.information?.department || data.department || "",
        gender: data.information?.gender || data.gender || "",
        date_of_birth: data.information?.date_of_birth ? data.information.date_of_birth.split('T')[0] : "",
        location: data.information?.location || data.location || "",
        address: data.information?.address || data.address || "",
      });
      setProfilePictureFile(null);
      setProfilePreviewUrl(null);
    } catch (error) {
      console.error("Failed to fetch student details", error);
      setToast({ type: "error", message: "Failed to load student details" });
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL, studentId, token, apiPrefix]);

  useEffect(() => {
    if (studentId) fetchStudentDetails();
  }, [studentId, fetchStudentDetails]);

  // Handle Linking / Creating Guardian
  const handleAddGuardian = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const payload = guardianMode === "existing" 
        ? { guardian_id: selectedGuardianId, relationship: guardianRelationship }
        : { ...newGuardianForm, relationship: guardianRelationship };

      await axios.post(`${API_BASE_URL}/api/admin/students/${studentId}/guardians`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setToast({ type: "success", message: "Guardian linked successfully!" });
      setShowGuardianModal(false);
      setSelectedGuardianId("");
      setNewGuardianForm({ firstname: "", surname: "", email: "", tel: "" });
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to link guardian" });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Unlinking Guardian
  const handleRemoveGuardian = async (guardianId) => {
    if (!window.confirm("Are you sure you want to unlink this guardian?")) return;
    setActionLoading(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/admin/students/${studentId}/guardians/${guardianId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setToast({ type: "success", message: "Guardian unlinked successfully" });
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to unlink guardian" });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Assigning Advisor
  const handleAssignAdvisor = async (e) => {
    e.preventDefault();
    if (!selectedAdvisorId) {
      setToast({ type: "error", message: "Please select an advisor" });
      return;
    }
    setActionLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/admin/students/${studentId}/advisors`, {
        staff_id: selectedAdvisorId,
        role: advisorRole
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setToast({ type: "success", message: "Advisor assigned successfully!" });
      setShowAdvisorModal(false);
      setSelectedAdvisorId("");
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to assign advisor" });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Unassigning Advisor
  const handleRemoveAdvisor = async (staffId) => {
    if (!window.confirm("Are you sure you want to unassign this advisor?")) return;
    setActionLoading(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/admin/students/${studentId}/advisors/${staffId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setToast({ type: "success", message: "Advisor unassigned successfully" });
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to unassign advisor" });
    } finally {
      setActionLoading(false);
    }
  };

  // Helper to derive available subjects for a course (JAMB from Course 1, others strictly from Course 4 - GCE)
  const getAvailableSubjectsForCourse = (courseObj) => {
    if (!courseObj) return [];
    const isJamb = 
      String(courseObj.courseId) === '1' ||
      courseObj.courseTitle?.toUpperCase().includes('JAMB') ||
      courseObj.courseSlug?.toLowerCase() === 'jamb';

    let targetCourseSubjects = [];
    if (isJamb) {
      const jambCourse = allCourses.find(c => String(c.id) === '1' || c.slug === 'jamb' || c.title?.toUpperCase().includes('JAMB'));
      targetCourseSubjects = (jambCourse?.subjects && jambCourse.subjects.length > 0)
        ? jambCourse.subjects
        : (courseObj.availableSubjects || allSubjects);
    } else {
      // Non-JAMB courses (WAEC, NECO, GCE) strictly source subjects from Course ID 4 (GCE)
      const gceCourse = allCourses.find(c => String(c.id) === '4' || c.slug === 'gce' || c.title?.toUpperCase().includes('GCE'));
      targetCourseSubjects = (gceCourse?.subjects && gceCourse.subjects.length > 0)
        ? gceCourse.subjects
        : (courseObj.availableSubjects || allSubjects);
    }

    const enrolledInCourse = (courseObj.currentEnrolledIds || []).map(String);

    return targetCourseSubjects.filter(s => {
      const sId = String(s.id);
      return !enrolledInCourse.includes(sId);
    });
  };

  // Open Add Subject Modal (Admin Only)
  const handleOpenAddSubjectModal = (courseObj) => {
    setTargetCourseForSubject(courseObj);
    setTargetSubjectToActOn(null);
    setSelectedSubjectId("");
    setSubjectActionReason("");
    setSubjectModalAction('add');
  };

  // Open Subject Swap Modal (Admin Only)
  const handleOpenSwapSubjectModal = (subjectObj, courseObj) => {
    setTargetCourseForSubject(courseObj);
    setTargetSubjectToActOn(subjectObj);
    setSelectedSubjectId("");
    setSubjectActionReason("");
    setSubjectModalAction('swap');
  };

  // Open Subject Remove Modal (Admin Only)
  const handleOpenRemoveSubjectModal = (subjectObj, courseObj) => {
    setTargetCourseForSubject(courseObj);
    setTargetSubjectToActOn(subjectObj);
    setSelectedSubjectId("");
    setSubjectActionReason("");
    setSubjectModalAction('remove');
  };

  // Submit Subject Action (Add, Swap, or Remove - Admin Only)
  const handleSubjectAction = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      setToast({ type: "error", message: "Only administrators are authorized to manage subjects." });
      return;
    }

    if (!subjectActionReason.trim() || subjectActionReason.trim().length < 5) {
      setToast({ type: "error", message: "A valid reason (minimum 5 characters) is mandatory. The student will see this note upon login." });
      return;
    }

    let payload = {
      action: subjectModalAction,
      reason: subjectActionReason.trim(),
    };

    if (subjectModalAction === 'add') {
      if (!selectedSubjectId) {
        setToast({ type: "error", message: "Please select a subject to add." });
        return;
      }
      payload.course_enrollment_id = targetCourseForSubject?.courseEnrollmentId;
      payload.new_subject_id = selectedSubjectId;
    } else if (subjectModalAction === 'swap') {
      if (!targetSubjectToActOn?.id) {
        setToast({ type: "error", message: "Please select an existing subject to replace." });
        return;
      }
      if (!selectedSubjectId) {
        setToast({ type: "error", message: "Please select a replacement subject." });
        return;
      }
      payload.course_enrollment_id = targetCourseForSubject?.courseEnrollmentId || null;
      payload.old_subject_id = targetSubjectToActOn.id;
      payload.new_subject_id = selectedSubjectId;
    } else if (subjectModalAction === 'remove') {
      if (!targetSubjectToActOn?.id) {
        setToast({ type: "error", message: "Please select a subject to remove." });
        return;
      }
      payload.course_enrollment_id = targetCourseForSubject?.courseEnrollmentId || null;
      payload.old_subject_id = targetSubjectToActOn.id;
    }

    setActionLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/students/${studentId}/change-subject`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setToast({ type: "success", message: res.data?.message || "Subject enrollment updated successfully!" });
      setSubjectModalAction(null);
      setTargetCourseForSubject(null);
      setTargetSubjectToActOn(null);
      setSelectedSubjectId("");
      setSubjectActionReason("");
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error(err);
      setToast({ type: "error", message: err.response?.data?.message || "Failed to update subject enrollment." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveEnrollment = async (enrollmentId) => {
    if (!enrollmentId) return;
    setActionLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/enrollments/${enrollmentId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setToast({ type: "success", message: res.data?.message || "Enrollment approved and student subjects activated!" });
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to approve enrollment" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleTerminateEnrollment = async (enrollmentId) => {
    if (!enrollmentId) return;
    if (!window.confirm("Are you sure you want to terminate this pending enrollment? The temporary ID will be invalidated.")) return;
    setActionLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/admin/enrollments/${enrollmentId}/terminate`,
        { reason: "Terminated by administrator due to unconfirmed payment within 48 hours." },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setToast({ type: "success", message: res.data?.message || "Enrollment terminated successfully" });
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (err) {
      setToast({ type: "error", message: err.response?.data?.message || "Failed to terminate enrollment" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspend = async () => {
    if (!window.confirm("Are you sure you want to suspend this student?")) return;
    setSubmitting(true);
    try {
      await axios.delete(`${API_BASE_URL}/api/admin/students/destroy/${studentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setToast({ type: "success", message: "Student suspended successfully" });
      fetchStudentDetails(); 
      setTimeout(() => onUpdate(), 1500);
    } catch (error) {
      setToast({ type: "error", message: "Failed to suspend student" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestore = async () => {
    setSubmitting(true);
    try {
      await axios.post(`${API_BASE_URL}/api/admin/students/restore/${studentId}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setToast({ type: "success", message: "Student restored successfully" });
      fetchStudentDetails();
      setTimeout(() => onUpdate(), 1500);
    } catch (error) {
      setToast({ type: "error", message: "Failed to restore student" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !student) return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
      <div className="bg-white dark:bg-[#131320] rounded-3xl p-12 text-center shadow-2xl">
        <div className="w-12 h-12 border-4 border-[#0F2843]/20 dark:border-white/20 border-t-[#0F2843] dark:border-t-white rounded-full animate-spin mx-auto mb-4" />
        <p className="font-bold text-gray-500 dark:text-gray-400">Loading profile...</p>
      </div>
    </div>
  );

  const studentInfo = Array.isArray(student?.information) ? student.information[0] : (student?.information || {});
  const isSuspended = !!student?.deleted_at || !!studentInfo?.deleted_at || student?.account_status === "suspended" || student?.banned === 1;

  const enrolledSubjects = student?.enrolled_subjects || student?.enrolled_subject || studentInfo?.enrolled_subjects || studentInfo?.enrolled_subject || student?.subjects || [];
  const enrolledCourses = student?.courses || student?.course_enrollments || studentInfo?.courses || studentInfo?.course_enrollments || [];
  
  // Find standalone subjects that are not in any course enrollment
  const subjectIdsInCourses = enrolledCourses.flatMap(ce => (ce?.subjects || []).map(s => String(s?.subject_id || s?.subject?.id || s?.id)));
  const standaloneSubjects = enrolledSubjects.filter(sub => {
    const sId = String(typeof sub === 'object' ? (sub?.subject_id || sub?.id) : sub);
    return !subjectIdsInCourses.includes(sId);
  });

  // Derive available candidate subjects for Add or Swap action
  const availableActionSubjects = (targetCourseForSubject && (subjectModalAction === 'add' || subjectModalAction === 'swap'))
    ? getAvailableSubjectsForCourse(targetCourseForSubject)
    : [];
  const paymentsList = student?.payments || studentInfo?.payments || [];
  const hasSuccessfulPayment = paymentsList.some(p => p.status === 'successful' || p.status === 'paid');

  const pendingEnrollment = enrolledCourses.find(ce => {
    const status = ce?.enrollment_status || ce?.status;
    const code = ce?.enrollment_code || student?.enrollment_code;
    if (status === 'active' || hasSuccessfulPayment) return false;
    return status === 'pending' || (code && String(code).startsWith('TMP'));
  }) || (!hasSuccessfulPayment && student?.enrollment_code && String(student.enrollment_code).startsWith('TMP') ? {
    enrollment_id: student.courses?.[0]?.enrollment_id || student.course_enrollments?.[0]?.id,
    enrollment_code: student.enrollment_code,
    course_information: student.courses?.[0]?.course_information,
    title: student.courses?.[0]?.course_information?.title || "O-Levels",
  } : null);
  const pendingSubjects = student?.pending_subjects || [];
  const guardiansList = student?.guardians || studentInfo?.guardians || [];
  const advisorsList = student?.advisors || studentInfo?.advisors || [];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const handleProfilePictureChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePictureFile(file);
    setProfilePreviewUrl(URL.createObjectURL(file));
  };

  const handleUpdateProfile = async () => {
    setSubmitting(true);
    try {
      if (profilePictureFile) {
        const data = new FormData();
        Object.entries(editForm).forEach(([key, val]) => {
          if (val !== undefined && val !== null && val !== "") {
            data.append(key, val);
          }
        });
        data.append("profile_picture", profilePictureFile);
        data.append("_method", "PUT");

        await axios.post(`${API_BASE_URL}/api/${apiPrefix}/students/${studentId}`, data, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        });
      } else {
        await axios.put(`${API_BASE_URL}/api/${apiPrefix}/students/${studentId}`, editForm, {
          headers: { Authorization: `Bearer ${token}` }
        });
      }
      setToast({ type: "success", message: "Profile updated successfully" });
      setIsEditing(false);
      setProfilePictureFile(null);
      setProfilePreviewUrl(null);
      fetchStudentDetails();
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error(error);
      setToast({ type: "error", message: error.response?.data?.message || "Failed to update profile" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md px-4 py-8 animate-in fade-in duration-300">
      
      {/* Toast */}
      {toast && (
        <div className={`fixed top-10 right-10 z-[110] px-6 py-4 rounded-2xl shadow-2xl text-white flex items-center gap-3 animate-in slide-in-from-top-4 ${
          toast.type === "success" ? "bg-[#76D287]" : "bg-[#E83831]"
        }`}>
          <div className="p-1 bg-white/20 rounded-full">
            {toast.type === "success" ? (
              <Icon icon="heroicons:check-circle" className="w-5 h-5"/>
            ) : (
              <Icon icon="heroicons:x-mark" className="w-5 h-5"/>
            )}
          </div>
          <p className="font-bold text-sm">{toast.message}</p>
        </div>
      )}

      <div className="bg-white dark:bg-[#131320] w-full max-w-[850px] rounded-[24px] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] relative text-black dark:text-white font-sans">
        
        {/* Main Content Scrollable Area */}
        <div className={`flex-1 overflow-y-auto p-8 md:p-10 ${isSuspended ? "opacity-60 grayscale-[0.2]" : ""}`}>
          
          {/* Header */}
          <h1 className="text-xl md:text-2xl font-black mb-8 uppercase tracking-tight text-black dark:text-white">
            STUDENT PROFILE: {studentInfo?.firstname} {studentInfo?.surname}
          </h1>

          {/* Top Section: Avatar + Primary Fields */}
          <div className="flex flex-col md:flex-row gap-6 mb-8 items-start">
            {/* Avatar Placeholder */}
            <div className="w-44 shrink-0 flex flex-col items-center gap-2">
              <div className="w-44 h-44 relative group">
                <div className="w-full h-full rounded-[20px] overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex items-center justify-center relative">
                  {profilePreviewUrl || studentInfo?.profile_picture ? (
                    <img
                      src={
                        profilePreviewUrl ||
                        `${API_BASE_URL.replace('/api', '')}/storage/${studentInfo.profile_picture}`
                      }
                      className="w-full h-full object-cover"
                      alt="Profile"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#0F2843] dark:bg-gray-700 text-white flex items-center justify-center text-5xl font-black">
                      {(studentInfo?.firstname?.[0] || "U").toUpperCase()}
                    </div>
                  )}

                  {isEditing && !isPreview && staffRole !== "advisor" && (
                    <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-xs font-bold cursor-pointer gap-1">
                      <Icon icon="heroicons:camera-solid" className="w-6 h-6" />
                      <span>Change Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePictureChange}
                        className="sr-only"
                      />
                    </label>
                  )}

                  {isSuspended && (
                    <div className="absolute -top-2 -right-2 bg-red-500 text-white px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest shadow-lg">
                      Suspended
                    </div>
                  )}
                </div>
              </div>

              {isEditing && !isPreview && staffRole !== "advisor" && (
                <label className="text-[11px] font-black uppercase tracking-wider text-[#0F2843] dark:text-[#C5A97A] hover:underline cursor-pointer flex items-center gap-1">
                  <Icon icon="heroicons:camera" className="w-3.5 h-3.5" />
                  <span>{profilePictureFile ? "Change Selected Image" : "Upload Student Image"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePictureChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {/* Name/Email Inputs (2 columns inside) */}
            <div className="flex-1 grid grid-cols-2 gap-x-4 gap-y-4">
              <ModalInput 
                label="First Name" 
                icon="heroicons:user-solid" 
                name="firstname" 
                value={isEditing ? editForm.firstname : studentInfo?.firstname} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Last Name" 
                icon="heroicons:user-solid" 
                name="surname" 
                value={isEditing ? editForm.surname : studentInfo?.surname} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Email" 
                icon="heroicons:envelope-solid" 
                name="email" 
                value={isEditing ? editForm.email : studentInfo?.email} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <div className="relative">
                <ModalInput 
                  label="Phone Number" 
                  icon="heroicons:phone-solid" 
                  name="tel" 
                  value={isEditing ? editForm.tel : (studentInfo?.tel || "Not Provided")} 
                  onChange={handleInputChange}
                  disabled={!isEditing}
                />
                {!isEditing && studentInfo?.tel_verified_at && (
                  <div className="absolute right-3 top-9 flex items-center justify-center text-green-500 bg-green-50 rounded-full p-1 shadow-sm" title={`Verified at: ${new Date(studentInfo.tel_verified_at).toLocaleDateString()}`}>
                    <Icon icon="heroicons:check-badge-solid" className="w-5 h-5" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Grid Section for secondary details */}
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-4">
              <ModalInput 
                label="Department" 
                icon="heroicons:academic-cap-solid" 
                name="department" 
                value={isEditing ? editForm.department : (studentInfo?.department || student?.department || "Not Provided")} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Date of Birth" 
                icon="heroicons:calendar-solid" 
                name="date_of_birth" 
                type="date"
                value={isEditing ? editForm.date_of_birth : (studentInfo?.date_of_birth ? studentInfo.date_of_birth.split('T')[0] : "Not Provided")} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Gender" 
                icon="ph:gender-male-bold" 
                name="gender"
                isSelect={true}
                options={[{value: 'male', label: 'Male'}, {value: 'female', label: 'Female'}]} 
                value={isEditing ? editForm.gender : (studentInfo?.gender || student?.gender || "Unknown")} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Registration Date" 
                icon="heroicons:calendar-days-solid" 
                name="created_at" 
                value={studentInfo?.created_at ? studentInfo.created_at.split('T')[0] : "N/A"} 
                disabled={true}
              />
              <ModalInput 
                label="Location" 
                icon="heroicons:map-pin-solid" 
                name="location" 
                value={isEditing ? editForm.location : (studentInfo?.location || "Not Provided")} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
              <ModalInput 
                label="Address" 
                icon="heroicons:home-solid" 
                name="address" 
                value={isEditing ? editForm.address : (studentInfo?.address || "Not Provided")} 
                onChange={handleInputChange}
                disabled={!isEditing}
              />
            </div>

            {/* GUARDIANS MANAGEMENT SECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">
                  Guardians ({guardiansList.length})
                </label>
                {!isPreview && (
                  <button
                    type="button"
                    onClick={() => setShowGuardianModal(true)}
                    className="px-3 py-1.5 bg-[#0F2843]/10 hover:bg-[#0F2843]/20 dark:bg-white/10 dark:hover:bg-white/20 text-[#0F2843] dark:text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                  >
                    <Icon icon="heroicons:plus-solid" className="w-3.5 h-3.5" />
                    Add Guardian
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                {guardiansList.length > 0 ? (
                  guardiansList.map((g, idx) => {
                    const relationship = g.pivot?.relationship || g.relationship || "Guardian";
                    return (
                      <div key={idx} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl flex items-center justify-between border border-gray-200/80 dark:border-gray-700 shadow-sm">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center font-black text-sm border border-amber-500/30">
                            {g.firstname?.[0]?.toUpperCase() || "G"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-extrabold text-sm text-[#0F2843] dark:text-white">{g.firstname} {g.surname}</p>
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                {relationship}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{g.email || "No Email"} • {g.tel || "No Phone"}</p>
                          </div>
                        </div>

                        {!isPreview && (
                          <button
                            type="button"
                            onClick={() => handleRemoveGuardian(g.id)}
                            disabled={actionLoading}
                            title="Unlink Guardian"
                            className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-all"
                          >
                            <Icon icon="heroicons:trash-solid" className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-6 bg-gray-50/70 dark:bg-gray-800/40 rounded-2xl flex flex-col items-center justify-center border border-dashed border-gray-200 dark:border-gray-700 gap-2">
                    <Icon icon="heroicons:user-group" className="w-8 h-8 text-gray-400" />
                    <p className="text-xs font-bold text-gray-500 dark:text-gray-400">No guardian assigned to this student yet.</p>
                  </div>
                )}
              </div>
            </div>

            {/* ADVISORS MANAGEMENT SECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">
                  Assigned Advisors ({advisorsList.length})
                </label>
                {!isPreview && (
                  <button
                    type="button"
                    onClick={() => setShowAdvisorModal(true)}
                    className="px-3 py-1.5 bg-[#0F2843]/10 hover:bg-[#0F2843]/20 dark:bg-white/10 dark:hover:bg-white/20 text-[#0F2843] dark:text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                  >
                    <Icon icon="heroicons:plus-solid" className="w-3.5 h-3.5" />
                    Assign Advisor
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                {advisorsList.length > 0 ? (
                  advisorsList.map((adv, idx) => {
                    const roleBadge = adv.pivot?.role || adv.role || "Advisor";
                    const assignedAt = adv.pivot?.assigned_at ? new Date(adv.pivot.assigned_at).toLocaleDateString() : null;

                    return (
                      <div key={idx} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl flex items-center justify-between border border-gray-200/80 dark:border-gray-700 shadow-sm">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center font-black text-sm border border-purple-500/30">
                            {adv.firstname?.[0]?.toUpperCase() || "A"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-extrabold text-sm text-[#0F2843] dark:text-white">{adv.firstname} {adv.surname}</p>
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                {roleBadge}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              {adv.email || "No Email"} • Staff ID: {adv.staff_id || `#${adv.id}`}
                              {assignedAt && ` • Assigned: ${assignedAt}`}
                            </p>
                          </div>
                        </div>

                        {!isPreview && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdvisor(adv.id)}
                            disabled={actionLoading}
                            title="Unassign Advisor"
                            className="p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-all"
                          >
                            <Icon icon="heroicons:trash-solid" className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-6 bg-gray-50/70 dark:bg-gray-800/40 rounded-2xl flex flex-col items-center justify-center border border-dashed border-gray-200 dark:border-gray-700 gap-2">
                    <Icon icon="heroicons:academic-cap" className="w-8 h-8 text-gray-400" />
                    <p className="text-xs font-bold text-gray-500 dark:text-gray-400">No advisor assigned to this student yet.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Enrolled Courses & Subjects */}
            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Enrolled Courses & Subjects</label>
              {/* PENDING APPROVAL & TEMPORARY ID CARD */}
              {(pendingEnrollment || pendingSubjects.length > 0) && (
                <div className="p-5 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent dark:from-amber-950/40 dark:via-amber-900/10 dark:to-transparent rounded-2xl border-2 border-amber-400/40 dark:border-amber-700/60 shadow-lg space-y-4 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-200 dark:border-amber-800/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
                        <Icon icon="lucide:clock" className="w-5 h-5 animate-pulse" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-black text-amber-950 dark:text-amber-200 uppercase tracking-tight">
                            Awaiting Payment Approval
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                            48h Temporary ID
                          </span>
                        </div>
                        <p className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300 mt-0.5">
                          ID: {pendingEnrollment?.enrollment_code || student?.enrollment_code || "TMP-ENR-PENDING"}
                        </p>
                      </div>
                    </div>
                    
                    {pendingEnrollment?.expires_at && (
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">Validity Window</span>
                        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                          Expires: {new Date(pendingEnrollment.expires_at).toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-gray-300">
                      <Icon icon="heroicons:academic-cap-solid" className="w-4 h-4 text-amber-600" />
                      <span>Program Selected:</span>
                      <span className="font-extrabold text-[#0F2843] dark:text-white">
                        {pendingEnrollment?.course_information?.title || pendingEnrollment?.title || "O-Levels"}
                      </span>
                    </div>

                    {pendingSubjects.length > 0 && (
                      <div>
                        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5">
                          Subjects Chosen for Registration ({pendingSubjects.length}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {pendingSubjects.map((sub, idx) => (
                            <span key={idx} className="px-2.5 py-1 bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 rounded-lg text-xs font-bold border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                              <Icon icon="heroicons:book-open-solid" className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                              {sub.name || sub.title || `Subject #${sub.id || idx + 1}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isPreview && staffRole !== "advisor" && (
                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => handleApproveEnrollment(pendingEnrollment?.enrollment_id || pendingEnrollment?.id || student.courses?.[0]?.enrollment_id)}
                        disabled={actionLoading}
                        className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-50"
                      >
                        <Icon icon="heroicons:check-badge-solid" className="w-4 h-4" />
                        {actionLoading ? "Processing..." : "Approve & Register Subjects"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTerminateEnrollment(pendingEnrollment?.enrollment_id || pendingEnrollment?.id || student.courses?.[0]?.enrollment_id)}
                        disabled={actionLoading}
                        className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                      >
                        <Icon icon="heroicons:x-circle-solid" className="w-4 h-4" />
                        Terminate (Unpaid/Expired)
                      </button>
                    </div>
                  )}
                </div>
              )}
              {(enrolledCourses.length > 0 || enrolledSubjects.length > 0) ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-black uppercase text-gray-400 tracking-wider">
                      Enrolled Courses & Subjects ({enrolledCourses.length > 0 ? `${enrolledCourses.length} ${enrolledCourses.length === 1 ? 'Course' : 'Courses'}` : `${enrolledSubjects.length} Subjects`})
                    </p>
                    {isAdmin && (
                      <span className="text-[10px] text-gray-400 font-semibold flex items-center gap-1">
                        <Icon icon="heroicons:arrow-path" className="w-3 h-3 text-[#BB9E7F]" />
                        Click icon to swap subject
                      </span>
                    )}
                  </div>

                  {/* Render Courses with their nested Subjects */}
                  {enrolledCourses.map((ce, cIdx) => {
                    const cId = typeof ce === 'object' ? (ce?.course_id || ce?.id) : ce;
                    const foundCourse = allCourses.find(c => String(c.id) === String(cId) || String(c.course_id) === String(cId));
                    const courseTitle = ce?.title || ce?.name || ce?.course_information?.title || ce?.course_information?.name || ce?.course?.title || ce?.course?.name || foundCourse?.title || foundCourse?.name || `Course #${cId}`;
                    const courseCode = ce?.enrollment_code || '';
                    const courseSubjects = Array.isArray(ce?.subjects) ? ce.subjects : [];
                    const courseAvailableSubjects = Array.isArray(ce?.available_subjects) && ce.available_subjects.length > 0
                      ? ce.available_subjects
                      : (foundCourse?.subjects || []);

                    const courseSlug = (ce?.course_information?.slug || ce?.slug || foundCourse?.slug || '').toLowerCase();
                    const isJamb = String(cId) === '1' || courseTitle.toLowerCase().includes('jamb') || courseSlug.includes('jamb');
                    const maxSubjects = isJamb ? 4 : 9;
                    const currentSubjectCount = courseSubjects.length;
                    const hasReachedMax = currentSubjectCount >= maxSubjects;

                    return (
                      <div 
                        key={ce?.enrollment_id || cIdx} 
                        className="p-4 bg-gray-50/90 dark:bg-gray-800/80 rounded-2xl border border-gray-200/80 dark:border-gray-700/80 space-y-3 shadow-xs"
                      >
                        {/* Course Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200/60 dark:border-gray-700/60 pb-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#0F2843] dark:bg-white text-white dark:text-[#0F2843] flex items-center justify-center shadow-xs">
                              <Icon icon="heroicons:academic-cap-solid" className="w-4 h-4" />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black uppercase tracking-tight text-[#0F2843] dark:text-white">
                                {courseTitle}
                              </span>
                              {courseCode && (
                                <span className="text-[10px] text-gray-400 font-mono font-bold">
                                  ({courseCode})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              hasReachedMax
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                                : "bg-[#0F2843]/10 dark:bg-white/10 text-[#0F2843] dark:text-gray-300 border-[#0F2843]/15 dark:border-white/15"
                            }`}>
                              {currentSubjectCount} / {maxSubjects} Subjects {hasReachedMax && "(Max Limit)"}
                            </span>
                            {isAdmin && (
                              hasReachedMax ? (
                                <span 
                                  className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 border border-gray-200 dark:border-gray-700 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 cursor-not-allowed select-none"
                                  title={`Maximum limit of ${maxSubjects} subjects reached for ${isJamb ? 'JAMB' : 'O-Levels'}. You can still substitute or remove subjects.`}
                                >
                                  <Icon icon="heroicons:lock-closed-solid" className="w-3.5 h-3.5" />
                                  <span>Max Reached ({maxSubjects})</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAddSubjectModal({
                                    courseEnrollmentId: ce?.enrollment_id || ce?.id,
                                    courseId: cId,
                                    courseTitle: courseTitle,
                                    courseSlug: ce?.course_information?.slug || ce?.slug || foundCourse?.slug,
                                    availableSubjects: courseAvailableSubjects.length > 0 ? courseAvailableSubjects : allSubjects,
                                    currentEnrolledIds: courseSubjects.map(cs => String(cs?.subject_id || cs?.subject?.id || cs?.id)),
                                    currentSubjectCount,
                                    maxSubjects,
                                    isJamb,
                                  })}
                                  className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 shadow-xs"
                                  title={`Add subject to ${courseTitle} (${currentSubjectCount}/${maxSubjects} selected)`}
                                >
                                  <Icon icon="heroicons:plus-solid" className="w-3.5 h-3.5" />
                                  <span>Add Subject ({currentSubjectCount}/{maxSubjects})</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {isAdmin && isJamb && (currentSubjectCount > maxSubjects || currentSubjectCount === 0) && ce?.enrollment_id && (
                          <div className="space-y-3">
                            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                              {currentSubjectCount === 0
                                ? "This JAMB enrollment has no confirmed subjects yet. Match or confirm up to 4 JAMB subjects."
                                : "This JAMB enrollment is over the subject limit. Match the subject list to the linked registration payment."}
                            </p>
                            {jambRepairTarget === `${studentId}:${ce.enrollment_id}` ? (
                              <JambEnrollmentRepairPanel
                                key={jambRepairTarget}
                                apiBase={API_BASE_URL}
                                token={token}
                                studentId={studentId}
                                enrollmentId={ce.enrollment_id}
                                onApplied={({ remaining_count }) => {
                                  setJambRepairTarget(null);
                                  setToast({ type: "success", message: `JAMB corrected. ${remaining_count} confirmed subject(s) kept.` });
                                  fetchStudentDetails();
                                  onUpdate?.();
                                }}
                              />
                            ) : (
                              <button type="button" className="rounded-lg bg-[#123451] px-4 py-2 text-sm font-semibold text-white"
                                onClick={() => setJambRepairTarget(`${studentId}:${ce.enrollment_id}`)}>
                                {currentSubjectCount === 0 ? "Confirm JAMB subjects" : "Match subjects to payment"}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Subjects Registered Under this Course */}
                        {courseSubjects.length > 0 ? (
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {courseSubjects.map((sub, sIdx) => {
                              const sId = typeof sub === 'object' ? (sub?.subject_id || sub?.subject?.id || sub?.id) : sub;
                              const foundSubject = allSubjects.find(s => String(s.id) === String(sId) || String(s.subject_id) === String(sId));
                              const rawSubName = sub?.name || sub?.title || sub?.subject?.name || sub?.subject?.title || foundSubject?.name || foundSubject?.title || `Subject #${sId}`;
                              const subName = rawSubName.toLowerCase() === "furher mathematics" ? "Further Mathematics" : rawSubName;

                              return (
                                <span 
                                  key={sIdx} 
                                  className="px-3 py-1.5 bg-[#BB9E7F]/15 text-[#BB9E7F] dark:text-[#d4b592] rounded-xl text-xs font-bold border border-[#BB9E7F]/30 shadow-xs flex items-center gap-2 group hover:border-[#BB9E7F]/60 transition-all"
                                >
                                  <Icon icon="heroicons:book-open-solid" className="w-3.5 h-3.5 text-[#BB9E7F] shrink-0" />
                                  <span className="truncate max-w-[200px]">{subName}</span>
                                  {isAdmin && (
                                    <div className="flex items-center gap-0.5 ml-1 border-l border-[#BB9E7F]/30 pl-1">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenSwapSubjectModal({
                                          id: sId,
                                          name: subName,
                                        }, {
                                          courseEnrollmentId: ce?.enrollment_id || ce?.id,
                                          courseId: cId,
                                          courseTitle: courseTitle,
                                          courseSlug: ce?.course_information?.slug || ce?.slug || foundCourse?.slug,
                                          availableSubjects: courseAvailableSubjects.length > 0 ? courseAvailableSubjects : allSubjects,
                                          currentEnrolledIds: courseSubjects.map(cs => String(cs?.subject_id || cs?.subject?.id || cs?.id)),
                                        })}
                                        className="p-1 hover:bg-[#BB9E7F]/30 dark:hover:bg-white/10 rounded-md text-[#BB9E7F] dark:text-[#d4b592] hover:text-[#0F2843] dark:hover:text-white transition-all active:scale-90"
                                        title={`Substitute / Swap ${courseTitle} — ${subName}`}
                                      >
                                        <Icon icon="heroicons:arrow-path" className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenRemoveSubjectModal({
                                          id: sId,
                                          name: subName,
                                        }, {
                                          courseEnrollmentId: ce?.enrollment_id || ce?.id,
                                          courseId: cId,
                                          courseTitle: courseTitle,
                                        })}
                                        className="p-1 hover:bg-rose-500/20 rounded-md text-rose-500 hover:text-rose-600 transition-all active:scale-90"
                                        title={`Delete / Remove ${courseTitle} — ${subName}`}
                                      >
                                        <Icon icon="heroicons:trash" className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400 italic">No subjects registered under this course.</p>
                        )}
                      </div>
                    );
                  })}

                  {/* Render any Standalone Subjects not inside course enrollments */}
                  {standaloneSubjects.length > 0 && (
                    <div className="p-4 bg-gray-50/90 dark:bg-gray-800/80 rounded-2xl border border-gray-200/80 dark:border-gray-700/80 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between border-b border-gray-200/60 dark:border-gray-700/60 pb-2.5">
                        <span className="text-xs font-black uppercase tracking-tight text-[#0F2843] dark:text-white">
                          Additional Enrolled Subjects
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0F2843]/10 dark:bg-white/10 text-[#0F2843] dark:text-gray-300">
                          {standaloneSubjects.length}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {standaloneSubjects.map((sub, idx) => {
                          const sId = typeof sub === 'object' ? (sub?.subject_id || sub?.id) : sub;
                          const foundSubject = allSubjects.find(s => String(s.id) === String(sId) || String(s.subject_id) === String(sId));
                          const subName = sub?.title || sub?.name || sub?.subject?.title || sub?.subject?.name || sub?.subject_name || foundSubject?.title || foundSubject?.name || `Subject #${sId}`;
                          return (
                            <span key={idx} className="px-3 py-1.5 bg-[#BB9E7F]/15 text-[#BB9E7F] dark:text-[#d4b592] rounded-xl text-xs font-bold border border-[#BB9E7F]/30 shadow-xs flex items-center gap-2">
                              <Icon icon="heroicons:book-open-solid" className="w-3.5 h-3.5" />
                              <span>{subName}</span>
                              {isAdmin && (
                                <div className="flex items-center gap-0.5 ml-1 border-l border-[#BB9E7F]/30 pl-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSwapSubjectModal({
                                      id: sId,
                                      name: subName,
                                    }, {
                                      courseEnrollmentId: null,
                                      courseId: null,
                                      courseTitle: null,
                                      availableSubjects: allSubjects,
                                      currentEnrolledIds: standaloneSubjects.map(ss => String(typeof ss === 'object' ? (ss?.subject_id || ss?.id) : ss)),
                                    })}
                                    className="p-1 hover:bg-[#BB9E7F]/30 dark:hover:bg-white/10 rounded-md text-[#BB9E7F] dark:text-[#d4b592] hover:text-[#0F2843] dark:hover:text-white transition-all active:scale-90"
                                    title={`Substitute ${subName}`}
                                  >
                                    <Icon icon="heroicons:arrow-path" className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenRemoveSubjectModal({
                                      id: sId,
                                      name: subName,
                                    }, {
                                      courseEnrollmentId: null,
                                      courseId: null,
                                      courseTitle: null,
                                    })}
                                    className="p-1 hover:bg-rose-500/20 rounded-md text-rose-500 hover:text-rose-600 transition-all active:scale-90"
                                    title={`Remove ${subName}`}
                                  >
                                    <Icon icon="heroicons:trash" className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-xl flex items-center justify-center border border-gray-100 dark:border-gray-700">
                  <p className="text-sm font-semibold text-gray-500">No enrolled subjects or courses found</p>
                </div>
              )}
            </div>

            {/* Status */}
            <div className="space-y-6">
              <ModalInput 
                label="Account Status" 
                icon="heroicons:shield-check-solid" 
                name="status" 
                value={isSuspended ? "Suspended" : (student?.account_status || "Active").toUpperCase()} 
                disabled={true}
                className={isSuspended ? "text-red-500" : "text-green-500"}
              />
            </div>

            {/* Payments & Recovery */}
            <div className="space-y-3">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Payments & Recovery</label>
              <StudentPaymentsRecovery 
                studentEmail={studentInfo?.email || student?.email}
                studentTel={studentInfo?.tel || student?.tel}
                initialPayments={paymentsList}
                studentId={studentId} 
                API_BASE_URL={API_BASE_URL} 
                token={token} 
                apiPrefix={apiPrefix} 
                isPreview={isPreview}
                onRecovered={() => {
                  fetchStudentDetails();
                  if (onUpdate) onUpdate();
                }}
              />
            </div>
          </div>
        </div>

        {/* Footer Area with Action Buttons */}
        <div className="px-8 pb-8 flex items-center gap-4">
          <button 
            onClick={() => {
              if (isEditing) {
                setIsEditing(false);
                setProfilePictureFile(null);
                setProfilePreviewUrl(null);
              } else {
                onClose();
              }
            }}
            className="flex-1 py-4 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-black text-sm uppercase tracking-widest rounded-xl shadow-sm hover:shadow-md active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            {isEditing ? "Cancel Edit" : "Close View"}
          </button>
          
          {!isPreview && staffRole !== "advisor" && (
            <button 
              onClick={isEditing ? handleUpdateProfile : () => setIsEditing(true)}
              disabled={submitting}
              className="flex-1 py-4 bg-[#0F2843] dark:bg-white text-white dark:text-[#0F2843] font-black text-sm uppercase tracking-widest rounded-xl shadow-lg hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Edit Profile"}
            </button>
          )}
        </div>

        {/* Suspend/Restore Logic (Floating Button Overlay) */}
        {!isPreview && staffRole !== "advisor" && (
          <button 
              onClick={isSuspended ? handleRestore : handleSuspend}
              disabled={submitting}
              className={`absolute top-8 right-8 px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg shadow-sm transition-all active:scale-95 ${
                  isSuspended 
                  ? "bg-green-50 text-green-600 border border-green-200 hover:bg-green-100 hover:shadow-md" 
                  : "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 hover:shadow-md"
              }`}
          >
              {submitting ? "Processing..." : isSuspended ? "Restore Student" : "Suspend Student"}
          </button>
        )}
      </div>

      {/* MODAL: ADD / LINK GUARDIAN */}
      {showGuardianModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-md px-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#131320] w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl border border-gray-200 dark:border-gray-700 space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0F2843] text-white flex items-center justify-center">
                  <Icon icon="heroicons:user-group-solid" className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#0F2843] dark:text-white uppercase tracking-tight">Add Guardian</h3>
                  <p className="text-[11px] text-gray-400 font-bold">Link or register a guardian for {studentInfo?.firstname}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowGuardianModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
              >
                <Icon icon="heroicons:x-mark-20-solid" className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex rounded-xl bg-gray-100 dark:bg-gray-800 p-1">
              <button
                type="button"
                onClick={() => setGuardianMode("existing")}
                className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                  guardianMode === "existing"
                    ? "bg-[#0F2843] text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
                }`}
              >
                Select Existing
              </button>
              <button
                type="button"
                onClick={() => setGuardianMode("new")}
                className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                  guardianMode === "new"
                    ? "bg-[#0F2843] text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
                }`}
              >
                Create New
              </button>
            </div>

            <form onSubmit={handleAddGuardian} className="space-y-4">
              {guardianMode === "existing" ? (
                <div>
                  <label className="text-[11px] font-bold text-gray-400 ml-1 block mb-1.5">Choose Registered Guardian</label>
                  <select
                    value={selectedGuardianId}
                    onChange={(e) => setSelectedGuardianId(e.target.value)}
                    required
                    className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                  >
                    <option value="" disabled>Select guardian from directory...</option>
                    {allGuardians.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.firstname} {g.surname} ({g.email || g.tel || `#${g.id}`})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">First Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Adebayo"
                        required
                        value={newGuardianForm.firstname}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, firstname: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Surname *</label>
                      <input
                        type="text"
                        placeholder="e.g. Ogunlesi"
                        required
                        value={newGuardianForm.surname}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, surname: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Email Address</label>
                      <input
                        type="email"
                        placeholder="e.g. guardian@example.com"
                        value={newGuardianForm.email}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Phone Number</label>
                      <input
                        type="tel"
                        placeholder="e.g. 08012345678"
                        value={newGuardianForm.tel}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, tel: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Gender *</label>
                      <select
                        value={newGuardianForm.gender}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, gender: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="others">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={newGuardianForm.date_of_birth}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, date_of_birth: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Location (State/Country)</label>
                      <input
                        type="text"
                        placeholder="e.g. Lagos, Nigeria"
                        value={newGuardianForm.location}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, location: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 ml-1 block mb-1">Residential Address</label>
                      <input
                        type="text"
                        placeholder="e.g. 12 Broad Street, Ikeja"
                        value={newGuardianForm.address}
                        onChange={(e) => setNewGuardianForm(prev => ({ ...prev, address: e.target.value }))}
                        className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-gray-400 ml-1 block mb-1.5">Relationship to Student</label>
                <select
                  value={guardianRelationship}
                  onChange={(e) => setGuardianRelationship(e.target.value)}
                  className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                >
                  <option value="parent">Parent</option>
                  <option value="relative">Relative</option>
                  <option value="other">Other / Guardian</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setShowGuardianModal(false)}
                  className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-black text-xs uppercase rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-[#0F2843] hover:bg-[#09314F] text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {actionLoading ? "Linking..." : "Link Guardian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSIGN ADVISOR */}
      {showAdvisorModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-md px-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#131320] w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl border border-gray-200 dark:border-gray-700 space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                  <Icon icon="heroicons:academic-cap-solid" className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#0F2843] dark:text-white uppercase tracking-tight">Assign Advisor</h3>
                  <p className="text-[11px] text-gray-400 font-bold">Assign an academic advisor to {studentInfo?.firstname}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowAdvisorModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
              >
                <Icon icon="heroicons:x-mark-20-solid" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignAdvisor} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-gray-400 ml-1 block mb-1.5">Select Advisor</label>
                <select
                  value={selectedAdvisorId}
                  onChange={(e) => setSelectedAdvisorId(e.target.value)}
                  required
                  className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                >
                  <option value="" disabled>Choose advisor from staff directory...</option>
                  {allAdvisors.map((adv) => (
                    <option key={adv.id} value={adv.id}>
                      {adv.firstname} {adv.surname} ({adv.email || `Staff ID: ${adv.staff_id}`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-400 ml-1 block mb-1.5">Advisory Role Designation</label>
                <input
                  type="text"
                  value={advisorRole}
                  onChange={(e) => setAdvisorRole(e.target.value)}
                  placeholder="e.g. Primary Advisor, Career Advisor"
                  className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setShowAdvisorModal(false)}
                  className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-black text-xs uppercase rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {actionLoading ? "Assigning..." : "Assign Advisor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: MANAGE ENROLLED SUBJECT (ADD, SUBSTITUTE, REMOVE - ADMIN ONLY) */}
      {subjectModalAction && (targetCourseForSubject || targetSubjectToActOn) && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-md px-4 animate-in fade-in">
          <div className="bg-white dark:bg-[#131320] w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl border border-gray-200 dark:border-gray-700 space-y-6 text-[#0F2843] dark:text-gray-100">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                  subjectModalAction === 'add'
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    : subjectModalAction === 'remove'
                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                }`}>
                  <Icon 
                    icon={
                      subjectModalAction === 'add' 
                        ? "heroicons:plus-circle-20-solid" 
                        : subjectModalAction === 'remove' 
                        ? "heroicons:trash-20-solid" 
                        : "heroicons:arrow-path-rounded-square-20-solid"
                    } 
                    className="w-5 h-5" 
                  />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight">
                    {subjectModalAction === 'add' && "Add Subject to Enrollment"}
                    {subjectModalAction === 'swap' && "Substitute Enrolled Subject"}
                    {subjectModalAction === 'remove' && "Remove Subject from Enrollment"}
                  </h3>
                  <p className="text-[11px] text-gray-400 font-bold">
                    {targetCourseForSubject?.courseTitle ? `${targetCourseForSubject.courseTitle} • ` : ""}
                    Student: {studentInfo?.firstname || "student"}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setSubjectModalAction(null);
                  setTargetCourseForSubject(null);
                  setTargetSubjectToActOn(null);
                  setSelectedSubjectId("");
                  setSubjectActionReason("");
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
              >
                <Icon icon="heroicons:x-mark-20-solid" className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubjectAction} className="space-y-4">
              {/* If Swap or Remove: Show subject being removed/disenrolled */}
              {(subjectModalAction === 'swap' || subjectModalAction === 'remove') && targetSubjectToActOn && (
                <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 rounded-2xl">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      <Icon icon="heroicons:minus-circle-solid" className="w-3.5 h-3.5" />
                      <span>{subjectModalAction === 'swap' ? "Subject Being Replaced" : "Subject to be Removed"}</span>
                    </div>
                    {targetCourseForSubject?.courseTitle && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-200/60 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                        {targetCourseForSubject.courseTitle}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-extrabold text-rose-900 dark:text-rose-200">
                    {targetCourseForSubject?.courseTitle ? `${targetCourseForSubject.courseTitle} — ` : ""}{targetSubjectToActOn.name}
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                    {subjectModalAction === 'swap'
                      ? `The student will be disenrolled from all active sessions and unsubmitted assessments for this subject under ${targetCourseForSubject?.courseTitle || 'this course'}.`
                      : `The student will be disenrolled from all active classes and unsubmitted assessments for this subject under ${targetCourseForSubject?.courseTitle || 'this course'}. Historical submissions and grades are preserved.`}
                  </p>
                </div>
              )}

              {/* Add Subject Info / Limit Banner */}
              {subjectModalAction === 'add' && targetCourseForSubject && (
                <div className="flex items-center justify-between p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                      <Icon icon="heroicons:information-circle-solid" className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-emerald-950 dark:text-emerald-200">
                        Curriculum Limit: {targetCourseForSubject.isJamb ? "JAMB (Maximum 4 Subjects)" : "O-Levels (Maximum 9 Subjects)"}
                      </p>
                      <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                        Student currently has {targetCourseForSubject.currentSubjectCount ?? 0} subject{(targetCourseForSubject.currentSubjectCount ?? 0) === 1 ? '' : 's'} enrolled.
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-black bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    {(targetCourseForSubject.currentSubjectCount ?? 0) + 1} / {targetCourseForSubject.maxSubjects ?? (targetCourseForSubject.isJamb ? 4 : 9)}
                  </span>
                </div>
              )}

              {/* If Add or Swap: Show subject selection */}
              {(subjectModalAction === 'add' || subjectModalAction === 'swap') && (
                <div>
                  <div className="flex items-center justify-between mb-1.5 ml-1">
                    <label className="text-[11px] font-bold text-gray-400">
                      {subjectModalAction === 'add' ? "Select Subject to Add *" : `Select Replacement Subject ${targetCourseForSubject?.courseTitle ? `for ${targetCourseForSubject.courseTitle}` : ""} *`}
                    </label>
                    {targetCourseForSubject?.courseTitle && (
                      <span className="text-[10px] text-gray-400 font-bold">
                        Course: {targetCourseForSubject.courseTitle}
                      </span>
                    )}
                  </div>
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    required
                    className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3.5 text-sm font-semibold text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none"
                  >
                    <option value="" disabled>Choose subject from curriculum...</option>
                    {availableActionSubjects.map((s) => {
                      const rawName = s.name || s.title || "";
                      const cleanedName = rawName.toLowerCase() === "furher mathematics" ? "Further Mathematics" : rawName;
                      const displayName = targetCourseForSubject?.courseTitle ? `${targetCourseForSubject.courseTitle} — ${cleanedName}` : cleanedName;
                      return (
                        <option key={s.id} value={s.id}>
                          {displayName}
                        </option>
                      );
                    })}
                  </select>
                  {availableActionSubjects.length === 0 && (
                    <p className="text-[10px] text-amber-500 mt-1 ml-1">
                      No other unassigned subjects available for {targetCourseForSubject?.courseTitle || 'this course'}.
                    </p>
                  )}
                </div>
              )}

              {/* Mandatory Reason */}
              <div>
                <div className="flex items-center justify-between mb-1.5 ml-1">
                  <label className="text-[11px] font-bold text-gray-400">
                    Mandatory Reason for {subjectModalAction === 'add' ? 'Addition' : (subjectModalAction === 'remove' ? 'Removal' : 'Substitution')} *
                  </label>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                    Visible to Student
                  </span>
                </div>
                <textarea
                  value={subjectActionReason}
                  onChange={(e) => setSubjectActionReason(e.target.value)}
                  required
                  rows={3}
                  placeholder={
                    subjectModalAction === 'add'
                      ? `Explain why this subject is being added to ${studentInfo?.firstname || 'the student'}'s enrollment (e.g. Student selected 3 subjects at registration because 4th was unavailable, adding the 4th now)...`
                      : subjectModalAction === 'remove'
                      ? `Explain why this subject is being removed from ${studentInfo?.firstname || 'the student'}'s enrollment (e.g. Student requested removal of subject combination)...`
                      : `Explain why this subject change was requested (e.g. Student requested switch to replacement subject)...`
                  }
                  className="w-full bg-[#fcfcfc] dark:bg-[#1a1a2e] border border-gray-200 dark:border-gray-700 rounded-xl p-3.5 text-sm font-medium text-gray-700 dark:text-gray-200 focus:border-[#0F2843] outline-none resize-none"
                />
                <p className="text-[10px] text-gray-400 ml-1 mt-1">
                  This note is audited and will be shown to {studentInfo?.firstname || "the student"} in a notification popup upon their next login.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubjectModalAction(null);
                    setTargetCourseForSubject(null);
                    setTargetSubjectToActOn(null);
                    setSelectedSubjectId("");
                    setSubjectActionReason("");
                  }}
                  className="flex-1 py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    actionLoading || 
                    subjectActionReason.trim().length < 5 ||
                    ((subjectModalAction === 'add' || subjectModalAction === 'swap') && !selectedSubjectId)
                  }
                  className={`flex-1 py-3 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg hover:shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 ${
                    subjectModalAction === 'add'
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : subjectModalAction === 'remove'
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-[#0F2843] dark:bg-white dark:text-[#0F2843]"
                  }`}
                >
                  {actionLoading ? "Processing..." : (
                    <>
                      <Icon 
                        icon={
                          subjectModalAction === 'add' 
                            ? "heroicons:plus-solid" 
                            : subjectModalAction === 'remove' 
                            ? "heroicons:trash-solid" 
                            : "heroicons:arrow-path"
                        } 
                        className="w-4 h-4" 
                      />
                      <span>
                        {subjectModalAction === 'add' && "Confirm & Add Subject"}
                        {subjectModalAction === 'swap' && "Confirm Substitution"}
                        {subjectModalAction === 'remove' && "Confirm & Remove Subject"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}