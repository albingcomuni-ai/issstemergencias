/**
 * Security rules verification specification for ISSSTEMERGENCIAS Hoja de Servicio.
 * Tests the Dirty Dozen payloads against firestore.rules when running with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: string;
  title: string;
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    title: 'Unauthenticated Read/Write',
    expected: 'PERMISSION_DENIED',
    description: 'Anonymous/null auth context attempting get, list, or create on serviceSheets/{sheetId}.',
  },
  {
    id: 'DD-02',
    title: 'Unverified Email Spoofing',
    expected: 'PERMISSION_DENIED',
    description: 'Token claiming admin email with email_verified: false rejected by isVerified() gate.',
  },
  {
    id: 'DD-03',
    title: 'Identity Spoofing on Create',
    expected: 'PERMISSION_DENIED',
    description: 'Authenticated user A creating a sheet with ownerId set to user B.',
  },
  {
    id: 'DD-04',
    title: 'Cross-Owner Read (PII Leak)',
    expected: 'PERMISSION_DENIED',
    description: 'User B requesting get on User A serviceSheet containing patient phone and address.',
  },
  {
    id: 'DD-05',
    title: 'Blanket List Query',
    expected: 'PERMISSION_DENIED',
    description: 'Querying serviceSheets without scoping where("ownerId", "==", uid).',
  },
  {
    id: 'DD-06',
    title: 'Shadow / Ghost Field Injection',
    expected: 'PERMISSION_DENIED',
    description: 'Adding unapproved top-level field such as isApprovedByDirector: true.',
  },
  {
    id: 'DD-07',
    title: 'Nested Map Ghost Field',
    expected: 'PERMISSION_DENIED',
    description: 'Injecting unexpected key inside nested paciente/reporte/unidad maps.',
  },
  {
    id: 'DD-08',
    title: 'Resource Exhaustion (1MB String / Long ID)',
    expected: 'PERMISSION_DENIED',
    description: 'Submitting oversized folio (>40 chars) or sheetId (>128 chars).',
  },
  {
    id: 'DD-09',
    title: 'Array Poisoning',
    expected: 'PERMISSION_DENIED',
    description: 'Passing invalid values or >5 entries in tipoServicio.',
  },
  {
    id: 'DD-10',
    title: 'Client Timestamp Forgery',
    expected: 'PERMISSION_DENIED',
    description: 'Supplying a forged createdAt/updatedAt timestamp not equal to request.time.',
  },
  {
    id: 'DD-11',
    title: 'Terminal State Tampering',
    expected: 'PERMISSION_DENIED',
    description: 'Non-admin owner attempting to update a sheet whose status is completado or cancelado.',
  },
  {
    id: 'DD-12',
    title: 'Privilege Escalation on Profile',
    expected: 'PERMISSION_DENIED',
    description: 'User inserting role: "admin" or isAdmin: true into users/{uid}.',
  },
];
