import type { ReactNode } from 'react';

interface StatTileProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  action?: ReactNode;
}

const TONE_VALUE_CLASSES: Record<NonNullable<StatTileProps['tone']>, string> = {
  default: 'text-slate-900',
  success: 'text-green-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
};

export function StatTile({ label, value, detail, tone = 'default', action }: StatTileProps) {
  return (
    <article className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {action}
      </div>
      <p className={`text-2xl font-semibold tracking-tight tabular-nums ${TONE_VALUE_CLASSES[tone]}`}>
        {value}
      </p>
      {detail && <p className="text-xs text-slate-500 tabular-nums">{detail}</p>}
    </article>
  );
}
