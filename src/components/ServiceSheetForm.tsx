import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Printer,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  ALL_ISSSTE_CLINICAS_FLAT,
  ALL_ISSSTE_DESTINO_HOSPITALS,
  ISSSTE_CLINICAS_UMF,
  ISSSTE_HOSPITALES_GENERALES,
  ISSSTE_HOSPITALES_REGIONALES,
} from '../lib/isssteCatalog';
import {
  CIE10_CATALOG,
  CIE9_CATALOG,
  formatCieOption,
} from '../lib/cieCatalog';
import { DomicilioGeoResult } from '../lib/domicilioGeo';
import { downloadServiceSheetPdf } from '../lib/pdfExport';
import { SepomexLookupResult, lookupCodigoPostal } from '../lib/sepomex';
import { AmbulanceRouteEstimator, HospitalCandidate } from './AmbulanceRouteEstimator';
import { CieSelectorField } from './CieSelectorField';
import { DomicilioCalleInputs } from './DomicilioCalleInputs';
import { AmbulanceThumbnail, IssstemergenciasEmblem } from './InstitutionalMarks';
import { OxygenThermometer } from './OxygenThermometer';
import {
  FIELD_LIMITS,
  ISSSTE_BASES_AMBULANCIAS,
  ServiceSheet,
  ServiceSheetDraft,
  ServiceStatus,
  SexoPaciente,
  TIPO_SERVICIO_OPTIONS,
  TipoServicio,
  createExampleFromPdf,
  extractFolioSequence,
  formatServiceFolio,
  getNextFolioSequence,
  getNowTimeStr,
} from '../types/serviceSheet';

interface ServiceSheetFormProps {
  draft: ServiceSheetDraft;
  existingSheets?: ServiceSheet[];
  onChange: (next: ServiceSheetDraft) => void;
  onSave: (targetStatus?: ServiceStatus) => Promise<void>;
  onPrintPreview: () => void;
  onDuplicate: () => void;
  onCancelEdit: () => void;
  saving: boolean;
  isAdmin: boolean;
  saveFeedback: string | null;
}

type FormSectionFilter = 'all' | 'paciente' | 'domicilio' | 'reporte' | 'personal' | 'valoracion';

const SECTION_TABS: { id: FormSectionFilter; label: string }[] = [
  { id: 'all', label: 'Vista Completa' },
  { id: 'paciente', label: '01. Servicio y Paciente' },
  { id: 'domicilio', label: '02. Domicilio' },
  { id: 'reporte', label: '03. Reporte Clínico' },
  { id: 'personal', label: '04. Personal y Unidad' },
  { id: 'valoracion', label: '05. Cierre y Valoración' },
];

const O2_LEVEL_OPTIONS = ['Vacío', '25%', '50%', '75%', '100%'];
const FUEL_OPTIONS = ['Reserva', '1/4 Tanque', '1/2 Tanque', '3/4 Tanque', 'Tanque Lleno'];
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function FieldLabel({
  children,
  htmlFor,
  required,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-[12px] font-medium text-slate-600 mb-1"
    >
      {children}
      {required && <span className="text-red-600 ml-0.5">*</span>}
    </label>
  );
}

const inputBase =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800 disabled:bg-slate-50 disabled:text-slate-600 transition-colors';

const monoInputBase = `${inputBase} font-mono tabular-nums`;

