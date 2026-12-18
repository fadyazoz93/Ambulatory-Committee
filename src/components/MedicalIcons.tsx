import React from 'react';
import { Bell, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

/**
 * 1. Checklist & Status Completion Animated Icon
 * Smoothly morphs an empty circle into a #10B981 green badge with
 * stroke-dashoffset checkmark draw + scale(1.12) spring bounce.
 */
export const AnimatedStatusCheck: React.FC<{
  checked: boolean;
  size?: number;
  inverted?: boolean;
}> = ({ checked, size = 16, inverted = false }) => {
  if (!checked) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="shrink-0 animate-ring-breathe"
      >
        <circle
          cx="10"
          cy="10"
          r="7.5"
          stroke="currentColor"
          strokeWidth="1.75"
          className="opacity-75"
        />
      </svg>
    );
  }

  return (
    <svg
      key="checked"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 animate-check-badge"
    >
      <circle
        cx="10"
        cy="10"
        r="9"
        fill={inverted ? '#FFFFFF' : '#10B981'}
      />
      <path
        d="M6.2 10.2L8.8 12.8L14.2 7.4"
        stroke={inverted ? '#10B981' : '#FFFFFF'}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-check-path"
      />
    </svg>
  );
};

/**
 * 2. Notification & Alert Bell with gentle concentric pulse ring
 * Stops pulsing once acknowledged/clicked.
 */
export const AnimatedAlertBell: React.FC<{
  count: number;
  acknowledged: boolean;
  onClick: () => void;
  title: string;
}> = ({ count, acknowledged, onClick, title }) => {
  const isPulsing = count > 0 && !acknowledged;

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`group relative inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer shrink-0 ${
        count > 0
          ? 'bg-[#FEF3C7]/70 border-[#F59E0B]/30 text-[#B45309] hover:bg-[#FEF3C7]'
          : 'bg-[#F1F5F9] border-transparent text-slate-500 hover:text-[#0D9488] hover:bg-[#0D9488]/10'
      }`}
    >
      {isPulsing && (
        <span
          aria-hidden="true"
          className="alert-pulse-ring absolute inset-0 rounded-full border-2 border-[#F59E0B]/70 pointer-events-none"
        />
      )}
      <Bell className="w-4 h-4 nav-icon-interactive" aria-hidden="true" />
      {count > 0 && (
        <span className="font-metric absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F59E0B] text-white text-[10px] font-bold flex items-center justify-center leading-none">
          {count}
        </span>
      )}
    </button>
  );
};

/**
 * 4. Minimalist Clinical Sparkline (#0284C7) with 600ms stroke-dashoffset draw
 */
export const ClinicalSparkline: React.FC<{
  values: number[];
  color?: string;
  width?: number;
  height?: number;
  ariaLabel?: string;
}> = ({
  values,
  color = '#0284C7',
  width = 112,
  height = 32,
  ariaLabel = 'مؤشر الاتجاه الشهري',
}) => {
  const safeValues =
    values.length >= 2 ? values : values.length === 1 ? [values[0], values[0]] : [0, 0];

  const minVal = Math.min(...safeValues);
  const maxVal = Math.max(...safeValues);
  const range = maxVal - minVal || 1;
  const padX = 4;
  const padY = 5;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const points = safeValues.map((v, i) => {
    const x = padX + (i / (safeValues.length - 1)) * usableW;
    const y = padY + usableH - ((v - minVal) / range) * usableH;
    return { x, y };
  });

  const pathD = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const lastPt = points[points.length - 1];
  const approxLength = Math.ceil(usableW * 1.45);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className="overflow-visible shrink-0"
    >
      <path
        key={safeValues.join('-')}
        d={pathD}
        stroke={color}
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-sparkline"
        style={{ '--sparkline-len': `${approxLength}` } as React.CSSProperties}
      />
      {lastPt && (
        <g>
          <circle
            cx={lastPt.x}
            cy={lastPt.y}
            r="3.2"
            fill={color}
            className="animate-spark-dot"
          />
          <circle
            cx={lastPt.x}
            cy={lastPt.y}
            r="3"
            fill="#FFFFFF"
            stroke={color}
            strokeWidth="2"
          />
        </g>
      )}
    </svg>
  );
};

/**
 * 5. Medical Loading State: smooth pulsing ECG heartbeat SVG stroke
 */
export const MedicalEcgPulse: React.FC<{
  label?: string;
  compact?: boolean;
}> = ({ label, compact = false }) => (
  <div
    className="inline-flex items-center gap-2 text-[#0D9488]"
    role="status"
    aria-live="polite"
  >
    <svg
      width={compact ? 36 : 48}
      height={compact ? 18 : 24}
      viewBox="0 0 64 28"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 15H16L21 6L27 24L33 4L38 19L42 15H62"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2 15H16L21 6L27 24L33 4L38 19L42 15H62"
        stroke="#0D9488"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-ecg-path"
      />
    </svg>
    {label && <span className="text-xs font-medium text-slate-600">{label}</span>}
  </div>
);

/**
 * Semantic Soft Pill Status Badge
 * Compliant (#DCFCE7 / #10B981), Warning (#FEF3C7 / #F59E0B), Critical (#FEE2E2 / #EF4444)
 */
export type SemanticTone = 'compliant' | 'warning' | 'critical' | 'neutral';

export const StatusBadge: React.FC<{
  tone: SemanticTone;
  label: string;
  withIcon?: boolean;
}> = ({ tone, label, withIcon = true }) => {
  const styles: Record<SemanticTone, string> = {
    compliant: 'bg-[#DCFCE7] text-[#047857]',
    warning: 'bg-[#FEF3C7] text-[#B45309]',
    critical: 'bg-[#FEE2E2] text-[#B91C1C]',
    neutral: 'bg-[#F1F5F9] text-slate-700',
  };

  const iconColor: Record<SemanticTone, string> = {
    compliant: 'text-[#10B981]',
    warning: 'text-[#F59E0B]',
    critical: 'text-[#EF4444]',
    neutral: 'text-slate-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 ${styles[tone]}`}
    >
      {withIcon && tone === 'compliant' && (
        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${iconColor[tone]}`} aria-hidden="true" />
      )}
      {withIcon && tone === 'warning' && (
        <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${iconColor[tone]}`} aria-hidden="true" />
      )}
      {withIcon && tone === 'critical' && (
        <XCircle className={`w-3.5 h-3.5 shrink-0 ${iconColor[tone]}`} aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
};
