import { Check, Clock, FileText, X } from 'lucide-react';
import type { AttendanceStatus } from '../../types/attendance';

interface StatusSelectProps {
  value: AttendanceStatus | null;
  onChange: (status: AttendanceStatus) => void;
  disabled?: boolean;
  studentName: string;
}

const OPTIONS: {
  value: AttendanceStatus;
  label: string;
  activeClass: string;
  Icon: typeof Check;
}[] = [
  {
    value: 'present',
    label: 'Present',
    activeClass: 'bg-green-700 text-white border-green-700',
    Icon: Check,
  },
  {
    value: 'late',
    label: 'Late',
    activeClass: 'bg-amber-600 text-white border-amber-600',
    Icon: Clock,
  },
  {
    value: 'absent',
    label: 'Absent',
    activeClass: 'bg-red-700 text-white border-red-700',
    Icon: X,
  },
  {
    value: 'excused',
    label: 'Excused',
    activeClass: 'bg-slate-700 text-white border-slate-700',
    Icon: FileText,
  },
];

export function StatusSelect({ value, onChange, disabled, studentName }: StatusSelectProps) {
  return (
    <div
      role="group"
      aria-label={`Attendance status for ${studentName}`}
      className="inline-flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1"
    >
      {OPTIONS.map(({ value: optValue, label, activeClass, Icon }) => {
        const isActive = value === optValue;
        return (
          <button
            key={optValue}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onClick={() => onChange(optValue)}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-700 disabled:opacity-50 ${
              isActive
                ? activeClass
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StatusText({ status }: { status: AttendanceStatus }) {
  if (status === 'present') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700 whitespace-nowrap">
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Present
      </span>
    );
  }
  if (status === 'late') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Late
      </span>
    );
  }
  if (status === 'absent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Absent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Excused
    </span>
  );
}
