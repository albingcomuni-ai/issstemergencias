import { jsPDF } from 'jspdf';
import ambulanceUnitImg from '../assets/images/issste_ambulance_unit_1797272091836.jpg';
import fixedTankImg from '../assets/images/medical_oxygen_tank_fixed_1797271117475.jpg';
import portableTankImg from '../assets/images/medical_oxygen_tank_portable_1797271119241.jpg';
import { parseOxygenLevelPercent } from '../components/OxygenThermometer';
import { ServiceSheetDraft, TIPO_SERVICIO_OPTIONS } from '../types/serviceSheet';
import { ExecutiveReportSummary, StatBucket } from './executiveAnalytics';

interface LoadedImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

const imageCache = new Map<string, Promise<LoadedImage | null>>();

function loadImageData(src: string): Promise<LoadedImage | null> {
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<LoadedImage | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 100;
        const h = img.naturalHeight || img.height || 100;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = src.toLowerCase().includes('.png');
        const dataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
        resolve({
          dataUrl,
          format: isPng ? 'PNG' : 'JPEG',
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

function drawContainedImage(
  doc: jsPDF,
  img: LoadedImage | null,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  align: 'left' | 'center' | 'right' = 'center',
) {
  if (!img) return;
  const ratio = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  let drawX = x;
  if (align === 'center') drawX = x + (maxW - drawW) / 2;
  else if (align === 'right') drawX = x + (maxW - drawW);
  const drawY = y + (maxH - drawH) / 2;
  doc.addImage(img.dataUrl, img.format, drawX, drawY, drawW, drawH);
}

function safePdfText(val?: string | number | null): string {
  if (val === undefined || val === null) return '—';
  const str = String(val).trim();
  return str === '' ? '—' : str;
}

function sanitizeFilename(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || 'Hoja_Servicio_ISSSTEMERGENCIAS';
}

function drawCheckItem(
  doc: jsPDF,
  x: number,
  y: number,
  label: string,
  checked: boolean,
): number {
  const boxSize = 2.8;
  const boxY = y - 2.3;
  if (checked) {
    doc.setFillColor(19, 78, 74); // teal-900
    doc.setDrawColor(19, 78, 74);
    doc.roundedRect(x, boxY, boxSize, boxSize, 0.5, 0.5, 'FD');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.42);
    doc.line(x + 0.65, boxY + 1.45, x + 1.2, boxY + 2.05);
    doc.line(x + 1.2, boxY + 2.05, x + 2.25, boxY + 0.75);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(148, 163, 184); // slate-400
    doc.setLineWidth(0.25);
    doc.roundedRect(x, boxY, boxSize, boxSize, 0.5, 0.5, 'FD');
  }

  doc.setFont('helvetica', checked ? 'bold' : 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(checked ? 15 : 100, checked ? 23 : 116, checked ? 42 : 139);
  doc.text(label, x + boxSize + 1.4, y);
  return boxSize + 1.4 + doc.getTextWidth(label);
}

function drawThermometerVector(
  doc: jsPDF,
  x: number,
  y: number,
  level: string,
) {
  const pct = parseOxygenLevelPercent(level);
  const color: [number, number, number] =
    pct === 0
      ? [220, 38, 38]
      : pct <= 25
        ? [217, 119, 6]
        : pct <= 50
          ? [2, 132, 199]
          : [15, 118, 110];

  // Outer capillary tube + bulb
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.28);
  doc.roundedRect(x + 2.1, y + 1.0, 14.4, 2.3, 1.15, 1.15, 'FD');
  doc.circle(x + 2.0, y + 2.15, 1.75, 'FD');

  // Inner empty channel
  doc.setFillColor(226, 232, 240);
  doc.roundedRect(x + 3.0, y + 1.55, 12.8, 1.2, 0.6, 0.6, 'F');

  // Filled column
  if (pct > 0) {
    const fillW = Math.max(1.2, (pct / 100) * 12.8);
    doc.setFillColor(...color);
    doc.roundedRect(x + 2.9, y + 1.55, fillW, 1.2, 0.6, 0.6, 'F');
  }

  // Bulb fill
  doc.setFillColor(...color);
  doc.circle(x + 2.0, y + 2.15, 1.15, 'F');

  // Scale ticks (25%, 50%, 75%, 100%)
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.18);
  for (const frac of [0.25, 0.5, 0.75, 1]) {
    const tx = x + 3.0 + frac * 12.8;
    doc.line(tx, y + 1.0, tx, y + 1.55);
  }

  // Percentage label
  doc.setFont('courier', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(...color);
  doc.text(level?.trim() || '0%', x + 17.5, y + 2.95);
}

function drawSectionTitle(doc: jsPDF, x: number, y: number, index: string, title: string) {
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 94, 89); // teal-800
  doc.text(`${index}.`, x, y);

  const idxW = doc.getTextWidth(`${index}. `);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title, x + idxW, y);
}

interface CellSpec {
  label: string;
  value?: string | number | null;
  span: number;
  mono?: boolean;
  bold?: boolean;
  color?: [number, number, number];
  fill?: [number, number, number];
  reservedRightW?: number;
  maxLines?: number;
  valueFontSize?: number;
}

const VALUE_FONT_SIZE = 7.9;
const VALUE_LINE_HEIGHT = 3.2;

