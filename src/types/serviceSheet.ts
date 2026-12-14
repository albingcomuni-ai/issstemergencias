export type TipoServicio = 'Urgencia' | 'Valoración' | 'Traslado' | 'Evento' | 'Otro';
export type ServiceStatus = 'borrador' | 'completado' | 'cancelado';
export type SexoPaciente = '' | 'M' | 'F' | 'Otro';

export const TIPO_SERVICIO_OPTIONS: TipoServicio[] = [
  'Urgencia',
  'Valoración',
  'Traslado',
  'Evento',
  'Otro',
];

export const ISSSTE_BASES_AMBULANCIAS: string[] = [
  'Base Central',
  'Base Norte',
  'Base Sur',
  'Base Oriente',
  'Base Poniente',
  'Base Lindavista',
  'Base Zaragoza',
  'Base Tacuba',
  'Base Xochimilco',
  'Base Tlalpan',
  'Base Cuautitlán',
  'Base Ecatepec',
];

export const FIELD_LIMITS = {
  folio: 120,
  fecha: 20,
  hora: 20,
  pacienteNombre: 120,
  ambulancia: 40,
  edad: 20,
  tel: 30,
  umf: 120,
  calle: 160,
  colonia: 120,
  entre: 120,
  referencia: 200,
  delegacionMunicipio: 120,
  codigoPostal: 12,
  ciudad: 80,
  estado: 80,
  solicita: 120,
  parentesco: 60,
  hospital: 140,
  cargo: 80,
  probableDx: 250,
  cie10: 140,
  cie9: 140,
  vitalShort: 24,
  estadoPaciente: 160,
  numResponsiva: 60,
  destinoTraslado: 160,
  staffName: 120,
  baseAtiende: 80,
  turno: 40,
  otro: 80,
  kmStr: 20,
  timeStr: 20,
  cubriendo: 60,
  nivelCombustible: 30,
  o2Text: 40,
  o2Nivel: 20,
  condiciones: 240,
  canceladoPor: 140,
  observaciones1: 1200,
  personalValora: 500,
  valVital: 30,
  glasgow: 20,
  observaciones2: 2000,
} as const;

export interface PacienteInfo {
  edad: string;
  sexo: SexoPaciente;
  telCasa: string;
  telCel: string;
  umf: string;
}

export interface DomicilioInfo {
  calle: string;
  colonia: string;
  entre: string;
  y: string;
  referencia: string;
  delegacionMunicipio: string;
  codigoPostal: string;
  ciudad: string;
  estado: string;
}

export interface ReporteInfo {
  solicita: string;
  parentesco: string;
  hospital: string;
  cargo: string;
  tel: string;
  probableDx: string;
  cie10?: string;
  cie9?: string;
  ta: string;
  fc: string;
  temp: string;
  fr: string;
  glucosa: string;
  estadoPaciente: string;
  intubado: boolean;
  aminas: boolean;
  spo2: string;
  medicoAutoriza: string;
  cargoAutoriza: string;
  medicoRecibe: string;
  area: string;
  numResponsiva: string;
  nombreMedico: string;
  destinoTraslado: string;
  liberacionMp: boolean;
}

export interface PersonalInfo {
  operador: string;
  medico: string;
  paramedico: string;
  enfermero: string;
  baseAtiende: string;
  turno: string;
  otro: string;
  radioOperador: string;
  medicoValora: string;
}

export interface UnidadInfo {
  kmSalida: string;
  kmLlegada: string;
  llamadaBase: string;
  cubriendo: string;
  escena: string;
  traslado: string;
  hospital: string;
  disponibilidad: string;
  llegadaBase: string;
  nivelCombustible: string;
  o2Fijo: string;
  o2FijoNivel: string;
  o2Portatil: string;
  o2PortatilNivel: string;
  condiciones: string;
}

export interface CierreInfo {
  canceladoPor: string;
  seQuedoCamilla: boolean;
  observaciones: string;
}

