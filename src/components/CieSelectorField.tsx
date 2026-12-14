import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { CieEntry, formatCieOption, searchCieCatalog } from '../lib/cieCatalog';

interface CieSelectorFieldProps {
  id: string;
  label: string;
  badge: 'CIE-10' | 'CIE-9';
  value: string;
  placeholder: string;
  catalog: CieEntry[];
  disabled?: boolean;
  maxLength: number;
  onChange: (nextVal: string) => void;
  onSelectEntry?: (entry: CieEntry) => void;
}

export const CieSelectorField: React.FC<CieSelectorFieldProps> = ({
  id,
  label,
  badge,
  value,
  placeholder,
  catalog,
  disabled = false,
  maxLength,
  onChange,
  onSelectEntry,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const matches = useMemo(() => searchCieCatalog(catalog, value, 50), [catalog, value]);

  const handleSelect = (entry: CieEntry) => {
    const formatted = formatCieOption(entry, maxLength);
    onChange(formatted);
    onSelectEntry?.(entry);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between gap-2 mb-1">
        <label htmlFor={id} className="text-[12px] font-medium text-slate-600 flex items-center gap-1.5">
          <span
            className={`inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold rounded ${
              badge === 'CIE-10'
                ? 'bg-teal-900 text-white'
                : 'bg-slate-700 text-white'
            }`}
          >
            {badge}
          </span>
          <span>{label}</span>
        </label>
        <span className="text-[10px] text-slate-400 font-mono tabular-nums">
          {catalog.length.toLocaleString('es-MX')} claves disponibles
        </span>
      </div>

      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            if (!disabled) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className="w-full pl-8 pr-14 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800 disabled:bg-slate-50 disabled:text-slate-600 transition-colors"
        />

        {!disabled && (
          <div className="absolute right-2 flex items-center gap-1">
            {value && (
              <button
                type="button"
                title="Limpiar código"
                onClick={() => {
                  onChange('');
                  setOpen(true);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Mostrar catálogo"
              onClick={() => setOpen((prev) => !prev)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        )}
      </div>

      {open && !disabled && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto bg-white border border-slate-300 rounded-md shadow-lg divide-y divide-slate-100"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2.5 text-xs text-slate-500">
              Sin coincidencias en catálogo; puedes conservar el código escrito manualmente.
            </li>
          ) : (
            matches.map((entry) => (
              <li key={`${badge}-${entry.code}`}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(entry);
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-teal-50/70 transition-colors flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-xs text-teal-900 mr-2">
                      {entry.code}
                    </span>
                    <span className="text-xs text-slate-800">{entry.title}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0 whitespace-nowrap">
                    {entry.category}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
