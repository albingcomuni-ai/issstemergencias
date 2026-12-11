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
  ServiceSheet,
  ServiceSheetDraft,
  sanitizeServiceSheetForSave,
} from '../types/serviceSheet';
import { OperationType, db, handleFirestoreError } from './firebase';

const SHEETS_COLLECTION = 'serviceSheets';
const USERS_COLLECTION = 'users';

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `${USERS_COLLECTION}/${user.uid}`;
  const ref = doc(db, USERS_COLLECTION, user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Operador').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        baseDefault: 'Base Central',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
