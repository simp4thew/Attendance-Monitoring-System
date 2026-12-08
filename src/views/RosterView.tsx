import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataColumn } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { StatusText } from '../components/ui/StatusSelect';
import { BLUEPRINT_LIMITS, validateStudentForm } from '../lib/validation';
import {
  createStudent,
  deleteStudentCascade,
  updateStudent,
} from '../services/attendanceService';
import type {
  AppRoute,
  AttendanceRecord,
  Course,
  Student,
  StudentEnrollmentStatus,
  StudentFormValues,
  ValidationErrors,
} from '../types/attendance';

interface RosterViewProps {
  uid: string;
  courses: Course[];
  students: Student[];
  attendance: AttendanceRecord[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

const EMPTY_FORM: StudentFormValues = {
  studentNumber: '',
  fullName: '',
  email: '',
  courseId: '',
  section: '',
  status: 'active',
};

export function RosterView({
  uid,
  courses,
  students,
  attendance,
  loading,
  onNavigate,
}: RosterViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentEnrollmentStatus>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formValues, setFormValues] = useState<StudentFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<ValidationErrors<StudentFormValues>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const courseLookup = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (courseFilter !== 'all' && s.courseId !== courseFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentNumber.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.section.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, courseFilter, statusFilter]);

  const openCreateForm = () => {
    setEditingStudent(null);
    setFormValues({
      ...EMPTY_FORM,
      courseId: courses[0]?.id ?? '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditForm = (student: Student) => {
    setEditingStudent(student);
    setFormValues({
      studentNumber: student.studentNumber,
      fullName: student.fullName,
      email: student.email,
      courseId: student.courseId,
      section: student.section,
      status: student.status,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors = validateStudentForm(formValues);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.id, formValues);
        setFeedback({
          variant: 'success',
          message: `Updated roster record for ${formValues.fullName.trim()}.`,
        });
      } else {
        await createStudent(uid, formValues);
        setFeedback({
          variant: 'success',
          message: `Enrolled ${formValues.fullName.trim()} into the roster.`,
        });
      }
      setFormOpen(false);
      setEditingStudent(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to save student record.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteStudentCascade(uid, deleteTarget.id);
      setFeedback({
        variant: 'success',
        message: `Removed ${deleteTarget.fullName} and associated attendance logs.`,
      });
      if (historyStudent?.id === deleteTarget.id) {
        setHistoryStudent(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete student.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const historyRecords = useMemo(() => {
    if (!historyStudent) return [];
    return attendance.filter((r) => r.studentId === historyStudent.id);
  }, [historyStudent, attendance]);

  const columns: DataColumn<Student>[] = [
    {
      key: 'studentNumber',
      header: 'Student ID',
      sortValue: (s) => s.studentNumber,
      render: (s) => <span className="font-mono text-xs font-semibold text-slate-900">{s.studentNumber}</span>,
    },
    {
      key: 'fullName',
      header: 'Name & Email',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <button
            type="button"
            onClick={() => setHistoryStudent(s)}
            className="font-medium text-slate-900 hover:text-blue-700 text-left focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {s.fullName}
          </button>
          <p className="text-xs text-slate-500">{s.email}</p>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course & Section',
      sortValue: (s) => courseLookup.get(s.courseId)?.code ?? '',
      render: (s) => {
        const course = courseLookup.get(s.courseId);
        return (
          <div className="text-xs">
            <p className="font-medium text-slate-800">
              {course ? `${course.code} · ${course.title}` : 'Unassigned'}
            </p>
            <p className="text-slate-500">{s.section}</p>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (s) => s.status,
      render: (s) => (
        <span
          className={`text-xs font-medium ${
            s.status === 'active' ? 'text-green-700' : 'text-slate-500'
          }`}
        >
          {s.status === 'active' ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditForm(s)}
            aria-label={`Edit ${s.fullName}`}
            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-100 rounded transition-colors"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(s)}
            aria-label={`Delete ${s.fullName}`}
            className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Student Roster</h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, and organize enrolled students across your courses.
          </p>
        </div>

        <button
          type="button"
          disabled={courses.length === 0}
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Enroll Student</span>
        </button>
      </section>

      {courses.length === 0 && (
        <AlertBanner
          variant="info"
          title="Course required"
          message="Create at least one course section before enrolling students."
        />
      )}

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {formOpen && (
        <section
          aria-labelledby="student-form-heading"
          className="bg-white border border-slate-200 rounded-lg p-6"
        >
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 id="student-form-heading" className="text-lg font-semibold text-slate-900">
              {editingStudent ? `Edit ${editingStudent.fullName}` : 'Enroll New Student'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Student ID Number"
              required
              value={formValues.studentNumber}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, studentNumber: val }));
                if (formErrors.studentNumber) {
                  setFormErrors((prev) => ({ ...prev, studentNumber: undefined }));
                }
              }}
              placeholder="e.g., 2026-0148"
              maxLength={BLUEPRINT_LIMITS.student.studentNumberMax}
              error={formErrors.studentNumber}
            />

            <FormField
              label="Full Name"
              required
              value={formValues.fullName}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, fullName: val }));
                if (formErrors.fullName) {
                  setFormErrors((prev) => ({ ...prev, fullName: undefined }));
                }
              }}
              placeholder="e.g., Sophia Alvarez"
              maxLength={BLUEPRINT_LIMITS.student.fullNameMax}
              error={formErrors.fullName}
            />

            <FormField
              label="Institutional Email"
              type="email"
              required
              value={formValues.email}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, email: val }));
                if (formErrors.email) {
                  setFormErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="e.g., sophia.alvarez@campus.edu"
              maxLength={BLUEPRINT_LIMITS.student.emailMax}
              error={formErrors.email}
            />

            <FormField
              as="select"
              label="Assigned Course"
              required
              value={formValues.courseId}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, courseId: val }));
                if (formErrors.courseId) {
                  setFormErrors((prev) => ({ ...prev, courseId: undefined }));
                }
              }}
              placeholder="Select a course..."
              options={courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.title}` }))}
              error={formErrors.courseId}
            />

            <FormField
              label="Section / Cohort"
              required
              value={formValues.section}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, section: val }));
                if (formErrors.section) {
                  setFormErrors((prev) => ({ ...prev, section: undefined }));
                }
              }}
              placeholder="e.g., BSCS-2A"
              maxLength={BLUEPRINT_LIMITS.student.sectionMax}
              error={formErrors.section}
            />

            <FormField
              as="select"
              label="Enrollment Status"
              required
              value={formValues.status}
              onChange={(val) =>
                setFormValues((prev) => ({
                  ...prev,
                  status: val === 'inactive' ? 'inactive' : 'active',
                }))
              }
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />

            <div className="md:col-span-2 flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md min-h-[40px] disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingStudent ? 'Save Changes' : 'Enroll Student'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filters */}
      <section
        aria-label="Filter roster"
        className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search students"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, ID, email, or section..."
            className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 min-h-[40px] focus-visible:outline-2 focus-visible:outline-blue-700"
          />
        </div>

        <select
          aria-label="Filter by course"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 min-h-[40px] focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Filter by enrollment status">
          {(['all', 'active', 'inactive'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setStatusFilter(opt)}
              className={`flex-1 px-3 py-1.5 text-xs font-medium rounded transition-colors capitalize ${
                statusFilter === opt
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </section>

      <DataTable
        rows={filteredStudents}
        columns={columns}
        getRowKey={(s) => s.id}
        loading={loading}
        caption="Enrolled student roster"
        emptyTitle={students.length === 0 ? 'No students enrolled yet' : 'No matching students'}
        emptyDescription={
          students.length === 0
            ? 'Enroll your first student into a course to begin tracking attendance.'
            : 'Adjust your search or course filter to view other students.'
        }
        emptyAction={
          students.length === 0 && courses.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Create First Course
            </button>
          ) : students.length === 0 ? (
            <button
              type="button"
              onClick={openCreateForm}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Enroll Student
            </button>
          ) : undefined
        }
      />

      {historyStudent && (
        <section
          aria-labelledby="student-history-title"
          className="bg-white border border-slate-200 rounded-lg p-6"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 id="student-history-title" className="text-lg font-semibold text-slate-900">
                Attendance History · {historyStudent.fullName}
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                {historyStudent.studentNumber} · {historyStudent.section} ·{' '}
                {historyRecords.length} session(s) logged
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoryStudent(null)}
              aria-label="Close student history"
              className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {historyRecords.length === 0 ? (
            <p className="text-sm text-slate-600">No attendance entries logged for this student yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {historyRecords.slice(0, 15).map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-mono text-xs text-slate-700">{rec.date}</span>
                    {rec.remarks && <p className="text-xs text-slate-500 mt-0.5">{rec.remarks}</p>}
                  </div>
                  <StatusText status={rec.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove student from roster?"
        description={
          deleteTarget
            ? `This will permanently delete ${deleteTarget.fullName} (${deleteTarget.studentNumber}) and their attendance records from Firestore.`
            : ''
        }
        confirmLabel="Delete Student"
        isBusy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
