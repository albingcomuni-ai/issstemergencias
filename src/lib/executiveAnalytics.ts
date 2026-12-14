import { ServiceSheet, TIPO_SERVICIO_OPTIONS, TipoServicio } from '../types/serviceSheet';

export interface StatBucket {
  key: string;
  label: string;
  secondary?: string;
  count: number;
  percent: number;
  completedCount: number;
  cancelledCount: number;
  totalKm: number;
  avgKm: number;
}

export type DoctorMetricScope = 'combinado' | 'unidad' | 'valora' | 'autoriza';
export type SankeyOriginMode = 'delegacion' | 'colonia' | 'base';
export type SankeyDepthMode = '2-level' | '3-level';

export interface SankeyNodeInput {
  id: string;
  label: string;
  column: number;
  value: number;
  color: string;
}

export interface SankeyLinkInput {
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
  sourceColumn: number;
  value: number;
  totalKm: number;
  percentOfTotal: number;
}

export interface SankeyGraphData {
  nodes: SankeyNodeInput[];
  links: SankeyLinkInput[];
  columnTitles: string[];
  totalServices: number;
  totalKm: number;
}

export interface ExecutiveReportSummary {
  totalServices: number;
  completedCount: number;
  cancelledCount: number;
  draftCount: number;
  completionRate: number;
  totalKm: number;
  avgKm: number;
  uniqueColonias: number;
  uniqueDelegaciones: number;
  uniqueMedicos: number;
  uniqueAmbulancias: number;
  byTipoServicio: { tipo: TipoServicio; count: number; percent: number }[];
  byDelegacion: StatBucket[];
  byColonia: StatBucket[];
  byPadecimiento: StatBucket[];
  byCie10: StatBucket[];
  byCie9: StatBucket[];
  byDestino: StatBucket[];
  byBase: StatBucket[];
  byTurno: StatBucket[];
  byMedico: StatBucket[];
  byAmbulancia: StatBucket[];
}

