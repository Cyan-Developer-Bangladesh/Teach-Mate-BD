import type {
  AllNamespaces,
  AttendanceNamespace,
  ExamDutiesNamespace,
  LessonsNamespace,
  NamespaceKey,
  UnifiedBackup,
} from '../types';
import { createDefaultAllNamespaces } from './defaults';
import { createDefaultPlannerData, type PlannerData } from './plannerStorage';

export const NAMESPACE_KEYS: NamespaceKey[] = [
  'lessons',
  'attendance',
  'exam_duties',
  'questions',
  'grades_fees',
  'settings',
];

export function isValidAttendanceData(input: unknown): input is AttendanceNamespace {
  if (!input || typeof input !== 'object') return false;
  const obj = input as Record<string, unknown>;
  return (
    Array.isArray(obj.classes) &&
    Array.isArray(obj.students) &&
    Boolean(obj.records && typeof obj.records === 'object' && !Array.isArray(obj.records))
  );
}

export function isValidLessonsData(input: unknown): input is LessonsNamespace {
  return Boolean(
    input &&
      typeof input === 'object' &&
      Array.isArray((input as { profiles?: unknown }).profiles)
  );
}

export function isValidExamDutiesData(input: unknown): input is ExamDutiesNamespace {
  if (!input || typeof input !== 'object') return false;
  const obj = input as Record<string, unknown>;
  return (
    obj.schemaVersion === 1 &&
    Array.isArray(obj.exams) &&
    Array.isArray(obj.assignments)
  );
}

function nsStorageKey(uid: string, ns: NamespaceKey): string {
  return `teachmate:${uid}:${ns}`;
}

function queueStorageKey(uid: string): string {
  return `teachmate:${uid}:sync_queue`;
}

function lastSyncKey(uid: string): string {
  return `teachmate:${uid}:last_synced`;
}

function remoteVersionsKey(uid: string): string {
  return `teachmate:${uid}:remote_versions`;
}

export function getRemoteVersions(uid: string): Partial<Record<NamespaceKey, number>> {
  try {
    const raw = localStorage.getItem(remoteVersionsKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Partial<Record<NamespaceKey, number>> = {};
      for (const ns of NAMESPACE_KEYS) {
        const val = (parsed as Record<string, unknown>)[ns];
        if (typeof val === 'number' && Number.isFinite(val)) {
          out[ns] = val;
        }
      }
      return out;
    }
  } catch {}
  return {};
}

export function setRemoteVersions(
  uid: string,
  versions: Partial<Record<NamespaceKey, number>>
): void {
  try {
    localStorage.setItem(remoteVersionsKey(uid), JSON.stringify(versions));
  } catch {}
}

export function hasSavedNamespace(uid: string, ns: NamespaceKey): boolean {
  try {
    return localStorage.getItem(nsStorageKey(uid, ns)) !== null;
  } catch {
    return false;
  }
}

export function loadNamespace<K extends NamespaceKey>(
  uid: string,
  ns: K
): AllNamespaces[K] {
  const defaults = createDefaultAllNamespaces();
  try {
    const raw = localStorage.getItem(nsStorageKey(uid, ns));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (ns === 'lessons' && !isValidLessonsData(parsed)) return defaults[ns];
        if (ns === 'attendance' && !isValidAttendanceData(parsed)) return defaults[ns];
        if (ns === 'exam_duties' && !isValidExamDutiesData(parsed)) return defaults[ns];
        return parsed as AllNamespaces[K];
      }
    }
    // Adopt live standalone legacy data if present and shell key hasn't been written yet
    if (ns === 'lessons') {
      const liveRaw = localStorage.getItem('dlt_workspace_v2');
      if (liveRaw) {
        const parsed = JSON.parse(liveRaw);
        if (isValidLessonsData(parsed)) return parsed as AllNamespaces[K];
      }
    } else if (ns === 'exam_duties') {
      const liveRaw = localStorage.getItem('exam_duty_roster_state_v1');
      if (liveRaw) {
        const parsed = JSON.parse(liveRaw);
        if (isValidExamDutiesData(parsed)) return parsed as AllNamespaces[K];
      }
    }
  } catch (err) {
    console.warn(`Failed reading localStorage for ${ns}:`, err);
  }
  return defaults[ns];
}

export function saveNamespaceLocal<K extends NamespaceKey>(
  uid: string,
  ns: K,
  data: AllNamespaces[K]
): void {
  try {
    localStorage.setItem(nsStorageKey(uid, ns), JSON.stringify(data));
  } catch (err) {
    console.warn(`Failed writing localStorage for ${ns}:`, err);
  }
}

export function getSyncQueue(uid: string): NamespaceKey[] {
  try {
    const raw = localStorage.getItem(queueStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((k): k is NamespaceKey =>
        NAMESPACE_KEYS.includes(k as NamespaceKey)
      );
    }
  } catch {}
  return [];
}

