import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  ServiceSheet,
  ServiceSheetDraft,
  createEmptyServiceSheet,
  sanitizeServiceSheetForSave,
} from '../types/serviceSheet';
import { OperationType, db, handleFirestoreError } from './firebase';

const SHEETS_COLLECTION = 'serviceSheets';
const USERS_COLLECTION = 'users';

export async function ensureUserProfile(user: User): Promise<string> {
  const path = `${USERS_COLLECTION}/${user.uid}`;
  const ref = doc(db, USERS_COLLECTION, user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const defaultBase = 'Base Central';
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Operador').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        baseDefault: defaultBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return defaultBase;
    }
    const data = snap.data() as { baseDefault?: string } | undefined;
    return (data?.baseDefault || '').trim() || 'Base Central';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserBaseDefault(
  user: User,
  baseName: string,
): Promise<string> {
  const cleanBase = baseName.replace(/\s+/g, ' ').trim().slice(0, FIELD_LIMITS.baseAtiende) || 'Base Central';
  const path = `${USERS_COLLECTION}/${user.uid}`;
  const ref = doc(db, USERS_COLLECTION, user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Operador').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        baseDefault: cleanBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        baseDefault: cleanBase,
        updatedAt: serverTimestamp(),
      });
    }
    return cleanBase;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function extractSortMillis(sheet: ServiceSheet): number {
  const ts = sheet.updatedAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  if (ts && typeof ts.seconds === 'number') {
    return ts.seconds * 1000;
  }
  const parsed = Date.parse(`${sheet.fecha || '1970-01-01'}T${sheet.hora || '00:00'}:00`);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export async function listServiceSheets(uid: string): Promise<ServiceSheet[]> {
  try {
    const q = query(
      collection(db, SHEETS_COLLECTION),
      where('ownerId', '==', uid),
      limit(500),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => ({
        ...(d.data() as Omit<ServiceSheet, 'id'>),
        id: d.id,
      }))
      .sort((a, b) => {
        const diff = extractSortMillis(b) - extractSortMillis(a);
        if (diff !== 0) return diff;
        const dateA = `${a.fecha} ${a.hora}`;
        const dateB = `${b.fecha} ${b.hora}`;
        return dateB.localeCompare(dateA);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SHEETS_COLLECTION);
  }
}

export async function saveServiceSheet(
  draft: ServiceSheetDraft,
  uid: string,
): Promise<string> {
  const sanitized = sanitizeServiceSheetForSave(draft, uid);

  if (draft.id) {
    const path = `${SHEETS_COLLECTION}/${draft.id}`;
    const ref = doc(db, SHEETS_COLLECTION, draft.id);
    try {
      const { ownerId: _ignoredOwner, ...updatable } = sanitized;
      await updateDoc(ref, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
      return draft.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const newRef = doc(collection(db, SHEETS_COLLECTION));
    const path = `${SHEETS_COLLECTION}/${newRef.id}`;
    try {
      await setDoc(newRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return newRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function deleteServiceSheet(sheetId: string): Promise<void> {
  const path = `${SHEETS_COLLECTION}/${sheetId}`;
  try {
    await deleteDoc(doc(db, SHEETS_COLLECTION, sheetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function isGeneratedSampleSheet(sheet: ServiceSheet): boolean {
  return (
    sheet.personal?.radioOperador === 'Operador 26079' &&
    sheet.domicilio?.referencia === 'Casa fachada clara, acceso principal' &&
    sheet.valoracion?.observaciones ===
      'Monitorización de signos vitales continua durante el trayecto.' &&
    /^RESP-2026-\d+$/.test(sheet.reporte?.numResponsiva || '')
  );
}

export async function deleteGeneratedSampleSheets(
  sheets: ServiceSheet[],
): Promise<number> {
  if (sheets.length === 0) return 0;

  const concurrency = 5;
  let deleted = 0;

  for (let start = 0; start < sheets.length; start += concurrency) {
    const chunk = sheets.slice(start, start + concurrency);
    await Promise.all(
      chunk.map(async (sheet) => {
        const path = `${SHEETS_COLLECTION}/${sheet.id}`;
        try {
          await deleteDoc(doc(db, SHEETS_COLLECTION, sheet.id));
          deleted += 1;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }),
    );
  }

  return deleted;
}

export function exportSheetsAsCsv(sheets: ServiceSheet[]): void {
  const headers = [
    'Folio',
    'Fecha',
    'Hora',
    'Estado',
    'Tipo de Servicio',
    'Paciente',
    'Edad',
    'Sexo',
    'UMF',
    'Domicilio',
    'Probable Dx',
    'CIE-10',
    'CIE-9',
    'Hospital',
    'Destino Traslado',
    'Ambulancia',
    'Km Recorridos',
    'Operador',
    'Médico',
    'T/A',
    'F/C',
    'F/R',
    'Glasgow',
    'Glucosa',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = sheets.map((s) => [
    s.folio,
    s.fecha,
    s.hora,
    s.status,
    s.tipoServicio.join(' / '),
    s.pacienteNombre,
    s.paciente.edad,
    s.paciente.sexo,
    s.paciente.umf,
    `${s.domicilio.calle}, ${s.domicilio.colonia}, ${s.domicilio.delegacionMunicipio}`,
    s.reporte.probableDx,
    s.reporte.cie10 || '',
    s.reporte.cie9 || '',
    s.reporte.hospital,
    s.reporte.destinoTraslado,
    s.ambulancia,
    s.kmRecorridos,
    s.personal.operador,
    s.personal.medico,
    s.valoracion.ta || s.reporte.ta,
    s.valoracion.fc || s.reporte.fc,
    s.valoracion.fr || s.reporte.fr,
    s.valoracion.glasgow,
    s.valoracion.glucosa || s.reporte.glucosa,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hojas_servicio_issste_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface DatabaseBackupPayload {
  app: string;
  version: number;
  exportedAt: string;
  activeBase: string;
  totalRecords: number;
  records: Omit<ServiceSheet, 'id' | 'createdAt' | 'updatedAt'>[];
}

export function exportDatabaseJson(sheets: ServiceSheet[], activeBase: string): void {
  const payload: DatabaseBackupPayload = {
    app: 'ISSSTEMERGENCIAS',
    version: 1,
    exportedAt: new Date().toISOString(),
    activeBase,
    totalRecords: sheets.length,
    records: sheets.map((s) => sanitizeServiceSheetForSave(s, s.ownerId)),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `base_datos_issstemergencias_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function importDatabaseJsonToFirestore(
  rawJson: string,
  uid: string,
  existingSheets: ServiceSheet[],
): Promise<{ imported: number; skippedDuplicates: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo seleccionado no contiene un formato JSON válido.');
  }

  const rawRecords: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { records?: unknown[] }).records)
      ? (parsed as { records: unknown[] }).records
      : [];

  if (rawRecords.length === 0) {
    throw new Error('No se encontraron registros válidos dentro del archivo de base de datos.');
  }

  const existingFolios = new Set(
    existingSheets.map((s) => s.folio.trim().toLowerCase()).filter(Boolean),
  );

  let imported = 0;
  let skippedDuplicates = 0;

  for (const item of rawRecords) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Partial<ServiceSheetDraft>;
    const template = createEmptyServiceSheet(uid);
    const merged: ServiceSheetDraft = {
      ...template,
      ...raw,
      id: undefined,
      ownerId: uid,
      paciente: { ...template.paciente, ...(raw.paciente || {}) },
      domicilio: { ...template.domicilio, ...(raw.domicilio || {}) },
      reporte: { ...template.reporte, ...(raw.reporte || {}) },
      personal: { ...template.personal, ...(raw.personal || {}) },
      unidad: { ...template.unidad, ...(raw.unidad || {}) },
      cierre: { ...template.cierre, ...(raw.cierre || {}) },
      valoracion: { ...template.valoracion, ...(raw.valoracion || {}) },
    };

    const folioKey = merged.folio.trim().toLowerCase();
    if (folioKey && existingFolios.has(folioKey)) {
      skippedDuplicates += 1;
      continue;
    }

    await saveServiceSheet(merged, uid);
    if (folioKey) existingFolios.add(folioKey);
    imported += 1;
  }

  return { imported, skippedDuplicates };
}
