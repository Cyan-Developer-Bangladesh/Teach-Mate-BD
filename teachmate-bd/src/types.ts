import type { PlannerData } from './lib/plannerStorage';

export type NamespaceKey =
  | 'lessons'
  | 'attendance'
  | 'exam_duties'
  | 'questions'
  | 'grades_fees'
  | 'settings';

export type ModuleId =
  | 'dashboard'
  | 'lessons'
  | 'exam_duties'
  | 'questions'
  | 'grades_fees'
  | 'tools'
  | 'account';

export type Language = 'en' | 'bn';
export type ThemeMode = 'light' | 'dark';

// --- Real Daily Lesson Tracker schema (dlt_workspace_v2) ---
export type DltStudentStatus = 'blue' | 'red' | 'absent' | 'none';

export interface DltStudent {
  id: string;
  roll: string;
  name: string;
  status: DltStudentStatus;
  photo?: string;
  note?: string;
}

export interface DltHeader {
  institutionName: string;
  institutionLogo?: string;
  teacher: string;
  teacherPhoto?: string;
  className: string;
  subject: string;
  topic: string;
  teacherComment: string;
  date: string;
}

export interface DltHistoryEntry {
  id: string;
  savedAt: string;
  date: string;
  institutionName?: string;
  teacher?: string;
  className?: string;
  subject?: string;
  topic?: string;
  teacherComment?: string;
  summary?: {
    total?: number;
    blue?: number;
    red?: number;
    absent?: number;
    unmarked?: number;
  };
  students: DltStudent[];
}

export interface DltClassProfile {
  id: string;
  label: string;
  header: DltHeader;
  students: DltStudent[];
  history: DltHistoryEntry[];
}

export interface LessonsNamespace {
  activeProfileId: string;
  profiles: DltClassProfile[];
}

// --- Independent Attendance Tracker schema (never synced with Daily Lesson Tracker) ---
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceClass {
  id: string;
  name: string;
  section?: string;
  createdAt: string;
}

export interface AttendanceStudent {
  id: string;
  classId: string;
  roll: string;
  name: string;
  phone?: string;
}

export interface AttendanceDayEntry {
  status: AttendanceStatus;
  note?: string;
}

export interface AttendanceNamespace {
  activeClassId: string;
  classes: AttendanceClass[];
  students: AttendanceStudent[];
  /** Keyed by `${classId}__${YYYY-MM-DD}` -> studentId -> entry */
  records: Record<string, Record<string, AttendanceDayEntry>>;
}

// --- Real Exam & Duty Roster Manager schema (exam_duty_roster_state_v1) ---
export interface ExamRoom {
  id: string;
  name: string;
  nameBn?: string;
  building?: string;
  capacity: number;
  active: boolean;
}

export interface ExamTeacher {
  id: string;
  name: string;
  nameBn?: string;
  shortCode: string;
  department?: string;
  phone?: string;
  maxShifts: number;
  isStandbyPool: boolean;
}

export interface ExamSeatEntry {
  seatNo?: number;
  roll: string;
  row?: number;
  col?: number;
}

export interface ExamRecord {
  id: string;
  title: string;
  titleBn?: string;
  subject?: string;
  date: string;
  shift: 'Morning' | 'Afternoon' | 'Evening';
  timeRange: string;
  rollPrefix: string;
  rollStart: number;
  rollEnd: number;
  distributionMode: 'sequential' | 'balanced';
  selectedRoomIds: string[];
  seatPlans: Record<string, ExamSeatEntry[]>;
  studentAttendance: Record<string, string>;
  staffCheckIns: Record<string, string>;
  absentTeacherIds: string[];
}

export interface ExamAssignment {
  examId: string;
  roomId: string;
  teacherId: string;
}

export interface ExamInstitution {
  nameEn: string;
  nameBn: string;
  subtitleEn: string;
  subtitleBn: string;
  noticeNoteEn: string;
  noticeNoteBn: string;
}

export interface ExamDutiesNamespace {
  schemaVersion: 1;
  appId: 'exam-duty-roster-manager';
  language: Language;
  conflictPolicy: 'warn' | 'block';
  institution: ExamInstitution;
  activeExamId: string;
  exams: ExamRecord[];
  rooms: ExamRoom[];
  teachers: ExamTeacher[];
  assignments: ExamAssignment[];
  updatedAt: string;
}

// --- Question Processor ---
export type QuestionBlockType = 'mcq' | 'cq' | 'short';

export interface QuestionBlock {
  id: string;
  type: QuestionBlockType;
  stem: string;
  marks: number;
  options?: [string, string, string, string];
  correctIndex?: number;
  subQuestions?: {
    label: string;
    text: string;
    marks: number;
  }[];
  lines?: number;
}

export interface QuestionPaperData {
  id: string;
  title: string;
  institution: string;
  examName: string;
  className: string;
  subject: string;
  duration: string;
  totalMarks: number;
  date: string;
  setCode: string;
  instructions: string;
  layout: '1-col' | '2-col';
  language: Language;
  showAnswerKey: boolean;
  fontSize: 'sm' | 'base' | 'lg';
  blocks: QuestionBlock[];
  updatedAt: string;
}

export interface QuestionsNamespace {
  activePaperId: string;
  papers: QuestionPaperData[];
}

// --- Gradebook & Fee Tracker ---
export interface GradebookStudent {
  id: string;
  roll: string;
  name: string;
  className: string;
  phone?: string;
  marks: Record<string, number>;
  feeDue: number;
  feePaid: number;
  lastPaymentDate?: string;
  feeNote?: string;
}

export interface GradebookSubject {
  id: string;
  name: string;
  maxMarks: number;
}

export interface GradebookClass {
  id: string;
  name: string;
  defaultFee: number;
}

export interface GradesFeesNamespace {
  termName: string;
  feeCycleLabel: string;
  classes?: GradebookClass[];
  subjects: GradebookSubject[];
  students: GradebookStudent[];
}

export interface SettingsNamespace {
  institution: string;
  teacherName: string;
  language: Language;
  theme: ThemeMode;
  soundAlerts: boolean;
  academicSession: string;
  customPickerNames: string[];
}

export interface AllNamespaces {
  lessons: LessonsNamespace;
  attendance: AttendanceNamespace;
  exam_duties: ExamDutiesNamespace;
  questions: QuestionsNamespace;
  grades_fees: GradesFeesNamespace;
  settings: SettingsNamespace;
}

export interface UnifiedBackup {
  app: 'TeachMate BD';
  developer: 'Paradox Developers Bangladesh';
  schemaVersion: number;
  exportedAt: string;
  uid: string;
  namespaces: AllNamespaces;
  planner?: PlannerData;
}
