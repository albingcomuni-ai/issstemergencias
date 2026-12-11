# Security Specification — ISSSTEMERGENCIAS Hoja de Servicio

## 1. Data Invariants

1. **Ownership & PII Isolation**: Every `serviceSheets/{sheetId}` document stores patient PII (`pacienteNombre`, `paciente`, `domicilio`). Only the owning authenticated and email-verified user (`ownerId == request.auth.uid`) or a verified administrator may `get`, `list`, `create`, `update`, or `delete` a service sheet.
2. **Profile Isolation**: `users/{userId}` documents contain user email addresses and may only be read or written by the matching user (`request.auth.uid == userId`) or an administrator. Self-assigned roles or privilege fields are forbidden.
3. **Strict Schema & Bounds**: Every string field has an explicit `.size() <= MAX` bound, every nested map enforces `keys().hasAll(...) && keys().hasOnly(...)`, and `tipoServicio` is bounded (`size() <= 5`) and restricted via `hasOnly(['Urgencia', 'Valoración', 'Traslado', 'Evento', 'Otro'])`.
4. **Immutable Ownership & Server Timestamps**: `ownerId` and `createdAt` are immutable after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
5. **Terminal State Locking**: Once a `serviceSheet` transitions to `'completado'` or `'cancelado'`, standard owners cannot modify it directly (preserving clinical/dispatch audit integrity); only verified administrators may override or reopen a finalized sheet.
6. **Path ID Hardening**: All single-document operations validate `{userId}` and `{sheetId}` against `^[a-zA-Z0-9_\-]+$` with `size() <= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Read/Write**: `request.auth == null` attempting `get`/`list`/`create` on `serviceSheets` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: `request.auth.token.email == 'albingcomuni@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A creates `serviceSheets/sheet_1` with `ownerId: 'user_B'` -> `PERMISSION_DENIED`.
4. **Cross-Owner Read (PII Leak)**: User B attempts `get` on User A's `serviceSheets/sheet_A` -> `PERMISSION_DENIED`.
5. **Blanket List Query**: User B runs `list` on `serviceSheets` without filtering `ownerId == userB` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User A creates or updates `serviceSheets` with extra field `isApprovedByDirector: true` -> `PERMISSION_DENIED`.
7. **Nested Map Ghost Field**: User A injects `paciente.curp: 'FAKE'` inside nested `paciente` map -> `PERMISSION_DENIED`.
8. **Resource Exhaustion (1MB String)**: User A submits `folio` with 5,000 characters or `sheetId` with 200 characters -> `PERMISSION_DENIED`.
9. **Array Poisoning**: User A submits `tipoServicio: ['Urgencia', 'MaliciousType']` or 6 elements -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: User A creates a sheet with `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
11. **Terminal State Tampering**: User A updates a sheet whose existing `status` is `'completado'` -> `PERMISSION_DENIED`.
12. **Privilege Escalation on Profile**: User A inserts `role: 'admin'` or `isAdmin: true` into `users/{userA}` -> `PERMISSION_DENIED`.

## 3. Verification Test Runner

See `firestore.rules.test.ts` for the complete security verification suite covering all 12 adversarial payloads.
