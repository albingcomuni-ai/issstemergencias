import React from 'react';

export function IsssteInstitutionalMark({ className = 'h-14 w-auto' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 64 64"
        className="h-12 w-12 shrink-0 text-slate-700"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M14 44C10 35 11 23 18 15C19 23 22 28 28 31C23 33 19 38 19 46L14 44Z"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M50 44C54 35 53 23 46 15C45 23 42 28 36 31C41 33 45 38 45 46L50 44Z"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="18" r="5.5" stroke="currentColor" strokeWidth="2.2" />
        <path
          d="M23 50C25 41 28 36 32 36C36 36 39 41 41 50"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M20 53H44"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-none">
        <div className="text-[22px] font-bold tracking-tight text-slate-700 border-b border-slate-500 pb-0.5">
          ISSSTE
        </div>
        <div className="text-[7px] uppercase tracking-wider text-slate-500 pt-1 leading-tight max-w-[140px]">
          Instituto de Seguridad y Servicios Sociales de los Trabajadores del Estado
        </div>
      </div>
    </div>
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
