export type SchoolDay = 'Sat' | 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu';

export const SCHOOL_DAYS: SchoolDay[] = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

export interface ClassRoutineSlot {
  id: string;
  day: SchoolDay;
  period: number;
  startTime: string;
  endTime: string;
  subject: string;
  className: string;
  room?: string;
  attendanceClassId?: string;
}

export type SyllabusStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'needs_revision';

export interface SyllabusChapter {
  id: string;
  className: string;
  subject: string;
  chapter: string;
  topic: string;
  status: SyllabusStatus;
  targetDate?: string;
  revisionNote?: string;
  updatedAt: string;
}

export type WorkspaceRoleMode = 'teacher' | 'head_teacher';

export interface WorkspaceUiPrefs {
  largeFont: boolean;
  highContrast: boolean;
  roleMode: WorkspaceRoleMode;
}

export interface PlannerData {
  routine: ClassRoutineSlot[];
  syllabus: SyllabusChapter[];
  prefs: WorkspaceUiPrefs;
}

export function createDefaultPlannerData(): PlannerData {
  return {
    routine: [],
    syllabus: [],
    prefs: {
      largeFont: false,
      highContrast: false,
      roleMode: 'teacher',
    },
  };
}

export function createSamplePlannerData(): PlannerData {
  const now = new Date().toISOString();
  return {
    routine: [
      {
        id: 'rt-1',
        day: 'Sun',
        period: 1,
        startTime: '09:00',
        endTime: '09:45',
        subject: 'Physics',
        className: 'Class 9 Science',
        room: 'Room 101',
        attendanceClassId: 'sample-att-9a',
      },
      {
        id: 'rt-2',
        day: 'Sun',
        period: 3,
        startTime: '10:45',
        endTime: '11:30',
        subject: 'Civics',
        className: 'Class 10 Humanities',
        room: 'Room 104',
        attendanceClassId: 'sample-att-10h',
      },
      {
        id: 'rt-3',
        day: 'Mon',
        period: 2,
        startTime: '09:45',
        endTime: '10:30',
        subject: 'Physics Lab',
        className: 'Class 9 Science',
        room: 'Lab 2',
        attendanceClassId: 'sample-att-9a',
      },
      {
        id: 'rt-4',
        day: 'Tue',
        period: 1,
        startTime: '09:00',
        endTime: '09:45',
        subject: 'Physics',
        className: 'Class 9 Science',
        room: 'Room 101',
        attendanceClassId: 'sample-att-9a',
      },
      {
        id: 'rt-5',
        day: 'Wed',
        period: 4,
        startTime: '11:30',
        endTime: '12:15',
        subject: 'Mathematics',
        className: 'Class 9 Science',
        room: 'Room 101',
        attendanceClassId: 'sample-att-9a',
      },
      {
        id: 'rt-6',
        day: 'Thu',
        period: 2,
        startTime: '09:45',
        endTime: '10:30',
        subject: 'History',
        className: 'Class 10 Humanities',
        room: 'Room 104',
        attendanceClassId: 'sample-att-10h',
      },
    ],
    syllabus: [
      {
        id: 'sy-1',
        className: 'Class 9 Science',
        subject: 'Physics',
        chapter: 'Chapter 1',
        topic: 'Physical Quantities & Measurement',
        status: 'completed',
        targetDate: '2026-11-20',
        revisionNote: 'Focus on Vernier caliper & screw gauge numericals.',
        updatedAt: now,
      },
      {
        id: 'sy-2',
        className: 'Class 9 Science',
        subject: 'Physics',
        chapter: 'Chapter 2',
        topic: 'Motion & Graphical Analysis',
        status: 'in_progress',
        targetDate: '2026-12-28',
        revisionNote: 'Review v-t graph area = displacement before class test.',
        updatedAt: now,
      },
      {
        id: 'sy-3',
        className: 'Class 9 Science',
        subject: 'Physics',
        chapter: 'Chapter 3',
        topic: 'Force & Newton’s Laws',
        status: 'needs_revision',
        targetDate: '2027-01-10',
        revisionNote: 'Conservation of momentum word problems need extra practice.',
        updatedAt: now,
      },
      {
        id: 'sy-4',
        className: 'Class 9 Science',
        subject: 'Mathematics',
        chapter: 'Chapter 4',
        topic: 'Exponents & Logarithms',
        status: 'not_started',
        targetDate: '2027-01-18',
        updatedAt: now,
      },
    ],
    prefs: {
      largeFont: false,
      highContrast: false,
      roleMode: 'teacher',
    },
  };
}

function plannerKey(uid: string): string {
  return `teachmate:${uid}:planner_v1`;
}

function pinKey(uid: string): string {
  return `teachmate:${uid}:pin_hash_v1`;
}

export function loadPlannerData(uid: string): PlannerData {
  const defaults = createDefaultPlannerData();
  try {
    const raw = localStorage.getItem(plannerKey(uid));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlannerData>;
    return {
      routine: Array.isArray(parsed.routine) ? parsed.routine : [],
      syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus : [],
      prefs: {
        largeFont: Boolean(parsed.prefs?.largeFont),
        highContrast: Boolean(parsed.prefs?.highContrast),
        roleMode: parsed.prefs?.roleMode === 'head_teacher' ? 'head_teacher' : 'teacher',
      },
    };
  } catch {
    return defaults;
  }
}

export function savePlannerData(uid: string, data: PlannerData): void {
  try {
    localStorage.setItem(plannerKey(uid), JSON.stringify(data));
  } catch (err) {
    console.warn('Failed saving planner data:', err);
  }
}

export function getSavedPinHash(uid: string): string | null {
  try {
    return localStorage.getItem(pinKey(uid));
  } catch {
    return null;
  }
}

export function setSavedPinHash(uid: string, hash: string | null): void {
  try {
    if (hash) {
      localStorage.setItem(pinKey(uid), hash);
    } else {
      localStorage.removeItem(pinKey(uid));
    }
  } catch {}
}

/** Hashes a local app PIN using Web Crypto SHA-256 (never stores plain text PIN). */
export async function hashPin(uid: string, pin: string): Promise<string> {
  const input = `teachmate-pin::${uid}::${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback when crypto.subtle is unavailable (e.g. file:// origin)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `fb-${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}
