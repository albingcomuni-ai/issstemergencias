import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileDown,
  FilePlus2,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  DoctorMetricScope,
  SankeyDepthMode,
  SankeyOriginMode,
  StatBucket,
  buildSankeyData,
  computeExecutiveReport,
  exportExecutiveReportCsv,
} from '../lib/executiveAnalytics';
import { downloadExecutiveReportPdf } from '../lib/pdfExport';
import {
  ServiceSheet,
  ServiceStatus,
  TIPO_SERVICIO_OPTIONS,
  TipoServicio,
} from '../types/serviceSheet';
import { IsssteInstitutionalMark, IssstemergenciasEmblem } from './InstitutionalMarks';
import { OriginDestinationSankey } from './OriginDestinationSankey';

interface ExecutiveReportProps {
  sheets: ServiceSheet[];
  loading: boolean;
  onCreateNew: () => void;
  onCreateSample: () => void;
}

interface DimensionTableCardProps {
  title: string;
  subtitle: string;
  primaryColLabel: string;
  secondaryColLabel?: string;
  buckets: StatBucket[];
  showAvgKm?: boolean;
  showStatusSplit?: boolean;
  headerControls?: React.ReactNode;
}

const DimensionTableCard: React.FC<DimensionTableCardProps> = ({
  title,
  subtitle,
  primaryColLabel,
  secondaryColLabel,
  buckets,
  showAvgKm = false,
  showStatusSplit = false,
  headerControls,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [localQuery, setLocalQuery] = useState('');

  const filteredBuckets = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    if (!q) return buckets;
    return buckets.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        (b.secondary && b.secondary.toLowerCase().includes(q)),
    );
  }, [buckets, localQuery]);

  const maxCount = buckets.length > 0 ? Math.max(...buckets.map((b) => b.count), 1) : 1;
  const visible = expanded ? filteredBuckets : filteredBuckets.slice(0, 8);

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col print:break-inside-avoid">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerControls}
          {buckets.length > 6 && (
            <div className="relative no-print">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Filtrar..."
                className="w-36 pl-7 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              />
            </div>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-slate-500">
          Sin datos registrados para esta dimensión.
        </div>
      ) : (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">{primaryColLabel}</th>
                {secondaryColLabel && <th className="py-2.5 px-3">{secondaryColLabel}</th>}
                <th className="py-2.5 px-3 w-28">Participación</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Servicios</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">%</th>
                {showStatusSplit ? (
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Comp. / Canc.</th>
                ) : (
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">
                    {showAvgKm ? 'Km (Prom.)' : 'Km Totales'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {visible.map((row) => {
                const barWidth = Math.max(4, Math.round((row.count / maxCount) * 100));
                return (
                  <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-medium text-slate-900 max-w-[230px]">
                      <div className="truncate" title={row.label}>
                        {row.label}
                      </div>
                    </td>
                    {secondaryColLabel && (
                      <td className="py-2.5 px-3 text-slate-500 max-w-[160px]">
                        <div className="truncate" title={row.secondary || '—'}>
                          {row.secondary || '—'}
                        </div>
                      </td>
                    )}
                    <td className="py-2.5 px-3">
                      <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-teal-800 rounded-sm"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.count}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.percent.toFixed(1)}%
                    </td>
                    {showStatusSplit ? (
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700">{row.completedCount}</span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-red-700">{row.cancelledCount}</span>
                      </td>
                    ) : (
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {row.totalKm.toLocaleString('es-MX')} km
                        {showAvgKm && (
                          <span className="text-slate-400"> ({row.avgKm.toFixed(1)})</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filteredBuckets.length > 8 && (
        <div className="no-print px-5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            Mostrando {visible.length} de {filteredBuckets.length} registros
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-teal-900 font-medium hover:underline cursor-pointer"
          >
            {expanded ? 'Mostrar menos' : `Ver todos (${filteredBuckets.length})`}
          </button>
        </div>
      )}
    </section>
  );
};

export const ExecutiveReport: React.FC<ExecutiveReportProps> = ({
  sheets,
  loading,
  onCreateNew,
  onCreateSample,
}) => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [baseFilter, setBaseFilter] = useState('Todas');
  const [turnoFilter, setTurnoFilter] = useState('Todos');
  const [tipoFilter, setTipoFilter] = useState<TipoServicio | 'Todos'>('Todos');
  const [statusFilter, setStatusFilter] = useState<ServiceStatus | 'Todos'>('Todos');

  const [doctorScope, setDoctorScope] = useState<DoctorMetricScope>('combinado');
  const [sankeyOriginMode, setSankeyOriginMode] = useState<SankeyOriginMode>('delegacion');
  const [sankeyDepthMode, setSankeyDepthMode] = useState<SankeyDepthMode>('2-level');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const availableBases = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sheets) {
      const clean = (s.personal?.baseAtiende || '').replace(/\s+/g, ' ').trim();
      if (clean) {
        const key = clean.toLowerCase();
        if (!map.has(key)) map.set(key, clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sheets]);

  const availableTurnos = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sheets) {
      const clean = (s.personal?.turno || '').replace(/\s+/g, ' ').trim();
      if (clean) {
        const key = clean.toLowerCase();
        if (!map.has(key)) map.set(key, clean);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sheets]);

  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const hasActiveFilters = Boolean(
    dateFrom ||
      dateTo ||
      baseFilter !== 'Todas' ||
      turnoFilter !== 'Todos' ||
      tipoFilter !== 'Todos' ||
      statusFilter !== 'Todos',
  );

  const filteredSheets = useMemo(() => {
    return sheets.filter((s) => {
      if (dateFrom && (!s.fecha || s.fecha < dateFrom)) return false;
      if (dateTo && (!s.fecha || s.fecha > dateTo)) return false;
      if (baseFilter !== 'Todas') {
        const sheetBase = (s.personal?.baseAtiende || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (sheetBase !== baseFilter.toLowerCase()) return false;
      }
      if (turnoFilter !== 'Todos') {
        const sheetTurno = (s.personal?.turno || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (sheetTurno !== turnoFilter.toLowerCase()) return false;
      }
      if (
        tipoFilter !== 'Todos' &&
        (!Array.isArray(s.tipoServicio) || !s.tipoServicio.includes(tipoFilter))
      ) {
        return false;
      }
      if (statusFilter !== 'Todos' && s.status !== statusFilter) return false;
      return true;
    });
  }, [sheets, dateFrom, dateTo, baseFilter, turnoFilter, tipoFilter, statusFilter]);

  const report = useMemo(
    () => computeExecutiveReport(filteredSheets, doctorScope),
    [filteredSheets, doctorScope],
  );

  const sankeyData = useMemo(
    () => buildSankeyData(filteredSheets, sankeyOriginMode, sankeyDepthMode, 8),
    [filteredSheets, sankeyOriginMode, sankeyDepthMode],
  );

  const handleResetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setBaseFilter('Todas');
    setTurnoFilter('Todos');
    setTipoFilter('Todos');
    setStatusFilter('Todos');
  };

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (dateFrom) parts.push(`Desde ${dateFrom}`);
    if (dateTo) parts.push(`Hasta ${dateTo}`);
    if (baseFilter !== 'Todas') parts.push(`Base: ${baseFilter}`);
    if (turnoFilter !== 'Todos') parts.push(`Turno: ${turnoFilter}`);
    if (tipoFilter !== 'Todos') parts.push(`Tipo: ${tipoFilter}`);
    if (statusFilter !== 'Todos') parts.push(`Estado: ${statusFilter}`);
    return parts.length > 0 ? parts.join(' · ') : 'Todos los registros';
  }, [dateFrom, dateTo, baseFilter, turnoFilter, tipoFilter, statusFilter]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadExecutiveReportPdf(report, filterSummary);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : 'No se pudo generar el PDF del Reporte Ejecutivo.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-lg p-5 h-24 animate-pulse"
            >
              <div className="h-3 w-28 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-6 h-80 animate-pulse" />
      </div>
    );
  }

  if (sheets.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg px-6 py-16 text-center max-w-xl mx-auto">
        <h2 className="text-lg font-bold text-slate-900 mb-2 [text-wrap:balance]">
          Reporte Ejecutivo sin registros disponibles
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed mb-6">
          Registra hojas de servicio para generar automáticamente el análisis por colonia, delegación o municipio, padecimiento, CIE-10/CIE-9, base, turno, médico, ambulancia y el diagrama Sankey de origen–destino.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Nueva Hoja</span>
          </button>
          <button
            type="button"
            onClick={onCreateSample}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Cargar Ejemplo PDF</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado imprimible del reporte ejecutivo */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="hidden print:flex w-full items-center justify-between gap-6 pb-3 border-b border-slate-300">
          <IsssteInstitutionalMark className="h-12 w-auto" />
          <IssstemergenciasEmblem className="h-12 w-12" />
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-500">
              ISSSTEMERGENCIAS · Análisis Operativo y Clínico
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight [text-wrap:balance]">
              Reporte Ejecutivo de Servicios de Ambulancia
            </h1>
            <p className="text-xs text-slate-500">
              Consolidado estadístico territorial, clínico, de flotilla y flujo origen–destino basado en{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {filteredSheets.length}
              </span>{' '}
              {filteredSheets.length === 1 ? 'hoja de servicio' : 'hojas de servicio'}
              {hasActiveFilters ? ` (de ${sheets.length} totales)` : ''}.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={filteredSheets.length === 0}
              onClick={() => exportExecutiveReportCsv(report, sankeyData)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Resumen CSV</span>
            </button>
            <button
              type="button"
              disabled={filteredSheets.length === 0 || downloadingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {downloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{downloadingPdf ? 'Generando PDF...' : 'Guardar PDF'}</span>
            </button>
            <button
              type="button"
              disabled={filteredSheets.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Reporte</span>
            </button>
          </div>
        </div>

        {pdfError && (
          <div className="no-print px-3.5 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
            {pdfError}
          </div>
        )}

        {/* Barra de filtros ejecutivos */}
        <div className="no-print pt-4 border-t border-slate-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-from" className="block text-[11px] font-medium text-slate-600 mb-1">
                Fecha desde
              </label>
              <input
                id="rep-exec-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              />
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-to" className="block text-[11px] font-medium text-slate-600 mb-1">
                Fecha hasta
              </label>
              <input
                id="rep-exec-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              />
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-base" className="block text-[11px] font-medium text-slate-600 mb-1">
                Base operativa
              </label>
              <select
                id="rep-exec-base"
                value={baseFilter}
                onChange={(e) => setBaseFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                <option value="Todas">Todas las bases</option>
                {availableBases.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-turno" className="block text-[11px] font-medium text-slate-600 mb-1">
                Turno
              </label>
              <select
                id="rep-exec-turno"
                value={turnoFilter}
                onChange={(e) => setTurnoFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                <option value="Todos">Todos los turnos</option>
                {availableTurnos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-tipo" className="block text-[11px] font-medium text-slate-600 mb-1">
                Tipo de servicio
              </label>
              <select
                id="rep-exec-tipo"
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value as TipoServicio | 'Todos')}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                <option value="Todos">Todos</option>
                {TIPO_SERVICIO_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="rep-exec-status" className="block text-[11px] font-medium text-slate-600 mb-1">
                Estado
              </label>
              <select
                id="rep-exec-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ServiceStatus | 'Todos')}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
              >
                <option value="Todos">Todos</option>
                <option value="completado">Completado</option>
                <option value="borrador">Borrador</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>
          </div>

          {hasInvalidDateRange && (
            <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>La fecha inicial es posterior a la fecha final; ajusta el rango para ver resultados.</span>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {filteredSheets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
          <div className="text-sm font-semibold text-slate-900">
            Ninguna hoja coincide con los filtros seleccionados
          </div>
          <p className="text-xs text-slate-500">
            Ajusta el rango de fechas, base, turno, tipo de servicio o estado para visualizar las métricas.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer filtros</span>
          </button>
        </div>
      ) : (
        <>
          {/* KPI Strip Ejecutivo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:break-inside-avoid">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500 mb-1">Total de Servicios</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {report.totalServices}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                {report.completedCount} comp. ({report.completionRate.toFixed(0)}%) ·{' '}
                {report.draftCount} borr. · {report.cancelledCount} canc.
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500 mb-1">Recorrido Acumulado</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {report.totalKm.toLocaleString('es-MX')} km
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Promedio: {report.avgKm.toFixed(1)} km / servicio
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500 mb-1">Cobertura Territorial</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-900">
                {report.uniqueDelegaciones} / {report.uniqueColonias}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Delegaciones o municipios · Colonias
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500 mb-1">Fuerza Operativa</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                {report.uniqueAmbulancias} / {report.uniqueMedicos}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Ambulancias activas · Médicos participantes
              </div>
            </div>
          </div>

          {/* Diagrama Sankey Origen–Destino */}
          <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print:break-inside-avoid">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  01. Diagrama Sankey de Flujo Origen–Destino
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Distribución proporcional de servicios desde la zona de origen hasta el hospital receptor.
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
                  {(
                    [
                      ['delegacion', 'Por Delegación / Mpio.'],
                      ['colonia', 'Por Colonia'],
                      ['base', 'Por Base'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSankeyOriginMode(val)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        sankeyOriginMode === val
                          ? 'bg-teal-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
                  <button
                    type="button"
                    onClick={() => setSankeyDepthMode('2-level')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      sankeyDepthMode === '2-level'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Origen → Destino
                  </button>
                  <button
                    type="button"
                    onClick={() => setSankeyDepthMode('3-level')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      sankeyDepthMode === '3-level'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Origen → Escala → Destino
                  </button>
                </div>
              </div>
            </div>

            <OriginDestinationSankey data={sankeyData} />
          </section>

          {/* Distribución por Tipo de Servicio */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 print:break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                02. Mezcla por Tipo de Servicio
              </h2>
              <span className="text-xs text-slate-500">
                Una hoja puede incluir más de una clasificación
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {report.byTipoServicio.map((item) => (
                <div
                  key={item.tipo}
                  className="border border-slate-200 rounded-md px-3.5 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">{item.tipo}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {item.count}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-teal-800 rounded-sm"
                      style={{ width: `${Math.min(100, Math.round(item.percent))}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    {item.percent.toFixed(1)}% del total
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Estadística Territorial: Delegación/Municipio y Colonia */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DimensionTableCard
              title="03. Estadística por Delegación y/o Municipio"
              subtitle="Demanda territorial de servicios por demarcación"
              primaryColLabel="Delegación / Municipio"
              secondaryColLabel="Estado"
              buckets={report.byDelegacion}
            />
            <DimensionTableCard
              title="04. Estadística por Colonia"
              subtitle="Colonias con mayor incidencia de atención"
              primaryColLabel="Colonia"
              secondaryColLabel="Delegación / Municipio"
              buckets={report.byColonia}
            />
          </div>

          {/* Estadística Clínica: Padecimiento y Hospital de Destino */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DimensionTableCard
              title="05. Estadística por Padecimiento (Probable Diagnóstico)"
              subtitle="Frecuencia clínica agrupada a partir del probable diagnóstico registrado"
              primaryColLabel="Padecimiento / Probable Diagnóstico"
              secondaryColLabel="CIE-10 / Clasificación"
              buckets={report.byPadecimiento}
            />
            <DimensionTableCard
              title="06. Estadística por Hospital de Destino"
              subtitle="Unidades receptoras con mayor volumen de traslados"
              primaryColLabel="Hospital Receptor"
              secondaryColLabel="Base"
              buckets={report.byDestino}
            />
          </div>

          {/* Estadística de Codificación Clínica CIE-10 y CIE-9 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DimensionTableCard
              title="07. Diagnósticos por Código CIE-10"
              subtitle="Distribución estandarizada según Clasificación Internacional CIE-10"
              primaryColLabel="Código y Diagnóstico CIE-10"
              secondaryColLabel="Probable Dx"
              buckets={report.byCie10}
            />
            <DimensionTableCard
              title="08. Procedimientos por Código CIE-9"
              subtitle="Intervenciones y procedimientos prehospitalarios CIE-9"
              primaryColLabel="Código y Procedimiento CIE-9"
              secondaryColLabel="Probable Dx"
              buckets={report.byCie9}
            />
          </div>

          {/* Estadística Operativa: Base y Turno */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DimensionTableCard
              title="09. Estadística por Base Operativa"
              subtitle="Volumen de atención y kilometraje por base que atiende"
              primaryColLabel="Base"
              buckets={report.byBase}
              showAvgKm
            />
            <DimensionTableCard
              title="10. Estadística por Turno"
              subtitle="Distribución de servicios completados y cancelados por turno"
              primaryColLabel="Turno"
              buckets={report.byTurno}
              showStatusSplit
            />
          </div>

          {/* Estadística por Médico y por Ambulancia */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DimensionTableCard
              title="11. Estadística por Médico"
              subtitle="Productividad y cobertura de atención médica"
              primaryColLabel="Médico"
              secondaryColLabel="Base"
              buckets={report.byMedico}
              headerControls={
                <select
                  aria-label="Rol médico para estadística"
                  value={doctorScope}
                  onChange={(e) => setDoctorScope(e.target.value as DoctorMetricScope)}
                  className="no-print px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
                >
                  <option value="combinado">Todos (Unidad / Valora / Autoriza)</option>
                  <option value="unidad">Médico de unidad</option>
                  <option value="valora">Médico que valora</option>
                  <option value="autoriza">Médico que autoriza</option>
                </select>
              }
            />
            <DimensionTableCard
              title="12. Estadística por Ambulancia"
              subtitle="Servicios atendidos y rendimiento de kilometraje por unidad"
              primaryColLabel="Ambulancia"
              secondaryColLabel="Base"
              buckets={report.byAmbulancia}
              showAvgKm
            />
          </div>
        </>
      )}
    </div>
  );
};
