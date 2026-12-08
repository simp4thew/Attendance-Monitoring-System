import { Download, Pencil, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataColumn } from '../components/ui/DataTable';
import { FormField } from '../components/ui/FormField';
import { StatTile } from '../components/ui/StatTile';
import { StatusSelect, StatusText } from '../components/ui/StatusSelect';
import { BLUEPRINT_LIMITS, buildAttendanceCsv } from '../lib/validation';
import { deleteAttendanceRecord, upsertAttendanceRecord } from '../services/attendanceService';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Course,
  Student,
} from '../types/attendance';

interface ReportsViewProps {
  uid: string;
  courses: Course[];
  students: Student[];
  attendance: AttendanceRecord[];
  loading: boolean;
}

interface StudentStandingRow {
  studentId: string;
  studentNumber: string;
  studentName: string;
  courseCode: string;
  total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  rate: number;
}

export function ReportsView({
  uid,
  courses,
  students,
  attendance,
  loading,
}: ReportsViewProps) {
  const [viewMode, setViewMode] = useState<'standing' | 'ledger'>('standing');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'error'; message: string } | null>(
    null
  );

  const courseLookup = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendance.filter((rec) => {
      if (courseFilter !== 'all' && rec.courseId !== courseFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (dateFrom && rec.date < dateFrom) return false;
      if (dateTo && rec.date > dateTo) return false;
      if (!q) return true;
      return (
        rec.studentName.toLowerCase().includes(q) ||
        rec.studentNumber.toLowerCase().includes(q) ||
        rec.remarks.toLowerCase().includes(q)
      );
    });
  }, [attendance, courseFilter, statusFilter, dateFrom, dateTo, searchQuery]);

  const summary = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;
    for (const r of filteredRecords) {
      if (r.status === 'present') present += 1;
      else if (r.status === 'late') late += 1;
      else if (r.status === 'absent') absent += 1;
      else if (r.status === 'excused') excused += 1;
    }
    const total = filteredRecords.length;
    const rate = total > 0 ? Math.round(((present + late + excused) / total) * 100) : null;
    return { total, present, late, absent, excused, rate };
  }, [filteredRecords]);

  const standingRows = useMemo<StudentStandingRow[]>(() => {
    const statsMap = new Map<string, StudentStandingRow>();
    const q = searchQuery.trim().toLowerCase();

    for (const s of students) {
      if (courseFilter !== 'all' && s.courseId !== courseFilter) continue;
      if (q && !s.fullName.toLowerCase().includes(q) && !s.studentNumber.toLowerCase().includes(q)) {
        continue;
      }
      statsMap.set(s.id, {
        studentId: s.id,
        studentNumber: s.studentNumber,
        studentName: s.fullName,
        courseCode: courseLookup.get(s.courseId)?.code ?? 'Course',
        total: 0,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        rate: 100,
      });
    }

    for (const rec of filteredRecords) {
      const row = statsMap.get(rec.studentId);
      if (!row) continue;
      row.total += 1;
      if (rec.status === 'present') row.present += 1;
      else if (rec.status === 'late') row.late += 1;
      else if (rec.status === 'absent') row.absent += 1;
      else if (rec.status === 'excused') row.excused += 1;
    }

    return Array.from(statsMap.values()).map((row) => ({
      ...row,
      rate:
        row.total > 0
          ? Math.round(((row.present + row.late + row.excused) / row.total) * 100)
          : 100,
    }));
  }, [students, filteredRecords, courseFilter, searchQuery, courseLookup]);

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(filteredRecords, courses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setFeedback({
      variant: 'success',
      message: `Exported ${filteredRecords.length} attendance record(s) to CSV.`,
    });
  };

  const openEditRecord = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setEditStatus(record.status);
    setEditRemarks(record.remarks);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      await upsertAttendanceRecord(
        uid,
        {
          courseId: editingRecord.courseId,
          studentId: editingRecord.studentId,
          studentNumber: editingRecord.studentNumber,
          studentName: editingRecord.studentName,
          date: editingRecord.date,
          status: editStatus,
          remarks: editRemarks,
        },
        editingRecord
      );
      setFeedback({
        variant: 'success',
        message: `Updated ${editingRecord.studentName} (${editingRecord.date}) to ${editStatus}.`,
      });
      setEditingRecord(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to update attendance record.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteAttendanceRecord(deleteTarget.id);
      setFeedback({
        variant: 'success',
        message: `Removed attendance entry for ${deleteTarget.studentName} on ${deleteTarget.date}.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Unable to delete attendance entry.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const standingColumns: DataColumn<StudentStandingRow>[] = [
    {
      key: 'studentNumber',
      header: 'Student ID',
      sortValue: (r) => r.studentNumber,
      render: (r) => <span className="font-mono text-xs font-semibold text-slate-900">{r.studentNumber}</span>,
    },
    {
      key: 'studentName',
      header: 'Student',
      sortValue: (r) => r.studentName,
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.studentName}</p>
          <p className="text-xs text-slate-500 font-mono">{r.courseCode}</p>
        </div>
      ),
    },
    {
      key: 'sessions',
      header: 'Logged',
      align: 'right',
      sortValue: (r) => r.total,
      render: (r) => <span className="font-mono">{r.total}</span>,
    },
    {
      key: 'breakdown',
      header: 'P / L / A / E',
      align: 'right',
      render: (r) => (
        <span className="font-mono text-xs text-slate-600">
          {r.present} / {r.late} / {r.absent} / {r.excused}
        </span>
      ),
    },
    {
      key: 'rate',
      header: 'Rate',
      align: 'right',
      sortValue: (r) => r.rate,
      render: (r) => {
        if (r.total === 0) return <span className="text-xs text-slate-400">No logs</span>;
        return (
          <span
            className={`font-mono font-semibold ${
              r.rate < 80 ? 'text-red-700' : 'text-green-700'
            }`}
          >
            {r.rate}%
          </span>
        );
      },
    },
  ];

  const ledgerColumns: DataColumn<AttendanceRecord>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (r) => r.date,
      render: (r) => <span className="font-mono text-xs text-slate-800">{r.date}</span>,
    },
    {
      key: 'student',
      header: 'Student',
      sortValue: (r) => r.studentName,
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
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <StatusText status={r.status} />,
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (r) => (
        <span className="text-xs text-slate-600">{r.remarks || '—'}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => openEditRecord(r)}
            aria-label={`Edit attendance for ${r.studentName} on ${r.date}`}
            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-slate-100 rounded transition-colors"
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            aria-label={`Delete attendance for ${r.studentName} on ${r.date}`}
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Attendance Reports</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review student standing, audit daily entries, and export filtered CSV records.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredRecords.length === 0}
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors min-h-[40px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </section>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Filter Bar */}
      <section
        aria-label="Report filters"
        className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search student or remarks"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student or note..."
            className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 min-h-[40px]"
          />
        </div>

        <select
          aria-label="Filter report by course"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 min-h-[40px]"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter report by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AttendanceStatus)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 min-h-[40px]"
        >
          <option value="all">All Statuses</option>
          <option value="present">Present</option>
          <option value="late">Late</option>
          <option value="absent">Absent</option>
          <option value="excused">Excused</option>
        </select>

        <input
          type="date"
          aria-label="Start date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono min-h-[40px]"
        />

        <input
          type="date"
          aria-label="End date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono min-h-[40px]"
        />
      </section>

      <section aria-label="Report summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Filtered Logs" value={summary.total} />
        <StatTile
          label="Attendance Rate"
          value={summary.rate !== null ? `${summary.rate}%` : '—'}
          tone={summary.rate !== null && summary.rate >= 80 ? 'success' : 'default'}
        />
        <StatTile label="Present / Late" value={`${summary.present} / ${summary.late}`} />
        <StatTile
          label="Absent / Excused"
          value={`${summary.absent} / ${summary.excused}`}
          tone={summary.absent > 0 ? 'danger' : 'default'}
        />
      </section>

      <div className="flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md" role="tablist" aria-label="Report view mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'standing'}
            onClick={() => setViewMode('standing')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
              viewMode === 'standing'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student Standing
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'ledger'}
            onClick={() => setViewMode('ledger')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
              viewMode === 'ledger'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Attendance Ledger ({filteredRecords.length})
          </button>
        </div>
      </div>

      {editingRecord && (
        <section
          aria-labelledby="edit-record-heading"
          className="bg-white border border-slate-200 rounded-lg p-6"
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 id="edit-record-heading" className="text-base font-semibold text-slate-900">
                Edit Entry · {editingRecord.studentName}
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                {editingRecord.date} · {courseLookup.get(editingRecord.courseId)?.code ?? 'Course'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              aria-label="Close edit entry form"
              className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
            <div>
              <p className="text-sm font-medium text-slate-800 mb-2">Attendance Status</p>
              <StatusSelect
                value={editStatus}
                onChange={setEditStatus}
                studentName={editingRecord.studentName}
              />
            </div>

            <FormField
              label="Remarks"
              value={editRemarks}
              onChange={setEditRemarks}
              maxLength={BLUEPRINT_LIMITS.attendance.remarksMax}
              placeholder="Reason for adjustment, late arrival, or excusal..."
            />

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingRecord(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Update Entry'}
              </button>
            </div>
          </form>
        </section>
      )}

      {viewMode === 'standing' ? (
        <DataTable
          rows={standingRows}
          columns={standingColumns}
          getRowKey={(r) => r.studentId}
          loading={loading}
          caption="Student attendance standing"
          emptyTitle="No student standing data"
          emptyDescription="Enroll students and record roll call sessions to view standing percentages."
        />
      ) : (
        <DataTable
          rows={filteredRecords}
          columns={ledgerColumns}
          getRowKey={(r) => r.id}
          loading={loading}
          caption="Attendance audit ledger"
          emptyTitle="No matching attendance entries"
          emptyDescription="Adjust your filters or take roll in a course session to generate ledger entries."
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete attendance entry?"
        description={
          deleteTarget
            ? `Remove the ${deleteTarget.status} record for ${deleteTarget.studentName} on ${deleteTarget.date}?`
            : ''
        }
        confirmLabel="Delete Entry"
        isBusy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
