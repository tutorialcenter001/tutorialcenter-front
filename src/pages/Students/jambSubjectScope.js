const asId = (value) => {
  const id = String(value ?? "").trim();
  return /^[1-9]\d*$/.test(id) ? id : "";
};
const subjectName = (value) => String(value ?? "").trim().toLowerCase();

export function isJambCourse(course) {
  return [course?.title, course?.name, course?.course_name, course?.course?.title, course?.course?.name]
    .some((title) => /jamb/i.test(String(title ?? "")));
}

export function getJambRegisteredSubjects(course) {
  const registered = new Map();
  const rows = Array.isArray(course?.subjects) ? course.subjects : [];
  for (const row of rows) {
    const id = asId(row?.subject_id ?? row?.subject?.id ?? row?.id);
    if (!id || registered.has(id)) continue;
    registered.set(id, { ...row, ...row.subject, id });
  }
  return [...registered.values()];
}

export function getLinkedJambPaymentSubjects(payment, courseId, now = new Date()) {
  const enrollment = payment?.enrollment;
  const linkedId = asId(payment?.course_enrollment_id);
  const wantedCourseId = asId(courseId);
  if (!wantedCourseId || !linkedId || asId(enrollment?.id) !== linkedId ||
      asId(enrollment?.course_id ?? enrollment?.course?.id) !== wantedCourseId ||
      String(enrollment?.status ?? "").toLowerCase() !== "active" || enrollment?.deleted_at) return [];
  const expires = enrollment.end_date ? new Date(enrollment.end_date) : null;
  if (expires && (!Number.isFinite(expires.getTime()) || expires < now)) return [];
  return getJambRegisteredSubjects(enrollment);
}

export function getJambSubjectScope(course, availableExams) {
  const subjects = getJambRegisteredSubjects(course);
  const courseId = asId(course?.course_id ?? course?.course?.id);
  const byId = new Map(subjects.map((subject) => [subject.id, subject]));
  const byName = new Map();
  const examsBySubject = new Map();
  for (const subject of subjects) {
    const name = subjectName(subject.name || subject.title);
    if (name) byName.set(name, byName.has(name) ? null : subject);
  }
  for (const exam of Array.isArray(availableExams) ? availableExams : []) {
    const examSubjectId = asId(exam?.subject_id ?? exam?.subject?.id);
    const examCourseId = asId(exam?.exam_body?.course_id ?? exam?.examBody?.course_id);
    if (!examSubjectId || !courseId || examCourseId !== courseId) continue;
    if (!asId(exam?.exam_year_id ?? exam?.exam_year?.id ?? exam?.id)) continue;
    if (exam.questions_count != null && Number(exam.questions_count) === 0) continue;
    // Laravel supports older, same-name subject records within the same course.
    // Keep the enrolled ID/label on the card and only accept an unambiguous alias.
    const subject = byId.get(examSubjectId) ||
      byName.get(subjectName(exam.subject?.name || exam.subject?.title));
    if (!subject) continue;
    const exams = examsBySubject.get(subject.id) || [];
    exams.push(exam);
    examsBySubject.set(subject.id, exams);
  }
  return {
    available: subjects.filter((subject) => examsBySubject.has(subject.id)),
    unavailable: subjects.filter((subject) => !examsBySubject.has(subject.id)),
    examsBySubject,
  };
}