function measureCellLines(
  doc: jsPDF,
  cell: CellSpec,
  totalW: number,
  defaultMaxLines = 2,
): string[] {
  const cellW = (totalW * cell.span) / 12;
  const textVal = safePdfText(cell.value);
  const isEmpty = textVal === '—';
  doc.setFont(cell.mono ? 'courier' : 'helvetica', cell.bold && !isEmpty ? 'bold' : 'normal');
  doc.setFontSize(cell.valueFontSize ?? VALUE_FONT_SIZE);
  const availW = Math.max(8, cellW - 3.6 - (cell.reservedRightW ?? 0));
  const lines = doc.splitTextToSize(textVal, availW) as string[];
  return lines.slice(0, cell.maxLines ?? defaultMaxLines);
}

function measureGridRowHeight(
  doc: jsPDF,
  totalW: number,
  cells: CellSpec[],
  minRowH: number,
  defaultMaxLines = 2,
): number {
  let maxLineCount = 1;
  for (const cell of cells) {
    const lines = measureCellLines(doc, cell, totalW, defaultMaxLines);
    if (lines.length > maxLineCount) maxLineCount = lines.length;
  }
  const neededH = 5.4 + maxLineCount * VALUE_LINE_HEIGHT;
  return Math.max(minRowH, neededH);
}

function drawGridRow(
  doc: jsPDF,
  x: number,
  y: number,
  totalW: number,
  rowH: number,
  cells: CellSpec[],
  options?: { topBorder?: boolean; bottomBorder?: boolean; defaultMaxLines?: number },
) {
  let cursorX = x;
  const defaultMax = options?.defaultMaxLines ?? 2;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const cellW = (totalW * cell.span) / 12;

    if (cell.fill) {
      doc.setFillColor(...cell.fill);
      doc.rect(cursorX, y, cellW, rowH, 'F');
    }

    // Label
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(100, 116, 139);
    const labelLines = doc.splitTextToSize(cell.label, Math.max(8, cellW - 3.6)) as string[];
    doc.text(labelLines[0] || cell.label, cursorX + 1.8, y + 3.0);

    // Value
    const textVal = safePdfText(cell.value);
    const isEmpty = textVal === '—';
    const fontSize = cell.valueFontSize ?? VALUE_FONT_SIZE;
    doc.setFont(cell.mono ? 'courier' : 'helvetica', cell.bold && !isEmpty ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    if (isEmpty) {
      doc.setTextColor(180, 190, 204);
    } else if (cell.color) {
      doc.setTextColor(...cell.color);
    } else {
      doc.setTextColor(15, 23, 42);
    }

    const availW = Math.max(8, cellW - 3.6 - (cell.reservedRightW ?? 0));
    const lines = doc.splitTextToSize(textVal, availW) as string[];
    const maxFit = Math.max(1, Math.floor((rowH - 4.8) / VALUE_LINE_HEIGHT));
    const displayLines = lines.slice(0, Math.min(cell.maxLines ?? defaultMax, maxFit));
    displayLines.forEach((line, idx) => {
      doc.text(line, cursorX + 1.8, y + 6.4 + idx * VALUE_LINE_HEIGHT);
    });

    // Vertical divider
    if (i < cells.length - 1) {
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(cursorX + cellW, y, cursorX + cellW, y + rowH);
    }
    cursorX += cellW;
  }

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  if (options?.topBorder) doc.line(x, y, x + totalW, y);
  if (options?.bottomBorder) doc.line(x, y + rowH, x + totalW, y + rowH);
}

