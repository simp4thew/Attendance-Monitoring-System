import { ArrowRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataColumn } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { BLUEPRINT_LIMITS, validateCourseForm } from '../lib/validation';
import { createCourse, deleteCourseCascade, updateCourse } from '../services/attendanceService';
import type {
  Course,
  CourseFormValues,
  Student,
  ValidationErrors,
} from '../types/attendance';

interface CoursesViewProps {
  uid: string;
  defaultInstructorName: string;
  courses: Course[];
  students: Student[];
  loading: boolean;
  onOpenRollForCourse: (courseId: string) => void;
}

const EMPTY_FORM: CourseFormValues = {
  code: '',
  title: '',
  schedule: '',
  room: '',
  semester: 'Term 2 2026',
  instructorName: '',
};

export function CoursesView({
  uid,
  defaultInstructorName,
  courses,
  students,
  loading,
  onOpenRollForCourse,
}: CoursesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [formValues, setFormValues] = useState<CourseFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<ValidationErrors<CourseFormValues>>({});
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const enrolledCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      map.set(s.courseId, (map.get(s.courseId) ?? 0) + 1);
    }
    return map;
  }, [students]);

  const openCreateForm = () => {
    setEditingCourse(null);
    setFormValues({
      ...EMPTY_FORM,
      instructorName: defaultInstructorName,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditForm = (course: Course) => {
    setEditingCourse(course);
    setFormValues({
      code: course.code,
      title: course.title,
      schedule: course.schedule,
      room: course.room,
      semester: course.semester,
      instructorName: course.instructorName,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errors = validateCourseForm(formValues);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (editingCourse) {
        await updateCourse(editingCourse.id, formValues);
        setFeedback({
          variant: 'success',
          message: `Updated ${formValues.code.trim()} — ${formValues.title.trim()}.`,
        });
      } else {
        await createCourse(uid, formValues);
        setFeedback({
          variant: 'success',
          message: `Created course ${formValues.code.trim()} — ${formValues.title.trim()}.`,
        });
      }
      setFormOpen(false);
      setEditingCourse(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to save course.',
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
      await deleteCourseCascade(uid, deleteTarget.id);
      setFeedback({
        variant: 'success',
        message: `Deleted ${deleteTarget.code} and its linked roster/attendance records.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete course.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataColumn<Course>[] = [
    {
      key: 'code',
      header: 'Code',
      sortValue: (c) => c.code,
      render: (c) => <span className="font-mono text-xs font-semibold text-slate-900">{c.code}</span>,
    },
    {
      key: 'title',
      header: 'Course Title',
      sortValue: (c) => c.title,
      render: (c) => (
        <div>
          <p className="font-medium text-slate-900">{c.title}</p>
          <p className="text-xs text-slate-500">
            {c.instructorName} · {c.semester}
          </p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule & Room',
      render: (c) => (
        <div className="text-xs">
          <p className="text-slate-800 font-medium">{c.schedule}</p>
          <p className="text-slate-500">{c.room}</p>
        </div>
      ),
    },
    {
      key: 'students',
      header: 'Students',
      align: 'right',
      sortValue: (c) => enrolledCounts.get(c.id) ?? 0,
      render: (c) => <span className="font-mono text-sm text-slate-900">{enrolledCounts.get(c.id) ?? 0}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenRollForCourse(c.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded transition-colors whitespace-nowrap"
          >
            <span>Roll</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => openEditForm(c)}
            aria-label={`Edit ${c.code}`}
            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-100 rounded transition-colors"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(c)}
            aria-label={`Delete ${c.code}`}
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Courses &amp; Sections</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure course sections, meeting schedules, and assigned instructors.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Course</span>
        </button>
      </section>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {formOpen && (
        <section
          aria-labelledby="course-form-heading"
          className="bg-white border border-slate-200 rounded-lg p-6"
        >
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 id="course-form-heading" className="text-lg font-semibold text-slate-900">
              {editingCourse ? `Edit ${editingCourse.code}` : 'Create Course Section'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close course form"
              className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Course Code"
              required
              value={formValues.code}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, code: val }));
                if (formErrors.code) setFormErrors((prev) => ({ ...prev, code: undefined }));
              }}
              placeholder="e.g., CS-204"
              maxLength={BLUEPRINT_LIMITS.course.codeMax}
              error={formErrors.code}
            />

            <FormField
              label="Course Title"
              required
              value={formValues.title}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, title: val }));
                if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., Web Systems & Technologies"
              maxLength={BLUEPRINT_LIMITS.course.titleMax}
              error={formErrors.title}
            />

            <FormField
              label="Schedule"
              required
              value={formValues.schedule}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, schedule: val }));
                if (formErrors.schedule) {
                  setFormErrors((prev) => ({ ...prev, schedule: undefined }));
                }
              }}
              placeholder="e.g., MWF 09:00 - 10:00"
              maxLength={BLUEPRINT_LIMITS.course.scheduleMax}
              error={formErrors.schedule}
            />

            <FormField
              label="Room / Location"
              required
              value={formValues.room}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, room: val }));
                if (formErrors.room) setFormErrors((prev) => ({ ...prev, room: undefined }));
              }}
              placeholder="e.g., Engineering Hall 302"
              maxLength={BLUEPRINT_LIMITS.course.roomMax}
              error={formErrors.room}
            />

            <FormField
              label="Term / Semester"
              required
              value={formValues.semester}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, semester: val }));
                if (formErrors.semester) {
                  setFormErrors((prev) => ({ ...prev, semester: undefined }));
                }
              }}
              placeholder="e.g., Term 2 2026"
              maxLength={BLUEPRINT_LIMITS.course.semesterMax}
              error={formErrors.semester}
            />

            <FormField
              label="Instructor Name"
              required
              value={formValues.instructorName}
              onChange={(val) => {
                setFormValues((prev) => ({ ...prev, instructorName: val }));
                if (formErrors.instructorName) {
                  setFormErrors((prev) => ({ ...prev, instructorName: undefined }));
                }
              }}
              placeholder="e.g., Prof. Elena Navarro"
              maxLength={BLUEPRINT_LIMITS.course.instructorNameMax}
              error={formErrors.instructorName}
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
                {submitting ? 'Saving...' : editingCourse ? 'Save Changes' : 'Create Course'}
              </button>
            </div>
          </form>
        </section>
      )}

      <DataTable
        rows={courses}
        columns={columns}
        getRowKey={(c) => c.id}
        loading={loading}
        caption="Course sections"
        emptyTitle="No courses created yet"
        emptyDescription="Add your first course section to organize students and start taking daily attendance."
        emptyAction={
          <button
            type="button"
            onClick={openCreateForm}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            Add First Course
          </button>
        }
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete course section?"
        description={
          deleteTarget
            ? `Deleting ${deleteTarget.code} (${deleteTarget.title}) will permanently remove ${
                enrolledCounts.get(deleteTarget.id) ?? 0
              } enrolled student(s) and all associated attendance records.`
            : ''
        }
        confirmLabel="Delete Course"
        isBusy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
