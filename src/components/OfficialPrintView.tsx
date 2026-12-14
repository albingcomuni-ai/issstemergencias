import React, { useState } from 'react';
import { ArrowLeft, Check, FileDown, Loader2, Printer } from 'lucide-react';
import { downloadServiceSheetPdf } from '../lib/pdfExport';
import { ServiceSheetDraft, TIPO_SERVICIO_OPTIONS } from '../types/serviceSheet';
import { AmbulanceThumbnail, IsssteInstitutionalMark, IssstemergenciasEmblem } from './InstitutionalMarks';
import { OxygenThermometer } from './OxygenThermometer';

interface OfficialPrintViewProps {
  sheet: ServiceSheetDraft;
  onBack: () => void;
}

function DataCell({
  label,
  value,
  className = '',
  mono = false,
  valueClassName = '',
}: {
  label: string;
  value?: string | number | null;
  className?: string;
  mono?: boolean;
  valueClassName?: string;
}) {
  const hasValue = value !== undefined && value !== null && String(value).trim() !== '';
  return (
    <div className={`px-2.5 py-1.5 print:px-2 print:py-1 min-w-0 ${className}`}>
      <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5 truncate">
        {label}
      </div>
      <div
        className={`text-[11px] print:text-[10px] leading-snug break-words ${
          hasValue ? 'font-medium text-slate-900' : 'text-slate-300'
        } ${mono ? 'font-mono tabular-nums' : ''} ${valueClassName}`}
      >
        {hasValue ? String(value) : '—'}
      </div>
    </div>
  );
}

