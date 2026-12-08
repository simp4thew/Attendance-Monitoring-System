import { useId } from 'react';

interface BaseProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

interface InputFieldProps extends BaseProps {
  as?: 'input';
  type?: 'text' | 'email' | 'date' | 'search';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
}

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends BaseProps {
  as: 'select';
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
}

interface TextareaFieldProps extends BaseProps {
  as: 'textarea';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  disabled?: boolean;
}

type FormFieldProps = InputFieldProps | SelectFieldProps | TextareaFieldProps;

export function FormField(props: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const hasError = Boolean(props.error);

  const describedBy = [hasError ? errorId : null, props.hint ? hintId : null]
    .filter(Boolean)
    .join(' ') || undefined;

  const baseControlClasses = `w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-700 disabled:bg-slate-100 disabled:text-slate-500 min-h-[40px] ${
    hasError ? 'border-red-500' : 'border-slate-300 hover:border-slate-400'
  }`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {props.label}
          {props.required && (
            <span className="text-red-600 ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {props.as !== 'select' && typeof props.maxLength === 'number' && (
          <span className="text-xs text-slate-400 tabular-nums">
            {props.value.length}/{props.maxLength}
          </span>
        )}
      </div>

      {props.as === 'select' ? (
        <select
          id={id}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          disabled={props.disabled}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={baseControlClasses}
        >
          {props.placeholder && <option value="">{props.placeholder}</option>}
          {props.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : props.as === 'textarea' ? (
        <textarea
          id={id}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          placeholder={props.placeholder}
          maxLength={props.maxLength}
          rows={props.rows ?? 3}
          disabled={props.disabled}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={baseControlClasses}
        />
      ) : (
        <input
          id={id}
          type={props.type ?? 'text'}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          placeholder={props.placeholder}
          maxLength={props.maxLength}
          disabled={props.disabled}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={baseControlClasses}
        />
      )}

      {props.hint && !hasError && (
        <p id={hintId} className="text-xs text-slate-500">
          {props.hint}
        </p>
      )}
      {hasError && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-700">
          {props.error}
        </p>
      )}
    </div>
  );
}
