import type {
  AllNamespaces,
  AttendanceNamespace,
  ExamDutiesNamespace,
  GradesFeesNamespace,
  LessonsNamespace,
  QuestionsNamespace,
  SettingsNamespace,
} from '../types';

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function currentMonthLabel(): string {
  return new Date().toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

export function createDefaultLessons(): LessonsNamespace {
  return {
    activeProfileId: '',
    profiles: [],
  };
}

export function createDefaultAttendance(): AttendanceNamespace {
  return {
    activeClassId: '',
    classes: [],
    students: [],
    records: {},
  };
}

export function createDefaultExamDuties(): ExamDutiesNamespace {
  const id = 'exam-1';
  return {
    schemaVersion: 1,
    appId: 'exam-duty-roster-manager',
    language: 'en',
    conflictPolicy: 'warn',
    institution: {
      nameEn: '',
      nameBn: '',
      subtitleEn: '',
      subtitleBn: '',
      noticeNoteEn:
        'Please arrive 15 minutes before the examination begins.',
      noticeNoteBn:
        'অনুগ্রহ করে পরীক্ষা শুরুর ১৫ মিনিট পূর্বে উপস্থিত থাকুন।',
    },
    activeExamId: id,
    exams: [
      {
        id,
        title: 'New Exam',
        titleBn: 'নতুন পরীক্ষা',
        subject: '',
        date: todayISO(),
        shift: 'Morning',
        timeRange: '09:30 AM – 12:30 PM',
        rollPrefix: '',
        rollStart: 101,
        rollEnd: 120,
        distributionMode: 'sequential',
        selectedRoomIds: [],
        seatPlans: {},
        studentAttendance: {},
        staffCheckIns: {},
        absentTeacherIds: [],
      },
    ],
    rooms: [],
    teachers: [],
    assignments: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultQuestions(): QuestionsNamespace {
  return {
    activePaperId: '',
    papers: [],
  };
}

export function createDefaultGradesFees(): GradesFeesNamespace {
  return {
    termName: `Term Exam ${new Date().getFullYear()}`,
    feeCycleLabel: currentMonthLabel(),
    classes: [],
    subjects: [],
    students: [],
  };
}

export function createDefaultSettings(): SettingsNamespace {
  return {
    institution: '',
    teacherName: '',
    language: 'en',
    theme: 'light',
    soundAlerts: true,
    academicSession: String(new Date().getFullYear()),
    customPickerNames: [],
  };
}

export function createDefaultAllNamespaces(): AllNamespaces {
  return {
    lessons: createDefaultLessons(),
    attendance: createDefaultAttendance(),
    exam_duties: createDefaultExamDuties(),
    questions: createDefaultQuestions(),
    grades_fees: createDefaultGradesFees(),
    settings: createDefaultSettings(),
  };
}

// Standard Bangladesh NCTB Grading Scale
export function pctToGradePoint(pct: number): { grade: string; point: number } {
  if (pct >= 80) return { grade: 'A+', point: 5.0 };
  if (pct >= 70) return { grade: 'A', point: 4.0 };
  if (pct >= 60) return { grade: 'A-', point: 3.5 };
  if (pct >= 50) return { grade: 'B', point: 3.0 };
  if (pct >= 40) return { grade: 'C', point: 2.0 };
  if (pct >= 33) return { grade: 'D', point: 1.0 };
  return { grade: 'F', point: 0.0 };
}

export function gpaToLetter(gpa: number, failedAny: boolean): string {
  if (failedAny || gpa < 1.0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  return 'D';
}
