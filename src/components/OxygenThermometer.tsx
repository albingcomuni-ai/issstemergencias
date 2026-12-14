import React, { useState } from 'react';
import fixedTankImg from '../assets/images/medical_oxygen_tank_fixed_1797271117475.jpg';
import portableTankImg from '../assets/images/medical_oxygen_tank_portable_1797271119241.jpg';

export function parseOxygenLevelPercent(level?: string | null): number {
  const raw = (level ?? '').trim().toLowerCase();
  if (!raw || raw === 'vacío' || raw === 'vacio') return 0;
  if (raw === 'lleno' || raw === 'tanque lleno' || raw === '100%') return 100;
  if (raw === '3/4' || raw === '75%') return 75;
  if (raw === '1/2' || raw === '50%') return 50;
  if (raw === '1/4' || raw === '25%') return 25;

  const numeric = Number.parseFloat(raw.replace(/[^\d.]/g, ''));
  if (Number.isFinite(numeric)) {
    return Math.max(0, Math.min(100, Math.round(numeric)));
  }
  return 0;
}

export function OxygenTankThumbnail({
  variant = 'fixed',
  className = 'w-8 h-8',
}: {
  variant?: 'fixed' | 'portable';
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const src = variant === 'portable' ? portableTankImg : fixedTankImg;
  const altText =
    variant === 'portable'
      ? 'Tanque de oxígeno portátil de ambulancia'
      : 'Tanque de oxígeno fijo de ambulancia';

  if (imgError) {
    return (
      <div
        className={`${className} rounded border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0`}
        title={altText}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-teal-800" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="8" y="6" width="8" height="15" rx="3" />
          <path d="M10 6V4h4v2M9 10h6" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={altText}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${className} object-contain bg-white rounded border border-slate-200/80 p-0.5 shrink-0 select-none`}
    />
  );
}

interface OxygenThermometerProps {
  level: string;
  showLabel?: boolean;
  tankVariant?: 'fixed' | 'portable';
  showTankImage?: boolean;
  className?: string;
}

export const OxygenThermometer: React.FC<OxygenThermometerProps> = ({
  level,
  showLabel = true,
  tankVariant = 'fixed',
  showTankImage = false,
  className = '',
}) => {
  const percent = parseOxygenLevelPercent(level);

  const fillColor =
    percent === 0
      ? '#dc2626'
      : percent <= 25
        ? '#d97706'
        : percent <= 50
          ? '#0284c7'
          : '#0f766e';

  const labelTextColor =
    percent === 0
      ? 'text-red-700'
      : percent <= 25
        ? 'text-amber-700'
        : 'text-slate-700';

  const stemLength = (percent / 100) * 77;
  const displayLabel = level?.trim() || '0%';

  return (
    <div
      className={`inline-flex items-center gap-1.5 shrink-0 ${className}`}
      aria-label={`Nivel de oxígeno: ${displayLabel}`}
      title={`Nivel de oxígeno: ${displayLabel}`}
    >
      {showTankImage && (
        <OxygenTankThumbnail
          variant={tankVariant}
          className="w-7 h-7 print:w-6 print:h-6"
        />
      )}

      <svg
        viewBox="0 0 108 26"
        className="w-[82px] h-[20px] print:w-[72px] print:h-[18px] shrink-0"
        role="img"
        aria-hidden="true"
      >
        <path
          d="M 21.48 8 L 98 8 A 5 5 0 0 1 98 18 L 21.48 18 A 9 9 0 1 1 21.48 8 Z"
          fill="#f8fafc"
          stroke="#475569"
          strokeWidth="1.4"
        />

        <rect x="20" y="10.25" width="77.5" height="5.5" rx="2.75" fill="#e2e8f0" />

        {percent > 0 && (
          <rect
            x="19.5"
            y="10.25"
            width={Math.max(4, stemLength)}
            height="5.5"
            rx="2.75"
            fill={fillColor}
          />
        )}

        <circle cx="14" cy="13" r="5.6" fill={fillColor} />
        <circle cx="12.2" cy="11.2" r="1.4" fill="#ffffff" fillOpacity="0.45" />

        {[39.25, 58.5, 77.75, 97].map((tickX) => (
          <line
            key={tickX}
            x1={tickX}
            y1="8"
            x2={tickX}
            y2="10.4"
            stroke="#64748b"
            strokeWidth="0.9"
          />
        ))}
      </svg>

      {showLabel && (
        <span
          className={`text-[9.5px] print:text-[8.5px] font-mono tabular-nums font-semibold whitespace-nowrap ${labelTextColor}`}
        >
          {displayLabel}
        </span>
      )}
    </div>
  );
};