function CheckIndicator({
  label,
  checked,
}: {
  label: string;
  checked: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10.5px]">
      <span
        className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border transition-colors ${
          checked
            ? 'bg-teal-900 border-teal-900 text-white'
            : 'bg-white border-slate-300 text-transparent'
        }`}
      >
        <Check className="w-2.5 h-2.5 stroke-[3]" />
      </span>
      <span className={checked ? 'font-semibold text-slate-900' : 'text-slate-500'}>
        {label}
      </span>
    </span>
  );
}

function SectionHeading({
  index,
  title,
  subtitle,
}: {
  index: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-1">
      <h2 className="text-[11px] font-semibold text-slate-900 tracking-tight">
        <span className="font-mono text-teal-800 mr-1.5">{index}.</span>
        {title}
      </h2>
      {subtitle && (
        <span className="text-[9.5px] text-slate-500 whitespace-nowrap">{subtitle}</span>
      )}
    </div>
  );
}

function SheetHeader({ pageNumber }: { pageNumber: 1 | 2 }) {
  return (
    <header className="pb-2.5 mb-2.5 print:pb-1.5 print:mb-1.5 border-b-2 border-teal-900">
      <div className="grid grid-cols-12 items-center gap-3">
        <div className="col-span-4 flex items-center justify-start">
          <IsssteInstitutionalMark className="h-11 print:h-9 w-auto" />
        </div>
        <div className="col-span-4 text-center">
          <div className="text-[14px] print:text-[13px] font-bold tracking-tight text-slate-900 leading-tight">
            ISSSTEMERGENCIAS
          </div>
          <div className="text-[10.5px] print:text-[9.5px] font-medium text-teal-900 mt-0.5">
            Hoja Oficial de Servicio
          </div>
          <div className="text-[9px] text-slate-500 mt-0.5 font-mono tabular-nums">
            Página {pageNumber} de 2
          </div>
        </div>
        <div className="col-span-4 flex items-center justify-end">
          <IssstemergenciasEmblem className="h-12 w-12 print:h-10 print:w-10 shrink-0" />
        </div>
      </div>
    </header>
  );
}

function SheetFooter() {
  return (
    <footer className="mt-2.5 pt-2 print:mt-1.5 print:pt-1.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[8.5px] print:text-[8px] text-slate-500 leading-snug">
      <div>
        Av. San Fernando N° 15, Col. Toriello Guerra, Tlalpan, C.P. 14050, Ciudad de México
      </div>
      <div className="font-mono tabular-nums text-slate-600">
        Red Radio: 26079 · Nte: 16557 · Ote: 16845 · Tel: 55-28-13-72 / 55-28-13-82 / 55-28-13-90 / 55-28-14-01 · Fax: 55-28-24-21
      </div>
    </footer>
  );
}

export const OfficialPrintView: React.FC<OfficialPrintViewProps> = ({ sheet, onBack }) => {
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadServiceSheetPdf(sheet);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el archivo PDF. Intenta de nuevo.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const statusLabel =
    sheet.status === 'completado'
      ? 'Completado'
      : sheet.status === 'cancelado'
        ? 'Cancelado'
        : 'Borrador';

  const statusTextColor =
    sheet.status === 'completado'
      ? 'text-emerald-700'
      : sheet.status === 'cancelado'
        ? 'text-red-700'
        : 'text-amber-700';

  return (
    <div className="space-y-6">
      {/* Barra de acciones en pantalla */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-5 py-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver</span>
            </button>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="font-medium text-slate-700">Vista Oficial · 2 Páginas Carta</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 truncate max-w-[360px]">
                {sheet.folio || 'Sin folio'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusTextColor}`}>{statusLabel}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{downloadingPdf ? 'Generando PDF...' : 'Guardar PDF'}</span>
            </button>
          </div>
        </div>
        {pdfError && (
          <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
            {pdfError}
          </div>
        )}
      </div>

      {/* Hojas Carta de Impresión */}
      <div className="print-only-container max-w-[860px] mx-auto space-y-8">
        {/* ==================== PÁGINA 1 ==================== */}
        <section className="print-page bg-white border border-slate-200 rounded-xl shadow-xs p-6 text-slate-900">
          <SheetHeader pageNumber={1} />

          {/* Banda Superior: Folio, Fecha, Hora, Estado y Tipo de Servicio */}
          <div className="border border-slate-300 rounded-md overflow-hidden mb-2.5 print:mb-1.5">
            <div className="grid grid-cols-12 divide-x divide-slate-200 bg-slate-50/70">
              <div className="col-span-6 px-2.5 py-1.5 print:px-2 print:py-1 min-w-0">
                <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                  Folio de Servicio
                </div>
                <div className="text-[11px] print:text-[10px] font-mono tabular-nums font-bold text-red-700 break-words leading-snug">
                  {sheet.folio || 'Sin folio asignado'}
                </div>
              </div>
              <DataCell label="Fecha" value={sheet.fecha} mono className="col-span-2" />
              <DataCell label="Hora" value={sheet.hora} mono className="col-span-2" />
              <div className="col-span-2 px-2.5 py-1.5 print:px-2 print:py-1 min-w-0">
                <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                  Estado
                </div>
                <div className={`text-[11px] print:text-[10px] font-semibold leading-snug ${statusTextColor}`}>
                  {statusLabel}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 px-2.5 py-1.5 print:px-2 print:py-1 flex flex-wrap items-center justify-between gap-2 bg-white">
              <span className="text-[10px] print:text-[9px] font-semibold text-slate-600">
                Tipo de Servicio
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {TIPO_SERVICIO_OPTIONS.map((tipo) => (
                  <CheckIndicator
                    key={tipo}
                    label={tipo}
                    checked={sheet.tipoServicio.includes(tipo)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 01. Paciente */}
          <div className="mb-2.5 print:mb-1.5">
            <SectionHeading index="01" title="Datos del Paciente" />
            <div className="border border-slate-300 rounded-md overflow-hidden divide-y divide-slate-200">
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="Nombre completo"
                  value={sheet.pacienteNombre}
                  className="col-span-7"
                  valueClassName="font-semibold"
                />
                <DataCell label="Edad" value={sheet.paciente.edad} mono className="col-span-2" />
                <DataCell label="Sexo" value={sheet.paciente.sexo} className="col-span-3" />
              </div>
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Teléfono de casa" value={sheet.paciente.telCasa} mono className="col-span-3" />
                <DataCell label="Teléfono celular" value={sheet.paciente.telCel} mono className="col-span-3" />
                <DataCell
                  label="Unidad de Medicina Familiar (UMF)"
                  value={sheet.paciente.umf}
                  className="col-span-6"
                />
              </div>
            </div>
          </div>

          {/* 02. Domicilio */}
          <div className="mb-2.5 print:mb-1.5">
            <SectionHeading index="02" title="Domicilio del Servicio" />
            <div className="border border-slate-300 rounded-md overflow-hidden divide-y divide-slate-200">
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Calle y número" value={sheet.domicilio.calle} className="col-span-6" />
                <DataCell label="Colonia" value={sheet.domicilio.colonia} className="col-span-6" />
              </div>
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Entre calle" value={sheet.domicilio.entre} className="col-span-4" />
                <DataCell label="Y calle" value={sheet.domicilio.y} className="col-span-4" />
                <DataCell label="Referencia" value={sheet.domicilio.referencia} className="col-span-4" />
              </div>
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="Alcaldía o Municipio"
                  value={sheet.domicilio.delegacionMunicipio}
                  className="col-span-4"
                />
                <DataCell
                  label="Código Postal"
                  value={sheet.domicilio.codigoPostal}
                  mono
                  className="col-span-2"
                />
                <DataCell label="Ciudad" value={sheet.domicilio.ciudad} className="col-span-3" />
                <DataCell label="Estado" value={sheet.domicilio.estado} className="col-span-3" />
              </div>
            </div>
          </div>

          {/* 03. Reporte Clínico y Traslado */}
          <div className="mb-2.5 print:mb-1.5">
            <SectionHeading index="03" title="Reporte Clínico y Regulación Médica" />
            <div className="border border-slate-300 rounded-md overflow-hidden divide-y divide-slate-200">
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Solicita" value={sheet.reporte.solicita} className="col-span-4" />
                <DataCell label="Parentesco" value={sheet.reporte.parentesco} className="col-span-3" />
                <DataCell label="Cargo" value={sheet.reporte.cargo} className="col-span-3" />
                <DataCell label="Teléfono" value={sheet.reporte.tel} mono className="col-span-2" />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="Hospital de origen / referencia"
                  value={sheet.reporte.hospital}
                  className="col-span-6"
                />
                <DataCell
                  label="Hospital de destino del traslado"
                  value={sheet.reporte.destinoTraslado}
                  className="col-span-6"
                  valueClassName="font-semibold"
                />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="Probable diagnóstico"
                  value={sheet.reporte.probableDx}
                  className="col-span-12"
                />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200 bg-slate-50/40">
                <DataCell
                  label="Clasificación CIE-10"
                  value={sheet.reporte.cie10}
                  mono
                  className="col-span-6"
                />
                <DataCell
                  label="Procedimiento CIE-9"
                  value={sheet.reporte.cie9}
                  mono
                  className="col-span-6"
                />
              </div>

              {/* Tira de signos vitales */}
              <div className="grid grid-cols-12 divide-x divide-slate-200 bg-slate-50/70">
                <DataCell label="T/A" value={sheet.reporte.ta} mono className="col-span-2" />
                <DataCell label="F/C" value={sheet.reporte.fc} mono className="col-span-2" />
                <DataCell label="Temp °C" value={sheet.reporte.temp} mono className="col-span-2" />
                <DataCell label="F/R" value={sheet.reporte.fr} mono className="col-span-2" />
                <DataCell label="Glucosa" value={sheet.reporte.glucosa} mono className="col-span-2" />
                <DataCell label="SpO2" value={sheet.reporte.spo2} mono className="col-span-2" />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200 items-center">
                <DataCell
                  label="Estado del paciente"
                  value={sheet.reporte.estadoPaciente}
                  className="col-span-6"
                />
                <div className="col-span-6 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <CheckIndicator label="Intubado" checked={sheet.reporte.intubado} />
                  <CheckIndicator label="Aminas" checked={sheet.reporte.aminas} />
                  <CheckIndicator label="Liberación del MP" checked={sheet.reporte.liberacionMp} />
                </div>
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Médico que autoriza" value={sheet.reporte.medicoAutoriza} className="col-span-4" />
                <DataCell label="Cargo de quien autoriza" value={sheet.reporte.cargoAutoriza} className="col-span-3" />
                <DataCell label="Médico que recibe" value={sheet.reporte.medicoRecibe} className="col-span-3" />
                <DataCell label="Área" value={sheet.reporte.area} className="col-span-2" />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="N° de responsiva médica"
                  value={sheet.reporte.numResponsiva}
                  mono
                  className="col-span-4"
                />
                <DataCell
                  label="Nombre del médico responsable"
                  value={sheet.reporte.nombreMedico}
                  className="col-span-8"
                />
              </div>
            </div>
          </div>

          {/* 04. Tripulación y Control de Unidad */}
          <div className="mb-2.5 print:mb-1.5">
            <SectionHeading index="04" title="Tripulación, Base y Control de Unidad" />
            <div className="border border-slate-300 rounded-md overflow-hidden divide-y divide-slate-200">
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Operador" value={sheet.personal.operador} className="col-span-3" />
                <DataCell label="Médico" value={sheet.personal.medico} className="col-span-3" />
                <DataCell label="Paramédico" value={sheet.personal.paramedico} className="col-span-3" />
                <DataCell label="Enfermero" value={sheet.personal.enfermero} className="col-span-3" />
              </div>

              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell
                  label="Base que atiende"
                  value={sheet.personal.baseAtiende}
                  className="col-span-3"
                  valueClassName="font-semibold"
                />
                <DataCell label="Turno" value={sheet.personal.turno} className="col-span-2" />
                <DataCell label="Radio operador" value={sheet.personal.radioOperador} className="col-span-3" />
                <DataCell label="Médico que valora" value={sheet.personal.medicoValora} className="col-span-2" />
                <DataCell label="Otro" value={sheet.personal.otro} className="col-span-2" />
              </div>

              {/* Odómetro */}
              <div className="grid grid-cols-12 divide-x divide-slate-200 bg-slate-50/60 items-center">
                <div className="col-span-3 px-2.5 py-1.5 print:px-2 print:py-1 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5 truncate">
                      Ambulancia
                    </div>
                    <div
                      className={`text-[11px] print:text-[10px] font-mono tabular-nums leading-snug truncate ${
                        sheet.ambulancia ? 'font-semibold text-slate-900' : 'text-slate-300'
                      }`}
                    >
                      {sheet.ambulancia || '—'}
                    </div>
                  </div>
                  <AmbulanceThumbnail className="h-7 w-10 print:h-6 print:w-9" />
                </div>
                <DataCell label="Km salida" value={sheet.unidad.kmSalida} mono className="col-span-3" />
                <DataCell label="Km llegada" value={sheet.unidad.kmLlegada} mono className="col-span-3" />
                <DataCell
                  label="Km recorridos"
                  value={`${sheet.kmRecorridos} km`}
                  mono
                  className="col-span-3"
                  valueClassName="font-semibold text-teal-900"
                />
              </div>

              {/* Cronometría */}
              <div className="grid grid-cols-12 divide-x divide-slate-200">
                <DataCell label="Llamada base" value={sheet.unidad.llamadaBase} mono className="col-span-2" />
                <DataCell label="Cubriendo" value={sheet.unidad.cubriendo} className="col-span-2" />
                <DataCell label="Escena" value={sheet.unidad.escena} mono className="col-span-2" />
                <DataCell label="Traslado" value={sheet.unidad.traslado} mono className="col-span-2" />
                <DataCell label="Hospital" value={sheet.unidad.hospital} mono className="col-span-2" />
                <DataCell label="Disponibilidad" value={sheet.unidad.disponibilidad} mono className="col-span-2" />
              </div>

              {/* Cierre de unidad, combustible y oxígeno */}
              <div className="grid grid-cols-12 divide-x divide-slate-200 items-center">
                <DataCell label="Llegada base" value={sheet.unidad.llegadaBase} mono className="col-span-2" />
                <DataCell label="Combustible" value={sheet.unidad.nivelCombustible} className="col-span-2" />
                <div className="col-span-4 px-2.5 py-1.5 print:px-2 print:py-1 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                      O2 Fijo
                    </div>
                    <div className="text-[11px] print:text-[10px] font-mono tabular-nums font-medium text-slate-900 truncate">
                      {sheet.unidad.o2Fijo || '—'}
                    </div>
                  </div>
                  <OxygenThermometer level={sheet.unidad.o2FijoNivel} showTankImage tankVariant="fixed" />
                </div>
                <div className="col-span-4 px-2.5 py-1.5 print:px-2 print:py-1 flex items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                      O2 Portátil
                    </div>
                    <div className="text-[11px] print:text-[10px] font-mono tabular-nums font-medium text-slate-900 truncate">
                      {sheet.unidad.o2Portatil || '—'}
                    </div>
                  </div>
                  <OxygenThermometer level={sheet.unidad.o2PortatilNivel} showTankImage tankVariant="portable" />
                </div>
              </div>

              <div className="grid grid-cols-12">
                <DataCell
                  label="Condiciones de la unidad"
                  value={sheet.unidad.condiciones}
                  className="col-span-12"
                />
              </div>
            </div>
          </div>

          {/* 05. Cierre y Observaciones */}
          <div>
            <SectionHeading index="05" title="Cierre y Observaciones del Traslado" />
            <div className="border border-slate-300 rounded-md overflow-hidden divide-y divide-slate-200">
              <div className="grid grid-cols-12 divide-x divide-slate-200 items-center">
                <DataCell
                  label="Cancelado por"
                  value={sheet.cierre.canceladoPor}
                  className="col-span-9"
                />
                <div className="col-span-3 px-2.5 py-1.5 flex items-center justify-end">
                  <CheckIndicator
                    label="Se quedó camilla"
                    checked={sheet.cierre.seQuedoCamilla}
                  />
                </div>
              </div>
              <div className="px-2.5 py-1.5 print:px-2 print:py-1">
                <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                  Observaciones
                </div>
                <div className="min-h-[32px] print:min-h-[24px] text-[11px] print:text-[10px] leading-snug text-slate-900 whitespace-pre-wrap">
                  {sheet.cierre.observaciones || '—'}
                </div>
              </div>
            </div>
          </div>

          <SheetFooter />
        </section>

        {/* ==================== PÁGINA 2 ==================== */}
        <section className="print-page bg-white border border-slate-200 rounded-xl shadow-xs p-6 text-slate-900">
          <SheetHeader pageNumber={2} />

          {/* Banda de referencia en página 2 */}
          <div className="border border-slate-300 rounded-md overflow-hidden mb-4 print:mb-2.5 bg-slate-50/70">
            <div className="grid grid-cols-12 divide-x divide-slate-200">
              <div className="col-span-6 px-2.5 py-1.5 print:px-2 print:py-1 min-w-0">
                <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 leading-tight mb-0.5">
                  Folio de Servicio
                </div>
                <div className="text-[11px] print:text-[10px] font-mono tabular-nums font-bold text-red-700 break-words">
                  {sheet.folio || 'Sin folio asignado'}
                </div>
              </div>
              <DataCell
                label="Paciente"
                value={sheet.pacienteNombre}
                className="col-span-4"
                valueClassName="font-semibold"
              />
              <DataCell label="Fecha" value={sheet.fecha} mono className="col-span-2" />
            </div>
          </div>

          {/* 06. Valoración del servicio */}
          <div className="mb-4 print:mb-2.5">
            <SectionHeading index="06" title="Valoración del Servicio" />
            <div className="border border-slate-300 rounded-md overflow-hidden">
              <div className="px-3 py-2.5 print:px-2.5 print:py-2">
                <div className="text-[9.5px] print:text-[8.5px] font-medium text-slate-500 mb-1">
                  Personal que valora y notas de evaluación inicial
                </div>
                <div className="min-h-[110px] print:min-h-[82px] text-[11.5px] print:text-[10.5px] leading-relaxed text-slate-900 whitespace-pre-wrap">
                  {sheet.valoracion.personalValora || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* 07. Signos vitales de seguimiento y Criterios 1-4 */}
          <div className="mb-4">
            <SectionHeading index="07" title="Signos Vitales de Seguimiento y Criterios de Valoración" />
            <div className="border border-slate-300 rounded-md overflow-hidden grid grid-cols-12 divide-x divide-slate-200">
              <div className="col-span-6 divide-y divide-slate-200">
                <div className="px-3 py-1.5 bg-slate-50/80 text-[10px] font-semibold text-slate-700">
                  Parámetros Clínicos de Seguimiento
                </div>
                <div className="grid grid-cols-12 divide-x divide-slate-200">
                  <DataCell label="Frecuencia cardíaca (F/C)" value={sheet.valoracion.fc} mono className="col-span-6" />
                  <DataCell label="Frecuencia resp. (F/R)" value={sheet.valoracion.fr} mono className="col-span-6" />
                </div>
                <div className="grid grid-cols-12 divide-x divide-slate-200">
                  <DataCell label="Tensión arterial (T/A)" value={sheet.valoracion.ta} mono className="col-span-6" />
                  <DataCell label="Escala de Glasgow" value={sheet.valoracion.glasgow} mono className="col-span-6" />
                </div>
                <div>
                  <DataCell label="Glucosa capilar" value={sheet.valoracion.glucosa} mono />
                </div>
              </div>

              <div className="col-span-6 flex flex-col justify-between">
                <div className="px-3 py-1.5 bg-slate-50/80 border-b border-slate-200 text-[10px] font-semibold text-slate-700">
                  Criterios de Control (1 – 4)
                </div>
                <div className="p-3.5 grid grid-cols-2 gap-3 flex-1 items-center">
                  {(
                    [
                      [1, sheet.valoracion.criterio1],
                      [2, sheet.valoracion.criterio2],
                      [3, sheet.valoracion.criterio3],
                      [4, sheet.valoracion.criterio4],
                    ] as const
                  ).map(([num, active]) => (
                    <div
                      key={num}
                      className={`px-3 py-2.5 rounded-md border flex items-center justify-between ${
                        active
                          ? 'border-teal-800/40 bg-teal-50/40'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="text-[11px] font-medium text-slate-700">
                        Criterio <span className="font-mono tabular-nums font-bold">{num}</span>
                      </span>
                      <CheckIndicator label={active ? 'Sí' : 'No'} checked={active} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 08. Observaciones Página 2 */}
          <div className="mb-5 print:mb-3">
            <SectionHeading index="08" title="Observaciones Clínicas de Seguimiento" />
            <div className="border border-slate-300 rounded-md overflow-hidden">
              <div className="px-3 py-2.5 print:px-2.5 print:py-2">
                <div className="min-h-[250px] print:min-h-[185px] text-[11.5px] print:text-[10.5px] leading-relaxed text-slate-900 whitespace-pre-wrap">
                  {sheet.valoracion.observaciones || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Espacio limpio de validación y firma */}
          <div className="grid grid-cols-12 gap-6 pt-3 mb-2 text-[10px] text-slate-600">
            <div className="col-span-4 text-center pt-5 border-t border-slate-300">
              <div className="font-medium text-slate-800 truncate">
                {sheet.personal.operador || 'Operador de Ambulancia'}
              </div>
              <div className="text-[9px] text-slate-500">Operador</div>
            </div>
            <div className="col-span-4 text-center pt-5 border-t border-slate-300">
              <div className="font-medium text-slate-800 truncate">
                {sheet.personal.medico || sheet.personal.medicoValora || 'Médico / Paramédico'}
              </div>
              <div className="text-[9px] text-slate-500">Médico / Atención Prehospitalaria</div>
            </div>
            <div className="col-span-4 text-center pt-5 border-t border-slate-300">
              <div className="font-medium text-slate-800 truncate">
                {sheet.reporte.medicoRecibe || 'Médico Receptor en Hospital'}
              </div>
              <div className="text-[9px] text-slate-500">Sello y Firma de Recepción</div>
            </div>
          </div>

          <SheetFooter />
        </section>
      </div>
    </div>
  );
};