export const ServiceSheetForm: React.FC<ServiceSheetFormProps> = ({
  draft,
  existingSheets = [],
  onChange,
  onSave,
  onPrintPreview,
  onDuplicate,
  onCancelEdit,
  saving,
  isAdmin,
  saveFeedback,
}) => {
  const [activeSection, setActiveSection] = useState<FormSectionFilter>('all');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sepomexLoading, setSepomexLoading] = useState(false);
  const [sepomexResult, setSepomexResult] = useState<SepomexLookupResult | null>(null);
  const [sepomexError, setSepomexError] = useState<string | null>(null);
  const [discoveredHospitals, setDiscoveredHospitals] = useState<HospitalCandidate[]>([]);
  const [domicilioGeo, setDomicilioGeo] = useState<DomicilioGeoResult | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geolocateSeq, setGeolocateSeq] = useState(0);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const folioManuallyEditedRef = useRef<boolean>(Boolean(draft.id));
  const latestDraftRef = useRef(draft);
  useEffect(() => {
    latestDraftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    folioManuallyEditedRef.current = Boolean(draft.id);
    setSepomexResult(null);
    setSepomexError(null);
    setDiscoveredHospitals([]);
    setDomicilioGeo(null);
    setGeoLoading(false);
    setGeoError(null);
    setGeolocateSeq(0);
  }, [draft.id]);

  const isLocked = Boolean(draft.id) && draft.status !== 'borrador' && !isAdmin;

  const computedKm = useMemo(() => {
    const out = Number(draft.unidad.kmSalida);
    const inn = Number(draft.unidad.kmLlegada);
    if (
      draft.unidad.kmSalida.trim() !== '' &&
      draft.unidad.kmLlegada.trim() !== '' &&
      !Number.isNaN(out) &&
      !Number.isNaN(inn) &&
      inn >= out
    ) {
      return inn - out;
    }
    return draft.kmRecorridos;
  }, [draft.unidad.kmSalida, draft.unidad.kmLlegada, draft.kmRecorridos]);

  const showSection = (sec: FormSectionFilter) =>
    activeSection === 'all' || activeSection === sec;

  const toggleTipo = (tipo: TipoServicio) => {
    if (isLocked) return;
    const exists = draft.tipoServicio.includes(tipo);
    const nextTipos = exists
      ? draft.tipoServicio.filter((t) => t !== tipo)
      : [...draft.tipoServicio, tipo];
    onChange({ ...draft, tipoServicio: nextTipos });
  };

  const updatePaciente = (patch: Partial<ServiceSheetDraft['paciente']>) =>
    onChange({ ...draft, paciente: { ...draft.paciente, ...patch } });

  const updateDomicilio = (patch: Partial<ServiceSheetDraft['domicilio']>) => {
    const cur = latestDraftRef.current;
    const next: ServiceSheetDraft = {
      ...cur,
      domicilio: { ...cur.domicilio, ...patch },
    };
    latestDraftRef.current = next;
    onChange(next);
  };

  const handleSepomexLookup = async (cpValue: string) => {
    if (isLocked) return;
    const cleanCp = cpValue.replace(/\D/g, '').slice(0, 5);
    if (cleanCp.length !== 5) {
      setSepomexError('Ingresa los 5 dígitos del Código Postal para consultar SEPOMEX.');
      setSepomexResult(null);
      return;
    }

    setSepomexLoading(true);
    setSepomexError(null);
    try {
      const result = await lookupCodigoPostal(cleanCp);
      setSepomexResult(result);

      const current = latestDraftRef.current;
      const existingMatch = result.colonias.find(
        (c) => c.colonia.toLowerCase() === current.domicilio.colonia.trim().toLowerCase(),
      );
      const selectedMatch =
        result.colonias.length === 1
          ? result.colonias[0]
          : existingMatch || result.colonias[0];

      const nextDomicilio = {
        ...current.domicilio,
        codigoPostal: cleanCp,
        colonia: selectedMatch?.colonia || current.domicilio.colonia,
        delegacionMunicipio: selectedMatch?.municipio || result.municipio || '',
        ciudad: selectedMatch?.ciudad || result.ciudad || '',
        estado: selectedMatch?.estado || result.estado || '',
      };

      const nextDraft: ServiceSheetDraft = {
        ...current,
        domicilio: nextDomicilio,
      };
      latestDraftRef.current = nextDraft;
      onChange(nextDraft);
    } catch (err) {
      setSepomexResult(null);
      setSepomexError(
        err instanceof Error ? err.message : 'No se pudo consultar SEPOMEX.',
      );
    } finally {
      setSepomexLoading(false);
    }
  };

  const handleCodigoPostalChange = (rawVal: string) => {
    const clean = rawVal.replace(/[^\d]/g, '').slice(0, FIELD_LIMITS.codigoPostal);
    const nextDraft: ServiceSheetDraft = {
      ...draft,
      domicilio: { ...draft.domicilio, codigoPostal: clean },
    };
    latestDraftRef.current = nextDraft;
    onChange(nextDraft);
    if (clean.length < 5) {
      setSepomexResult(null);
      setSepomexError(null);
    } else if (clean.length === 5) {
      void handleSepomexLookup(clean);
    }
  };

  const handleSelectSepomexColonia = (coloniaName: string) => {
    const match = sepomexResult?.colonias.find((c) => c.colonia === coloniaName);
    if (!match) {
      updateDomicilio({ colonia: coloniaName });
      return;
    }
    updateDomicilio({
      colonia: match.colonia,
      delegacionMunicipio: match.municipio || sepomexResult?.municipio || '',
      ciudad: match.ciudad || sepomexResult?.ciudad || '',
      estado: match.estado || sepomexResult?.estado || '',
    });
  };

  const updateReporte = (patch: Partial<ServiceSheetDraft['reporte']>) =>
    onChange({ ...draft, reporte: { ...draft.reporte, ...patch } });

  const updatePersonal = (patch: Partial<ServiceSheetDraft['personal']>) => {
    const nextPersonal = { ...draft.personal, ...patch };
    let nextFolio = draft.folio;
    if (!isLocked && 'baseAtiende' in patch && !folioManuallyEditedRef.current) {
      const seq =
        extractFolioSequence(draft.folio) ??
        getNextFolioSequence(
          existingSheets.filter((s) => s.id !== draft.id),
          draft.fecha,
        );
      nextFolio = formatServiceFolio(draft.fecha, seq, nextPersonal.baseAtiende);
    }
    onChange({ ...draft, folio: nextFolio, personal: nextPersonal });
  };

  const updateUnidad = (patch: Partial<ServiceSheetDraft['unidad']>) => {
    const nextUnidad = { ...draft.unidad, ...patch };
    const out = Number(nextUnidad.kmSalida);
    const inn = Number(nextUnidad.kmLlegada);
    let nextKm = draft.kmRecorridos;
    if (
      nextUnidad.kmSalida.trim() !== '' &&
      nextUnidad.kmLlegada.trim() !== '' &&
      !Number.isNaN(out) &&
      !Number.isNaN(inn) &&
      inn >= out
    ) {
      nextKm = inn - out;
    }
    onChange({ ...draft, unidad: nextUnidad, kmRecorridos: nextKm });
  };

  const updateCierre = (patch: Partial<ServiceSheetDraft['cierre']>) =>
    onChange({ ...draft, cierre: { ...draft.cierre, ...patch } });

  const updateValoracion = (patch: Partial<ServiceSheetDraft['valoracion']>) =>
    onChange({ ...draft, valoracion: { ...draft.valoracion, ...patch } });

  const handleLoadSample = () => {
    if (isLocked) return;
    folioManuallyEditedRef.current = false;
    const sample = createExampleFromPdf(draft.ownerId);
    onChange({
      ...sample,
      id: draft.id,
      status: draft.status,
    });
    setValidationError(null);
  };

  const validateAndSubmit = async (targetStatus?: ServiceStatus) => {
    if (!draft.folio.trim()) {
      setValidationError('El campo Folio es obligatorio antes de guardar.');
      setActiveSection('paciente');
      return;
    }
    if (targetStatus === 'completado' && draft.tipoServicio.length === 0) {
      setValidationError('Selecciona al menos un Tipo de Servicio para finalizar la hoja.');
      setActiveSection('paciente');
      return;
    }
    setValidationError(null);
    await onSave(targetStatus);
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setValidationError(null);
    try {
      await downloadServiceSheetPdf(draft);
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el archivo PDF de la hoja de servicio.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const statusLabel =
    draft.status === 'completado'
      ? 'Completado'
      : draft.status === 'cancelado'
        ? 'Cancelado'
        : 'Borrador';

  const formBody = (
    <div className="space-y-6">
      {/* Toolbar superior del formulario */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <IssstemergenciasEmblem className="h-12 w-12" />
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                <span>{draft.id ? 'Edición de Hoja' : 'Nueva Hoja de Servicio'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono break-all sm:break-normal">{draft.folio || 'Sin folio'}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    draft.status === 'completado'
                      ? 'text-emerald-700 font-medium'
                      : draft.status === 'cancelado'
                        ? 'text-red-700 font-medium'
                        : 'text-amber-700 font-medium'
                  }
                >
                  {statusLabel}
                </span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Hoja de Servicio ISSSTEMERGENCIAS
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isLocked && !draft.id && (
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cargar ejemplo PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onPrintPreview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Vista Oficial / Imprimir</span>
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{downloadingPdf ? 'Generando PDF...' : 'Guardar PDF'}</span>
            </button>
            {draft.id && (
              <button
                type="button"
                onClick={onDuplicate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicar</span>
              </button>
            )}
            {!isLocked && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => validateAndSubmit('borrador')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Guardando...' : 'Guardar Borrador'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => validateAndSubmit('completado')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Finalizar Servicio</span>
                </button>
              </>
            )}
          </div>
        </div>

        {isLocked && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500 shrink-0" />
              <span>
                Esta hoja tiene estado <strong>{statusLabel}</strong> y está protegida contra edición. Puedes imprimirla o duplicarla como nuevo borrador.
              </span>
            </div>
            <button
              type="button"
              onClick={onDuplicate}
              className="text-teal-900 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Duplicar como borrador
            </button>
          </div>
        )}

        {validationError && (
          <div className="mt-4 flex items-center gap-2 px-4 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {saveFeedback && !validationError && (
          <div className="mt-4 flex items-center gap-2 px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{saveFeedback}</span>
          </div>
        )}

        {/* Segmentación por secciones */}
        <div className="mt-5 pt-4 border-t border-slate-200 flex items-center gap-1.5 overflow-x-auto pb-1">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === tab.id
                  ? 'bg-teal-900 text-white'
                  : 'text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECCIÓN 01: ENCABEZADO Y PACIENTE */}
      {showSection('paciente') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              01. Encabezado del Servicio y Tipo
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3">
                <FieldLabel htmlFor="sheet-fecha">Fecha</FieldLabel>
                <input
                  id="sheet-fecha"
                  type="date"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.fecha}
                  value={draft.fecha}
                  onChange={(e) => {
                    const nextFecha = e.target.value;
                    let nextFolio = draft.folio;
                    if (!isLocked && !folioManuallyEditedRef.current) {
                      const nextSeq =
                        existingSheets.length > 0
                          ? getNextFolioSequence(
                              existingSheets.filter((s) => s.id !== draft.id),
                              nextFecha,
                            )
                          : (extractFolioSequence(draft.folio) ?? 1);
                      nextFolio = formatServiceFolio(
                        nextFecha,
                        nextSeq,
                        draft.personal.baseAtiende,
                      );
                    }
                    onChange({ ...draft, fecha: nextFecha, folio: nextFolio });
                  }}
                  className={monoInputBase}
                />
              </div>

              <div className="md:col-span-2">
                <FieldLabel htmlFor="sheet-hora">Hora</FieldLabel>
                <div className="flex gap-1.5">
                  <input
                    id="sheet-hora"
                    type="time"
                    disabled={isLocked}
                    maxLength={FIELD_LIMITS.hora}
                    value={draft.hora}
                    onChange={(e) => onChange({ ...draft, hora: e.target.value })}
                    className={monoInputBase}
                  />
                  {!isLocked && (
                    <button
                      type="button"
                      title="Establecer hora actual"
                      onClick={() => onChange({ ...draft, hora: getNowTimeStr() })}
                      className="px-2.5 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 shrink-0 cursor-pointer"
                    >
                      <Clock className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-7">
                <FieldLabel htmlFor="sheet-folio" required>
                  Folio
                </FieldLabel>
                <div className="flex gap-1.5">
                  <input
                    id="sheet-folio"
                    type="text"
                    disabled={isLocked}
                    maxLength={FIELD_LIMITS.folio}
                    placeholder="Ej. Issstemergencias-2026-12-11-0001-Base Central"
                    value={draft.folio}
                    onChange={(e) => {
                      folioManuallyEditedRef.current = true;
                      onChange({ ...draft, folio: e.target.value });
                    }}
                    className="w-full px-3 py-2 text-sm font-mono font-semibold tabular-nums bg-white border-2 border-red-600 rounded-md text-red-700 placeholder:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-500/20 disabled:bg-slate-50"
                  />
                  {!isLocked && (
                    <button
                      type="button"
                      title="Regenerar folio automático (Issstemergencias-fecha-0001-base)"
                      onClick={() => {
                        folioManuallyEditedRef.current = false;
                        const nextSeq =
                          existingSheets.length > 0
                            ? getNextFolioSequence(
                                existingSheets.filter((s) => s.id !== draft.id),
                                draft.fecha,
                              )
                            : (extractFolioSequence(draft.folio) ?? 1);
                        onChange({
                          ...draft,
                          folio: formatServiceFolio(
                            draft.fecha,
                            nextSeq,
                            draft.personal.baseAtiende,
                          ),
                        });
                      }}
                      className="px-2.5 py-2 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Estructura: <span className="font-mono">Issstemergencias-fecha-0001-base de ambulancias</span> (se actualiza con Fecha y Base que atiende).
                </p>
              </div>
            </div>

            <div className="mt-4">
              <FieldLabel>Tipo de Servicio</FieldLabel>
              <div className="flex flex-wrap gap-2 mt-1">
                {TIPO_SERVICIO_OPTIONS.map((tipo) => {
                  const selected = draft.tipoServicio.includes(tipo);
                  return (
                    <button
                      key={tipo}
                      type="button"
                      disabled={isLocked}
                      onClick={() => toggleTipo(tipo)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'bg-teal-900 text-white border-teal-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      } disabled:opacity-60`}
                    >
                      <span
                        className={`w-3.5 h-3.5 inline-flex items-center justify-center rounded-xs border text-[10px] ${
                          selected
                            ? 'bg-white text-teal-900 border-white font-bold'
                            : 'border-slate-400 bg-white'
                        }`}
                      >
                        {selected ? '✓' : ''}
                      </span>
                      <span>{tipo}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Paciente</h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-6">
                <FieldLabel htmlFor="pac-nombre">Nombre</FieldLabel>
                <input
                  id="pac-nombre"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.pacienteNombre}
                  placeholder="Apellido paterno, materno y nombre(s)"
                  value={draft.pacienteNombre}
                  onChange={(e) => onChange({ ...draft, pacienteNombre: e.target.value })}
                  className={inputBase}
                />
              </div>
              <div className="md:col-span-3">
                <FieldLabel htmlFor="pac-edad">Edad</FieldLabel>
                <input
                  id="pac-edad"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.edad}
                  placeholder="Ej. 54 años"
                  value={draft.paciente.edad}
                  onChange={(e) => updatePaciente({ edad: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div className="md:col-span-3">
                <FieldLabel htmlFor="pac-sexo">Sexo</FieldLabel>
                <select
                  id="pac-sexo"
                  disabled={isLocked}
                  value={draft.paciente.sexo}
                  onChange={(e) =>
                    updatePaciente({ sexo: e.target.value as SexoPaciente })
                  }
                  className={inputBase}
                >
                  <option value="">Seleccionar...</option>
                  <option value="M">M — Masculino</option>
                  <option value="F">F — Femenino</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <FieldLabel htmlFor="pac-telcasa">Tel_Casa</FieldLabel>
                <input
                  id="pac-telcasa"
                  type="tel"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.tel}
                  placeholder="55-0000-0000"
                  value={draft.paciente.telCasa}
                  onChange={(e) => updatePaciente({ telCasa: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div className="md:col-span-3">
                <FieldLabel htmlFor="pac-telcel">Tel_Cel</FieldLabel>
                <input
                  id="pac-telcel"
                  type="tel"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.tel}
                  placeholder="55-0000-0000"
                  value={draft.paciente.telCel}
                  onChange={(e) => updatePaciente({ telCel: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div className="md:col-span-6 space-y-2">
                <FieldLabel htmlFor="pac-umf-select">Unidad de Medicina Familiar (ISSSTE)</FieldLabel>
                <select
                  id="pac-umf-select"
                  disabled={isLocked}
                  value={
                    ALL_ISSSTE_CLINICAS_FLAT.includes(draft.paciente.umf)
                      ? draft.paciente.umf
                      : '__manual__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__manual__') {
                      updatePaciente({
                        umf: e.target.value.slice(0, FIELD_LIMITS.umf),
                      });
                    }
                  }}
                  className={inputBase}
                >
                  <option value="__manual__">
                    Seleccionar clínica ISSSTE o escribir manualmente...
                  </option>
                  {ISSSTE_CLINICAS_UMF.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.clinics.map((clinic) => (
                        <option key={clinic} value={clinic}>
                          {clinic}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <input
                  id="pac-umf"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.umf}
                  placeholder="Ej. CMF Cuitláhuac o escribir manualmente"
                  value={draft.paciente.umf}
                  onChange={(e) => updatePaciente({ umf: e.target.value })}
                  className={inputBase}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 02: DOMICILIO */}
      {showSection('domicilio') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">02. Domicilio</h2>
            <div className="text-xs text-slate-500">
              Autocompletado oficial SEPOMEX por Código Postal
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <FieldLabel htmlFor="dom-cp">Código postal (SEPOMEX)</FieldLabel>
              <div className="flex gap-1.5">
                <input
                  id="dom-cp"
                  type="text"
                  inputMode="numeric"
                  disabled={isLocked}
                  maxLength={5}
                  placeholder="Ej. 14050"
                  value={draft.domicilio.codigoPostal}
                  onChange={(e) => handleCodigoPostalChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSepomexLookup(draft.domicilio.codigoPostal);
                    }
                  }}
                  className={monoInputBase}
                />
                {!isLocked && (
                  <button
                    type="button"
                    disabled={sepomexLoading}
                    onClick={() => void handleSepomexLookup(draft.domicilio.codigoPostal)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {sepomexLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>{sepomexLoading ? 'Buscando...' : 'Buscar CP'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-8">
              <FieldLabel htmlFor="dom-colonia">Colonia</FieldLabel>
              {sepomexResult && sepomexResult.colonias.length > 1 && !isLocked ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Seleccionar colonia de SEPOMEX"
                    value={
                      sepomexResult.colonias.some(
                        (c) => c.colonia === draft.domicilio.colonia,
                      )
                        ? draft.domicilio.colonia
                        : ''
                    }
                    onChange={(e) => handleSelectSepomexColonia(e.target.value)}
                    className={inputBase}
                  >
                    <option value="">Elegir colonia ({sepomexResult.colonias.length})...</option>
                    {sepomexResult.colonias.map((c, idx) => (
                      <option key={`${c.colonia}-${idx}`} value={c.colonia}>
                        {c.colonia} ({c.tipoAsentamiento})
                      </option>
                    ))}
                  </select>
                  <input
                    id="dom-colonia"
                    type="text"
                    disabled={isLocked}
                    maxLength={FIELD_LIMITS.colonia}
                    placeholder="O escribir colonia manualmente"
                    value={draft.domicilio.colonia}
                    onChange={(e) => updateDomicilio({ colonia: e.target.value })}
                    className={inputBase}
                  />
                </div>
              ) : (
                <input
                  id="dom-colonia"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.colonia}
                  value={draft.domicilio.colonia}
                  onChange={(e) => updateDomicilio({ colonia: e.target.value })}
                  className={inputBase}
                />
              )}
            </div>

            {(sepomexResult || sepomexError) && (
              <div className="md:col-span-12">
                {sepomexError ? (
                  <p className="text-xs text-red-700">{sepomexError}</p>
                ) : sepomexResult ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-teal-900">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      SEPOMEX C.P. <strong className="font-mono">{sepomexResult.codigoPostal}</strong>
                      {' · '}
                      {sepomexResult.colonias.length}{' '}
                      {sepomexResult.colonias.length === 1
                        ? 'asentamiento'
                        : 'asentamientos'}
                      {draft.domicilio.delegacionMunicipio
                        ? ` · Delegación/Municipio: ${draft.domicilio.delegacionMunicipio}`
                        : ''}
                      {draft.domicilio.ciudad ? ` · Ciudad: ${draft.domicilio.ciudad}` : ''}
                      {draft.domicilio.estado ? ` · Estado: ${draft.domicilio.estado}` : ''}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            <DomicilioCalleInputs
              mapsEnabled={Boolean(MAPS_API_KEY)}
              domicilio={draft.domicilio}
              isLocked={isLocked}
              inputClassName={inputBase}
              monoInputClassName={monoInputBase}
              geoResult={domicilioGeo}
              geoLoading={geoLoading}
              geoError={geoError}
              geolocateSeq={geolocateSeq}
              onDomicilioPatch={updateDomicilio}
              onPostalCodeFromPlace={(cp) => {
                void handleSepomexLookup(cp);
              }}
              onGeoResult={setDomicilioGeo}
              onGeoStatus={(loading, error) => {
                setGeoLoading(loading);
                setGeoError(error);
              }}
              onRequestGeolocateNow={() => setGeolocateSeq((s) => s + 1)}
            />

            <div className="md:col-span-4">
              <FieldLabel htmlFor="dom-entre">Entre</FieldLabel>
              <input
                id="dom-entre"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.entre}
                value={draft.domicilio.entre}
                onChange={(e) => updateDomicilio({ entre: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="dom-y">Y</FieldLabel>
              <input
                id="dom-y"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.entre}
                value={draft.domicilio.y}
                onChange={(e) => updateDomicilio({ y: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="dom-ref">Referencia</FieldLabel>
              <input
                id="dom-ref"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.referencia}
                value={draft.domicilio.referencia}
                onChange={(e) => updateDomicilio({ referencia: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-5">
              <FieldLabel htmlFor="dom-del">Delegación y/o municipio</FieldLabel>
              <input
                id="dom-del"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.delegacionMunicipio}
                value={draft.domicilio.delegacionMunicipio}
                onChange={(e) => updateDomicilio({ delegacionMunicipio: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="dom-ciudad">Ciudad</FieldLabel>
              <input
                id="dom-ciudad"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.ciudad}
                value={draft.domicilio.ciudad}
                onChange={(e) => updateDomicilio({ ciudad: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-3">
              <FieldLabel htmlFor="dom-estado">Estado</FieldLabel>
              <input
                id="dom-estado"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.estado}
                value={draft.domicilio.estado}
                onChange={(e) => updateDomicilio({ estado: e.target.value })}
                className={inputBase}
              />
            </div>
          </div>

          <AmbulanceRouteEstimator
            domicilio={draft.domicilio}
            domicilioGeo={domicilioGeo}
            onDomicilioGeoChange={setDomicilioGeo}
            skipApiProvider={Boolean(MAPS_API_KEY)}
            baseAtiende={draft.personal.baseAtiende}
            destinoTraslado={draft.reporte.destinoTraslado}
            isLocked={isLocked}
            onApplyDistanceKm={(km) => {
              const cur = latestDraftRef.current;
              const next = { ...cur, kmRecorridos: Math.max(0, km) };
              latestDraftRef.current = next;
              onChange(next);
            }}
            onApplyEtaTime={(hhmm) => {
              const cur = latestDraftRef.current;
              const next = { ...cur, unidad: { ...cur.unidad, escena: hhmm } };
              latestDraftRef.current = next;
              onChange(next);
            }}
            onApplyHospitalTime={(hhmm) => {
              const cur = latestDraftRef.current;
              const next = { ...cur, unidad: { ...cur.unidad, hospital: hhmm } };
              latestDraftRef.current = next;
              onChange(next);
            }}
            onSelectDestinoHospital={(hospitalName) => {
              const cur = latestDraftRef.current;
              const next = {
                ...cur,
                reporte: {
                  ...cur.reporte,
                  destinoTraslado: hospitalName.slice(0, FIELD_LIMITS.destinoTraslado),
                },
              };
              latestDraftRef.current = next;
              onChange(next);
            }}
            onApplyEscalaHospital={(hospitalName) => {
              const cur = latestDraftRef.current;
              const next = {
                ...cur,
                reporte: {
                  ...cur.reporte,
                  hospital: hospitalName.slice(0, FIELD_LIMITS.hospital),
                },
              };
              latestDraftRef.current = next;
              onChange(next);
            }}
            onHospitalsDiscovered={setDiscoveredHospitals}
          />
        </div>
      )}

      {/* SECCIÓN 03: REPORTE CLÍNICO */}
      {showSection('reporte') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">03. Reporte Clínico</h2>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-solicita">Solicita</FieldLabel>
              <input
                id="rep-solicita"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.solicita}
                value={draft.reporte.solicita}
                onChange={(e) => updateReporte({ solicita: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-parentesco">Parentesco</FieldLabel>
              <input
                id="rep-parentesco"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.parentesco}
                value={draft.reporte.parentesco}
                onChange={(e) => updateReporte({ parentesco: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-5">
              <FieldLabel htmlFor="rep-hospital">Hospital</FieldLabel>
              <input
                id="rep-hospital"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.hospital}
                value={draft.reporte.hospital}
                onChange={(e) => updateReporte({ hospital: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="rep-cargo">Cargo</FieldLabel>
              <input
                id="rep-cargo"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.cargo}
                value={draft.reporte.cargo}
                onChange={(e) => updateReporte({ cargo: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-3">
              <FieldLabel htmlFor="rep-tel">Tel</FieldLabel>
              <input
                id="rep-tel"
                type="tel"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.tel}
                value={draft.reporte.tel}
                onChange={(e) => updateReporte({ tel: e.target.value })}
                className={monoInputBase}
              />
            </div>
            <div className="md:col-span-12 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="rep-dx" className="block text-[12px] font-medium text-slate-600">
                    Probable Dx (Descripción clínica)
                  </label>
                  {!isLocked && draft.reporte.cie10 && (
                    <button
                      type="button"
                      onClick={() => {
                        const titlePart = draft.reporte.cie10
                          ?.replace(/^[A-Z0-9.]+\s*-\s*/i, '')
                          .trim();
                        if (titlePart) {
                          updateReporte({
                            probableDx: titlePart.slice(0, FIELD_LIMITS.probableDx),
                          });
                        }
                      }}
                      className="text-[11px] font-medium text-teal-900 hover:underline cursor-pointer"
                    >
                      Copiar descripción de CIE-10
                    </button>
                  )}
                </div>
                <input
                  id="rep-dx"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.probableDx}
                  placeholder="Descripción clínica o selecciona un código CIE-10 abajo..."
                  value={draft.reporte.probableDx}
                  onChange={(e) => updateReporte({ probableDx: e.target.value })}
                  className={inputBase}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-3.5 bg-slate-50/80 border border-slate-200 rounded-md">
                <CieSelectorField
                  id="rep-cie10"
                  badge="CIE-10"
                  label="Diagnóstico (CIE-10)"
                  value={draft.reporte.cie10 || ''}
                  placeholder="Buscar código o diagnóstico (ej. I21.9, infarto, asma)..."
                  catalog={CIE10_CATALOG}
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.cie10}
                  onChange={(val) => updateReporte({ cie10: val })}
                  onSelectEntry={(entry) => {
                    const formatted = formatCieOption(entry, FIELD_LIMITS.cie10);
                    const patch: Partial<ServiceSheetDraft['reporte']> = {
                      cie10: formatted,
                    };
                    if (!draft.reporte.probableDx.trim()) {
                      patch.probableDx = entry.title.slice(0, FIELD_LIMITS.probableDx);
                    }
                    updateReporte(patch);
                  }}
                />
                <CieSelectorField
                  id="rep-cie9"
                  badge="CIE-9"
                  label="Procedimiento / Atención (CIE-9)"
                  value={draft.reporte.cie9 || ''}
                  placeholder="Buscar código o procedimiento (ej. 93.96, RCP, oxígeno)..."
                  catalog={CIE9_CATALOG}
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.cie9}
                  onChange={(val) => updateReporte({ cie9: val })}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Signos vitales (Reporte Inicial)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <FieldLabel htmlFor="rep-ta">T/A</FieldLabel>
                <input
                  id="rep-ta"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="120/80"
                  value={draft.reporte.ta}
                  onChange={(e) => updateReporte({ ta: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div>
                <FieldLabel htmlFor="rep-fc">F/C</FieldLabel>
                <input
                  id="rep-fc"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="80 lpm"
                  value={draft.reporte.fc}
                  onChange={(e) => updateReporte({ fc: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div>
                <FieldLabel htmlFor="rep-temp">T°C</FieldLabel>
                <input
                  id="rep-temp"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="36.5 °C"
                  value={draft.reporte.temp}
                  onChange={(e) => updateReporte({ temp: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div>
                <FieldLabel htmlFor="rep-fr">F/R</FieldLabel>
                <input
                  id="rep-fr"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="15/min"
                  value={draft.reporte.fr}
                  onChange={(e) => updateReporte({ fr: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div>
                <FieldLabel htmlFor="rep-glucosa">Glucosa</FieldLabel>
                <input
                  id="rep-glucosa"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="110 mg/dl"
                  value={draft.reporte.glucosa}
                  onChange={(e) => updateReporte({ glucosa: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div>
                <FieldLabel htmlFor="rep-spo2">SpO2</FieldLabel>
                <input
                  id="rep-spo2"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.vitalShort}
                  placeholder="96%"
                  value={draft.reporte.spo2}
                  onChange={(e) => updateReporte({ spo2: e.target.value })}
                  className={monoInputBase}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mt-4 items-end">
              <div className="md:col-span-6">
                <FieldLabel htmlFor="rep-estado">Estado del paciente</FieldLabel>
                <input
                  id="rep-estado"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.estadoPaciente}
                  value={draft.reporte.estadoPaciente}
                  onChange={(e) => updateReporte({ estadoPaciente: e.target.value })}
                  className={inputBase}
                />
              </div>
              <div className="md:col-span-3 flex items-center gap-3 pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={draft.reporte.intubado}
                    onChange={(e) => updateReporte({ intubado: e.target.checked })}
                    className="w-4 h-4 accent-teal-900 rounded"
                  />
                  <span>Intubado</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={draft.reporte.aminas}
                    onChange={(e) => updateReporte({ aminas: e.target.checked })}
                    className="w-4 h-4 accent-teal-900 rounded"
                  />
                  <span>Aminas</span>
                </label>
              </div>
              <div className="md:col-span-3 flex items-center pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={draft.reporte.liberacionMp}
                    onChange={(e) => updateReporte({ liberacionMp: e.target.checked })}
                    className="w-4 h-4 accent-teal-900 rounded"
                  />
                  <span>Tiene liberación del MP</span>
                </label>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-med-aut">Médico que autoriza</FieldLabel>
              <input
                id="rep-med-aut"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.reporte.medicoAutoriza}
                onChange={(e) => updateReporte({ medicoAutoriza: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-cargo-del">Cargo Del</FieldLabel>
              <input
                id="rep-cargo-del"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.cargo}
                value={draft.reporte.cargoAutoriza}
                onChange={(e) => updateReporte({ cargoAutoriza: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-med-rec">Médico que recibe</FieldLabel>
              <input
                id="rep-med-rec"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.reporte.medicoRecibe}
                onChange={(e) => updateReporte({ medicoRecibe: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="rep-area">Área</FieldLabel>
              <input
                id="rep-area"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.cargo}
                value={draft.reporte.area}
                onChange={(e) => updateReporte({ area: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="rep-resp">N° de responsiva médica</FieldLabel>
              <input
                id="rep-resp"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.numResponsiva}
                value={draft.reporte.numResponsiva}
                onChange={(e) => updateReporte({ numResponsiva: e.target.value })}
                className={monoInputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="rep-nom-med">Nombre del Médico</FieldLabel>
              <input
                id="rep-nom-med"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.reporte.nombreMedico}
                onChange={(e) => updateReporte({ nombreMedico: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4 space-y-2">
              <FieldLabel htmlFor="rep-destino-select">Destino del traslado</FieldLabel>
              <select
                id="rep-destino-select"
                disabled={isLocked}
                value={
                  discoveredHospitals.some((h) => h.name === draft.reporte.destinoTraslado) ||
                  ALL_ISSSTE_DESTINO_HOSPITALS.some(
                    (h) => h.name === draft.reporte.destinoTraslado,
                  )
                    ? draft.reporte.destinoTraslado
                    : '__manual__'
                }
                onChange={(e) => {
                  if (e.target.value !== '__manual__') {
                    updateReporte({
                      destinoTraslado: e.target.value.slice(0, FIELD_LIMITS.destinoTraslado),
                    });
                  }
                }}
                className={inputBase}
              >
                <option value="__manual__">
                  Seleccionar hospital ISSSTE o escribir manualmente...
                </option>
                {discoveredHospitals.some((h) => h.category === 'regional') && (
                  <optgroup label="Hospitales Regionales cercanos (Mapa)">
                    {discoveredHospitals
                      .filter((h) => h.category === 'regional')
                      .map((h) => (
                        <option key={`map-reg-${h.id}`} value={h.name}>
                          {h.name} ({h.distanceFromRefKm.toFixed(1)} km)
                        </option>
                      ))}
                  </optgroup>
                )}
                {discoveredHospitals.some((h) => h.category === 'general') && (
                  <optgroup label="Hospitales Generales cercanos (Mapa)">
                    {discoveredHospitals
                      .filter((h) => h.category === 'general')
                      .map((h) => (
                        <option key={`map-gen-${h.id}`} value={h.name}>
                          {h.name} ({h.distanceFromRefKm.toFixed(1)} km)
                        </option>
                      ))}
                  </optgroup>
                )}
                <optgroup label="Hospitales Regionales y Alta Especialidad ISSSTE">
                  {ISSSTE_HOSPITALES_REGIONALES.filter(
                    (h) =>
                      !discoveredHospitals.some(
                        (d) => d.name.toLowerCase() === h.name.toLowerCase(),
                      ),
                  ).map((h) => (
                    <option key={h.id} value={h.name}>
                      {h.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Hospitales Generales ISSSTE">
                  {ISSSTE_HOSPITALES_GENERALES.filter(
                    (h) =>
                      !discoveredHospitals.some(
                        (d) => d.name.toLowerCase() === h.name.toLowerCase(),
                      ),
                  ).map((h) => (
                    <option key={h.id} value={h.name}>
                      {h.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <input
                id="rep-destino"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.destinoTraslado}
                placeholder="Nombre del hospital de destino"
                value={draft.reporte.destinoTraslado}
                onChange={(e) => updateReporte({ destinoTraslado: e.target.value })}
                className={inputBase}
              />
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 04: PERSONAL Y UNIDAD */}
      {showSection('personal') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">
            04. Personal, Ambulancia y Tiempos Operativos
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-op">Operador</FieldLabel>
              <input
                id="per-op"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.operador}
                onChange={(e) => updatePersonal({ operador: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-med">Médico</FieldLabel>
              <input
                id="per-med"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.medico}
                onChange={(e) => updatePersonal({ medico: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-para">Paramédico</FieldLabel>
              <input
                id="per-para"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.paramedico}
                onChange={(e) => updatePersonal({ paramedico: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-enf">Enfermero</FieldLabel>
              <input
                id="per-enf"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.enfermero}
                onChange={(e) => updatePersonal({ enfermero: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="per-base">Base que atiende (para folio)</FieldLabel>
              <input
                id="per-base"
                type="text"
                list="issste-bases-ambulancias"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.baseAtiende}
                placeholder="Ej. Base Central, Base Norte, Base Sur"
                value={draft.personal.baseAtiende}
                onChange={(e) => updatePersonal({ baseAtiende: e.target.value })}
                className={inputBase}
              />
              <datalist id="issste-bases-ambulancias">
                {ISSSTE_BASES_AMBULANCIAS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="per-turno">Turno</FieldLabel>
              <input
                id="per-turno"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.turno}
                placeholder="Matutino / Vespertino / Nocturno"
                value={draft.personal.turno}
                onChange={(e) => updatePersonal({ turno: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-4">
              <FieldLabel htmlFor="per-otro">OTRO</FieldLabel>
              <input
                id="per-otro"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.otro}
                value={draft.personal.otro}
                onChange={(e) => updatePersonal({ otro: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-radio">Radio operador</FieldLabel>
              <input
                id="per-radio"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.radioOperador}
                onChange={(e) => updatePersonal({ radioOperador: e.target.value })}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-6">
              <FieldLabel htmlFor="per-val">Médico que valora</FieldLabel>
              <input
                id="per-val"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.staffName}
                value={draft.personal.medicoValora}
                onChange={(e) => updatePersonal({ medicoValora: e.target.value })}
                className={inputBase}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <FieldLabel htmlFor="uni-amb">Ambulancia</FieldLabel>
              <div className="flex items-center gap-2">
                <AmbulanceThumbnail className="h-[38px] w-12" />
                <input
                  id="uni-amb"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.ambulancia}
                  placeholder="Ej. AMB-042"
                  value={draft.ambulancia}
                  onChange={(e) => onChange({ ...draft, ambulancia: e.target.value })}
                  className={monoInputBase}
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="uni-kmsal">Km de salida</FieldLabel>
              <input
                id="uni-kmsal"
                type="number"
                min={0}
                disabled={isLocked}
                value={draft.unidad.kmSalida}
                onChange={(e) => updateUnidad({ kmSalida: e.target.value })}
                className={monoInputBase}
              />
            </div>
            <div>
              <FieldLabel htmlFor="uni-kmlleg">Km de llegada</FieldLabel>
              <input
                id="uni-kmlleg"
                type="number"
                min={0}
                disabled={isLocked}
                value={draft.unidad.kmLlegada}
                onChange={(e) => updateUnidad({ kmLlegada: e.target.value })}
                className={monoInputBase}
              />
            </div>
            <div>
              <FieldLabel htmlFor="uni-kmrec">Km recorridos</FieldLabel>
              <input
                id="uni-kmrec"
                type="number"
                min={0}
                disabled={isLocked}
                value={computedKm}
                onChange={(e) =>
                  onChange({ ...draft, kmRecorridos: Math.max(0, Number(e.target.value) || 0) })
                }
                className={`${monoInputBase} bg-slate-50 font-semibold`}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(
              [
                ['llamadaBase', 'Llamada a la base'],
                ['escena', 'Escena'],
                ['traslado', 'Traslado'],
                ['hospital', 'Hospital'],
                ['disponibilidad', 'Disponibilidad'],
                ['llegadaBase', 'Llegada a la base'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <FieldLabel htmlFor={`time-${key}`}>{label}</FieldLabel>
                <div className="flex gap-1">
                  <input
                    id={`time-${key}`}
                    type="time"
                    disabled={isLocked}
                    value={draft.unidad[key]}
                    onChange={(e) => updateUnidad({ [key]: e.target.value })}
                    className={monoInputBase}
                  />
                  {!isLocked && (
                    <button
                      type="button"
                      title="Capturar hora actual"
                      onClick={() => updateUnidad({ [key]: getNowTimeStr() })}
                      className="px-2 py-2 text-xs text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50 shrink-0 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <div>
              <FieldLabel htmlFor="uni-cubriendo">Cubriendo</FieldLabel>
              <input
                id="uni-cubriendo"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.cubriendo}
                value={draft.unidad.cubriendo}
                onChange={(e) => updateUnidad({ cubriendo: e.target.value })}
                className={inputBase}
              />
            </div>

            <div>
              <FieldLabel htmlFor="uni-comb">Nivel de combustible</FieldLabel>
              <select
                id="uni-comb"
                disabled={isLocked}
                value={draft.unidad.nivelCombustible}
                onChange={(e) => updateUnidad({ nivelCombustible: e.target.value })}
                className={inputBase}
              >
                <option value="">Seleccionar...</option>
                {FUEL_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-5">
                <FieldLabel htmlFor="uni-o2fijo">O2 Fijo (PSI / Observación)</FieldLabel>
                <input
                  id="uni-o2fijo"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.o2Text}
                  placeholder="Ej. 1,800 PSI"
                  value={draft.unidad.o2Fijo}
                  onChange={(e) => updateUnidad({ o2Fijo: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div className="col-span-12 sm:col-span-7">
                <FieldLabel htmlFor="uni-o2fijo-niv">Nivel tanque (termómetro)</FieldLabel>
                <div className="flex items-center gap-2.5">
                  <select
                    id="uni-o2fijo-niv"
                    disabled={isLocked}
                    value={draft.unidad.o2FijoNivel}
                    onChange={(e) => updateUnidad({ o2FijoNivel: e.target.value })}
                    className={inputBase}
                  >
                    {O2_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  <OxygenThermometer
                    level={draft.unidad.o2FijoNivel}
                    showLabel={false}
                    showTankImage
                    tankVariant="fixed"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-5">
                <FieldLabel htmlFor="uni-o2port">O2 Portátil (PSI / Observación)</FieldLabel>
                <input
                  id="uni-o2port"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.o2Text}
                  placeholder="Ej. 1,500 PSI"
                  value={draft.unidad.o2Portatil}
                  onChange={(e) => updateUnidad({ o2Portatil: e.target.value })}
                  className={monoInputBase}
                />
              </div>
              <div className="col-span-12 sm:col-span-7">
                <FieldLabel htmlFor="uni-o2port-niv">Nivel tanque (termómetro)</FieldLabel>
                <div className="flex items-center gap-2.5">
                  <select
                    id="uni-o2port-niv"
                    disabled={isLocked}
                    value={draft.unidad.o2PortatilNivel}
                    onChange={(e) => updateUnidad({ o2PortatilNivel: e.target.value })}
                    className={inputBase}
                  >
                    {O2_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  <OxygenThermometer
                    level={draft.unidad.o2PortatilNivel}
                    showLabel={false}
                    showTankImage
                    tankVariant="portable"
                  />
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <FieldLabel htmlFor="uni-cond">Condiciones de la unidad</FieldLabel>
              <input
                id="uni-cond"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.condiciones}
                value={draft.unidad.condiciones}
                onChange={(e) => updateUnidad({ condiciones: e.target.value })}
                className={inputBase}
              />
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 05: CIERRE Y VALORACIÓN DEL SERVICIO (PÁGINA 2) */}
      {showSection('valoracion') && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              05. Cierre (Página 1) y Valoración del Servicio (Página 2)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-8">
                <FieldLabel htmlFor="cie-canc">Cancelado por</FieldLabel>
                <input
                  id="cie-canc"
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.canceladoPor}
                  value={draft.cierre.canceladoPor}
                  onChange={(e) => updateCierre({ canceladoPor: e.target.value })}
                  className={inputBase}
                />
              </div>
              <div className="md:col-span-4 pb-2">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={draft.cierre.seQuedoCamilla}
                    onChange={(e) => updateCierre({ seQuedoCamilla: e.target.checked })}
                    className="w-4 h-4 accent-teal-900 rounded"
                  />
                  <span>Se quedó camilla</span>
                </label>
              </div>
              <div className="md:col-span-12">
                <FieldLabel htmlFor="cie-obs">Observaciones (Hoja frontal)</FieldLabel>
                <textarea
                  id="cie-obs"
                  rows={3}
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.observaciones1}
                  value={draft.cierre.observaciones}
                  onChange={(e) => updateCierre({ observaciones: e.target.value })}
                  className={inputBase}
                />
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Valoración del servicio (Página 2)
              </h3>
              <FieldLabel htmlFor="val-per">Personal que valora</FieldLabel>
              <textarea
                id="val-per"
                rows={3}
                disabled={isLocked}
                maxLength={FIELD_LIMITS.personalValora}
                value={draft.valoracion.personalValora}
                onChange={(e) => updateValoracion({ personalValora: e.target.value })}
                className={inputBase}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7">
                <h4 className="text-xs font-semibold text-slate-700 mb-3">
                  Signos vitales (Valoración)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel htmlFor="val-fc">f/c</FieldLabel>
                    <input
                      id="val-fc"
                      type="text"
                      disabled={isLocked}
                      maxLength={FIELD_LIMITS.valVital}
                      placeholder="120/80"
                      value={draft.valoracion.fc}
                      onChange={(e) => updateValoracion({ fc: e.target.value })}
                      className={monoInputBase}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="val-fr">f/r</FieldLabel>
                    <input
                      id="val-fr"
                      type="text"
                      disabled={isLocked}
                      maxLength={FIELD_LIMITS.valVital}
                      placeholder="15/min"
                      value={draft.valoracion.fr}
                      onChange={(e) => updateValoracion({ fr: e.target.value })}
                      className={monoInputBase}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="val-ta">t/a</FieldLabel>
                    <input
                      id="val-ta"
                      type="text"
                      disabled={isLocked}
                      maxLength={FIELD_LIMITS.valVital}
                      placeholder="120/80"
                      value={draft.valoracion.ta}
                      onChange={(e) => updateValoracion({ ta: e.target.value })}
                      className={monoInputBase}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="val-glasgow">Glasgow</FieldLabel>
                    <input
                      id="val-glasgow"
                      type="text"
                      disabled={isLocked}
                      maxLength={FIELD_LIMITS.glasgow}
                      placeholder="15"
                      value={draft.valoracion.glasgow}
                      onChange={(e) => updateValoracion({ glasgow: e.target.value })}
                      className={monoInputBase}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <FieldLabel htmlFor="val-glucosa">Glucosa</FieldLabel>
                    <input
                      id="val-glucosa"
                      type="text"
                      disabled={isLocked}
                      maxLength={FIELD_LIMITS.valVital}
                      placeholder="180mg/dl"
                      value={draft.valoracion.glucosa}
                      onChange={(e) => updateValoracion({ glucosa: e.target.value })}
                      className={monoInputBase}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <h4 className="text-xs font-semibold text-slate-700 mb-3">
                  Criterios de Valoración (1 — 4)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      ['criterio1', 'Criterio 1'],
                      ['criterio2', 'Criterio 2'],
                      ['criterio3', 'Criterio 3'],
                      ['criterio4', 'Criterio 4'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-center gap-2 px-3 py-2.5 border border-slate-300 rounded-md text-xs font-medium text-slate-800 bg-slate-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={draft.valoracion[key]}
                        onChange={(e) => updateValoracion({ [key]: e.target.checked })}
                        className="w-4 h-4 accent-teal-900 rounded"
                      />
                      <span className="font-mono">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="val-obs">Observaciones finales (Página 2)</FieldLabel>
              <textarea
                id="val-obs"
                rows={4}
                disabled={isLocked}
                maxLength={FIELD_LIMITS.observaciones2}
                value={draft.valoracion.observaciones}
                onChange={(e) => updateValoracion({ observaciones: e.target.value })}
                className={inputBase}
              />
            </div>
          </div>
        </div>
      )}

      {/* Barra inferior de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-6 py-4">
        <button
          type="button"
          onClick={onCancelEdit}
          className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          Volver al registro
        </button>

        {!isLocked && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => validateAndSubmit('cancelado')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 bg-red-50 rounded-md hover:bg-red-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Marcar Cancelado</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => validateAndSubmit('borrador')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Guardar Borrador</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => validateAndSubmit('completado')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Finalizar Servicio</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (MAPS_API_KEY) {
    return (
      <APIProvider apiKey={MAPS_API_KEY} language="es" region="MX">
        {formBody}
      </APIProvider>
    );
  }

  return formBody;
};
