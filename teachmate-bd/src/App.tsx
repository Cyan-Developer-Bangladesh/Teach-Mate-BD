import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Calculator,
  Check,
  ClipboardCheck,
  DatabaseBackup,
  FileText,
  FlaskConical,
  History,
  LayoutGrid,
  Loader2,
  Lock,
  Menu,
  Moon,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { AndroidDownloadButton } from './components/AndroidDownloadButton';
import { BrandMark } from './components/BrandMark';
import { ChangelogModal } from './components/ChangelogModal';
import { DashboardView } from './components/DashboardView';
import { ModuleErrorBoundary } from './components/ErrorBoundary';
import {
  LegacyModuleFrame,
  type LegacyBridgeHandle,
} from './components/LegacyModuleFrame';
import { LoginView } from './components/LoginView';
import { PinLockOverlay } from './components/PinLockOverlay';
import { PWAInstallButton } from './components/PWAInstallButton';
import { auth, googleProvider, testConnection } from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useSyncEngine } from './hooks/useSyncEngine';
import { createDefaultAllNamespaces } from './lib/defaults';
import { t } from './lib/i18n';
import {
  createDefaultPlannerData,
  createSamplePlannerData,
  getSavedPinHash,
  hashPin,
  loadPlannerData,
  savePlannerData,
  setSavedPinHash,
  type PlannerData,
  type WorkspaceUiPrefs,
} from './lib/plannerStorage';
import { createSampleAllNamespaces } from './lib/sampleData';
import {
  hasSavedNamespace,
  isValidExamDutiesData,
  isValidLessonsData,
  NAMESPACE_KEYS,
  saveNamespaceLocal,
} from './lib/storage';
import type {
  AllNamespaces,
  ExamDutiesNamespace,
  LessonsNamespace,
  ModuleId,
  SettingsNamespace,
  UnifiedBackup,
} from './types';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch {
      await new Promise((r) => setTimeout(r, 300));
      return await factory();
    }
  });
}

const QuestionProcessorView = lazyWithRetry(() =>
  import('./components/QuestionProcessorView').then((m) => ({
    default: m.QuestionProcessorView,
  }))
);
const AttendanceTrackerView = lazyWithRetry(() =>
  import('./components/AttendanceTrackerView').then((m) => ({
    default: m.AttendanceTrackerView,
  }))
);
const SyllabusTrackerView = lazyWithRetry(() =>
  import('./components/SyllabusTrackerView').then((m) => ({
    default: m.SyllabusTrackerView,
  }))
);
const GradebookFeeView = lazyWithRetry(() =>
  import('./components/GradebookFeeView').then((m) => ({
    default: m.GradebookFeeView,
  }))
);
const QuickToolsView = lazyWithRetry(() =>
  import('./components/QuickToolsView').then((m) => ({
    default: m.QuickToolsView,
  }))
);
const AccountBackupView = lazyWithRetry(() =>
  import('./components/AccountBackupView').then((m) => ({
    default: m.AccountBackupView,
  }))
);