function cleanText(raw: string | undefined | null, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = String(raw).replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function safeKm(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return 0;
  return num;
}

function canonicalKey(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function aggregateDimension(
  sheets: ServiceSheet[],
  extractor: (sheet: ServiceSheet) => { label: string; secondary?: string },
): StatBucket[] {
  const total = sheets.length;
  const map: Record<
    string,
    {
      label: string;
      secondaryCounts: Record<string, number>;
      count: number;
      completedCount: number;
      cancelledCount: number;
      totalKm: number;
    }
  > = {};

  for (const sheet of sheets) {
    const { label, secondary } = extractor(sheet);
    const key = canonicalKey(label);
    if (!map[key]) {
      map[key] = {
        label,
        secondaryCounts: {},
        count: 0,
        completedCount: 0,
        cancelledCount: 0,
        totalKm: 0,
      };
    }
    const entry = map[key];
    entry.count += 1;
    if (sheet.status === 'completado') entry.completedCount += 1;
    if (sheet.status === 'cancelado') entry.cancelledCount += 1;
    entry.totalKm += safeKm(sheet.kmRecorridos);

    if (secondary) {
      entry.secondaryCounts[secondary] = (entry.secondaryCounts[secondary] || 0) + 1;
    }
  }

  return Object.entries(map)
    .map(([key, entry]) => {
      let topSecondary: string | undefined;
      let maxSec = 0;
      for (const [secLabel, secCount] of Object.entries(entry.secondaryCounts)) {
        if (secCount > maxSec) {
          maxSec = secCount;
          topSecondary = secLabel;
        }
      }
      return {
        key,
        label: entry.label,
        secondary: topSecondary,
        count: entry.count,
        percent: total > 0 ? (entry.count / total) * 100 : 0,
        completedCount: entry.completedCount,
        cancelledCount: entry.cancelledCount,
        totalKm: entry.totalKm,
        avgKm: entry.count > 0 ? entry.totalKm / entry.count : 0,
      };
    })
    .sort((a, b) => b.count - a.count || b.totalKm - a.totalKm || a.label.localeCompare(b.label, 'es'));
}

export function extractMedicoName(sheet: ServiceSheet, scope: DoctorMetricScope): string {
  if (scope === 'unidad') {
    return cleanText(sheet.personal?.medico, 'Sin médico asignado');
  }
  if (scope === 'valora') {
    return cleanText(sheet.personal?.medicoValora, 'Sin médico que valora');
  }
  if (scope === 'autoriza') {
    return cleanText(sheet.reporte?.medicoAutoriza, 'Sin médico autoriza');
  }
  return cleanText(
    sheet.personal?.medico || sheet.personal?.medicoValora || sheet.reporte?.medicoAutoriza,
    'Sin médico asignado',
  );
}

export function computeExecutiveReport(
  sheets: ServiceSheet[],
  doctorScope: DoctorMetricScope = 'combinado',
): ExecutiveReportSummary {
  const totalServices = sheets.length;
  const completedCount = sheets.filter((s) => s.status === 'completado').length;
  const cancelledCount = sheets.filter((s) => s.status === 'cancelado').length;
  const draftCount = sheets.filter((s) => s.status === 'borrador').length;
  const totalKm = sheets.reduce((acc, s) => acc + safeKm(s.kmRecorridos), 0);

  const byTipoServicio = TIPO_SERVICIO_OPTIONS.map((tipo) => {
    const count = sheets.filter(
      (s) => Array.isArray(s.tipoServicio) && s.tipoServicio.includes(tipo),
    ).length;
    return {
      tipo,
      count,
      percent: totalServices > 0 ? (count / totalServices) * 100 : 0,
    };
  });

  const byDelegacion = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.domicilio?.delegacionMunicipio, 'Sin delegación / municipio'),
    secondary: cleanText(s.domicilio?.estado, ''),
  }));

  const byColonia = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.domicilio?.colonia, 'Sin colonia registrada'),
    secondary: cleanText(s.domicilio?.delegacionMunicipio, 'Sin delegación / municipio'),
  }));

  const byPadecimiento = aggregateDimension(sheets, (s) => {
    const tipos =
      Array.isArray(s.tipoServicio) && s.tipoServicio.length > 0
        ? s.tipoServicio.join(' · ')
        : 'Sin clasificar';
    return {
      label: cleanText(
        s.reporte?.probableDx || s.reporte?.cie10,
        'Sin diagnóstico / padecimiento',
      ),
      secondary: cleanText(s.reporte?.cie10, tipos),
    };
  });

  const byCie10 = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.reporte?.cie10, 'Sin código CIE-10'),
    secondary: cleanText(s.reporte?.probableDx, ''),
  }));

  const byCie9 = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.reporte?.cie9, 'Sin procedimiento CIE-9'),
    secondary: cleanText(s.reporte?.probableDx, ''),
  }));

  const byDestino = aggregateDimension(sheets, (s) => ({
    label: cleanText(
      s.reporte?.destinoTraslado || s.reporte?.hospital,
      'Sin hospital de destino',
    ),
    secondary: cleanText(s.personal?.baseAtiende, ''),
  }));

  const byBase = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.personal?.baseAtiende, 'Sin base asignada'),
  }));

  const byTurno = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.personal?.turno, 'Sin turno asignado'),
  }));

  const byMedico = aggregateDimension(sheets, (s) => ({
    label: extractMedicoName(s, doctorScope),
    secondary: cleanText(s.personal?.baseAtiende, ''),
  }));

  const byAmbulancia = aggregateDimension(sheets, (s) => ({
    label: cleanText(s.ambulancia, 'Sin unidad asignada'),
    secondary: cleanText(s.personal?.baseAtiende, ''),
  }));

  const uniqueColonias = byColonia.filter(
    (b) => b.label !== 'Sin colonia registrada',
  ).length;
  const uniqueDelegaciones = byDelegacion.filter(
    (b) => b.label !== 'Sin delegación / municipio',
  ).length;
  const uniqueMedicos = byMedico.filter(
    (b) => !b.label.startsWith('Sin médico'),
  ).length;
  const uniqueAmbulancias = byAmbulancia.filter(
    (b) => b.label !== 'Sin unidad asignada',
  ).length;

  return {
    totalServices,
    completedCount,
    cancelledCount,
    draftCount,
    completionRate: totalServices > 0 ? (completedCount / totalServices) * 100 : 0,
    totalKm,
    avgKm: totalServices > 0 ? totalKm / totalServices : 0,
    uniqueColonias,
    uniqueDelegaciones,
    uniqueMedicos,
    uniqueAmbulancias,
    byTipoServicio,
    byDelegacion,
    byColonia,
    byPadecimiento,
    byCie10,
    byCie9,
    byDestino,
    byBase,
    byTurno,
    byMedico,
    byAmbulancia,
  };
}

