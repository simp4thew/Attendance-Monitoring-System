import { CheckCheck, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { StatTile } from '../components/ui/StatTile';
import { StatusSelect } from '../components/ui/StatusSelect';
import { BLUEPRINT_LIMITS, getTodayIsoDate } from '../lib/validation';
import { markAllStudentsPresent, upsertAttendanceRecord } from '../services/attendanceService';
import type {
  AppRoute,
  AttendanceRecord,
  AttendanceStatus,
  Course,
  Student,
} from '../types/attendance';

interface RollCallViewProps {
  uid: string;
  courses: Course[];
  students: Student[];
  attendance: AttendanceRecord[];
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function RollCallView({
  uid,
  courses,
  students,
  attendance,
  selectedCourseId,
  onSelectCourse,
  onNavigate,
}: RollCallViewProps) {
  const [sessionDate, setSessionDate] = useState<string>(getTodayIsoDate());
  const [searchQuery, setSearchQuery] = useState('');
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const activeCourseId = useMemo(() => {
    if (selectedCourseId && courses.some((c) => c.id === selectedCourseId)) {
      return selectedCourseId;
    }
    return courses[0]?.id ?? '';
  }, [selectedCourseId, courses]);

  useEffect(() => {
    if (activeCourseId && activeCourseId !== selectedCourseId) {
      onSelectCourse(activeCourseId);
    }
  }, [activeCourseId, selectedCourseId, onSelectCourse]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === activeCourseId) ?? null,
    [courses, activeCourseId]
  );

  const courseStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (s.courseId !== activeCourseId || s.status !== 'active') return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentNumber.toLowerCase().includes(q) ||
        s.section.toLowerCase().includes(q)
      );
    });
  }, [students, activeCourseId, searchQuery]);

  const allActiveCourseStudents = useMemo(
    () => students.filter((s) => s.courseId === activeCourseId && s.status === 'active'),
    [students, activeCourseId]
  );

  const sessionRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of attendance) {
      if (rec.courseId === activeCourseId && rec.date === sessionDate) {
        map.set(rec.studentId, rec);
      }
    }
    return map;
  }, [attendance, activeCourseId, sessionDate]);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    sessionRecordMap.forEach((rec, studentId) => {
      nextDrafts[studentId] = rec.remarks;
    });
    setRemarkDrafts(nextDrafts);
  }, [sessionRecordMap]);

  const tally = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;
    allActiveCourseStudents.forEach((s) => {
      const rec = sessionRecordMap.get(s.id);
      if (!rec) return;
      if (rec.status === 'present') present += 1;
      else if (rec.status === 'late') late += 1;
      else if (rec.status === 'absent') absent += 1;
      else if (rec.status === 'excused') excused += 1;
    });
    const marked = present + late + absent + excused;
    return {
      total: allActiveCourseStudents.length,
      marked,
      present,
      late,
      absent,
      excused,
    };
  }, [allActiveCourseStudents, sessionRecordMap]);

  const handleStatusChange = async (student: Student, status: AttendanceStatus) => {
    if (!activeCourseId || !BLUEPRINT_LIMITS.datePattern.test(sessionDate)) {
      setFeedback({ variant: 'error', message: 'Please select a valid course and session date.' });
      return;
    }

    setSavingStudentId(student.id);
    setFeedback(null);
    const existing = sessionRecordMap.get(student.id);
    const remarks = remarkDrafts[student.id] ?? existing?.remarks ?? '';

    try {
      await upsertAttendanceRecord(
        uid,
        {
          courseId: activeCourseId,
          studentId: student.id,
          studentNumber: student.studentNumber,
          studentName: student.fullName,
          date: sessionDate,
          status,
          remarks,
        },
        existing
      );
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to save attendance entry.',
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleSaveRemark = async (student: Student) => {
    const existing = sessionRecordMap.get(student.id);
    const draft = (remarkDrafts[student.id] ?? '').trim();
    if (!existing && !draft) return;
    if (existing && existing.remarks === draft) return;

    setSavingStudentId(student.id);
    setFeedback(null);
    try {
      await upsertAttendanceRecord(
        uid,
        {
          courseId: activeCourseId,
          studentId: student.id,
          studentNumber: student.studentNumber,
          studentName: student.fullName,
          date: sessionDate,
          status: existing?.status ?? 'present',
          remarks: draft,
        },
        existing
      );
      setFeedback({
        variant: 'success',
        message: `Saved note for ${student.fullName}.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to save remark.',
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleMarkAllPresent = async () => {
    if (!activeCourseId || allActiveCourseStudents.length === 0) return;
    if (!BLUEPRINT_LIMITS.datePattern.test(sessionDate)) {
      setFeedback({ variant: 'error', message: 'Please pick a valid session date.' });
      return;
    }
    setBulkSaving(true);
    setFeedback(null);
    try {
      await markAllStudentsPresent(
        uid,
        activeCourseId,
        sessionDate,
        allActiveCourseStudents,
        sessionRecordMap
      );
      setFeedback({
        variant: 'success',
        message: `Marked all ${allActiveCourseStudents.length} active students as Present for ${sessionDate}.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Bulk roll call update failed.',
      });
    } finally {
      setBulkSaving(false);
    }
  };

  if (courses.length === 0) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">No courses available for roll call</h1>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Create a course and add students to its roster before recording daily attendance.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            Go to Courses
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Daily Roll Call</h1>
          {activeCourse && (
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-mono font-medium text-slate-800">{activeCourse.code}</span> ·{' '}
              {activeCourse.title} · {activeCourse.schedule}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={bulkSaving || allActiveCourseStudents.length === 0}
          onClick={() => void handleMarkAllPresent()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          <CheckCheck className="w-4 h-4" aria-hidden="true" />
          <span>{bulkSaving ? 'Marking all...' : 'Mark All Present'}</span>
        </button>
      </section>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Session Toolbar */}
      <section
        aria-label="Session controls"
        className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="roll-course-select" className="text-xs font-semibold text-slate-600">
            Course Section
          </label>
          <select
            id="roll-course-select"
            value={activeCourseId}
            onChange={(e) => onSelectCourse(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 min-h-[40px] focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="roll-date-input" className="text-xs font-semibold text-slate-600">
            Session Date
          </label>
          <input
            id="roll-date-input"
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono min-h-[40px] focus-visible:outline-2 focus-visible:outline-blue-700"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="roll-search-input" className="text-xs font-semibold text-slate-600">
            Filter Roster
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="roll-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or ID..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 min-h-[40px] focus-visible:outline-2 focus-visible:outline-blue-700"
            />
          </div>
        </div>
      </section>

      {/* Session Tally */}
      <section aria-label="Session tally" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatTile label="Marked" value={`${tally.marked} / ${tally.total}`} />
        <StatTile label="Present" value={tally.present} tone="success" />
        <StatTile label="Late" value={tally.late} tone="warning" />
        <StatTile label="Absent / Excused" value={`${tally.absent} / ${tally.excused}`} tone="danger" />
      </section>

      {/* Student Roll List */}
      {allActiveCourseStudents.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No active students in this course
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Enroll students into {activeCourse?.code ?? 'this course'} from the Roster view to take
            attendance.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('roster')}
            className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            Enroll Students
          </button>
        </section>
      ) : courseStudents.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-lg p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">No matching students</h2>
          <p className="mt-1 text-sm text-slate-600">
            Clear your search filter to view all {allActiveCourseStudents.length} students.
          </p>
        </section>
      ) : (
        <section aria-label="Student attendance sheet" className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {courseStudents.map((student) => {
            const record = sessionRecordMap.get(student.id);
            const isSaving = savingStudentId === student.id;
            const draftRemark = remarkDrafts[student.id] ?? '';

            return (
              <div
                key={student.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {student.studentNumber}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{student.fullName}</span>
                    <span className="text-xs text-slate-500">· {student.section}</span>
                  </div>
                  {isSaving && (
                    <p className="mt-1 text-xs text-blue-700 font-medium">Saving to Firestore...</p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <StatusSelect
                    value={record?.status ?? null}
                    onChange={(status) => void handleStatusChange(student, status)}
                    disabled={isSaving || bulkSaving}
                    studentName={student.fullName}
                  />

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Remarks for ${student.fullName}`}
                      value={draftRemark}
                      maxLength={BLUEPRINT_LIMITS.attendance.remarksMax}
                      placeholder="Optional note..."
                      onChange={(e) =>
                        setRemarkDrafts((prev) => ({ ...prev, [student.id]: e.target.value }))
                      }
                      onBlur={() => void handleSaveRemark(student)}
                      className="w-full sm:w-44 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 min-h-[36px] focus-visible:outline-2 focus-visible:outline-blue-700"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
