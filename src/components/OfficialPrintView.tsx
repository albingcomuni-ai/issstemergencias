import React from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { ServiceSheetDraft, TIPO_SERVICIO_OPTIONS } from '../types/serviceSheet';
import { IsssteInstitutionalMark, IssstemergenciasEmblem } from './InstitutionalMarks';

interface OfficialPrintViewProps {
  sheet: ServiceSheetDraft;
  onBack: () => void;
}

function PrintCheck({ checked }: { checked: boolean }) {
  return (
    <span className="inline-flex items-center justify-center w-4 h-4 border border-slate-800 text-[11px] font-bold leading-none bg-white">
      {checked ? '✓' : ''}
    </span>
  );
}

function PrintBox({
  value,
  className = '',
  mono = false,
}: {
  value?: string | number | null;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={`inline-block border border-slate-700 px-1.5 py-0.5 min-h-[20px] text-[11px] leading-tight bg-white text-slate-900 ${
        mono ? 'font-mono tabular-nums' : ''
      } ${className}`}
    >
      {value !== undefined && value !== null && String(value) !== '' ? String(value) : '\u00A0'}
    </span>
  );
}

function SheetHeader() {
  return (
    <div className="flex items-center justify-between border-b border-slate-300 pb-2 mb-2.5">
      <IsssteInstitutionalMark />
      <div className="text-center">
        <div className="text-[13px] font-bold tracking-wide text-slate-900">ISSSTEMERGENCIAS</div>
        <div className="text-[13px] font-bold tracking-wide text-slate-900">HOJA DE SERVICIO</div>
      </div>
      <IssstemergenciasEmblem className="h-14 w-14 shrink-0" />
    </div>
  );
}

function SheetFooter() {
  return (
    <footer className="mt-2 pt-1.5 border-t border-slate-300 text-[8.5px] text-slate-700 leading-snug">
      <div>
        Av. San Fernando N° 15, Colonia Toriello Guerra, Tlalpan, Cp.14050, México, D.F.{' '}
        <span className="font-semibold">Teléfonos: Red Radio 26079</span> &nbsp; 55-28-13-72 &nbsp;
        55-28-13-82 &nbsp; 55-28-13-90
      </div>
      <div className="font-semibold">
        Norte 16557 &nbsp; Oriente 16845 &nbsp;
        <span className="font-normal">
          55-28-14-01 &nbsp; 55-28-24-04 &nbsp; Fax 55-28-24-21 &nbsp; 55-28-13-98
        </span>
      </div>
    </footer>
  );
}

function TankBar({ level }: { level: string }) {
  const filledCount =
    level === '100%' || level === 'Lleno'
      ? 4
      : level === '75%' || level === '3/4'
        ? 3
        : level === '50%' || level === '1/2'
          ? 2
          : level === '25%' || level === '1/4'
            ? 1
            : 0;
  return (
    <span className="inline-flex items-center gap-0.5 ml-1">
      {[1, 2, 3, 4].map((seg) => (
        <span
          key={seg}
          className={`inline-block w-3 h-3 border border-slate-700 ${
            seg <= filledCount ? 'bg-sky-300' : 'bg-white'
          }`}
        />
      ))}
    </span>
  );
}

