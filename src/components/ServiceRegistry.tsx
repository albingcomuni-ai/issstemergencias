import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FilePlus2,
  Printer,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ServiceSheet,
  ServiceStatus,
  TIPO_SERVICIO_OPTIONS,
  TipoServicio,
} from '../types/serviceSheet';
import { exportSheetsAsCsv } from '../lib/serviceSheetRepo';

interface ServiceRegistryProps {
  sheets: ServiceSheet[];
  loading: boolean;
  onCreateNew: () => void;
  onCreateSample: () => void;
  onOpenSheet: (sheet: ServiceSheet) => void;
  onPrintSheet: (sheet: ServiceSheet) => void;
  onDuplicateSheet: (sheet: ServiceSheet) => void;
  onDeleteSheet: (sheetId: string) => Promise<void>;
  isAdmin: boolean;
}

export const ServiceRegistry: React.FC<ServiceRegistryProps> = ({
  sheets,
  loading,
  onCreateNew,
  onCreateSample,
  onOpenSheet,
  onPrintSheet,
  onDuplicateSheet,
  onDeleteSheet,
  isAdmin,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [tipoFilter, setTipoFilter] = useState<TipoServicio | 'Todos'>('Todos');
  const [statusFilter, setStatusFilter] = useState<ServiceStatus | 'Todos'>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = sheets.length;
    const urgenciasYTraslados = sheets.filter(
      (s) => s.tipoServicio.includes('Urgencia') || s.tipoServicio.includes('Traslado'),
    ).length;
    const completados = sheets.filter((s) => s.status === 'completado').length;
    const totalKm = sheets.reduce((acc, s) => acc + (Number(s.kmRecorridos) || 0), 0);
    return { total, urgenciasYTraslados, completados, totalKm };
  }, [sheets]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sheets.filter((s) => {
      if (tipoFilter !== 'Todos' && !s.tipoServicio.includes(tipoFilter)) {
        return false;
      }
      if (statusFilter !== 'Todos' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        s.folio,
        s.pacienteNombre,
        s.ambulancia,
        s.reporte.hospital,
        s.reporte.destinoTraslado,
        s.reporte.probableDx,
        s.paciente.umf,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sheets, searchTerm, tipoFilter, statusFilter]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteSheet(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500 mb-1">Servicios Registrados</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.total}
          </div>
          <div className="text-xs text-slate-500 mt-1">Hojas en archivo personal</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500 mb-1">Urgencias y Traslados</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.urgenciasYTraslados}
          </div>
          <div className="text-xs text-slate-500 mt-1">Atención prioritaria y traslado</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500 mb-1">Servicios Completados</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {stats.completados}
          </div>
          <div className="text-xs text-slate-500 mt-1">Hojas finalizadas y selladas</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500 mb-1">Kilómetros Totales</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {stats.totalKm.toLocaleString('es-MX')} km
          </div>
          <div className="text-xs text-slate-500 mt-1">Recorrido acumulado de unidades</div>
        </div>
      </div>

      {/* Controles de búsqueda y filtrado */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por folio, paciente, unidad, UMF o diagnóstico..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {sheets.length > 0 && (
              <button
                type="button"
                onClick={() => exportSheetsAsCsv(filtered)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Nueva Hoja</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['Todos', ...TIPO_SERVICIO_OPTIONS] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipoFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tipoFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['Todos', 'Todos los estados'],
                ['borrador', 'Borrador'],
                ['completado', 'Completado'],
                ['cancelado', 'Cancelado'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabla de Registro */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-200">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="px-5 py-3.5 flex items-center gap-4 animate-pulse">
                <div className="h-4 w-28 bg-slate-200 rounded" />
                <div className="h-4 w-24 bg-slate-200 rounded" />
                <div className="h-4 flex-1 bg-slate-200 rounded" />
                <div className="h-4 w-20 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center max-w-lg mx-auto">
            <h3 className="text-base font-semibold text-slate-900 mb-2">
              {sheets.length === 0
                ? 'Aún no hay hojas de servicio registradas'
                : 'No se encontraron coincidencias'}
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              {sheets.length === 0
                ? 'Crea una nueva hoja de servicio o carga la plantilla de ejemplo para comenzar.'
                : 'Ajusta el texto de búsqueda o los filtros de tipo de servicio y estado.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onCreateNew}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  sheets.length === 0
                    ? 'text-slate-700 border border-slate-300 bg-white hover:bg-slate-50'
                    : 'text-white bg-teal-900 hover:bg-teal-800'
                }`}
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Nueva Hoja</span>
              </button>
              {sheets.length === 0 && (
                <button
                  type="button"
                  onClick={onCreateSample}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Cargar Ejemplo PDF</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Folio</th>
                  <th className="py-3 px-4 whitespace-nowrap">Fecha · Hora</th>
                  <th className="py-3 px-4">Paciente y UMF</th>
                  <th className="py-3 px-4">Tipo de Servicio</th>
                  <th className="py-3 px-4 whitespace-nowrap">Unidad</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Km</th>
                  <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((sheet) => {
                  const canDelete = isAdmin || sheet.status === 'borrador';
                  const statusText =
                    sheet.status === 'completado'
                      ? 'Completado'
                      : sheet.status === 'cancelado'
                        ? 'Cancelado'
                        : 'Borrador';
                  const statusClass =
                    sheet.status === 'completado'
                      ? 'text-emerald-700'
                      : sheet.status === 'cancelado'
                        ? 'text-red-700'
                        : 'text-amber-700';

                  return (
                    <tr
                      key={sheet.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-red-700 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenSheet(sheet)}
                          className="hover:underline text-left cursor-pointer"
                        >
                          {sheet.folio || 'Sin folio'}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {sheet.fecha || '—'} · {sheet.hora || '—'}
                      </td>
                      <td className="py-2.5 px-4 max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => onOpenSheet(sheet)}
                          className="font-medium text-slate-900 hover:text-teal-900 truncate block max-w-full text-left cursor-pointer"
                        >
                          {sheet.pacienteNombre || 'Paciente sin nombre'}
                        </button>
                        <div className="text-xs text-slate-500 truncate">
                          {sheet.paciente.umf || sheet.reporte.hospital || 'Sin UMF asignada'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {sheet.tipoServicio.length > 0
                          ? sheet.tipoServicio.join(' · ')
                          : 'Sin clasificar'}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {sheet.ambulancia || '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {sheet.kmRecorridos}
                      </td>
                      <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${statusClass}`}>
                        {statusText}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === sheet.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              disabled={deletingId === sheet.id}
                              onClick={() => handleConfirmDelete(sheet.id)}
                              className="text-red-700 font-semibold hover:underline cursor-pointer"
                            >
                              {deletingId === sheet.id ? 'Eliminando...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Vista Oficial / Imprimir"
                              onClick={() => onPrintSheet(sheet)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Duplicar como borrador"
                              onClick={() => onDuplicateSheet(sheet)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                title="Eliminar borrador"
                                onClick={() => setConfirmDeleteId(sheet.id)}
                                className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