const SANKEY_PALETTE = [
  '#0F5C54', // Teal institucional
  '#1D4ED8', // Azul cobalto
  '#B45309', // Ámbar operativo
  '#047857', // Esmeralda clínico
  '#475569', // Pizarra neutra
  '#0E7490', // Cian profundo
  '#9A3412', // Terracota sobrio
  '#334155', // Pizarra oscuro
  '#15803D', // Verde bosque
  '#64748B', // Gris acero
];

function capColumnBuckets(
  counts: Record<string, { label: string; count: number }>,
  maxNodes: number,
  otherLabel: string,
): Record<string, string> {
  const sorted = Object.entries(counts).sort(
    (a, b) => b[1].count - a[1].count || a[1].label.localeCompare(b[1].label, 'es'),
  );
  const mapping: Record<string, string> = {};
  sorted.forEach(([key, item], idx) => {
    mapping[key] = idx < maxNodes ? item.label : otherLabel;
  });
  return mapping;
}

export function buildSankeyData(
  sheets: ServiceSheet[],
  originMode: SankeyOriginMode,
  depthMode: SankeyDepthMode,
  maxNodesPerColumn = 8,
): SankeyGraphData {
  const totalServices = sheets.length;
  const totalKm = sheets.reduce((acc, s) => acc + safeKm(s.kmRecorridos), 0);

  if (totalServices === 0) {
    return {
      nodes: [],
      links: [],
      columnTitles:
        depthMode === '3-level'
          ? ['Origen', 'Escala / Base', 'Hospital de Destino']
          : ['Origen', 'Hospital de Destino'],
      totalServices: 0,
      totalKm: 0,
    };
  }

  const getOriginLabel = (s: ServiceSheet): string => {
    if (originMode === 'colonia') {
      return cleanText(s.domicilio?.colonia, 'Sin colonia registrada');
    }
    if (originMode === 'base') {
      return cleanText(s.personal?.baseAtiende, 'Sin base asignada');
    }
    return cleanText(
      s.domicilio?.delegacionMunicipio || s.domicilio?.colonia,
      'Sin delegación / municipio',
    );
  };

  const getMiddleLabel = (s: ServiceSheet): string =>
    cleanText(s.reporte?.hospital || s.personal?.baseAtiende, 'Atención directa / Sin escala');

  const getDestLabel = (s: ServiceSheet): string =>
    cleanText(s.reporte?.destinoTraslado || s.reporte?.hospital, 'Sin destino asignado');

  const rawCol0: Record<string, { label: string; count: number }> = {};
  const rawCol1: Record<string, { label: string; count: number }> = {};
  const rawCol2: Record<string, { label: string; count: number }> = {};

  for (const s of sheets) {
    const l0 = getOriginLabel(s);
    const k0 = canonicalKey(l0);
    rawCol0[k0] = { label: rawCol0[k0]?.label || l0, count: (rawCol0[k0]?.count || 0) + 1 };

    if (depthMode === '3-level') {
      const l1 = getMiddleLabel(s);
      const k1 = canonicalKey(l1);
      rawCol1[k1] = { label: rawCol1[k1]?.label || l1, count: (rawCol1[k1]?.count || 0) + 1 };

      const l2 = getDestLabel(s);
      const k2 = canonicalKey(l2);
      rawCol2[k2] = { label: rawCol2[k2]?.label || l2, count: (rawCol2[k2]?.count || 0) + 1 };
    } else {
      const l1 = getDestLabel(s);
      const k1 = canonicalKey(l1);
      rawCol1[k1] = { label: rawCol1[k1]?.label || l1, count: (rawCol1[k1]?.count || 0) + 1 };
    }
  }

  const mapCol0 = capColumnBuckets(rawCol0, maxNodesPerColumn, 'Otros orígenes');
  const mapCol1 = capColumnBuckets(
    rawCol1,
    maxNodesPerColumn,
    depthMode === '3-level' ? 'Otras escalas' : 'Otros destinos',
  );
  const mapCol2 =
    depthMode === '3-level'
      ? capColumnBuckets(rawCol2, maxNodesPerColumn, 'Otros destinos')
      : {};

  const nodeTotals: Record<string, { id: string; label: string; column: number; value: number }> =
    {};
  const linkTotals: Record<
    string,
    {
      sourceId: string;
      targetId: string;
      sourceLabel: string;
      targetLabel: string;
      sourceColumn: number;
      value: number;
      totalKm: number;
    }
  > = {};

  const addNode = (col: number, label: string) => {
    const id = `c${col}:${canonicalKey(label)}`;
    if (!nodeTotals[id]) {
      nodeTotals[id] = { id, label, column: col, value: 0 };
    }
    nodeTotals[id].value += 1;
    return nodeTotals[id];
  };

  const addLink = (
    src: { id: string; label: string; column: number },
    tgt: { id: string; label: string },
    km: number,
  ) => {
    const key = `${src.id}->${tgt.id}`;
    if (!linkTotals[key]) {
      linkTotals[key] = {
        sourceId: src.id,
        targetId: tgt.id,
        sourceLabel: src.label,
        targetLabel: tgt.label,
        sourceColumn: src.column,
        value: 0,
        totalKm: 0,
      };
    }
    linkTotals[key].value += 1;
    linkTotals[key].totalKm += km;
  };

  for (const s of sheets) {
    const km = safeKm(s.kmRecorridos);
    const label0 = mapCol0[canonicalKey(getOriginLabel(s))];
    const node0 = addNode(0, label0);

    if (depthMode === '3-level') {
      const label1 = mapCol1[canonicalKey(getMiddleLabel(s))];
      const label2 = mapCol2[canonicalKey(getDestLabel(s))];
      const node1 = addNode(1, label1);
      const node2 = addNode(2, label2);
      addLink(node0, node1, km);
      addLink(node1, node2, km);
    } else {
      const label1 = mapCol1[canonicalKey(getDestLabel(s))];
      const node1 = addNode(1, label1);
      addLink(node0, node1, km);
    }
  }

  const sortedNodes = Object.values(nodeTotals).sort(
    (a, b) => a.column - b.column || b.value - a.value || a.label.localeCompare(b.label, 'es'),
  );

  const colColorIndex: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  const nodes: SankeyNodeInput[] = sortedNodes.map((n) => {
    const idx = colColorIndex[n.column] ?? 0;
    colColorIndex[n.column] = idx + 1;
    return {
      ...n,
      color: SANKEY_PALETTE[(idx + n.column * 2) % SANKEY_PALETTE.length],
    };
  });

  const links: SankeyLinkInput[] = Object.values(linkTotals)
    .map((l) => ({
      ...l,
      percentOfTotal: totalServices > 0 ? (l.value / totalServices) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const originTitle =
    originMode === 'colonia'
      ? 'Origen · Colonia'
      : originMode === 'base'
        ? 'Origen · Base Operativa'
        : 'Origen · Delegación / Municipio';

  const columnTitles =
    depthMode === '3-level'
      ? [originTitle, 'Escala / Hospital o Base', 'Hospital de Destino']
      : [originTitle, 'Hospital de Destino'];

  return {
    nodes,
    links,
    columnTitles,
    totalServices,
    totalKm,
  };
}

function escapeCsv(val: string | number): string {
  const s = String(val);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportExecutiveReportCsv(
  summary: ExecutiveReportSummary,
  sankey: SankeyGraphData,
): void {
  const rows: string[] = [];

  rows.push('REPORTE EJECUTIVO OPERATIVO - ISSSTEMERGENCIAS');
  rows.push(
    [
      'Total Servicios',
      summary.totalServices,
      'Completados',
      summary.completedCount,
      'Borradores',
      summary.draftCount,
      'Cancelados',
      summary.cancelledCount,
      'Km Totales',
      summary.totalKm,
      'Promedio Km',
      summary.avgKm.toFixed(1),
    ]
      .map(escapeCsv)
      .join(','),
  );
  rows.push('');

  const pushSection = (title: string, buckets: StatBucket[], secHeader?: string) => {
    rows.push(escapeCsv(title));
    rows.push(
      [
        'Concepto',
        ...(secHeader ? [secHeader] : []),
        'Servicios',
        'Porcentaje (%)',
        'Completados',
        'Cancelados',
        'Km Totales',
        'Promedio Km',
      ]
        .map(escapeCsv)
        .join(','),
    );
    for (const b of buckets) {
      rows.push(
        [
          b.label,
          ...(secHeader ? [b.secondary ?? ''] : []),
          b.count,
          b.percent.toFixed(1),
          b.completedCount,
          b.cancelledCount,
          b.totalKm,
          b.avgKm.toFixed(1),
        ]
          .map(escapeCsv)
          .join(','),
      );
    }
    rows.push('');
  };

  pushSection('POR DELEGACION Y/O MUNICIPIO', summary.byDelegacion, 'Estado');
  pushSection('POR COLONIA', summary.byColonia, 'Delegacion / Municipio');
  pushSection('POR PADECIMIENTO (PROBABLE DX)', summary.byPadecimiento, 'CIE-10 / Clasificación');
  pushSection('POR CODIGO CIE-10', summary.byCie10, 'Probable Dx');
  pushSection('POR PROCEDIMIENTO CIE-9', summary.byCie9, 'Probable Dx');
  pushSection('POR HOSPITAL DE DESTINO', summary.byDestino, 'Base');
  pushSection('POR BASE', summary.byBase);
  pushSection('POR TURNO', summary.byTurno);
  pushSection('POR MEDICO', summary.byMedico, 'Base');
  pushSection('POR AMBULANCIA', summary.byAmbulancia, 'Base');

  rows.push('FLUJOS ORIGEN - DESTINO (SANKEY)');
  rows.push(
    ['Tramo', 'Origen', 'Destino', 'Servicios', 'Porcentaje (%)', 'Km Totales']
      .map(escapeCsv)
      .join(','),
  );
  for (const link of sankey.links) {
    const tramoLabel =
      sankey.columnTitles.length === 3
        ? link.sourceColumn === 0
          ? 'Origen -> Escala'
          : 'Escala -> Destino'
        : 'Origen -> Destino';
    rows.push(
      [
        tramoLabel,
        link.sourceLabel,
        link.targetLabel,
        link.value,
        link.percentOfTotal.toFixed(1),
        link.totalKm,
      ]
        .map(escapeCsv)
        .join(','),
    );
  }

  const csvContent = `\uFEFF${rows.join('\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `reporte-ejecutivo-issstemergencias-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
