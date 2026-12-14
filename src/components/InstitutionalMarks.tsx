import React, { useState } from 'react';
import ambulanceUnitImg from '../assets/images/issste_ambulance_unit_1797272091836.jpg';

export function IsssteInstitutionalMark({ className = 'h-12 w-auto' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/image_b0d1f231.png"
      alt="ISSSTE — Instituto de Seguridad y Servicios Sociales de los Trabajadores del Estado"
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}

export function IssstemergenciasEmblem({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/image_8ccd4cc0.png"
      alt="Emblema ISSSTEMERGENCIAS"
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}

export function AmbulanceThumbnail({ className = 'h-8 w-11' }: { className?: string }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${className} rounded border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0`}
        title="Unidad de Ambulancia ISSSTEMERGENCIAS"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-teal-800" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M2 15h14V7H4a2 2 0 0 0-2 2v6zm14 0h6v-3l-3-3h-3v6z" />
          <circle cx="6.5" cy="16.5" r="2" />
          <circle cx="18.5" cy="16.5" r="2" />
          <path d="M8 9.5v3M6.5 11h3" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={ambulanceUnitImg}
      alt="Unidad de Ambulancia ISSSTEMERGENCIAS"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${className} object-contain bg-white rounded border border-slate-200/80 p-0.5 shrink-0 select-none`}
    />
  );
}