const GUEST_STORAGE_KEY = 'teachmate:guest_active';
const SAMPLE_MODE_KEY = 'teachmate:sample_mode';
const SIMPLE_MODE_KEY = 'teachmate:simple_mode';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [sampleMode, setSampleMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SAMPLE_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [simpleMode, setSimpleMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIMPLE_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [lessonsSubTab, setLessonsSubTab] = useState<'lesson' | 'attendance' | 'syllabus'>('lesson');

  const isOnline = useOnlineStatus();
  const lessonBridgeRef = useRef<LegacyBridgeHandle | null>(null);
  const dutyBridgeRef = useRef<LegacyBridgeHandle | null>(null);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setIsGuest(false);
        try {
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } catch {}
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const uid = sampleMode ? 'sample_demo' : user ? user.uid : 'guest_local';
  const effectiveIsGuest = sampleMode || isGuest;
  const isAuthenticatedOrGuest = Boolean(user || isGuest || sampleMode);

  const sync = useSyncEngine(uid, user, effectiveIsGuest, isOnline);
  const [planner, setPlanner] = useState<PlannerData>(() => loadPlannerData(uid));
  const [pinHash, setPinHashState] = useState<string | null>(() => getSavedPinHash(uid));
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(getSavedPinHash(uid)));

  useEffect(() => {
    setPlanner(loadPlannerData(uid));
    const h = getSavedPinHash(uid);
    setPinHashState(h);
    setIsLocked(Boolean(h));
  }, [uid]);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-large-font', planner.prefs.largeFont);
    document.documentElement.toggleAttribute('data-high-contrast', planner.prefs.highContrast);
  }, [planner.prefs.largeFont, planner.prefs.highContrast]);

  const updatePlanner = useCallback(
    (updater: (prev: PlannerData) => PlannerData) => {
      setPlanner((prev) => {
        const next = updater(prev);
        savePlannerData(uid, next);
        return next;
      });
    },
    [uid]
  );

  const handleUpdateUiPrefs = useCallback(
    (patch: Partial<WorkspaceUiPrefs>) => {
      updatePlanner((prev) => ({ ...prev, prefs: { ...prev.prefs, ...patch } }));
    },
    [updatePlanner]
  );

  const handleSetPin = useCallback(
    async (pin: string) => {
      const h = await hashPin(uid, pin);
      setSavedPinHash(uid, h);
      setPinHashState(h);
    },
    [uid]
  );

  const handleRemovePin = useCallback(() => {
    setSavedPinHash(uid, null);
    setPinHashState(null);
    setIsLocked(false);
  }, [uid]);

  const handleUnlockPin = useCallback(
    async (pin: string) => {
      if (!pinHash) return true;
      const attempt = await hashPin(uid, pin);
      if (attempt === pinHash) {
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [uid, pinHash]
  );

  const lang = sync.data.settings.language;
  const theme = sync.data.settings.theme;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleSimpleMode = () => {
    setSimpleMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIMPLE_MODE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const updateSettings = useCallback(
    (patch: Partial<SettingsNamespace>) => {
      sync.updateNamespace('settings', (prev) => ({ ...prev, ...patch }));
    },
    [sync]
  );

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setIsGuest(false);
      try {
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {}
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEnterGuest = () => {
    setSampleMode(false);
    setIsGuest(true);
    setAuthError(null);
    try {
      localStorage.removeItem(SAMPLE_MODE_KEY);
      localStorage.setItem(GUEST_STORAGE_KEY, '1');
    } catch {}
  };

  const handleEnterSampleMode = useCallback(() => {
    const sample = createSampleAllNamespaces();
    for (const ns of NAMESPACE_KEYS) {
      saveNamespaceLocal('sample_demo', ns, sample[ns]);
    }
    const samplePlanner = createSamplePlannerData();
    savePlannerData('sample_demo', samplePlanner);
    setPlanner(samplePlanner);
    setSampleMode(true);
    setAuthError(null);
    try {
      localStorage.setItem(SAMPLE_MODE_KEY, '1');
    } catch {}
    lessonBridgeRef.current?.importData(sample.lessons);
    dutyBridgeRef.current?.importData(sample.exam_duties);
  }, []);

  const handleExitSampleMode = useCallback(() => {
    setSampleMode(false);
    setActiveModule('dashboard');
    try {
      localStorage.removeItem(SAMPLE_MODE_KEY);
    } catch {}
  }, []);

  const handleStartFreshFromSample = useCallback(() => {
    setSampleMode(false);
    if (!user) {
      setIsGuest(true);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, '1');
      } catch {}
    }
    try {
      localStorage.removeItem(SAMPLE_MODE_KEY);
    } catch {}
    setActiveModule('dashboard');
  }, [user]);

  const handleSignOut = async () => {
    if (user) {
      await signOut(auth);
    }
    setIsGuest(false);
    setSampleMode(false);
    setActiveModule('dashboard');
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      localStorage.removeItem(SAMPLE_MODE_KEY);
    } catch {}
  };

  const handleLessonDataChanged = useCallback(
    (payload: unknown) => {
      if (isValidLessonsData(payload)) {
        sync.updateNamespace('lessons', payload as LessonsNamespace);
      }
    },
    [sync]
  );

  const handleDutyDataChanged = useCallback(
    (payload: unknown) => {
      if (isValidExamDutiesData(payload)) {
        sync.updateNamespace('exam_duties', payload as ExamDutiesNamespace);
      }
    },
    [sync]
  );

  const handleLessonLegacyReady = useCallback(
    (liveData: unknown) => {
      if (!hasSavedNamespace(uid, 'lessons') && isValidLessonsData(liveData)) {
        sync.updateNamespace('lessons', liveData, true);
      }
    },
    [uid, sync]
  );

  const handleDutyLegacyReady = useCallback(
    (liveData: unknown) => {
      if (!hasSavedNamespace(uid, 'exam_duties') && isValidExamDutiesData(liveData)) {
        sync.updateNamespace('exam_duties', liveData, true);
      }
    },
    [uid, sync]
  );

  const handleExportUnified = async (): Promise<UnifiedBackup> => {
    const [latestLessons, latestDuties] = await Promise.all([
      lessonBridgeRef.current
        ? lessonBridgeRef.current.requestExport()
        : Promise.resolve(sync.data.lessons),
      dutyBridgeRef.current
        ? dutyBridgeRef.current.requestExport()
        : Promise.resolve(sync.data.exam_duties),
    ]);

    const merged: AllNamespaces = {
      lessons: isValidLessonsData(latestLessons)
        ? latestLessons
        : sync.data.lessons,
      attendance: sync.data.attendance,
      exam_duties: isValidExamDutiesData(latestDuties)
        ? latestDuties
        : sync.data.exam_duties,
      questions: sync.data.questions,
      grades_fees: sync.data.grades_fees,
      settings: sync.data.settings,
    };

    return {
      app: 'TeachMate BD',
      developer: 'Paradox Developers Bangladesh',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      uid,
      namespaces: merged,
      planner,
    };
  };

  const handleRestoreUnified = async (backup: UnifiedBackup) => {
    await sync.replaceAllNamespaces(backup.namespaces);
    if (backup.planner) {
      setPlanner(backup.planner);
      savePlannerData(uid, backup.planner);
    }
    lessonBridgeRef.current?.importData(backup.namespaces.lessons);
    dutyBridgeRef.current?.importData(backup.namespaces.exam_duties);
  };

  const handleResetWorkspace = () => {
    const fresh = createDefaultAllNamespaces();
    const freshPlanner = createDefaultPlannerData();
    sync.replaceAllNamespaces(fresh);
    setPlanner(freshPlanner);
    savePlannerData(uid, freshPlanner);
    lessonBridgeRef.current?.syncSnapshot(fresh.lessons);
    dutyBridgeRef.current?.syncSnapshot(fresh.exam_duties);
  };

  const navigate = useCallback((id: ModuleId) => {
    setActiveModule(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Desktop keyboard shortcuts: Alt+1 .. Alt+7 to switch modules instantly
  useEffect(() => {
    const order: ModuleId[] = [
      'dashboard',
      'lessons',
      'exam_duties',
      'questions',
      'grades_fees',
      'tools',
      'account',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < order.length) {
        e.preventDefault();
        navigate(order[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] dark:bg-[#0b1120]">
        <div className="flex items-center gap-3">
          <BrandMark size={36} />
          <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
            TeachMate BD
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticatedOrGuest) {
    return (
      <>
        <LoginView
          lang={lang}
          onToggleLang={() => updateSettings({ language: lang === 'en' ? 'bn' : 'en' })}
          onGoogleSignIn={handleGoogleSignIn}
          onGuestMode={handleEnterGuest}
          onSampleMode={handleEnterSampleMode}
          isSigningIn={isSigningIn}
          authError={authError}
        />
      </>
    );
  }

  const navItems: {
    id: ModuleId;
    label: string;
    shortLabel: string;
    step: string;
    icon: React.ReactNode;
    activeClass: string;
    badgeActiveClass: string;
    advanced?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: t(lang, 'dashboard'),
      shortLabel: lang === 'bn' ? 'হোম' : 'Home',
      step: '1',
      icon: <LayoutGrid className="h-4 w-4" />,
      activeClass: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
      badgeActiveClass: 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900',
    },
    {
      id: 'lessons',
      label: t(lang, 'lessons'),
      shortLabel: lang === 'bn' ? 'পাঠ' : 'Lessons',
      step: '2',
      icon: <BookOpen className="h-4 w-4" />,
      activeClass: 'bg-blue-700 text-white dark:bg-blue-600',
      badgeActiveClass: 'bg-white/20 text-white',
    },
    {
      id: 'exam_duties',
      label: t(lang, 'examDuties'),
      shortLabel: lang === 'bn' ? 'পরীক্ষা' : 'Exams',
      step: '3',
      icon: <CalendarClock className="h-4 w-4" />,
      activeClass: 'bg-[#0D5C43] text-white dark:bg-emerald-600',
      badgeActiveClass: 'bg-white/20 text-white',
    },
    {
      id: 'questions',
      label: t(lang, 'questions'),
      shortLabel: lang === 'bn' ? 'প্রশ্ন' : 'Papers',
      step: '4',
      icon: <FileText className="h-4 w-4" />,
      activeClass: 'bg-[#312E81] text-white dark:bg-indigo-600',
      badgeActiveClass: 'bg-white/20 text-white',
    },
    {
      id: 'grades_fees',
      label: t(lang, 'gradesFees'),
      shortLabel: lang === 'bn' ? 'ফি/গ্রেড' : 'Grades',
      step: '5',
      icon: <Calculator className="h-4 w-4" />,
      activeClass: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
      badgeActiveClass: 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900',
    },
    {
      id: 'tools',
      label: t(lang, 'tools'),
      shortLabel: lang === 'bn' ? 'টুলস' : 'Tools',
      step: '6',
      icon: <Timer className="h-4 w-4" />,
      activeClass: 'bg-amber-700 text-white dark:bg-amber-600',
      badgeActiveClass: 'bg-white/20 text-white',
    },
    {
      id: 'account',
      label: t(lang, 'account'),
      shortLabel: lang === 'bn' ? 'ব্যাকআপ' : 'Account',
      step: '7',
      icon: <DatabaseBackup className="h-4 w-4" />,
      activeClass: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
      badgeActiveClass: 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900',
      advanced: true,
    },
  ];

  const mobileTabs = navItems.slice(0, 5);
  const activeNav = navItems.find((i) => i.id === activeModule) || navItems[0];
  const teacherName =
    user?.displayName?.split(' ')[0] || sync.data.settings.teacherName || 'Teacher';

  // Real inline save status inspired directly by Daily Lesson Tracker
  const saveStatusLabel = sampleMode
    ? lang === 'bn'
      ? 'নমুনা মোড (বিচ্ছিন্ন)'
      : 'Sample Mode'
    : sync.isSyncing
    ? lang === 'bn'
      ? 'সিঙ্ক হচ্ছে...'
      : 'Syncing...'
    : !effectiveIsGuest && sync.conflicts.length > 0
    ? `${sync.conflicts.length} conflict${sync.conflicts.length > 1 ? 's' : ''}`
    : !effectiveIsGuest && sync.pendingCount > 0
    ? lang === 'bn'
      ? `${sync.pendingCount}টি সিঙ্ক বাকি`
      : `${sync.pendingCount} pending sync`
    : effectiveIsGuest
    ? lang === 'bn'
      ? 'লোকালি সংরক্ষিত'
      : 'Saved locally'
    : lang === 'bn'
    ? 'ক্লাউডে সংরক্ষিত'
    : 'Cloud synced';

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      {/* Desktop Full-Height Smart Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 dark:border-slate-800">
          <BrandMark size={32} />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              TeachMate BD
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Paradox Developers Bangladesh
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Workspace modules">
          {navItems
            .filter((item) => !simpleMode || !item.advanced)
            .map((item) => {
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  title={`${item.label} (Alt+${item.step})`}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-sm font-semibold transition whitespace-nowrap ${
                    active
                      ? item.activeClass
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] tabular-nums ${
                      active
                        ? item.badgeActiveClass
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {item.step}
                  </span>
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('account')}
            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={teacherName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#312E81] font-display text-xs font-bold text-white">
                {teacherName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900 dark:text-white">
                {user?.displayName || 'Guest Teacher'}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {isGuest ? 'Guest Mode' : user?.email}
              </p>
            </div>
          </button>
          {pinHash && (
            <button
              type="button"
              onClick={() => setIsLocked(true)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Lock className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'ওয়ার্কস্পেস লক করুন' : 'Lock Workspace'}
            </button>
          )}
          <p className="mt-2.5 px-1.5 text-[11px] leading-snug text-slate-400 dark:text-slate-500">
            Data hosted by Firebase. Developer has no access to users&apos; data.
          </p>
        </div>
      </aside>

      {/* Mobile Drawer (Full module list including Tools & Account) */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl dark:bg-[#111827]">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <BrandMark size={30} />
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  TeachMate BD
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? item.activeClass
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <AndroidDownloadButton className="mb-3 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#0D5C43] transition hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Paradox Developers Bangladesh
              </p>
              <p className="mt-0.5">
                All data hosted by Firebase — developer has no access to users&apos; data.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-h-screen flex-col pb-[calc(62px+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-[260px] print:pb-0 print:pl-0">
        {/* Smart Single-Row Top Bar (inspired by Daily Lesson Tracker) */}
        <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#111827]/95">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  {activeNav.label}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="hidden max-w-[200px] truncate sm:inline">
                    {sync.data.settings.institution || 'TeachMate BD'}
                  </span>
                  <span className="hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isGuest && sync.pendingCount > 0) sync.syncNow();
                    }}
                    className={`inline-flex items-center gap-1 whitespace-nowrap font-medium ${
                      sync.isSyncing
                        ? 'text-blue-700 dark:text-blue-400'
                        : !isGuest && sync.pendingCount > 0
                        ? 'text-amber-700 hover:underline dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                    <span>{saveStatusLabel}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!simpleMode && (
                <AndroidDownloadButton className="hidden shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#0D5C43] transition hover:bg-emerald-100 md:inline-flex dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80" />
              )}
              {!simpleMode && <PWAInstallButton />}

              {/* Tactile Simple Mode Switch (inspired directly by Daily Lesson Tracker) */}
              <button
                type="button"
                role="switch"
                aria-checked={simpleMode}
                onClick={toggleSimpleMode}
                title="Toggle Simple Mode to keep the workspace calm and focused"
                className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:inline-flex whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                    simpleMode
                      ? 'bg-[#0D5C43] dark:bg-emerald-500'
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                      simpleMode ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span>{lang === 'bn' ? 'সহজ মোড' : 'Simple Mode'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ language: lang === 'en' ? 'bn' : 'en' })
                }
                className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {lang === 'en' ? 'বাংলা' : 'EN'}
              </button>

              <button
                type="button"
                onClick={() =>
                  updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })
                }
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    <span className="hidden md:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Sample Data Mode Banner */}
        {sampleMode && (
          <div className="no-print border-b border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-950 sm:px-6 lg:px-8 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-100">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-3.5 w-3.5 shrink-0 text-[#312E81] dark:text-indigo-300" />
                <span>
                  <strong>Sample Data Mode:</strong> Exploring isolated demo records. Your real workspace &amp; cloud data are untouched.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartFreshFromSample}
                  className="rounded-md border border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-900 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"
                >
                  Start Fresh
                </button>
                <button
                  type="button"
                  onClick={handleExitSampleMode}
                  className="rounded-md bg-[#312E81] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-800"
                >
                  Exit Sample Mode
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sync Conflict Alert Banner */}
        {!effectiveIsGuest && sync.conflicts.length > 0 && activeModule !== 'account' && (
          <div className="no-print border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 sm:px-6 lg:px-8 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Newer cloud changes detected for <strong>{sync.conflicts.map((c) => c.ns).join(', ')}</strong>. Sync is paused to protect your data.
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('account')}
                className="rounded-md bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
              >
                Resolve Conflict
              </button>
            </div>
          </div>
        )}

        {/* Workspace Viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:px-0 print:py-0">
          <ModuleErrorBoundary moduleName="Dashboard">
            {activeModule === 'dashboard' && (
              <DashboardView
                data={sync.data}
                lang={lang}
                teacherName={teacherName}
                isGuest={effectiveIsGuest}
                sampleMode={sampleMode}
                simpleMode={simpleMode}
                roleMode={planner.prefs.roleMode}
                syllabusPct={
                  planner.syllabus.length > 0
                    ? Math.round(
                        (planner.syllabus.filter((s) => s.status === 'completed').length /
                          planner.syllabus.length) *
                          100
                      )
                    : 0
                }
                routineCount={planner.routine.length}
                onOpenModule={navigate}
                onEnterSampleMode={handleEnterSampleMode}
              />
            )}
          </ModuleErrorBoundary>

          {/* Daily Lesson Tracker + Independent Attendance Tracker (never cross-synced) + Syllabus Plan */}
          <div className={activeModule === 'lessons' ? 'block space-y-4' : 'hidden'}>
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-[#111827]">
              <div className="flex flex-1 flex-wrap gap-1 sm:flex-initial">
                <button
                  type="button"
                  onClick={() => setLessonsSubTab('lesson')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:flex-initial ${
                    lessonsSubTab === 'lesson'
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'দৈনিক পাঠ ট্র্যাকার' : 'Daily Lesson Tracker'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLessonsSubTab('attendance')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:flex-initial ${
                    lessonsSubTab === 'attendance'
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'হাজিরা ও রুটিন' : 'Attendance & Routine'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLessonsSubTab('syllabus')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:flex-initial ${
                    lessonsSubTab === 'syllabus'
                      ? 'bg-[#0D5C43] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'সিলেবাস ও প্ল্যান' : 'Syllabus & Plan'}</span>
                </button>
              </div>
              <span className="hidden pr-2 text-[11px] text-slate-500 sm:inline dark:text-slate-400">
                Separate rosters · no cross-sync
              </span>
            </div>

            <div className={lessonsSubTab === 'lesson' ? 'block' : 'hidden'}>
              <ModuleErrorBoundary moduleName="Daily Lesson Tracker">
                <LegacyModuleFrame
                  ref={lessonBridgeRef}
                  title="Daily Lesson Tracker"
                  subtitle="Blue/Red/Absent check · A4 PDF & CSV"
                  src="/modules/lesson-tracker.html"
                  namespace="lessons"
                  uid={uid}
                  theme={theme}
                  lang={lang}
                  accentColor="blue"
                  initialData={sync.data.lessons}
                  onDataChanged={handleLessonDataChanged}
                  onLegacyReady={handleLessonLegacyReady}
                />
              </ModuleErrorBoundary>
            </div>

            {lessonsSubTab === 'attendance' && (
              <ModuleErrorBoundary moduleName="Attendance Tracker">
                <Suspense
                  fallback={
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading Attendance Tracker...
                    </div>
                  }
                >
                  <AttendanceTrackerView
                    value={sync.data.attendance}
                    institutionName={sync.data.settings.institution}
                    lang={lang}
                    routine={planner.routine}
                    onRoutineChange={(next) =>
                      updatePlanner((prev) => ({ ...prev, routine: next }))
                    }
                    onChange={(next) => sync.updateNamespace('attendance', next)}
                  />
                </Suspense>
              </ModuleErrorBoundary>
            )}

            {lessonsSubTab === 'syllabus' && (
              <ModuleErrorBoundary moduleName="Syllabus & Plan">
                <Suspense
                  fallback={
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading Syllabus Tracker...
                    </div>
                  }
                >
                  <SyllabusTrackerView
                    items={planner.syllabus}
                    lang={lang}
                    onChange={(next) =>
                      updatePlanner((prev) => ({ ...prev, syllabus: next }))
                    }
                  />
                </Suspense>
              </ModuleErrorBoundary>
            )}
          </div>

          <div className={activeModule === 'exam_duties' ? 'block' : 'hidden'}>
            <ModuleErrorBoundary moduleName="Exam & Duty Roster Manager">
              <LegacyModuleFrame
                ref={dutyBridgeRef}
                title="Exam & Duty Roster Manager"
                subtitle="Seat planner · Conflict detection · Bilingual PDF"
                src="/sd.html"
                namespace="exam_duties"
                uid={uid}
                theme={theme}
                lang={lang}
                accentColor="emerald"
                initialData={sync.data.exam_duties}
                onDataChanged={handleDutyDataChanged}
                onLegacyReady={handleDutyLegacyReady}
              />
            </ModuleErrorBoundary>
          </div>

          <ModuleErrorBoundary moduleName="Question Processor">
            {activeModule === 'questions' && (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading Question Processor...
                  </div>
                }
              >
                <QuestionProcessorView
                  value={sync.data.questions}
                  defaultInstitution={sync.data.settings.institution}
                  onChange={(next) => sync.updateNamespace('questions', next)}
                />
              </Suspense>
            )}
          </ModuleErrorBoundary>

          <ModuleErrorBoundary moduleName="Gradebook & Fee Tracker">
            {activeModule === 'grades_fees' && (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading Gradebook &amp; Fee Ledger...
                  </div>
                }
              >
                <GradebookFeeView
                  value={sync.data.grades_fees}
                  institutionName={sync.data.settings.institution}
                  onChange={(next) => sync.updateNamespace('grades_fees', next)}
                />
              </Suspense>
            )}
          </ModuleErrorBoundary>

          <ModuleErrorBoundary moduleName="Quick Classroom Tools">
            {activeModule === 'tools' && (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading Classroom Tools...
                  </div>
                }
              >
                <QuickToolsView
                  lessonsData={sync.data.lessons}
                  soundAlerts={sync.data.settings.soundAlerts}
                  customPickerNames={sync.data.settings.customPickerNames}
                  lang={lang}
                  institutionName={sync.data.settings.institution}
                  teacherName={teacherName}
                  onToggleSound={() =>
                    updateSettings({ soundAlerts: !sync.data.settings.soundAlerts })
                  }
                  onUpdateCustomNames={(names) =>
                    updateSettings({ customPickerNames: names })
                  }
                />
              </Suspense>
            )}
          </ModuleErrorBoundary>

          <ModuleErrorBoundary moduleName="Backup & Account">
            {activeModule === 'account' && (
              <Suspense
                fallback={
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading Backup &amp; Account...
                  </div>
                }
              >
                <AccountBackupView
                  user={user}
                  uid={uid}
                  isGuest={effectiveIsGuest}
                  isOnline={isOnline}
                  isSyncing={sync.isSyncing}
                  pendingCount={sync.pendingCount}
                  lastSyncedAt={sync.lastSyncedAt}
                  syncError={sync.syncError}
                  conflicts={sync.conflicts}
                  data={sync.data}
                  uiPrefs={planner.prefs}
                  hasPin={Boolean(pinHash)}
                  onUpdateUiPrefs={handleUpdateUiPrefs}
                  onSetPin={handleSetPin}
                  onRemovePin={handleRemovePin}
                  onLockNow={() => setIsLocked(true)}
                  onUpdateSettings={updateSettings}
                  onSyncNow={sync.syncNow}
                  onResolveConflict={sync.resolveConflict}
                  onOpenChangelog={() => setChangelogOpen(true)}
                  onGoogleSignIn={handleGoogleSignIn}
                  onSignOut={handleSignOut}
                  onExportUnified={handleExportUnified}
                  onRestoreUnified={handleRestoreUnified}
                  onResetWorkspace={handleResetWorkspace}
                />
              </Suspense>
            )}
          </ModuleErrorBoundary>
        </main>

        {/* Quiet Footer */}
        <footer className="no-print border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-400">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 sm:justify-start">
              <span>
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  TeachMate BD
                </strong>{' '}
                · Developed by Paradox Developers Bangladesh
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setChangelogOpen(true)}
                className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline dark:text-indigo-400"
              >
                <History className="h-3 w-3" />
                Changelog (v1.5.0)
              </button>
            </div>
            <span>
              All data is hosted by Firebase — developer has no access to users&apos; data.
            </span>
          </div>
        </footer>
      </div>

      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />

      {isLocked && pinHash && (
        <PinLockOverlay
          teacherName={teacherName}
          onUnlock={handleUnlockPin}
          onSignOut={handleSignOut}
        />
      )}

      {/* Smart Mobile Bottom Scene Navigation (mirrors Daily Lesson Tracker < 1024px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print fixed inset-x-0 bottom-0 z-40 flex h-[calc(58px+env(safe-area-inset-bottom))] items-stretch justify-around border-t border-slate-200 bg-white px-1.5 pt-1 pb-[calc(4px+env(safe-area-inset-bottom))] lg:hidden dark:border-slate-800 dark:bg-[#111827]"
      >
        {mobileTabs.map((item) => {
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold transition ${
                active
                  ? item.id === 'exam_duties'
                    ? 'bg-[#EBF4F0] text-[#0D5C43] dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