export interface ValoracionInfo {
  personalValora: string;
  fc: string;
  fr: string;
  ta: string;
  glasgow: string;
  glucosa: string;
  criterio1: boolean;
  criterio2: boolean;
  criterio3: boolean;
  criterio4: boolean;
  observaciones: string;
}

export interface ServiceSheetDraft {
  id?: string;
  ownerId: string;
  folio: string;
  fecha: string;
  hora: string;
  status: ServiceStatus;
  tipoServicio: TipoServicio[];
  pacienteNombre: string;
  ambulancia: string;
  kmRecorridos: number;
  paciente: PacienteInfo;
  domicilio: DomicilioInfo;
  reporte: ReporteInfo;
  personal: PersonalInfo;
  unidad: UnidadInfo;
  cierre: CierreInfo;
  valoracion: ValoracionInfo;
}

export interface ServiceSheet extends ServiceSheetDraft {
  id: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  baseDefault?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

function clamp(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  return String(val).slice(0, maxLen);
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeStr(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const DEFAULT_FOLIO_BASE = 'Base de Ambulancias';

function sanitizeFolioBase(base?: string | null): string {
  const cleaned = (base ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || DEFAULT_FOLIO_BASE;
}

export function extractFolioSequence(folio?: string | null): number | null {
  if (!folio) return null;
  const match = folio
    .trim()
    .match(/^Issstemergencias-\d{4}-\d{2}-\d{2}-(\d{1,6})(?:-|$)/i);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function formatServiceFolio(
  fecha?: string | null,
  seq: number | string = 1,
  base?: string | null,
): string {
  const cleanFecha = (fecha ?? '').trim() || getTodayDateStr();
  const numericSeq =
    typeof seq === 'number'
      ? seq
      : Number.parseInt(String(seq).replace(/\D/g, ''), 10);
  const safeSeq = Number.isFinite(numericSeq) && numericSeq > 0 ? numericSeq : 1;
  const seqStr = String(safeSeq).padStart(4, '0');
  const cleanBase = sanitizeFolioBase(base);
  return `Issstemergencias-${cleanFecha}-${seqStr}-${cleanBase}`.slice(0, FIELD_LIMITS.folio);
}

export function getNextFolioSequence(
  sheets: Pick<ServiceSheetDraft, 'folio' | 'fecha'>[],
  targetFecha?: string | null,
): number {
  const dateKey = (targetFecha ?? '').trim() || getTodayDateStr();
  let maxSeq = 0;
  for (const s of sheets) {
    const folio = (s.folio ?? '').trim();
    const match = folio.match(/^Issstemergencias-(\d{4}-\d{2}-\d{2})-(\d{1,6})(?:-|$)/i);
    if (match && match[1] === dateKey) {
      const parsed = Number.parseInt(match[2], 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return maxSeq + 1;
}

export function generateSuggestedFolio(options?: {
  fecha?: string;
  seq?: number | string;
  base?: string;
}): string {
  return formatServiceFolio(options?.fecha, options?.seq ?? 1, options?.base);
}

export function createEmptyServiceSheet(
  ownerId: string,
  folio?: string,
  options?: { fecha?: string; seq?: number; base?: string },
): ServiceSheetDraft {
  const fecha = options?.fecha?.trim() || getTodayDateStr();
  const baseAtiende = options?.base?.trim() || '';
  return {
    ownerId,
    folio:
      folio ??
      generateSuggestedFolio({
        fecha,
        seq: options?.seq ?? 1,
        base: baseAtiende,
      }),
    fecha,
    hora: getNowTimeStr(),
    status: 'borrador',
    tipoServicio: [],
    pacienteNombre: '',
    ambulancia: '',
    kmRecorridos: 0,
    paciente: {
      edad: '',
      sexo: '',
      telCasa: '',
      telCel: '',
      umf: '',
    },
    domicilio: {
      calle: '',
      colonia: '',
      entre: '',
      y: '',
      referencia: '',
      delegacionMunicipio: '',
      codigoPostal: '',
      ciudad: '',
      estado: '',
    },
    reporte: {
      solicita: '',
      parentesco: '',
      hospital: '',
      cargo: '',
      tel: '',
      probableDx: '',
      cie10: '',
      cie9: '',
      ta: '',
      fc: '',
      temp: '',
      fr: '',
      glucosa: '',
      estadoPaciente: '',
      intubado: false,
      aminas: false,
      spo2: '',
      medicoAutoriza: '',
      cargoAutoriza: '',
      medicoRecibe: '',
      area: '',
      numResponsiva: '',
      nombreMedico: '',
      destinoTraslado: '',
      liberacionMp: false,
    },
    personal: {
      operador: '',
      medico: '',
      paramedico: '',
      enfermero: '',
      baseAtiende,
      turno: '',
      otro: '',
      radioOperador: '',
      medicoValora: '',
    },
    unidad: {
      kmSalida: '',
      kmLlegada: '',
      llamadaBase: '',
      cubriendo: '',
      escena: '',
      traslado: '',
      hospital: '',
      disponibilidad: '',
      llegadaBase: '',
      nivelCombustible: '',
      o2Fijo: '',
      o2FijoNivel: '100%',
      o2Portatil: '',
      o2PortatilNivel: '100%',
      condiciones: '',
    },
    cierre: {
      canceladoPor: '',
      seQuedoCamilla: false,
      observaciones: '',
    },
    valoracion: {
      personalValora: '',
      fc: '',
      fr: '',
      ta: '',
      glasgow: '',
      glucosa: '',
      criterio1: false,
      criterio2: false,
      criterio3: false,
      criterio4: false,
      observaciones: '',
    },
  };
}

export function createExampleFromPdf(ownerId: string): ServiceSheetDraft {
  const exampleFecha = '2026-12-09';
  const exampleBase = 'Base Norte';
  const base = createEmptyServiceSheet(
    ownerId,
    formatServiceFolio(exampleFecha, 1, exampleBase),
    { fecha: exampleFecha, seq: 1, base: exampleBase },
  );
  return {
    ...base,
    tipoServicio: ['Traslado', 'Otro'],
    pacienteNombre: 'Martínez López Carlos',
    ambulancia: 'AMB-042',
    kmRecorridos: 28,
    paciente: {
      edad: '54 años',
      sexo: 'M',
      telCasa: '55-5872-1490',
      telCel: '55-3941-8820',
      umf: 'CUAUTITLAN',
    },
    domicilio: {
      calle: 'Av. 16 de Septiembre #214',
      colonia: 'Centro Urbano',
      entre: 'Calz. Guadalupe',
      y: 'Paseo de la Hacienda',
      referencia: 'Frente a clínica familiar, portón gris',
      delegacionMunicipio: 'Cuautitlán Izcalli',
      codigoPostal: '54700',
      ciudad: 'Cuautitlán',
      estado: 'Estado de México',
    },
    reporte: {
      solicita: 'Dra. Elena Mendoza',
      parentesco: 'Médico tratante',
      hospital: 'H.G.Z. / U.M.F. Cuautitlán',
      cargo: 'Jefa de Urgencias',
      tel: '55-2813-7200',
      probableDx: 'Síndrome coronario agudo en estudio, traslado programado a tercer nivel',
      cie10: 'I20.0 - Angina inestable',
      cie9: '93.96 - Otra oxigenoterapia (mascarilla / puntas nasales)',
      ta: '120/80',
      fc: '84 lpm',
      temp: '36.6 °C',
      fr: '15/min',
      glucosa: '180mg/dl',
      estadoPaciente: 'Consciente, orientado, hemodinámicamente estable',
      intubado: false,
      aminas: false,
      spo2: '96%',
      medicoAutoriza: 'Dr. Roberto Salinas',
      cargoAutoriza: 'Subdirector Médico',
      medicoRecibe: 'Dr. Javier Ortega',
      area: 'Urgencias Adultos',
      numResponsiva: 'RESP-2026-0891',
      nombreMedico: 'Dr. Javier Ortega',
      destinoTraslado: 'Hospital Regional 1° de Octubre ISSSTE',
      liberacionMp: false,
    },
    personal: {
      operador: 'Juan Pérez Ramírez',
      medico: 'Dr. Alejandro Vega',
      paramedico: 'TUM Laura Sánchez',
      enfermero: 'Enf. Mario Torres',
      baseAtiende: 'Base Norte',
      turno: 'Matutino',
      otro: 'Regulación Central',
      radioOperador: 'Operador 16557',
      medicoValora: 'Dr. Alejandro Vega',
    },
    unidad: {
      kmSalida: '48210',
      kmLlegada: '48238',
      llamadaBase: '08:15',
      cubriendo: 'Zona Norte',
      escena: '08:32',
      traslado: '08:50',
      hospital: '09:38',
      disponibilidad: '10:05',
      llegadaBase: '10:42',
      nivelCombustible: '3/4 Tanque',
      o2Fijo: '1,800 PSI',
      o2FijoNivel: '75%',
      o2Portatil: '1,500 PSI',
      o2PortatilNivel: '75%',
      condiciones: 'Unidad limpia, equipo completo y funcional, sin novedades mecánicas.',
    },
    cierre: {
      canceladoPor: '',
      seQuedoCamilla: false,
      observaciones: 'Traslado efectuado sin complicaciones. Se entrega paciente con hoja de referencia y signos vitales estables.',
    },
    valoracion: {
      personalValora: 'Dr. Alejandro Vega / TUM Laura Sánchez — Valoración inicial y monitoreo continuo durante el traslado.',
      fc: '120/80',
      fr: '15/min',
      ta: '120/80',
      glasgow: '15',
      glucosa: '180mg/dl',
      criterio1: true,
      criterio2: true,
      criterio3: true,
      criterio4: true,
      observaciones: 'Paciente tolera traslado en decúbito dorsal a 30°. Monitorización cardíaca continua sin arritmias.',
    },
  };
}

export function sanitizeServiceSheetForSave(
  draft: ServiceSheetDraft,
  ownerId: string,
): Omit<ServiceSheetDraft, 'id'> {
  const allowedTipos = new Set<TipoServicio>(TIPO_SERVICIO_OPTIONS);
  const cleanTipos = Array.from(
    new Set(draft.tipoServicio.filter((t) => allowedTipos.has(t))),
  ).slice(0, 5);

  const kmSalidaNum = Number(draft.unidad.kmSalida);
  const kmLlegadaNum = Number(draft.unidad.kmLlegada);
  const computedKm =
    !Number.isNaN(kmSalidaNum) &&
    !Number.isNaN(kmLlegadaNum) &&
    draft.unidad.kmSalida.trim() !== '' &&
    draft.unidad.kmLlegada.trim() !== '' &&
    kmLlegadaNum >= kmSalidaNum
      ? kmLlegadaNum - kmSalidaNum
      : Number(draft.kmRecorridos) || 0;

  const safeKm = Math.max(0, Math.min(999999, Math.round(computedKm)));
  const cleanSexo: SexoPaciente =
    draft.paciente.sexo === 'M' || draft.paciente.sexo === 'F' || draft.paciente.sexo === 'Otro'
      ? draft.paciente.sexo
      : '';

  return {
    ownerId,
    folio: clamp(draft.folio.trim(), FIELD_LIMITS.folio),
    fecha: clamp(draft.fecha.trim(), FIELD_LIMITS.fecha),
    hora: clamp(draft.hora.trim(), FIELD_LIMITS.hora),
    status:
      draft.status === 'completado' || draft.status === 'cancelado'
        ? draft.status
        : 'borrador',
    tipoServicio: cleanTipos,
    pacienteNombre: clamp(draft.pacienteNombre, FIELD_LIMITS.pacienteNombre),
    ambulancia: clamp(draft.ambulancia, FIELD_LIMITS.ambulancia),
    kmRecorridos: safeKm,
    paciente: {
      edad: clamp(draft.paciente.edad, FIELD_LIMITS.edad),
      sexo: cleanSexo,
      telCasa: clamp(draft.paciente.telCasa, FIELD_LIMITS.tel),
      telCel: clamp(draft.paciente.telCel, FIELD_LIMITS.tel),
      umf: clamp(draft.paciente.umf, FIELD_LIMITS.umf),
    },
    domicilio: {
      calle: clamp(draft.domicilio.calle, FIELD_LIMITS.calle),
      colonia: clamp(draft.domicilio.colonia, FIELD_LIMITS.colonia),
      entre: clamp(draft.domicilio.entre, FIELD_LIMITS.entre),
      y: clamp(draft.domicilio.y, FIELD_LIMITS.entre),
      referencia: clamp(draft.domicilio.referencia, FIELD_LIMITS.referencia),
      delegacionMunicipio: clamp(draft.domicilio.delegacionMunicipio, FIELD_LIMITS.delegacionMunicipio),
      codigoPostal: clamp(draft.domicilio.codigoPostal, FIELD_LIMITS.codigoPostal),
      ciudad: clamp(draft.domicilio.ciudad, FIELD_LIMITS.ciudad),
      estado: clamp(draft.domicilio.estado, FIELD_LIMITS.estado),
    },
    reporte: {
      solicita: clamp(draft.reporte.solicita, FIELD_LIMITS.solicita),
      parentesco: clamp(draft.reporte.parentesco, FIELD_LIMITS.parentesco),
      hospital: clamp(draft.reporte.hospital, FIELD_LIMITS.hospital),
      cargo: clamp(draft.reporte.cargo, FIELD_LIMITS.cargo),
      tel: clamp(draft.reporte.tel, FIELD_LIMITS.tel),
      probableDx: clamp(draft.reporte.probableDx, FIELD_LIMITS.probableDx),
      cie10: clamp(draft.reporte.cie10 ?? '', FIELD_LIMITS.cie10),
      cie9: clamp(draft.reporte.cie9 ?? '', FIELD_LIMITS.cie9),
      ta: clamp(draft.reporte.ta, FIELD_LIMITS.vitalShort),
      fc: clamp(draft.reporte.fc, FIELD_LIMITS.vitalShort),
      temp: clamp(draft.reporte.temp, FIELD_LIMITS.vitalShort),
      fr: clamp(draft.reporte.fr, FIELD_LIMITS.vitalShort),
      glucosa: clamp(draft.reporte.glucosa, FIELD_LIMITS.vitalShort),
      estadoPaciente: clamp(draft.reporte.estadoPaciente, FIELD_LIMITS.estadoPaciente),
      intubado: Boolean(draft.reporte.intubado),
      aminas: Boolean(draft.reporte.aminas),
      spo2: clamp(draft.reporte.spo2, FIELD_LIMITS.vitalShort),
      medicoAutoriza: clamp(draft.reporte.medicoAutoriza, FIELD_LIMITS.staffName),
      cargoAutoriza: clamp(draft.reporte.cargoAutoriza, FIELD_LIMITS.cargo),
      medicoRecibe: clamp(draft.reporte.medicoRecibe, FIELD_LIMITS.staffName),
      area: clamp(draft.reporte.area, FIELD_LIMITS.cargo),
      numResponsiva: clamp(draft.reporte.numResponsiva, FIELD_LIMITS.numResponsiva),
      nombreMedico: clamp(draft.reporte.nombreMedico, FIELD_LIMITS.staffName),
      destinoTraslado: clamp(draft.reporte.destinoTraslado, FIELD_LIMITS.destinoTraslado),
      liberacionMp: Boolean(draft.reporte.liberacionMp),
    },
    personal: {
      operador: clamp(draft.personal.operador, FIELD_LIMITS.staffName),
      medico: clamp(draft.personal.medico, FIELD_LIMITS.staffName),
      paramedico: clamp(draft.personal.paramedico, FIELD_LIMITS.staffName),
      enfermero: clamp(draft.personal.enfermero, FIELD_LIMITS.staffName),
      baseAtiende: clamp(draft.personal.baseAtiende, FIELD_LIMITS.baseAtiende),
      turno: clamp(draft.personal.turno, FIELD_LIMITS.turno),
      otro: clamp(draft.personal.otro, FIELD_LIMITS.otro),
      radioOperador: clamp(draft.personal.radioOperador, FIELD_LIMITS.staffName),
      medicoValora: clamp(draft.personal.medicoValora, FIELD_LIMITS.staffName),
    },
    unidad: {
      kmSalida: clamp(draft.unidad.kmSalida, FIELD_LIMITS.kmStr),
      kmLlegada: clamp(draft.unidad.kmLlegada, FIELD_LIMITS.kmStr),
      llamadaBase: clamp(draft.unidad.llamadaBase, FIELD_LIMITS.timeStr),
      cubriendo: clamp(draft.unidad.cubriendo, FIELD_LIMITS.cubriendo),
      escena: clamp(draft.unidad.escena, FIELD_LIMITS.timeStr),
      traslado: clamp(draft.unidad.traslado, FIELD_LIMITS.timeStr),
      hospital: clamp(draft.unidad.hospital, FIELD_LIMITS.timeStr),
      disponibilidad: clamp(draft.unidad.disponibilidad, FIELD_LIMITS.timeStr),
      llegadaBase: clamp(draft.unidad.llegadaBase, FIELD_LIMITS.timeStr),
      nivelCombustible: clamp(draft.unidad.nivelCombustible, FIELD_LIMITS.nivelCombustible),
      o2Fijo: clamp(draft.unidad.o2Fijo, FIELD_LIMITS.o2Text),
      o2FijoNivel: clamp(draft.unidad.o2FijoNivel, FIELD_LIMITS.o2Nivel),
      o2Portatil: clamp(draft.unidad.o2Portatil, FIELD_LIMITS.o2Text),
      o2PortatilNivel: clamp(draft.unidad.o2PortatilNivel, FIELD_LIMITS.o2Nivel),
      condiciones: clamp(draft.unidad.condiciones, FIELD_LIMITS.condiciones),
    },
    cierre: {
      canceladoPor: clamp(draft.cierre.canceladoPor, FIELD_LIMITS.canceladoPor),
      seQuedoCamilla: Boolean(draft.cierre.seQuedoCamilla),
      observaciones: clamp(draft.cierre.observaciones, FIELD_LIMITS.observaciones1),
    },
    valoracion: {
      personalValora: clamp(draft.valoracion.personalValora, FIELD_LIMITS.personalValora),
      fc: clamp(draft.valoracion.fc, FIELD_LIMITS.valVital),
      fr: clamp(draft.valoracion.fr, FIELD_LIMITS.valVital),
      ta: clamp(draft.valoracion.ta, FIELD_LIMITS.valVital),
      glasgow: clamp(draft.valoracion.glasgow, FIELD_LIMITS.glasgow),
      glucosa: clamp(draft.valoracion.glucosa, FIELD_LIMITS.valVital),
      criterio1: Boolean(draft.valoracion.criterio1),
      criterio2: Boolean(draft.valoracion.criterio2),
      criterio3: Boolean(draft.valoracion.criterio3),
      criterio4: Boolean(draft.valoracion.criterio4),
      observaciones: clamp(draft.valoracion.observaciones, FIELD_LIMITS.observaciones2),
    },
  };
}
