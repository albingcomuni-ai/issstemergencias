import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  LogIn,
  LogOut,
  Menu,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExecutiveReport } from './components/ExecutiveReport';
import { IsssteInstitutionalMark, IssstemergenciasEmblem } from './components/InstitutionalMarks';
import { ManualGuideView } from './components/ManualGuideView';
import { OfficialPrintView } from './components/OfficialPrintView';
import { ServiceRegistry } from './components/ServiceRegistry';
import { ServiceSheetForm } from './components/ServiceSheetForm';
import { auth, googleProvider } from './lib/firebase';
import {
  deleteGeneratedSampleSheets,
  deleteServiceSheet,
  ensureUserProfile,
  importDatabaseJsonToFirestore,
  isGeneratedSampleSheet,
  listServiceSheets,
  saveServiceSheet,
  updateUserBaseDefault,
} from './lib/serviceSheetRepo';
import {
  ISSSTE_BASES_AMBULANCIAS,
  ServiceSheet,
  ServiceSheetDraft,
  ServiceStatus,
  createEmptyServiceSheet,
  createExampleFromPdf,
  generateSuggestedFolio,
  getNextFolioSequence,
  getTodayDateStr,
} from './types/serviceSheet';

type AppView = 'registry' | 'report' | 'editor' | 'print' | 'manual';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('registry');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sheets, setSheets] = useState<ServiceSheet[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);
  const cleanupInFlightRef = useRef(false);
  const [activeDraft, setActiveDraft] = useState<ServiceSheetDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [activeBase, setActiveBase] = useState<string>('Base Central');
  const [savingBase, setSavingBase] = useState(false);
  const [importingDb, setImportingDb] = useState(false);

  const formatOpError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string | null;
        authInfo?: { emailVerified?: boolean | null };
      };
      if (parsed && parsed.error) {
        const pathLabel = parsed.path ? ` en ${parsed.path}` : '';
        const verifyNote =
          parsed.authInfo?.emailVerified === false
            ? ' (tu cuenta requiere correo verificado)'
            : '';
        return `Error de operación (${parsed.operationType || 'base de datos'}${pathLabel}): ${parsed.error}${verifyNote}`;
      }
    } catch {
      // keep raw message
    }
    return raw || 'Ocurrió un error al comunicarse con la base de datos.';
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const isAdmin =
    Boolean(user?.emailVerified) && user?.email === 'albingcomuni@gmail.com';

  const refreshSheets = useCallback(async (uid: string): Promise<ServiceSheet[]> => {
    setLoadingSheets(true);
    setOperationError(null);
    try {
      const items = await listServiceSheets(uid);
      setSheets(items);
      return items;
    } finally {
      setLoadingSheets(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setOperationError(null);
      if (nextUser) {
        ensureUserProfile(nextUser)
          .then((loadedBase) => {
            if (loadedBase) setActiveBase(loadedBase);
          })
          .catch((err) => {
            console.warn('No se pudo sincronizar el perfil del usuario:', err);
          });
        try {
          localStorage.removeItem(`issste_seeded_50_v3_${nextUser.uid}`);
          const items = await refreshSheets(nextUser.uid);
          const userIsAdmin =
            Boolean(nextUser.emailVerified) &&
            nextUser.email === 'albingcomuni@gmail.com';
          const sampleItems = items.filter(
            (item) =>
              isGeneratedSampleSheet(item) &&
              (userIsAdmin || item.status === 'borrador'),
          );
          if (sampleItems.length > 0 && !cleanupInFlightRef.current) {
            cleanupInFlightRef.current = true;
            try {
              const removed = await deleteGeneratedSampleSheets(sampleItems);
              await refreshSheets(nextUser.uid);
              if (removed > 0) {
                setCleanupFeedback(
                  `Se eliminaron ${removed} registros de ejemplo del almacenamiento.`,
                );
              }
            } finally {
              cleanupInFlightRef.current = false;
            }
          }
        } catch (err) {
          setOperationError(formatOpError(err));
        }
      } else {
        setSheets([]);
        setActiveDraft(null);
        setCleanupFeedback(null);
        setView('registry');
      }
    });
    return unsubscribe;
  }, [refreshSheets, formatOpError]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleChangeActiveBase = async (nextBase: string) => {
    setActiveBase(nextBase);
    if (!user) return;
    setSavingBase(true);
    setOperationError(null);
    try {
      const saved = await updateUserBaseDefault(user, nextBase);
      setActiveBase(saved);
    } catch (err) {
      setOperationError(formatOpError(err));
    } finally {
      setSavingBase(false);
    }
  };

  const handleImportDatabaseJson = async (rawJson: string) => {
    if (!user) return;
    setImportingDb(true);
    setOperationError(null);
    setCleanupFeedback(null);
    try {
      const { imported, skippedDuplicates } = await importDatabaseJsonToFirestore(
        rawJson,
        user.uid,
        sheets,
      );
      await refreshSheets(user.uid);
      const dupMsg =
        skippedDuplicates > 0
          ? ` (${skippedDuplicates} duplicado(s) por folio omitidos)`
          : '';
      setCleanupFeedback(
        `Se guardaron ${imported} registro(s) en la base de datos${dupMsg}.`,
      );
    } catch (err) {
      setOperationError(formatOpError(err));
    } finally {
      setImportingDb(false);
    }
  };

  const handleCreateNew = (overrideBase?: string) => {
    if (!user) return;
    setSaveFeedback(null);
    const today = getTodayDateStr();
    const nextSeq = getNextFolioSequence(sheets, today);
    const targetBase = (overrideBase ?? activeBase).trim() || 'Base Central';
    setActiveDraft(
      createEmptyServiceSheet(user.uid, undefined, {
        fecha: today,
        seq: nextSeq,
        base: targetBase,
      }),
    );
    setView('editor');
    setMobileMenuOpen(false);
  };

  const handleCreateSample = () => {
    if (!user) return;
    setSaveFeedback(null);
    setActiveDraft(createExampleFromPdf(user.uid));
    setView('editor');
    setMobileMenuOpen(false);
  };

  const handleOpenSheet = (sheet: ServiceSheet) => {
    setSaveFeedback(null);
    setActiveDraft({ ...sheet });
    setView('editor');
    setMobileMenuOpen(false);
  };

  const handlePrintSheet = (sheet: ServiceSheet) => {
    setActiveDraft({ ...sheet });
    setView('print');
    setMobileMenuOpen(false);
  };

  const handleDuplicateSheet = (source: ServiceSheetDraft) => {
    if (!user) return;
    const { id: _oldId, ...rest } = source as ServiceSheet;
    const today = getTodayDateStr();
    const nextSeq = getNextFolioSequence(sheets, today);
    setSaveFeedback(null);
    setActiveDraft({
      ...rest,
      ownerId: user.uid,
      fecha: today,
      folio: generateSuggestedFolio({
        fecha: today,
        seq: nextSeq,
        base: rest.personal?.baseAtiende,
      }),
      status: 'borrador',
    });
    setView('editor');
    setMobileMenuOpen(false);
  };

  const handleSaveDraft = async (targetStatus?: ServiceStatus) => {
    if (!user || !activeDraft) return;
    setSaving(true);
    setSaveFeedback(null);
    setOperationError(null);
    try {
      const nextDraft: ServiceSheetDraft = {
        ...activeDraft,
        status: targetStatus ?? activeDraft.status,
      };
      const savedId = await saveServiceSheet(nextDraft, user.uid);
      const updatedDraft: ServiceSheetDraft = { ...nextDraft, id: savedId };
      setActiveDraft(updatedDraft);
      await refreshSheets(user.uid);
      const targetBase = updatedDraft.personal?.baseAtiende?.trim();
      const baseNote = targetBase ? ` (${targetBase})` : '';
      setSaveFeedback(
        updatedDraft.status === 'completado'
          ? `Hoja de servicio finalizada y guardada en la base de datos${baseNote}.`
          : updatedDraft.status === 'cancelado'
            ? `Hoja de servicio marcada como cancelada y guardada${baseNote}.`
            : `Borrador guardado en la base de datos${baseNote}.`,
      );
    } catch (err) {
      setOperationError(formatOpError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSheet = async (sheetId: string) => {
    if (!user) return;
    setOperationError(null);
    try {
      await deleteServiceSheet(sheetId);
      if (activeDraft?.id === sheetId) {
        setActiveDraft(null);
        setView('registry');
      }
      await refreshSheets(user.uid);
    } catch (err) {
      setOperationError(formatOpError(err));
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Cargando plataforma ISSSTEMERGENCIAS...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              ISSSTEMERGENCIAS
            </span>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <span className="whitespace-nowrap shrink-0">Hoja de Servicio</span>
              <span className="whitespace-nowrap shrink-0">Valoración Clínica</span>
              <span className="whitespace-nowrap shrink-0">Control de Unidades</span>
              <span className="whitespace-nowrap shrink-0">Impresión Oficial</span>
            </nav>
            <button
              type="button"
              onClick={handleSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Iniciar sesión
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-8 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 mb-3">
                  Instituto de Seguridad y Servicios Sociales de los Trabajadores del Estado
                </div>
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight leading-tight mb-4 [text-wrap:balance]">
                  Formato Digital de Hoja de Servicio
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  Captura, consulta y emite el formato oficial de dos páginas de ISSSTEMERGENCIAS. Registra datos del paciente, domicilio, signos vitales, tripulación, telemetría de ambulancia y valoración del servicio con almacenamiento seguro en la nube.
                </p>

                <div className="border-t border-slate-200 pt-5 space-y-2.5 text-sm text-slate-700">
                  <div>01. Registro completo de Paciente, Domicilio y Reporte Clínico</div>
                  <div>02. Cálculo automático de kilometraje y bitácora de horarios</div>
                  <div>03. Valoración de seguimiento (Glasgow, signos vitales y criterios 1–4)</div>
                  <div>04. Impresión oficial exacta en formato carta de dos páginas</div>
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-sm font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Iniciar sesión con Google</span>
                </button>
                {authError && (
                  <p className="mt-3 text-xs text-red-700">{authError}</p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-8 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <IsssteInstitutionalMark />
                <IssstemergenciasEmblem className="h-12 w-12" />
              </div>

              <div className="my-6 space-y-3 text-xs text-slate-600">
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span>Formato</span>
                  <span className="font-mono text-slate-900">Hoja de Servicio · 2 Páginas</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span>Secciones</span>
                  <span className="font-mono text-slate-900">5 Módulos Clínico-Operativos</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span>Exportación</span>
                  <span className="font-mono text-slate-900">PDF Imprimible · CSV</span>
                </div>
                <div className="flex justify-between">
                  <span>Red Radio</span>
                  <span className="font-mono text-slate-900">26079 · Nte 16557 · Ote 16845</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 leading-relaxed">
                Av. San Fernando N° 15, Colonia Toriello Guerra, Tlalpan, C.P. 14050, México, D.F.
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const currentPrintTarget: ServiceSheetDraft =
    activeDraft ?? createEmptyServiceSheet(user.uid);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {mapsQuotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Bar Contract: 3 zonas separadas por gap-8 */}
      <header className="no-print bg-white border-b border-slate-200 px-6 py-3.5 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
              aria-label="Abrir menú"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setView('registry')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              ISSSTEMERGENCIAS
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setView('registry')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'registry' ? 'text-teal-900 font-semibold underline underline-offset-4' : ''
              }`}
            >
              Registro
            </button>
            <button
              type="button"
              onClick={() => setView('report')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'report' ? 'text-teal-900 font-semibold underline underline-offset-4' : ''
              }`}
            >
              Reporte Ejecutivo
            </button>
            <button
              type="button"
              onClick={() => handleCreateNew()}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'editor' && !activeDraft?.id
                  ? 'text-teal-900 font-semibold underline underline-offset-4'
                  : ''
              }`}
            >
              Nueva Hoja
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activeDraft && sheets.length > 0) {
                  setActiveDraft({ ...sheets[0] });
                }
                setView('print');
              }}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'print' ? 'text-teal-900 font-semibold underline underline-offset-4' : ''
              }`}
            >
              Vista Oficial
            </button>
            <button
              type="button"
              onClick={() => setView('manual')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'manual' ? 'text-teal-900 font-semibold underline underline-offset-4' : ''
              }`}
            >
              Manual y Video
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cerrar Sesión
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleCreateNew()}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-900 rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Nueva Hoja
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        {/* Sidebar de escritorio */}
        <aside
          className={`no-print ${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 flex bg-white shadow-lg' : 'hidden'
          } lg:static lg:flex w-[260px] shrink-0 bg-white border-r border-slate-200 p-5 flex-col justify-between`}
        >
          <div className="space-y-6">
            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1">Operador activo</div>
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {user.displayName || 'Personal ISSSTE'}
                </div>
                <div className="text-xs text-slate-500 truncate">{user.email}</div>
              </div>

              <div>
                <label
                  htmlFor="sidebar-active-base"
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  Base de asignación predeterminada
                </label>
                <select
                  id="sidebar-active-base"
                  disabled={savingBase}
                  value={
                    ISSSTE_BASES_AMBULANCIAS.includes(activeBase)
                      ? activeBase
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      void handleChangeActiveBase(e.target.value);
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-800/20 focus:border-teal-800"
                >
                  {ISSSTE_BASES_AMBULANCIAS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  {!ISSSTE_BASES_AMBULANCIAS.includes(activeBase) && (
                    <option value="__custom__">{activeBase}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setView('registry');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  view === 'registry'
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span className="truncate">Registro de Hojas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('report');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  view === 'report'
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span className="truncate">Reporte Ejecutivo</span>
              </button>
              <button
                type="button"
                onClick={() => handleCreateNew()}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  view === 'editor'
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FilePlus2 className="w-4 h-4 shrink-0" />
                <span className="truncate">Hoja de Servicio</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!activeDraft && sheets.length > 0) {
                    setActiveDraft({ ...sheets[0] });
                  }
                  setView('print');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  view === 'print'
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span className="truncate">Vista Oficial / Imprimir</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('manual');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  view === 'manual'
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">Manual y Video</span>
              </button>
            </div>

            <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 space-y-1.5">
              <div className="font-semibold text-slate-800">Central de Radio y Teléfonos</div>
              <div className="font-mono tabular-nums">Red Radio: 26079</div>
              <div className="font-mono tabular-nums">Norte: 16557 · Oriente: 16845</div>
              <div className="font-mono tabular-nums">55-28-13-72 / 55-28-13-82</div>
              <div className="font-mono tabular-nums">55-28-13-90 / 55-28-14-01</div>
              <div className="font-mono tabular-nums">Fax: 55-28-24-21</div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 mt-6">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>

        {/* Área principal */}
        <main className="flex-1 min-w-0 p-6 lg:p-8">
          <div className="max-w-[1140px] mx-auto space-y-5">
            {operationError && (
              <div className="no-print bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-red-900">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                  <span className="break-words">{operationError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (user) {
                        void refreshSheets(user.uid).catch((err) =>
                          setOperationError(formatOpError(err)),
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-red-900 bg-white border border-red-300 rounded hover:bg-red-100 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reintentar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOperationError(null)}
                    aria-label="Cerrar alerta"
                    className="p-1 text-red-700 hover:text-red-950 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
            {cleanupFeedback && !operationError && (
              <div className="no-print bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{cleanupFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCleanupFeedback(null)}
                  aria-label="Cerrar aviso"
                  className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {view === 'registry' && (
              <ServiceRegistry
                sheets={sheets}
                loading={loadingSheets}
                activeBase={activeBase}
                importingDb={importingDb}
                onCreateNew={handleCreateNew}
                onCreateSample={handleCreateSample}
                onOpenSheet={handleOpenSheet}
                onPrintSheet={handlePrintSheet}
                onDuplicateSheet={handleDuplicateSheet}
                onDeleteSheet={handleDeleteSheet}
                onImportDatabaseJson={handleImportDatabaseJson}
                isAdmin={isAdmin}
              />
            )}

            {view === 'report' && (
              <ExecutiveReport
                sheets={sheets}
                loading={loadingSheets}
                onCreateNew={() => handleCreateNew()}
                onCreateSample={handleCreateSample}
              />
            )}

            {view === 'editor' && activeDraft && (
              <ServiceSheetForm
                draft={activeDraft}
                existingSheets={sheets}
                onChange={setActiveDraft}
                onSave={handleSaveDraft}
                onPrintPreview={() => setView('print')}
                onDuplicate={() => handleDuplicateSheet(activeDraft)}
                onCancelEdit={() => setView('registry')}
                saving={saving}
                isAdmin={isAdmin}
                saveFeedback={saveFeedback}
              />
            )}

            {view === 'print' && (
              <OfficialPrintView
                sheet={currentPrintTarget}
                onBack={() => setView(activeDraft ? 'editor' : 'registry')}
              />
            )}

            {view === 'manual' && (
              <ManualGuideView
                onOpenExampleInEditor={handleCreateSample}
                onOpenExamplePrint={() => {
                  if (!user) return;
                  setSaveFeedback(null);
                  setActiveDraft(createExampleFromPdf(user.uid));
                  setView('print');
                  setMobileMenuOpen(false);
                }}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
