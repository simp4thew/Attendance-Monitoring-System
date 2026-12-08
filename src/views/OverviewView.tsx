import { ArrowRight, Database, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { DataTable, type DataColumn } from '../components/ui/DataTable';
import { StatTile } from '../components/ui/StatTile';
import { StatusText } from '../components/ui/StatusSelect';
import { getTodayIsoDate } from '../lib/validation';
import { seedSampleWorkspace } from '../services/attendanceService';
import type { AppRoute, AttendanceRecord, Course, Student } from '../types/attendance';

interface OverviewViewProps {
  uid: string;
  userName: string;
  courses: Course[];
  students: Student[];
  attendance: AttendanceRecord[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenRollForCourse: (courseId: string) => void;
}

export function OverviewView({
  uid,
  userName,
  courses,
  students,
  attendance,
  loading,
  onNavigate,
  onOpenRollForCourse,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const today = getTodayIsoDate();

  const metrics = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active');
    const todayRecords = attendance.filter((r) => r.date === today);
    const todayPresentOrLate = todayRecords.filter(
      (r) => r.status === 'present' || r.status === 'late'
    ).length;
    const todayRate =
      todayRecords.length > 0 ? Math.round((todayPresentOrLate / todayRecords.length) * 100) : null;

    // Count students below 80% attendance across logged records
    const byStudent = new Map<string, { attended: number; total: number }>();
    for (const rec of attendance) {
      const entry = byStudent.get(rec.studentId) ?? { attended: 0, total: 0 };
      entry.total += 1;
      if (rec.status === 'present' || rec.status === 'late' || rec.status === 'excused') {
        entry.attended += 1;
      }
      byStudent.set(rec.studentId, entry);
    }

    let flaggedCount = 0;
    byStudent.forEach((stats) => {
      if (stats.total > 0 && (stats.attended / stats.total) * 100 < 80) {
        flaggedCount += 1;
      }
    });

    return {
      courseCount: courses.length,
      activeStudentCount: activeStudents.length,
      totalStudentCount: students.length,
      todayMarkedCount: todayRecords.length,
      todayRate,
      flaggedCount,
    };
  }, [courses, students, attendance, today]);

  const courseLookup = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const recentRecords = useMemo(() => attendance.slice(0, 8), [attendance]);

  const handleSeedSample = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      await seedSampleWorkspace(uid, userName);
      setFeedback({
        variant: 'success',
        message: 'Sample courses, enrolled students, and today’s roll call entries were created.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to create sample records.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const courseColumns: DataColumn<Course>[] = [
    {
      key: 'code',
      header: 'Course',
      sortValue: (c) => c.code,
      render: (c) => (
        <div>
          <span className="font-mono text-xs font-semibold text-slate-900">{c.code}</span>
          <p className="text-sm font-medium text-slate-800">{c.title}</p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule & Room',
      render: (c) => (
        <div className="text-xs text-slate-600">
          <p className="text-slate-800 font-medium">{c.schedule}</p>
          <p>{c.room}</p>
        </div>
      ),
    },
    {
      key: 'enrolled',
      header: 'Enrolled',
      align: 'right',
      sortValue: (c) => students.filter((s) => s.courseId === c.id && s.status === 'active').length,
      render: (c) => {
        const count = students.filter((s) => s.courseId === c.id && s.status === 'active').length;
        return <span className="font-mono text-sm text-slate-900">{count}</span>;
      },
    },
    {
      key: 'today',
      header: 'Today',
      align: 'right',
      render: (c) => {
        const count = attendance.filter((r) => r.courseId === c.id && r.date === today).length;
        return <span className="font-mono text-xs text-slate-600">{count} logged</span>;
      },
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (c) => (
        <button
          type="button"
          onClick={() => onOpenRollForCourse(c.id)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <span>Open roll</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ),
    },
  ];

  const recentColumns: DataColumn<AttendanceRecord>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.studentName}</p>
          <p className="text-xs text-slate-500 font-mono">
            {r.studentNumber} · {courseLookup.get(r.courseId)?.code ?? 'Course'}
          </p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="font-mono text-xs text-slate-600">{r.date}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'right',
      render: (r) => <StatusText status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Session Date · {today}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 tracking-tight">
            Attendance Overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>New Course</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('roll-call')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <span>Start Roll Call</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {!loading && courses.length === 0 && (
        <section
          aria-labelledby="onboarding-title"
          className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8"
        >
          <h2 id="onboarding-title" className="text-lg font-semibold text-slate-900">
            Set up your first attendance roster
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">
            Your workspace currently has no courses or students. You can add a course manually or
            load a sample dataset with two courses, six students, and today’s initial roll call.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedSample()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              <span>{seeding ? 'Loading sample data...' : 'Load Sample Roster'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Create Course Manually
            </button>
          </div>
        </section>
      )}

      <section aria-label="Summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          label="Active Courses"
          value={metrics.courseCount}
          detail="Sections tracked in Firestore"
        />
        <StatTile
          label="Enrolled Students"
          value={metrics.activeStudentCount}
          detail={`${metrics.totalStudentCount} total roster entries`}
        />
        <StatTile
          label="Today's Attendance Rate"
          value={metrics.todayRate !== null ? `${metrics.todayRate}%` : '—'}
          detail={`${metrics.todayMarkedCount} logged today`}
          tone={metrics.todayRate !== null && metrics.todayRate >= 85 ? 'success' : 'default'}
        />
        <StatTile
          label="Below 80% Standing"
          value={metrics.flaggedCount}
          detail="Students requiring follow-up"
          tone={metrics.flaggedCount > 0 ? 'warning' : 'default'}
        />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section aria-labelledby="active-courses-heading" className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 id="active-courses-heading" className="text-base font-semibold text-slate-900">
              Course Sections
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              Manage courses
            </button>
          </div>
          <DataTable
            rows={courses}
            columns={courseColumns}
            getRowKey={(c) => c.id}
            loading={loading}
            emptyTitle="No courses configured"
            emptyDescription="Create a course section to begin enrolling students and logging daily attendance."
            emptyAction={
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                Add Course
              </button>
            }
          />
        </section>

        <section aria-labelledby="recent-logs-heading" className="xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 id="recent-logs-heading" className="text-base font-semibold text-slate-900">
              Recent Check-Ins
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
            >
              View full ledger
            </button>
          </div>
          <DataTable
            rows={recentRecords}
            columns={recentColumns}
            getRowKey={(r) => r.id}
            loading={loading}
            emptyTitle="No attendance logged yet"
            emptyDescription="Take roll in any active course to see check-ins appear here."
          />
        </section>
      </div>
    </div>
  );
}