export function setSyncQueue(uid: string, keys: NamespaceKey[]): void {
  try {
    localStorage.setItem(queueStorageKey(uid), JSON.stringify(Array.from(new Set(keys))));
  } catch {}
}

export function getLastSyncedAt(uid: string): string | null {
  try {
    return localStorage.getItem(lastSyncKey(uid));
  } catch {
    return null;
  }
}

export function setLastSyncedAt(uid: string, iso: string): void {
  try {
    localStorage.setItem(lastSyncKey(uid), iso);
  } catch {}
}

export function validateBackupJson(input: unknown): UnifiedBackup | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const ns = obj.namespaces as Record<string, unknown> | undefined;
  if (!ns || typeof ns !== 'object') return null;

  const defaults = createDefaultAllNamespaces();
  const merged: AllNamespaces = {
    lessons: isValidLessonsData(ns.lessons) ? ns.lessons : defaults.lessons,
    attendance: isValidAttendanceData(ns.attendance) ? ns.attendance : defaults.attendance,
    exam_duties: isValidExamDutiesData(ns.exam_duties)
      ? ns.exam_duties
      : defaults.exam_duties,
    questions:
      ns.questions &&
      typeof ns.questions === 'object' &&
      Array.isArray((ns.questions as { papers?: unknown }).papers)
        ? (ns.questions as AllNamespaces['questions'])
        : defaults.questions,
    grades_fees:
      ns.grades_fees &&
      typeof ns.grades_fees === 'object' &&
      Array.isArray((ns.grades_fees as { students?: unknown }).students)
        ? (ns.grades_fees as AllNamespaces['grades_fees'])
        : defaults.grades_fees,
    settings:
      ns.settings && typeof ns.settings === 'object'
        ? { ...defaults.settings, ...(ns.settings as Partial<AllNamespaces['settings']>) }
        : defaults.settings,
  };

  let planner: PlannerData | undefined;
  if (obj.planner && typeof obj.planner === 'object' && !Array.isArray(obj.planner)) {
    const rawPlanner = obj.planner as Partial<PlannerData>;
    const defaultPlanner = createDefaultPlannerData();
    planner = {
      routine: Array.isArray(rawPlanner.routine) ? rawPlanner.routine : defaultPlanner.routine,
      syllabus: Array.isArray(rawPlanner.syllabus) ? rawPlanner.syllabus : defaultPlanner.syllabus,
      prefs: {
        largeFont: Boolean(rawPlanner.prefs?.largeFont),
        highContrast: Boolean(rawPlanner.prefs?.highContrast),
        roleMode:
          rawPlanner.prefs?.roleMode === 'head_teacher' ? 'head_teacher' : 'teacher',
      },
    };
  }

  return {
    app: 'TeachMate BD',
    developer: 'Paradox Developers Bangladesh',
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    uid: typeof obj.uid === 'string' ? obj.uid : 'restored',
    namespaces: merged,
    ...(planner ? { planner } : {}),
  };
}

export function sanitizeForFirestore(val: unknown): unknown {
  if (val === undefined) return null;
  if (
    val === null ||
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'boolean'
  ) {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(sanitizeForFirestore);
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out;
  }
  return null;
}

/**
 * Strips inline base64 data URLs from oversized lesson payloads so Firestore's
 * 1 MiB document limit is never exceeded. Full images remain intact locally
 * in localStorage and unified JSON backups.
 */
export function prepareLessonsForCloud(
  data: LessonsNamespace,
  maxBytes = 850_000
): { payload: LessonsNamespace; strippedImages: boolean } {
  const serialized = JSON.stringify(data);
  if (serialized.length <= maxBytes) {
    return { payload: data, strippedImages: false };
  }

  const isDataUrl = (v: unknown) =>
    typeof v === 'string' && v.startsWith('data:image/') && v.length > 200;

  const stripped: LessonsNamespace = {
    activeProfileId: data.activeProfileId,
    profiles: (data.profiles || []).map((p) => ({
      ...p,
      header: {
        ...p.header,
        institutionLogo: isDataUrl(p.header?.institutionLogo)
          ? ''
          : p.header?.institutionLogo || '',
        teacherPhoto: isDataUrl(p.header?.teacherPhoto)
          ? ''
          : p.header?.teacherPhoto || '',
      },
      students: (p.students || []).map((s) => ({
        ...s,
        photo: isDataUrl(s.photo) ? '' : s.photo || '',
      })),
      history: (p.history || []).map((h) => ({
        ...h,
        students: (h.students || []).map((s) => ({
          ...s,
          photo: isDataUrl(s.photo) ? '' : s.photo || '',
        })),
      })),
    })),
  };

  return { payload: stripped, strippedImages: true };
}
