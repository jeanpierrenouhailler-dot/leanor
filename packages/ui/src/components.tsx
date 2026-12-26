import React from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, Info, Loader2, XCircle } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizeClass =
    size === 'sm' ? 'px-3 py-1.5 text-xs min-h-[34px]' : 'px-4 py-2 text-sm min-h-[40px]';

  const variantClass: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600',
    secondary:
      'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800',
    ghost:
      'bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
    danger: 'bg-red-600 text-white hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600',
  };

  return (
    <button
      type={props.type ?? 'button'}
      className={`${base} ${sizeClass} ${variantClass[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  tip?: string;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({ title, subtitle, actions, tip }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70">
    <div className="min-w-[8rem] flex-1 flex items-center gap-1.5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
          {title}
        </h2>
        {subtitle ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>
        ) : null}
      </div>
      {tip ? <InfoTip text={tip} side="bottom" className="shrink-0" /> : null}
    </div>
    {actions ? (
      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">{actions}</div>
    ) : null}
  </div>
);

export type StatusTone = 'success' | 'warning' | 'error' | 'neutral' | 'pending';

export const StatusLabel: React.FC<{
  tone: StatusTone;
  label: string;
  detail?: string;
  /** The full text behind a shortened detail, shown on hover. */
  detailTitle?: string;
}> = ({ tone, label, detail, detailTitle }) => {
  const icon = (() => {
    switch (tone) {
      case 'success':
        return (
          <CheckCircle2
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
        );
      case 'warning':
        return (
          <AlertCircle
            className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
            aria-hidden="true"
          />
        );
      case 'error':
        return (
          <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
        );
      case 'pending':
        return (
          <Loader2
            className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin shrink-0"
            aria-hidden="true"
          />
        );
      default:
        return (
          <Info
            className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
            aria-hidden="true"
          />
        );
    }
  })();

  const textColor = (() => {
    switch (tone) {
      case 'success':
        return 'text-emerald-700 dark:text-emerald-300';
      case 'warning':
        return 'text-amber-700 dark:text-amber-300';
      case 'error':
        return 'text-red-700 dark:text-red-300';
      case 'pending':
        return 'text-blue-700 dark:text-blue-300';
      default:
        return 'text-slate-700 dark:text-slate-300';
    }
  })();

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textColor}`}>
      {icon}
      <span>{label}</span>
      {detail ? (
        <>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">
            ·
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-normal" title={detailTitle}>
            {detail}
          </span>
        </>
      ) : null}
    </span>
  );
};

export const StaticExampleNotice: React.FC<{
  title: string;
  body: string;
}> = ({ title, body }) => (
  <div
    role="note"
    className="rounded-lg border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs"
  >
    <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
      <AlertCircle
        className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
        aria-hidden="true"
      />
      <span>{title}</span>
    </div>
    <p className="mt-1 text-amber-800 dark:text-amber-300/90 leading-relaxed">{body}</p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-start justify-center p-6 text-left border border-dashed border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/40">
    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
      {description}
    </p>
    {action ? <div className="mt-4">{action}</div> : null}
  </div>
);

/** Width of an InfoTip bubble, in pixels (w-64), and the margin kept to the window. */
const TIP_WIDTH = 256;
const TIP_MARGIN = 8;

/**
 * Inline help tooltip for form fields and panel controls. Pure CSS (hover +
 * keyboard focus), no portal: the trigger is a real focusable button whose
 * accessible name is the explanation itself. The bubble is out of the layout
 * until it shows (a hidden bubble near an edge used to widen the page), and it
 * opens towards the inside of the window.
 */
export const InfoTip: React.FC<{
  text: string;
  side?: 'top' | 'bottom';
  className?: string;
}> = ({ text, side = 'top', className }) => {
  const anchor = React.useRef<HTMLSpanElement>(null);
  const [align, setAlign] = React.useState<'center' | 'start' | 'end'>('center');
  const place = () => {
    const rect = anchor.current?.getBoundingClientRect();
    if (!rect || typeof window === 'undefined') return;
    const middle = rect.left + rect.width / 2;
    setAlign(
      middle - TIP_WIDTH / 2 < TIP_MARGIN
        ? 'start'
        : middle + TIP_WIDTH / 2 > window.innerWidth - TIP_MARGIN
          ? 'end'
          : 'center',
    );
  };
  return (
    <span
      ref={anchor}
      className={`relative inline-flex items-center group ${className ?? ''}`}
      onMouseEnter={place}
      onFocus={place}
    >
      <button
        type="button"
        tabIndex={0}
        aria-label={text}
        className="inline-flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-help"
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        data-align={align}
        className={`pointer-events-none absolute z-40 hidden w-64 max-w-[calc(100vw-1rem)] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 shadow-lg group-hover:block group-focus-within:block ${
          side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
        } ${
          align === 'start' ? 'left-0' : align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'
        }`}
      >
        {text}
      </span>
    </span>
  );
};