function drawSheetHeader(
  doc: jsPDF,
  marginX: number,
  y: number,
  contentW: number,
  pageNumber: 1 | 2,
  isssteLogo: LoadedImage | null,
  emblemLogo: LoadedImage | null,
): number {
  drawContainedImage(doc, isssteLogo, marginX, y, 42, 11, 'left');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('ISSSTEMERGENCIAS', marginX + contentW / 2, y + 4.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(19, 78, 74);
  doc.text('Hoja Oficial de Servicio', marginX + contentW / 2, y + 7.8, { align: 'center' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Página ${pageNumber} de 2`, marginX + contentW / 2, y + 10.8, { align: 'center' });

  drawContainedImage(doc, emblemLogo, marginX + contentW - 12, y - 0.5, 12, 12, 'right');

  const lineY = y + 12.6;
  doc.setDrawColor(19, 78, 74);
  doc.setLineWidth(0.55);
  doc.line(marginX, lineY, marginX + contentW, lineY);
  return lineY + 2.8;
}

function drawSheetFooter(doc: jsPDF, marginX: number, contentW: number) {
  const y = 266.2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(marginX, y, marginX + contentW, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Av. San Fernando N° 15, Col. Toriello Guerra, Tlalpan, C.P. 14050, Ciudad de México',
    marginX + contentW / 2,
    y + 3.2,
    { align: 'center' },
  );

  doc.setFont('courier', 'normal');
  doc.setFontSize(6.0);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Red Radio: 26079 · Nte: 16557 · Ote: 16845 · Tel: 55-28-13-72 / 55-28-13-82 / 55-28-13-90 / 55-28-14-01 · Fax: 55-28-24-21',
    marginX + contentW / 2,
    y + 6.2,
    { align: 'center' },
  );
}

export async function downloadServiceSheetPdf(sheet: ServiceSheetDraft): Promise<void> {
  const [isssteLogo, emblemLogo, ambulanceImg, fixedO2Img, portableO2Img] = await Promise.all([
    loadImageData('/assets/aistudio/image_b0d1f231.png'),
    loadImageData('/assets/aistudio/image_8ccd4cc0.png'),
    loadImageData(ambulanceUnitImg),
    loadImageData(fixedTankImg),
    loadImageData(portableTankImg),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  });

  const pageW = 215.9;
  const marginX = 9.5;
  const contentW = pageW - marginX * 2; // 196.9 mm

  const statusLabel =
    sheet.status === 'completado'
      ? 'Completado'
      : sheet.status === 'cancelado'
        ? 'Cancelado'
        : 'Borrador';
  const statusColor: [number, number, number] =
    sheet.status === 'completado'
      ? [4, 120, 87]
      : sheet.status === 'cancelado'
        ? [185, 28, 28]
        : [180, 83, 9];

  // ==================== PÁGINA 1 ====================
  let y = drawSheetHeader(doc, marginX, 7.0, contentW, 1, isssteLogo, emblemLogo);

  const baseRowH = 8.4;
  const sectionGap = 3.2;

  // Definir filas para medir alto total real y garantizar que Página 1 quepa perfecta en Carta
  const bandCells: CellSpec[] = [
    {
      label: 'Folio de Servicio',
      value: sheet.folio || 'Sin folio asignado',
      span: 6,
      mono: true,
      bold: true,
      color: [185, 28, 28],
      maxLines: 2,
    },
    { label: 'Fecha', value: sheet.fecha, span: 2, mono: true },
    { label: 'Hora', value: sheet.hora, span: 2, mono: true },
    { label: 'Estado', value: statusLabel, span: 2, bold: true, color: statusColor },
  ];

  const s1Row1: CellSpec[] = [
    { label: 'Nombre completo', value: sheet.pacienteNombre, span: 7, bold: true },
    { label: 'Edad', value: sheet.paciente.edad, span: 2, mono: true },
    { label: 'Sexo', value: sheet.paciente.sexo, span: 3 },
  ];
  const s1Row2: CellSpec[] = [
    { label: 'Teléfono de casa', value: sheet.paciente.telCasa, span: 3, mono: true },
    { label: 'Teléfono celular', value: sheet.paciente.telCel, span: 3, mono: true },
    { label: 'Unidad de Medicina Familiar (UMF)', value: sheet.paciente.umf, span: 6 },
  ];

  const s2Row1: CellSpec[] = [
    { label: 'Calle y número', value: sheet.domicilio.calle, span: 6 },
    { label: 'Colonia', value: sheet.domicilio.colonia, span: 6 },
  ];
  const s2Row2: CellSpec[] = [
    { label: 'Entre calle', value: sheet.domicilio.entre, span: 4 },
    { label: 'Y calle', value: sheet.domicilio.y, span: 4 },
    { label: 'Referencia', value: sheet.domicilio.referencia, span: 4 },
  ];
  const s2Row3: CellSpec[] = [
    { label: 'Alcaldía o Municipio', value: sheet.domicilio.delegacionMunicipio, span: 4 },
    { label: 'Código Postal', value: sheet.domicilio.codigoPostal, span: 2, mono: true },
    { label: 'Ciudad', value: sheet.domicilio.ciudad, span: 3 },
    { label: 'Estado', value: sheet.domicilio.estado, span: 3 },
  ];

  const s3Row1: CellSpec[] = [
    { label: 'Solicita', value: sheet.reporte.solicita, span: 4 },
    { label: 'Parentesco', value: sheet.reporte.parentesco, span: 3 },
    { label: 'Cargo', value: sheet.reporte.cargo, span: 3 },
    { label: 'Teléfono', value: sheet.reporte.tel, span: 2, mono: true },
  ];
  const s3Row2: CellSpec[] = [
    { label: 'Hospital de origen / referencia', value: sheet.reporte.hospital, span: 6 },
    { label: 'Hospital de destino del traslado', value: sheet.reporte.destinoTraslado, span: 6, bold: true },
  ];
  const s3RowDx: CellSpec[] = [
    { label: 'Probable diagnóstico', value: sheet.reporte.probableDx, span: 12, maxLines: 3 },
  ];
  const s3RowCie: CellSpec[] = [
    { label: 'Clasificación CIE-10', value: sheet.reporte.cie10, span: 6, mono: true, fill: [248, 250, 252], maxLines: 2 },
    { label: 'Procedimiento CIE-9', value: sheet.reporte.cie9, span: 6, mono: true, fill: [248, 250, 252], maxLines: 2 },
  ];
  const s3RowVitals: CellSpec[] = [
    { label: 'T/A', value: sheet.reporte.ta, span: 2, mono: true, fill: [248, 250, 252] },
    { label: 'F/C', value: sheet.reporte.fc, span: 2, mono: true, fill: [248, 250, 252] },
    { label: 'Temp °C', value: sheet.reporte.temp, span: 2, mono: true, fill: [248, 250, 252] },
    { label: 'F/R', value: sheet.reporte.fr, span: 2, mono: true, fill: [248, 250, 252] },
    { label: 'Glucosa', value: sheet.reporte.glucosa, span: 2, mono: true, fill: [248, 250, 252] },
    { label: 'SpO2', value: sheet.reporte.spo2, span: 2, mono: true, fill: [248, 250, 252] },
  ];
  const s3RowState: CellSpec[] = [
    { label: 'Estado del paciente', value: sheet.reporte.estadoPaciente, span: 6 },
  ];
  const s3RowAuth: CellSpec[] = [
    { label: 'Médico que autoriza', value: sheet.reporte.medicoAutoriza, span: 4 },
    { label: 'Cargo de quien autoriza', value: sheet.reporte.cargoAutoriza, span: 3 },
    { label: 'Médico que recibe', value: sheet.reporte.medicoRecibe, span: 3 },
    { label: 'Área', value: sheet.reporte.area, span: 2 },
  ];
  const s3RowResp: CellSpec[] = [
    { label: 'N° de responsiva médica', value: sheet.reporte.numResponsiva, span: 4, mono: true },
    { label: 'Nombre del médico responsable', value: sheet.reporte.nombreMedico, span: 8 },
  ];

  const s4Row1: CellSpec[] = [
    { label: 'Operador', value: sheet.personal.operador, span: 3 },
    { label: 'Médico', value: sheet.personal.medico, span: 3 },
    { label: 'Paramédico', value: sheet.personal.paramedico, span: 3 },
    { label: 'Enfermero', value: sheet.personal.enfermero, span: 3 },
  ];
  const s4Row2: CellSpec[] = [
    { label: 'Base que atiende', value: sheet.personal.baseAtiende, span: 3, bold: true },
    { label: 'Turno', value: sheet.personal.turno, span: 2 },
    { label: 'Radio operador', value: sheet.personal.radioOperador, span: 3 },
    { label: 'Médico que valora', value: sheet.personal.medicoValora, span: 2 },
    { label: 'Otro', value: sheet.personal.otro, span: 2 },
  ];
  const s4RowOdo: CellSpec[] = [
    { label: 'Ambulancia', value: sheet.ambulancia, span: 3, mono: true, bold: true, fill: [248, 250, 252], reservedRightW: 11.5 },
    { label: 'Km salida', value: sheet.unidad.kmSalida, span: 3, mono: true, fill: [248, 250, 252] },
    { label: 'Km llegada', value: sheet.unidad.kmLlegada, span: 3, mono: true, fill: [248, 250, 252] },
    {
      label: 'Km recorridos',
      value: `${sheet.kmRecorridos} km`,
      span: 3,
      mono: true,
      bold: true,
      color: [19, 78, 74],
      fill: [248, 250, 252],
    },
  ];
  const s4RowChrono: CellSpec[] = [
    { label: 'Llamada base', value: sheet.unidad.llamadaBase, span: 2, mono: true },
    { label: 'Cubriendo', value: sheet.unidad.cubriendo, span: 2 },
    { label: 'Escena', value: sheet.unidad.escena, span: 2, mono: true },
    { label: 'Traslado', value: sheet.unidad.traslado, span: 2, mono: true },
    { label: 'Hospital', value: sheet.unidad.hospital, span: 2, mono: true },
    { label: 'Disponibilidad', value: sheet.unidad.disponibilidad, span: 2, mono: true },
  ];
  const s4RowO2: CellSpec[] = [
    { label: 'Llegada base', value: sheet.unidad.llegadaBase, span: 2, mono: true },
    { label: 'Combustible', value: sheet.unidad.nivelCombustible, span: 2 },
    { label: 'O2 Fijo', value: sheet.unidad.o2Fijo, span: 4, mono: true, reservedRightW: 31 },
    { label: 'O2 Portátil', value: sheet.unidad.o2Portatil, span: 4, mono: true, reservedRightW: 31 },
  ];
  const s4RowCond: CellSpec[] = [
    { label: 'Condiciones de la unidad', value: sheet.unidad.condiciones, span: 12, maxLines: 2 },
  ];

  const s5RowCancel: CellSpec[] = [
    { label: 'Cancelado por', value: sheet.cierre.canceladoPor, span: 9 },
  ];

  const bandRow1H = measureGridRowHeight(doc, contentW, bandCells, 8.8);
  const bandRow2H = 6.2;

  const hS1R1 = measureGridRowHeight(doc, contentW, s1Row1, baseRowH);
  const hS1R2 = measureGridRowHeight(doc, contentW, s1Row2, baseRowH);
  const hS2R1 = measureGridRowHeight(doc, contentW, s2Row1, baseRowH);
  const hS2R2 = measureGridRowHeight(doc, contentW, s2Row2, baseRowH);
  const hS2R3 = measureGridRowHeight(doc, contentW, s2Row3, baseRowH);
  const hS3R1 = measureGridRowHeight(doc, contentW, s3Row1, baseRowH);
  const hS3R2 = measureGridRowHeight(doc, contentW, s3Row2, baseRowH);
  const hS3Dx = measureGridRowHeight(doc, contentW, s3RowDx, 9.6, 3);
  const hS3Cie = measureGridRowHeight(doc, contentW, s3RowCie, baseRowH, 2);
  const hS3Vit = measureGridRowHeight(doc, contentW, s3RowVitals, 8.2);
  const hS3Sta = measureGridRowHeight(doc, contentW, s3RowState, 8.2);
  const hS3Aut = measureGridRowHeight(doc, contentW, s3RowAuth, baseRowH);
  const hS3Res = measureGridRowHeight(doc, contentW, s3RowResp, baseRowH);
  const hS4R1 = measureGridRowHeight(doc, contentW, s4Row1, baseRowH);
  const hS4R2 = measureGridRowHeight(doc, contentW, s4Row2, baseRowH);
  const hS4Odo = Math.max(9.2, measureGridRowHeight(doc, contentW, s4RowOdo, 9.2));
  const hS4Chr = measureGridRowHeight(doc, contentW, s4RowChrono, 8.2);
  const hS4O2 = Math.max(10.0, measureGridRowHeight(doc, contentW, s4RowO2, 10.0));
  const hS4Cnd = measureGridRowHeight(doc, contentW, s4RowCond, baseRowH, 2);
  const hS5Can = measureGridRowHeight(doc, contentW, s5RowCancel, 8.2);

  // Sumar altura total para decidir si hay que compactar suavemente el interlineado o expandir Observaciones
  const fixedContentSum =
    bandRow1H + bandRow2H +
    hS1R1 + hS1R2 +
    hS2R1 + hS2R2 + hS2R3 +
    hS3R1 + hS3R2 + hS3Dx + hS3Cie + hS3Vit + hS3Sta + hS3Aut + hS3Res +
    hS4R1 + hS4R2 + hS4Odo + hS4Chr + hS4O2 + hS4Cnd +
    hS5Can;

  // 5 títulos de sección * 1.4 + 5 gaps
  const maxContentEnd = 263.5;
  const minObsH = 12.0;
  const overhead = 5 * 1.4 + 5 * sectionGap;
  const rawRemainingForObs = maxContentEnd - y - fixedContentSum - overhead;
  const effectiveGap = rawRemainingForObs < minObsH ? 1.8 : sectionGap;
  const overheadAfterGap = 5 * 1.4 + 5 * effectiveGap;
  const maxRowsBudget = maxContentEnd - y - overheadAfterGap - minObsH;
  const fitScale = fixedContentSum > maxRowsBudget ? Math.max(0.84, maxRowsBudget / fixedContentSum) : 1;

  const scaleH = (h: number) => h * fitScale;
  const bandRow1HS = scaleH(bandRow1H);
  const bandRow2HS = scaleH(bandRow2H);
  const hS1R1S = scaleH(hS1R1);
  const hS1R2S = scaleH(hS1R2);
  const hS2R1S = scaleH(hS2R1);
  const hS2R2S = scaleH(hS2R2);
  const hS2R3S = scaleH(hS2R3);
  const hS3R1S = scaleH(hS3R1);
  const hS3R2S = scaleH(hS3R2);
  const hS3DxS = scaleH(hS3Dx);
  const hS3CieS = scaleH(hS3Cie);
  const hS3VitS = scaleH(hS3Vit);
  const hS3StaS = scaleH(hS3Sta);
  const hS3AutS = scaleH(hS3Aut);
  const hS3ResS = scaleH(hS3Res);
  const hS4R1S = scaleH(hS4R1);
  const hS4R2S = scaleH(hS4R2);
  const hS4OdoS = scaleH(hS4Odo);
  const hS4ChrS = scaleH(hS4Chr);
  const hS4O2S = scaleH(hS4O2);
  const hS4CndS = scaleH(hS4Cnd);
  const hS5CanS = scaleH(hS5Can);

  // Banda Superior: Folio + Fecha + Hora + Estado + Tipo de Servicio
  const bandY = y;
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, bandY, contentW, bandRow1HS, 'F');
  drawGridRow(doc, marginX, bandY, contentW, bandRow1HS, bandCells, { bottomBorder: true });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text('Tipo de Servicio:', marginX + 2, bandY + bandRow1HS + bandRow2HS * 0.67);
  let checkX = marginX + 27;
  for (const tipo of TIPO_SERVICIO_OPTIONS) {
    const usedW = drawCheckItem(
      doc,
      checkX,
      bandY + bandRow1HS + bandRow2HS * 0.67,
      tipo,
      sheet.tipoServicio.includes(tipo),
    );
    checkX += usedW + 5;
  }

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, bandY, contentW, bandRow1HS + bandRow2HS, 1.2, 1.2, 'S');
  y = bandY + bandRow1HS + bandRow2HS + effectiveGap;

  // 01. Paciente
  drawSectionTitle(doc, marginX, y, '01', 'Datos del Paciente');
  y += 1.4;
  const s1Y = y;
  drawGridRow(doc, marginX, y, contentW, hS1R1S, s1Row1, { bottomBorder: true });
  y += hS1R1S;
  drawGridRow(doc, marginX, y, contentW, hS1R2S, s1Row2);
  y += hS1R2S;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s1Y, contentW, y - s1Y, 1.2, 1.2, 'S');
  y += effectiveGap;

  // 02. Domicilio
  drawSectionTitle(doc, marginX, y, '02', 'Domicilio del Servicio');
  y += 1.4;
  const s2Y = y;
  drawGridRow(doc, marginX, y, contentW, hS2R1S, s2Row1, { bottomBorder: true });
  y += hS2R1S;
  drawGridRow(doc, marginX, y, contentW, hS2R2S, s2Row2, { bottomBorder: true });
  y += hS2R2S;
  drawGridRow(doc, marginX, y, contentW, hS2R3S, s2Row3);
  y += hS2R3S;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s2Y, contentW, y - s2Y, 1.2, 1.2, 'S');
  y += effectiveGap;

  // 03. Reporte Clínico y Regulación Médica
  drawSectionTitle(doc, marginX, y, '03', 'Reporte Clínico y Regulación Médica');
  y += 1.4;
  const s3Y = y;
  drawGridRow(doc, marginX, y, contentW, hS3R1S, s3Row1, { bottomBorder: true });
  y += hS3R1S;
  drawGridRow(doc, marginX, y, contentW, hS3R2S, s3Row2, { bottomBorder: true });
  y += hS3R2S;
  drawGridRow(doc, marginX, y, contentW, hS3DxS, s3RowDx, { bottomBorder: true, defaultMaxLines: 3 });
  y += hS3DxS;
  drawGridRow(doc, marginX, y, contentW, hS3CieS, s3RowCie, { bottomBorder: true });
  y += hS3CieS;
  drawGridRow(doc, marginX, y, contentW, hS3VitS, s3RowVitals, { bottomBorder: true });
  y += hS3VitS;

  // Estado del paciente + checkboxes clínicos
  drawGridRow(doc, marginX, y, contentW, hS3StaS, s3RowState, { bottomBorder: true });
  let flagX = marginX + contentW * 0.5 + 3;
  for (const [lbl, val] of [
    ['Intubado', sheet.reporte.intubado],
    ['Aminas', sheet.reporte.aminas],
    ['Liberación del MP', sheet.reporte.liberacionMp],
  ] as const) {
    const used = drawCheckItem(doc, flagX, y + hS3StaS / 2 + 1.1, lbl, val);
    flagX += used + 4.5;
  }
  y += hS3StaS;

  drawGridRow(doc, marginX, y, contentW, hS3AutS, s3RowAuth, { bottomBorder: true });
  y += hS3AutS;
  drawGridRow(doc, marginX, y, contentW, hS3ResS, s3RowResp);
  y += hS3ResS;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s3Y, contentW, y - s3Y, 1.2, 1.2, 'S');
  y += effectiveGap;

  // 04. Tripulación, Base y Control de Unidad
  drawSectionTitle(doc, marginX, y, '04', 'Tripulación, Base y Control de Unidad');
  y += 1.4;
  const s4Y = y;
  drawGridRow(doc, marginX, y, contentW, hS4R1S, s4Row1, { bottomBorder: true });
  y += hS4R1S;
  drawGridRow(doc, marginX, y, contentW, hS4R2S, s4Row2, { bottomBorder: true });
  y += hS4R2S;

  // Odómetro con imagen de ambulancia
  drawGridRow(doc, marginX, y, contentW, hS4OdoS, s4RowOdo, { bottomBorder: true });
  const ambCellW = (contentW * 3) / 12;
  drawContainedImage(doc, ambulanceImg, marginX + ambCellW - 11.5, y + (hS4OdoS - 7.0) / 2, 10, 7.0, 'right');
  y += hS4OdoS;

  // Cronometría
  drawGridRow(doc, marginX, y, contentW, hS4ChrS, s4RowChrono, { bottomBorder: true });
  y += hS4ChrS;

  // Combustible + O2 Fijo (tanque + termómetro) + O2 Portátil (tanque + termómetro)
  drawGridRow(doc, marginX, y, contentW, hS4O2S, s4RowO2, { bottomBorder: true });
  const o2FijoStartX = marginX + (contentW * 4) / 12;
  const o2CellW = (contentW * 4) / 12;
  drawContainedImage(doc, fixedO2Img, o2FijoStartX + o2CellW - 31.2, y + (hS4O2S - 7.4) / 2, 6.4, 7.4, 'center');
  drawThermometerVector(doc, o2FijoStartX + o2CellW - 24.4, y + (hS4O2S - 4.3) / 2, sheet.unidad.o2FijoNivel);

  const o2PortStartX = o2FijoStartX + o2CellW;
  drawContainedImage(doc, portableO2Img, o2PortStartX + o2CellW - 31.2, y + (hS4O2S - 7.4) / 2, 6.4, 7.4, 'center');
  drawThermometerVector(doc, o2PortStartX + o2CellW - 24.4, y + (hS4O2S - 4.3) / 2, sheet.unidad.o2PortatilNivel);
  y += hS4O2S;

  drawGridRow(doc, marginX, y, contentW, hS4CndS, s4RowCond);
  y += hS4CndS;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s4Y, contentW, y - s4Y, 1.2, 1.2, 'S');
  y += effectiveGap;

  // 05. Cierre y Observaciones
  drawSectionTitle(doc, marginX, y, '05', 'Cierre y Observaciones del Traslado');
  y += 1.4;
  const s5Y = y;
  drawGridRow(doc, marginX, y, contentW, hS5CanS, s5RowCancel, { bottomBorder: true });
  drawCheckItem(
    doc,
    marginX + (contentW * 9) / 12 + 4,
    y + hS5CanS / 2 + 1.1,
    'Se quedó camilla',
    sheet.cierre.seQuedoCamilla,
  );
  y += hS5CanS;

  const obs1H = Math.max(minObsH, Math.min(26, maxContentEnd - y));
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.3);
  doc.setTextColor(100, 116, 139);
  doc.text('Observaciones', marginX + 1.8, y + 3.0);

  const obs1Text = safePdfText(sheet.cierre.observaciones);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(obs1Text === '—' ? 180 : 15, obs1Text === '—' ? 190 : 23, obs1Text === '—' ? 204 : 42);
  const obs1Lines = doc.splitTextToSize(obs1Text, contentW - 3.6) as string[];
  const maxObs1Lines = Math.max(2, Math.floor((obs1H - 5.5) / 3.4));
  obs1Lines.slice(0, maxObs1Lines).forEach((line, idx) => {
    doc.text(line, marginX + 1.8, y + 6.4 + idx * 3.4);
  });
  y += obs1H;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s5Y, contentW, y - s5Y, 1.2, 1.2, 'S');

  drawSheetFooter(doc, marginX, contentW);

  // ==================== PÁGINA 2 ====================
  doc.addPage('letter', 'portrait');
  y = drawSheetHeader(doc, marginX, 7.0, contentW, 2, isssteLogo, emblemLogo);

  // Banda de referencia Página 2
  const p2RefCells: CellSpec[] = [
    {
      label: 'Folio de Servicio',
      value: sheet.folio || 'Sin folio asignado',
      span: 6,
      mono: true,
      bold: true,
      color: [185, 28, 28],
      maxLines: 2,
    },
    { label: 'Paciente', value: sheet.pacienteNombre, span: 4, bold: true },
    { label: 'Fecha', value: sheet.fecha, span: 2, mono: true },
  ];
  const p2RefH = measureGridRowHeight(doc, contentW, p2RefCells, 9.2);
  const p2RefY = y;
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, p2RefY, contentW, p2RefH, 'F');
  drawGridRow(doc, marginX, p2RefY, contentW, p2RefH, p2RefCells);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, p2RefY, contentW, p2RefH, 1.2, 1.2, 'S');
  y = p2RefY + p2RefH + 5.2;

  // 06. Valoración del Servicio
  drawSectionTitle(doc, marginX, y, '06', 'Valoración del Servicio');
  y += 1.8;
  const s6Y = y;
  const s6H = 44;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.0);
  doc.setTextColor(100, 116, 139);
  doc.text('Personal que valora y notas de evaluación inicial', marginX + 2.5, y + 4.2);
  const valPersText = safePdfText(sheet.valoracion.personalValora);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(valPersText === '—' ? 180 : 15, valPersText === '—' ? 190 : 23, valPersText === '—' ? 204 : 42);
  const valPersLines = doc.splitTextToSize(valPersText, contentW - 5) as string[];
  valPersLines.slice(0, 8).forEach((line, idx) => {
    doc.text(line, marginX + 2.5, y + 9.0 + idx * 4.0);
  });
  y += s6H;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s6Y, contentW, s6H, 1.2, 1.2, 'S');
  y += 5.5;

  // 07. Signos Vitales de Seguimiento y Criterios 1-4
  drawSectionTitle(doc, marginX, y, '07', 'Signos Vitales de Seguimiento y Criterios de Valoración');
  y += 1.8;
  const s7Y = y;
  const halfW = contentW / 2;
  const s7HeaderH = 6.6;
  const vRowH = 11;
  const s7TotalH = s7HeaderH + vRowH * 3; // 39.6 mm

  // Header strip de tabla mitad/mitad
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, y, contentW, s7HeaderH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(51, 65, 85);
  doc.text('Parámetros Clínicos de Seguimiento', marginX + 2.5, y + 4.5);
  doc.text('Criterios de Control (1 – 4)', marginX + halfW + 2.5, y + 4.5);
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y + s7HeaderH, marginX + contentW, y + s7HeaderH);
  doc.line(marginX + halfW, y, marginX + halfW, y + s7TotalH);

  // Left vitals rows
  let vy = y + s7HeaderH;
  drawGridRow(
    doc,
    marginX,
    vy,
    halfW,
    vRowH,
    [
      { label: 'Frecuencia cardíaca (F/C)', value: sheet.valoracion.fc, span: 6, mono: true },
      { label: 'Frecuencia resp. (F/R)', value: sheet.valoracion.fr, span: 6, mono: true },
    ],
    { bottomBorder: true },
  );
  vy += vRowH;
  drawGridRow(
    doc,
    marginX,
    vy,
    halfW,
    vRowH,
    [
      { label: 'Tensión arterial (T/A)', value: sheet.valoracion.ta, span: 6, mono: true },
      { label: 'Escala de Glasgow', value: sheet.valoracion.glasgow, span: 6, mono: true },
    ],
    { bottomBorder: true },
  );
  vy += vRowH;
  drawGridRow(doc, marginX, vy, halfW, vRowH, [
    { label: 'Glucosa capilar', value: sheet.valoracion.glucosa, span: 12, mono: true },
  ]);

  // Right Criterios 2x2 grid
  const criterios = [
    [1, sheet.valoracion.criterio1],
    [2, sheet.valoracion.criterio2],
    [3, sheet.valoracion.criterio3],
    [4, sheet.valoracion.criterio4],
  ] as const;

  const cardGap = 3.2;
  const cardW = (halfW - cardGap * 3) / 2;
  const cardH = 12.6;
  criterios.forEach(([num, active], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = marginX + halfW + cardGap + col * (cardW + cardGap);
    const cy = y + s7HeaderH + 2.6 + row * (cardH + 2.8);

    if (active) {
      doc.setFillColor(240, 253, 250);
      doc.setDrawColor(15, 118, 110);
    } else {
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
    }
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, cy, cardW, cardH, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text(`Criterio ${num}`, cx + 3, cy + 7.4);

    drawCheckItem(doc, cx + cardW - 12.5, cy + 7.4, active ? 'Sí' : 'No', active);
  });

  y = s7Y + s7TotalH;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s7Y, contentW, s7TotalH, 1.2, 1.2, 'S');
  y += 5.5;

  // 08. Observaciones Clínicas de Seguimiento (ocupa todo el espacio hasta firmas)
  drawSectionTitle(doc, marginX, y, '08', 'Observaciones Clínicas de Seguimiento');
  y += 1.8;
  const sigY = 249.5;
  const s8Y = y;
  const s8H = Math.max(60, sigY - 11 - s8Y);
  const obs2Text = safePdfText(sheet.valoracion.observaciones);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(obs2Text === '—' ? 180 : 15, obs2Text === '—' ? 190 : 23, obs2Text === '—' ? 204 : 42);
  const obs2Lines = doc.splitTextToSize(obs2Text, contentW - 5) as string[];
  const maxObs2Lines = Math.max(10, Math.floor((s8H - 8) / 4.0));
  obs2Lines.slice(0, maxObs2Lines).forEach((line, idx) => {
    doc.text(line, marginX + 2.5, y + 6.0 + idx * 4.0);
  });
  y += s8H;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, s8Y, contentW, s8H, 1.2, 1.2, 'S');

  // Firmas
  const sigGap = 8;
  const sigW = (contentW - sigGap * 2) / 3;
  const sigs = [
    [sheet.personal.operador || 'Operador de Ambulancia', 'Operador'],
    [
      sheet.personal.medico || sheet.personal.medicoValora || 'Médico / Paramédico',
      'Médico / Atención Prehospitalaria',
    ],
    [sheet.reporte.medicoRecibe || 'Médico Receptor en Hospital', 'Sello y Firma de Recepción'],
  ] as const;

  sigs.forEach(([name, role], idx) => {
    const sx = marginX + idx * (sigW + sigGap);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.line(sx, sigY, sx + sigW, sigY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(30, 41, 59);
    const nameLines = doc.splitTextToSize(name, sigW) as string[];
    doc.text(nameLines[0] || '', sx + sigW / 2, sigY + 4.0, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(role, sx + sigW / 2, sigY + 7.5, { align: 'center' });
  });

  drawSheetFooter(doc, marginX, contentW);

  const fileSlug = sanitizeFilename(sheet.folio || `Hoja_${sheet.fecha || 'ISSSTEMERGENCIAS'}`);
  doc.save(`${fileSlug}.pdf`);
}

export async function downloadExecutiveReportPdf(
  report: ExecutiveReportSummary,
  filterSummary: string,
): Promise<void> {
  const [isssteLogo, emblemLogo] = await Promise.all([
    loadImageData('/assets/aistudio/image_b0d1f231.png'),
    loadImageData('/assets/aistudio/image_8ccd4cc0.png'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
    compress: true,
  });

  const pageW = 215.9;
  const marginX = 12;
  const contentW = pageW - marginX * 2;
  let y = 10;

  drawContainedImage(doc, isssteLogo, marginX, y, 42, 11, 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('ISSSTEMERGENCIAS', marginX + contentW / 2, y + 4.5, { align: 'center' });
  doc.setFontSize(9);
  doc.setTextColor(19, 78, 74);
  doc.text('Reporte Ejecutivo Operativo', marginX + contentW / 2, y + 8.5, { align: 'center' });
  drawContainedImage(doc, emblemLogo, marginX + contentW - 12, y - 0.5, 12, 12, 'right');

  y += 14;
  doc.setDrawColor(19, 78, 74);
  doc.setLineWidth(0.55);
  doc.line(marginX, y, marginX + contentW, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const filterLines = doc.splitTextToSize(`Filtros: ${filterSummary}`, contentW) as string[];
  doc.text(filterLines, marginX, y);
  y += filterLines.length * 3.8 + 3;

  // KPI strip
  const kpis = [
    ['Servicios Totales', String(report.totalServices)],
    ['Completados', `${report.completedCount} (${report.completionRate.toFixed(1)}%)`],
    ['Kilómetros Recorridos', `${report.totalKm.toLocaleString('es-MX')} km`],
    ['Promedio Km/Servicio', `${report.avgKm.toFixed(1)} km`],
  ] as const;

  const kpiGap = 3;
  const kpiW = (contentW - kpiGap * 3) / 4;
  kpis.forEach(([lbl, val], idx) => {
    const kx = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(kx, y, kpiW, 13, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(lbl, kx + 2.5, y + 4.5);
    doc.setFont('courier', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(val, kx + 2.5, y + 10);
  });
  y += 18;

  const drawBreakdownTable = (title: string, rows: StatBucket[]) => {
    if (y > 240) {
      doc.addPage('letter', 'portrait');
      y = 14;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(title, marginX, y);
    y += 2;

    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y, contentW, 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('Concepto', marginX + 2, y + 3.8);
    doc.text('Servicios', marginX + contentW - 38, y + 3.8, { align: 'right' });
    doc.text('%', marginX + contentW - 22, y + 3.8, { align: 'right' });
    doc.text('Km', marginX + contentW - 2, y + 3.8, { align: 'right' });
    y += 5.5;

    const topRows = rows.slice(0, 10);
    if (topRows.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(148, 163, 184);
      doc.text('Sin registros en esta categoría.', marginX + 2, y + 4);
      y += 8;
      return;
    }

    for (const r of topRows) {
      if (y > 262) {
        doc.addPage('letter', 'portrait');
        y = 14;
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + 5.2, marginX + contentW, y + 5.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(15, 23, 42);
      const displayLabel = r.secondary ? `${r.label} (${r.secondary})` : r.label;
      const clipped = (doc.splitTextToSize(displayLabel, contentW - 48) as string[])[0] || displayLabel;
      doc.text(clipped, marginX + 2, y + 3.7);
      doc.setFont('courier', 'normal');
      doc.text(String(r.count), marginX + contentW - 38, y + 3.7, { align: 'right' });
      doc.text(`${r.percent.toFixed(1)}%`, marginX + contentW - 22, y + 3.7, { align: 'right' });
      doc.text(r.totalKm.toLocaleString('es-MX'), marginX + contentW - 2, y + 3.7, { align: 'right' });
      y += 5.2;
    }
    y += 5;
  };

  drawBreakdownTable('01. Servicios por Alcaldía / Municipio', report.byDelegacion);
  drawBreakdownTable('02. Servicios por Colonia', report.byColonia);
  drawBreakdownTable('03. Principales Diagnósticos / Padecimientos', report.byPadecimiento);
  drawBreakdownTable('04. Clasificación CIE-10', report.byCie10);
  drawBreakdownTable('05. Procedimientos CIE-9', report.byCie9);
  drawBreakdownTable('06. Hospitales de Destino', report.byDestino);
  drawBreakdownTable('07. Servicios por Base de Ambulancias', report.byBase);
  drawBreakdownTable('08. Servicios por Turno', report.byTurno);
  drawBreakdownTable('09. Servicios por Médico', report.byMedico);
  drawBreakdownTable('10. Servicios por Ambulancia', report.byAmbulancia);

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`Reporte_Ejecutivo_ISSSTEMERGENCIAS_${dateTag}.pdf`);
}