export const OfficialPrintView: React.FC<OfficialPrintViewProps> = ({ sheet, onBack }) => {
  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
          <div className="text-sm text-slate-600">
            Vista oficial de 2 páginas · Folio{' '}
            <span className="font-mono font-semibold text-slate-900">
              {sheet.folio || 'Sin folio'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir / Guardar PDF</span>
        </button>
      </div>

      <div className="print-only-container max-w-[850px] mx-auto space-y-8">
        {/* PÁGINA 1 */}
        <section className="print-page bg-white border border-slate-300 p-6 text-slate-900">
          <SheetHeader />

          {/* Encabezado Fecha / Hora / Folio / Tipo de Servicio */}
          <div className="border border-slate-800 p-2 mb-2.5 space-y-2 text-[11px]">
            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-4 flex items-center gap-1.5">
                <span className="font-medium shrink-0">Fecha</span>
                <PrintBox value={sheet.fecha} className="w-full" mono />
              </div>
              <div className="col-span-4 flex items-center gap-1.5">
                <span className="font-medium shrink-0">Hora</span>
                <PrintBox value={sheet.hora} className="w-full" mono />
              </div>
              <div className="col-span-4 flex items-center gap-1.5">
                <span className="font-medium shrink-0">Folio</span>
                <span className="inline-block border-2 border-red-600 px-1.5 py-0.5 min-h-[22px] w-full text-[11px] font-mono font-semibold text-red-700 bg-white">
                  {sheet.folio || '\u00A0'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span className="font-bold">Tipo de Servicio:</span>
              {TIPO_SERVICIO_OPTIONS.map((tipo) => (
                <span key={tipo} className="inline-flex items-center gap-1.5">
                  <span>{tipo}</span>
                  <PrintCheck checked={sheet.tipoServicio.includes(tipo)} />
                </span>
              ))}
            </div>
          </div>

          {/* Paciente */}
          <div className="mb-2.5">
            <div className="text-[11px] font-bold mb-0.5">Paciente</div>
            <div className="border border-slate-800 p-2 space-y-1.5 text-[11px]">
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-7 flex items-center gap-1.5">
                  <span className="shrink-0">Nombre</span>
                  <PrintBox value={sheet.pacienteNombre} className="w-full" />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span className="shrink-0">Edad</span>
                  <PrintBox value={sheet.paciente.edad} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Sexo</span>
                  <PrintBox value={sheet.paciente.sexo} className="w-full" />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Tel_Casa</span>
                  <PrintBox value={sheet.paciente.telCasa} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Tel_Cel</span>
                  <PrintBox value={sheet.paciente.telCel} className="w-full" mono />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Unidad de Medicina Familiar</span>
                  <PrintBox value={sheet.paciente.umf} className="w-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Domicilio */}
          <div className="mb-2.5">
            <div className="text-[11px] font-bold mb-0.5">Domicilio</div>
            <div className="border border-slate-800 p-2 space-y-1.5 text-[11px]">
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Calle</span>
                  <PrintBox value={sheet.domicilio.calle} className="w-full" />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Colonia</span>
                  <PrintBox value={sheet.domicilio.colonia} className="w-full" />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Entre</span>
                  <PrintBox value={sheet.domicilio.entre} className="w-full" />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Y</span>
                  <PrintBox value={sheet.domicilio.y} className="w-full" />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Referencia</span>
                  <PrintBox value={sheet.domicilio.referencia} className="w-full" />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-7 flex items-center gap-1">
                  <span className="shrink-0">Delegación y/o municipio</span>
                  <PrintBox value={sheet.domicilio.delegacionMunicipio} className="w-full" />
                </div>
                <div className="col-span-5 flex items-center gap-1">
                  <span className="shrink-0">Código postal</span>
                  <PrintBox value={sheet.domicilio.codigoPostal} className="w-full" mono />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5 flex items-center gap-1">
                  <span className="shrink-0">Ciudad</span>
                  <PrintBox value={sheet.domicilio.ciudad} className="w-full" />
                </div>
                <div className="col-span-7 flex items-center gap-1">
                  <span className="shrink-0">Estado</span>
                  <PrintBox value={sheet.domicilio.estado} className="w-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Reporte */}
          <div className="mb-2.5">
            <div className="text-[11px] font-bold mb-0.5">Reporte</div>
            <div className="border border-slate-800 p-2 space-y-1.5 text-[11px]">
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-7 flex items-center gap-1">
                  <span className="shrink-0">Solicita</span>
                  <PrintBox value={sheet.reporte.solicita} className="w-full" />
                </div>
                <div className="col-span-5 flex items-center gap-1">
                  <span className="shrink-0">Parentesco</span>
                  <PrintBox value={sheet.reporte.parentesco} className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5 flex items-center gap-1">
                  <span className="shrink-0">Hospital</span>
                  <PrintBox value={sheet.reporte.hospital} className="w-full" />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Cargo</span>
                  <PrintBox value={sheet.reporte.cargo} className="w-full" />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Tel</span>
                  <PrintBox value={sheet.reporte.tel} className="w-full" mono />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="shrink-0">Probable Dx</span>
                <PrintBox value={sheet.reporte.probableDx} className="w-full" />
              </div>

              <div className="grid grid-cols-12 gap-1.5 items-center">
                <span className="col-span-2 font-medium">Signos vitales</span>
                <div className="col-span-2 flex items-center gap-1">
                  <span>T/A</span>
                  <PrintBox value={sheet.reporte.ta} className="w-full" mono />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>F/C</span>
                  <PrintBox value={sheet.reporte.fc} className="w-full" mono />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>T°C</span>
                  <PrintBox value={sheet.reporte.temp} className="w-full" mono />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>F/R</span>
                  <PrintBox value={sheet.reporte.fr} className="w-full" mono />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>Glucosa</span>
                  <PrintBox value={sheet.reporte.glucosa} className="w-full" mono />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Estado del paciente</span>
                  <PrintBox value={sheet.reporte.estadoPaciente} className="w-full" />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>Intubado</span>
                  <PrintCheck checked={sheet.reporte.intubado} />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>Aminas</span>
                  <PrintCheck checked={sheet.reporte.aminas} />
                </div>
                <div className="col-span-2 flex items-center gap-1">
                  <span>SpO2</span>
                  <PrintBox value={sheet.reporte.spo2} className="w-full" mono />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Médico que autoriza</span>
                  <PrintBox value={sheet.reporte.medicoAutoriza} className="w-full" />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Cargo Del</span>
                  <PrintBox value={sheet.reporte.cargoAutoriza} className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Médico que recibe</span>
                  <PrintBox value={sheet.reporte.medicoRecibe} className="w-full" />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Área</span>
                  <PrintBox value={sheet.reporte.area} className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5 flex items-center gap-1">
                  <span className="shrink-0">N° de responsiva médica</span>
                  <PrintBox value={sheet.reporte.numResponsiva} className="w-full" mono />
                </div>
                <div className="col-span-7 flex items-center gap-1">
                  <span className="shrink-0">Nombre del Médico</span>
                  <PrintBox value={sheet.reporte.nombreMedico} className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-9 flex items-center gap-1">
                  <span className="shrink-0">Destino del traslado</span>
                  <PrintBox value={sheet.reporte.destinoTraslado} className="w-full" />
                </div>
                <div className="col-span-3 flex items-center justify-end gap-1.5">
                  <span className="shrink-0">Tiene liberación del MP</span>
                  <PrintCheck checked={sheet.reporte.liberacionMp} />
                </div>
              </div>
            </div>
          </div>

          {/* Personal */}
          <div className="mb-2.5">
            <div className="text-[11px] font-bold mb-0.5">Personal</div>
            <div className="border border-slate-800 p-2 space-y-1.5 text-[11px]">
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Operador</span>
                  <PrintBox value={sheet.personal.operador} className="w-full" />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Médico</span>
                  <PrintBox value={sheet.personal.medico} className="w-full" />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Paramédico</span>
                  <PrintBox value={sheet.personal.paramedico} className="w-full" />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">Enfermero</span>
                  <PrintBox value={sheet.personal.enfermero} className="w-full" />
                </div>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Base que atiende</span>
                  <PrintBox value={sheet.personal.baseAtiende} className="w-full" />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">Turno</span>
                  <PrintBox value={sheet.personal.turno} className="w-full" />
                </div>
                <div className="col-span-4 flex items-center gap-1">
                  <span className="shrink-0">OTRO</span>
                  <PrintBox value={sheet.personal.otro} className="w-full" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="shrink-0">Radio operador</span>
                <PrintBox value={sheet.personal.radioOperador} className="w-full" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="shrink-0">Médico que valora</span>
                <PrintBox value={sheet.personal.medicoValora} className="w-full" />
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Ambulancia</span>
                  <PrintBox value={sheet.ambulancia} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Km de salida</span>
                  <PrintBox value={sheet.unidad.kmSalida} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Km de llegada</span>
                  <PrintBox value={sheet.unidad.kmLlegada} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Km recorridos</span>
                  <PrintBox value={sheet.kmRecorridos} className="w-full" mono />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Llamada a la base</span>
                  <PrintBox value={sheet.unidad.llamadaBase} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Cubriendo</span>
                  <PrintBox value={sheet.unidad.cubriendo} className="w-full" />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Escena</span>
                  <PrintBox value={sheet.unidad.escena} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Traslado</span>
                  <PrintBox value={sheet.unidad.traslado} className="w-full" mono />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Hospital</span>
                  <PrintBox value={sheet.unidad.hospital} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Disponibilidad</span>
                  <PrintBox value={sheet.unidad.disponibilidad} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Llegada a la base</span>
                  <PrintBox value={sheet.unidad.llegadaBase} className="w-full" mono />
                </div>
                <div className="col-span-3 flex items-center gap-1">
                  <span className="shrink-0">Nivel de combustible</span>
                  <PrintBox value={sheet.unidad.nivelCombustible} className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">O2 Fijo</span>
                  <PrintBox value={sheet.unidad.o2Fijo} className="w-full" mono />
                  <TankBar level={sheet.unidad.o2FijoNivel} />
                </div>
                <div className="col-span-6 flex items-center gap-1">
                  <span className="shrink-0">O2 Portátil</span>
                  <PrintBox value={sheet.unidad.o2Portatil} className="w-full" mono />
                  <TankBar level={sheet.unidad.o2PortatilNivel} />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="shrink-0">Condiciones de la unidad</span>
                <PrintBox value={sheet.unidad.condiciones} className="w-full" />
              </div>
            </div>
          </div>

          {/* Cancelado / Camilla / Observaciones */}
          <div className="border border-slate-800 p-2 space-y-1.5 text-[11px]">
            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-9 flex items-center gap-1">
                <span className="shrink-0">Cancelado por</span>
                <PrintBox value={sheet.cierre.canceladoPor} className="w-full" />
              </div>
              <div className="col-span-3 flex items-center justify-end gap-1.5">
                <span className="shrink-0">Se quedó camilla</span>
                <PrintCheck checked={sheet.cierre.seQuedoCamilla} />
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <span className="shrink-0 pt-0.5">Observaciones</span>
              <div className="border border-slate-700 px-1.5 py-1 min-h-[38px] w-full text-[11px] bg-white whitespace-pre-wrap">
                {sheet.cierre.observaciones || '\u00A0'}
              </div>
            </div>
          </div>

          <SheetFooter />
        </section>

        {/* PÁGINA 2 */}
        <section className="print-page bg-white border border-slate-300 p-6 text-slate-900">
          <SheetHeader />

          {/* Valoración del servicio */}
          <div className="mb-4">
            <div className="text-[12px] font-bold mb-1">Valoración del servicio</div>
            <div className="border border-slate-800 p-2.5 text-[11px]">
              <div className="mb-1 font-medium">Personal que valora</div>
              <div className="border border-slate-800 p-2 min-h-[96px] whitespace-pre-wrap bg-white">
                {sheet.valoracion.personalValora || '\u00A0'}
              </div>
            </div>
          </div>

          {/* Signos vitales + Criterios 1-4 */}
          <div className="mb-4">
            <div className="text-[12px] font-bold mb-1">Signos vitales</div>
            <div className="border border-slate-800 grid grid-cols-12 text-[11px]">
              <div className="col-span-5 border-r border-slate-800 p-4 space-y-2.5">
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-right font-medium">f/c</span>
                  <PrintBox value={sheet.valoracion.fc} className="col-span-8" mono />
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-right font-medium">f/r</span>
                  <PrintBox value={sheet.valoracion.fr} className="col-span-8" mono />
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-right font-medium">t/a</span>
                  <PrintBox value={sheet.valoracion.ta} className="col-span-8" mono />
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-right font-medium">Glasgow</span>
                  <PrintBox value={sheet.valoracion.glasgow} className="col-span-8" mono />
                </div>
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-right font-medium">Glucosa</span>
                  <PrintBox value={sheet.valoracion.glucosa} className="col-span-8" mono />
                </div>
              </div>

              <div className="col-span-7 p-4 flex flex-col justify-center space-y-3">
                <div className="flex items-center gap-2 pl-4">
                  <span className="font-mono w-3">1</span>
                  <PrintCheck checked={sheet.valoracion.criterio1} />
                </div>
                <div className="flex items-center gap-2 pl-16">
                  <span className="font-mono w-3">2</span>
                  <PrintCheck checked={sheet.valoracion.criterio2} />
                </div>
                <div className="flex items-center gap-2 pl-28">
                  <span className="font-mono w-3">3</span>
                  <PrintCheck checked={sheet.valoracion.criterio3} />
                </div>
                <div className="flex items-center gap-2 pl-40">
                  <span className="font-mono w-3">4</span>
                  <PrintCheck checked={sheet.valoracion.criterio4} />
                </div>
              </div>
            </div>
          </div>

          {/* Observaciones Página 2 */}
          <div className="mb-4">
            <div className="text-[12px] font-bold mb-1">Observaciones</div>
            <div className="border border-slate-800 p-2.5 text-[11px]">
              <div className="border border-slate-800 p-2.5 min-h-[240px] whitespace-pre-wrap bg-white">
                {sheet.valoracion.observaciones || '\u00A0'}
              </div>
            </div>
          </div>

          <SheetFooter />
        </section>
      </div>
    </div>
  );
};
