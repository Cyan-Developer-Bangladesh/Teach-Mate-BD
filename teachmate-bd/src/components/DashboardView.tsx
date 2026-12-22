import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Calculator,
  DatabaseBackup,
  FileText,
  FlaskConical,
  Timer,
} from 'lucide-react';
import { formatNum } from '../lib/i18n';
import type { AllNamespaces, Language, ModuleId } from '../types';

interface DashboardViewProps {
  data: AllNamespaces;
  lang: Language;
  teacherName: string;
  isGuest: boolean;
  sampleMode?: boolean;
  simpleMode?: boolean;
  roleMode?: 'teacher' | 'head_teacher';
  syllabusPct?: number;
  routineCount?: number;
  onOpenModule: (id: ModuleId) => void;
  onEnterSampleMode?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  lang,
  teacherName,
  isGuest,
  sampleMode = false,
  simpleMode = false,
  roleMode = 'teacher',
  syllabusPct = 0,
  routineCount = 0,
  onOpenModule,
  onEnterSampleMode,
}) => {
  const {
    profiles,
    totalStudentsInLessons,
    blueCount,
    redCount,
    absentCount,
    followUpStudents,
  } = useMemo(() => {
    const list = Array.isArray(data.lessons.profiles) ? data.lessons.profiles : [];
    let total = 0;
    let blue = 0;
    let red = 0;
    let absent = 0;
    const followUps: {
      id: string;
      roll: string;
      name: string;
      classLabel: string;
      status: 'red' | 'absent';
      note?: string;
    }[] = [];

    for (const p of list) {
      const classLabel = p.header?.className || p.label || 'Class';
      for (const s of p.students || []) {
        total++;
        if (s.status === 'blue') blue++;
        else if (s.status === 'red') {
          red++;
          followUps.push({
            id: `${p.id}-${s.id}`,
            roll: s.roll,
            name: s.name,
            classLabel,
            status: 'red',
            note: s.note,
          });
        } else if (s.status === 'absent') {
          absent++;
          followUps.push({
            id: `${p.id}-${s.id}`,
            roll: s.roll,
            name: s.name,
            classLabel,
            status: 'absent',
            note: s.note,
          });
        }
      }
    }

    return {
      profiles: list,
      totalStudentsInLessons: total,
      blueCount: blue,
      redCount: red,
      absentCount: absent,
      followUpStudents: followUps.slice(0, 6),
    };
  }, [data.lessons.profiles]);

  const { exams, upcomingExamsList, roomsCount, teachersCount, assignmentsCount, conflictCount } =
    useMemo(() => {
      const examList = Array.isArray(data.exam_duties.exams)
        ? data.exam_duties.exams
        : [];
      const rooms = Array.isArray(data.exam_duties.rooms)
        ? data.exam_duties.rooms
        : [];
      const teachers = Array.isArray(data.exam_duties.teachers)
        ? data.exam_duties.teachers
        : [];
      const assignments = Array.isArray(data.exam_duties.assignments)
        ? data.exam_duties.assignments
        : [];

      const todayStr = new Date().toISOString().slice(0, 10);
      const upcoming = examList
        .filter((e) => !e.date || e.date >= todayStr)
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      // Real double-booking conflict detection matching Exam & Duty Roster Manager
      const slotMap = new Map<string, number>();
      const examById = new Map(examList.map((e) => [e.id, e]));
      let conflicts = 0;
      for (const a of assignments) {
        const ex = examById.get(a.examId);
        if (!ex) continue;
        const key = `${a.teacherId}__${ex.date}__${ex.shift}`;
        const prev = slotMap.get(key) || 0;
        if (prev >= 1) conflicts++;
        slotMap.set(key, prev + 1);
      }

      return {
        exams: examList,
        upcomingExamsList: upcoming,
        roomsCount: rooms.filter((r) => r.active !== false).length,
        teachersCount: teachers.length,
        assignmentsCount: assignments.length,
        conflictCount: conflicts,
      };
    }, [data.exam_duties]);

  const savedPapers = data.questions.papers.length;
  const totalFeeDue = data.grades_fees.students.reduce(
    (sum, s) => sum + Math.max(0, (s.feeDue || 0) - (s.feePaid || 0)),
    0
  );
  const totalFeeCollected = data.grades_fees.students.reduce(
    (sum, s) => sum + (s.feePaid || 0),
    0
  );

  const attendanceClassCount = (data.attendance.classes || []).length;
  const attendanceStudentCount = (data.attendance.students || []).length;
  const isWorkspaceEmpty =
    totalStudentsInLessons === 0 &&
    attendanceStudentCount === 0 &&
    exams.length === 0 &&
    savedPapers === 0 &&
    data.grades_fees.students.length === 0;

  const cards: {
    id: ModuleId;
    index: string;
    title: string;
    meta: string;
    description: string;
    icon: React.ReactNode;
    accent: string;
    actionText: string;
    standaloneHref?: string;
  }[] = [
    {
      id: 'lessons',
      index: '01',
      title: lang === 'bn' ? 'দৈনিক পাঠ ও হাজিরা' : 'Daily Lesson & Attendance',
      meta: `${formatNum(profiles.length, lang)} lesson classes · ${formatNum(attendanceClassCount, lang)} attendance classes`,
      description:
        lang === 'bn'
          ? 'ব্লু/রেড/অনুপস্থিত চেক, আলাদা হাজিরা খাতা, বাল্ক শিক্ষার্থী যোগ এবং A4 PDF/CSV এক্সপোর্ট।'
          : 'Blue/Red/Absent checks plus an independent Attendance Tracker with bulk add and A4 PDF/CSV.',
      icon: <BookOpen className="h-5 w-5" />,
      accent: 'text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950/60',
      actionText: lang === 'bn' ? 'লাইভ চেক খুলুন' : 'Open Live Check',
      standaloneHref: '/modules/lesson-tracker.html',
    },
    {
      id: 'exam_duties',
      index: '02',
      title: lang === 'bn' ? 'পরীক্ষা ও ডিউটি রোস্টার' : 'Exam & Duty Roster Manager',
      meta: `${formatNum(exams.length, lang)} exams · ${formatNum(roomsCount, lang)} rooms · ${formatNum(teachersCount, lang)} staff`,
      description:
        lang === 'bn'
          ? 'আসন বিন্যাস, পরিদর্শক ডিউটি রোস্টার, দ্বন্দ্ব শনাক্তকরণ, চেক-ইন এবং দ্বিভাষিক প্রিন্ট PDF।'
          : 'Seat planner, invigilator roster with conflict detection, check-in, and bilingual printable PDFs.',
      icon: <CalendarClock className="h-5 w-5" />,
      accent: 'text-[#0D5C43] bg-[#EBF4F0] dark:text-emerald-300 dark:bg-emerald-950/60',
      actionText: lang === 'bn' ? 'রোস্টার খুলুন' : 'Open Roster',
      standaloneHref: '/sd.html',
    },
    {
      id: 'questions',
      index: '03',
      title: lang === 'bn' ? 'প্রশ্নপত্র প্রসেসর' : 'Question Processor',
      meta: `${formatNum(savedPapers, lang)} drafts · 1/2 column A4`,
      description:
        lang === 'bn'
          ? 'স্বয়ংক্রিয় হেডার, MCQ/CQ/সংক্ষিপ্ত প্রশ্ন, গণিত ও বাংলা চিহ্ন টুলবার এবং প্রিন্ট লেআউট।'
          : 'Auto exam headers, MCQ/CQ/Short blocks, Math & Bengali symbols, and 1- or 2-column A4 printing.',
      icon: <FileText className="h-5 w-5" />,
      accent: 'text-[#312E81] bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/60',
      actionText: lang === 'bn' ? 'প্রশ্ন লিখুন' : 'Open Editor',
    },
    {
      id: 'grades_fees',
      index: '04',
      title: lang === 'bn' ? 'গ্রেডবুক ও ফি ট্র্যাকার' : 'Gradebook & Fee Tracker',
      meta: `${formatNum(data.grades_fees.students.length, lang)} students · ৳${formatNum(totalFeeDue, lang)} pending`,
      description:
        lang === 'bn'
          ? 'স্বয়ংক্রিয় NCTB GPA, মেধাক্রম নির্ণয় এবং আলাদা শ্রেণিভিত্তিক টিউশন ফি খাতা।'
          : 'Automatic NCTB GPA/Grade, merit ranking, class-wise fee ledger, and bulk student import.',
      icon: <Calculator className="h-5 w-5" />,
      accent: 'text-emerald-800 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60',
      actionText: lang === 'bn' ? 'খাতা খুলুন' : 'Open Ledger',
    },
    {
      id: 'tools',
      index: '05',
      title: lang === 'bn' ? 'কুইক ক্লাসরুম টুলস' : 'Quick Classroom Tools',
      meta: 'Name picker · Timer & stopwatch',
      description:
        lang === 'bn'
          ? 'এলোমেলো শিক্ষার্থী নির্বাচন এবং সাউন্ড/ভিজ্যুয়াল অ্যালার্টসহ ক্লাস টাইমার ও স্টপওয়াচ।'
          : 'Random student name picker synced with class profiles and timer/stopwatch with bell alerts.',
      icon: <Timer className="h-5 w-5" />,
      accent: 'text-amber-800 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60',
      actionText: lang === 'bn' ? 'টুলস চালান' : 'Open Tools',
    },
    {
      id: 'account',
      index: '06',
      title: lang === 'bn' ? 'ব্যাকআপ ও অ্যাকাউন্ট' : 'Backup & Account',
      meta: `6 namespaces · ${sampleMode ? 'Sample Mode' : isGuest ? 'Local Guest' : 'Cloud Synced'}`,
      description:
        lang === 'bn'
          ? 'সমন্বিত JSON ব্যাকআপ/রিস্টোর, ভাষা, থিম এবং Firebase ক্লাউড সিঙ্ক পরিচালনা।'
          : 'Unified JSON backup and restore across all 6 namespaces, language, theme, and Firebase sync.',
      icon: <DatabaseBackup className="h-5 w-5" />,
      accent: 'text-slate-800 bg-slate-100 dark:text-slate-200 dark:bg-slate-800',
      actionText: lang === 'bn' ? 'সেটিংস খুলুন' : 'Manage Backup',
    },
  ];

  const todayFormatted = new Date().toLocaleDateString(
    lang === 'bn' ? 'bn-BD' : 'en-GB',
    { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
  );

  return (
    <div className="space-y-6">
      {/* Compact Command Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {data.settings.institution || 'TeachMate BD'} · Session{' '}
            {data.settings.academicSession} · {todayFormatted}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {lang === 'bn' ? `স্বাগতম, ${teacherName}` : `Welcome, ${teacherName}`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenModule('lessons')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'লাইভ চেক' : 'Start Live Check'}
          </button>
          <button
            type="button"
            onClick={() => onOpenModule('exam_duties')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0D5C43] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0a4a36] dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'পরীক্ষার রোস্টার' : 'Exam Roster'}
          </button>
        </div>
      </div>

      {/* First-Time Visitor Opt-In Sample Data Banner */}
      {isWorkspaceEmpty && !sampleMode && onEnterSampleMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-4 dark:border-indigo-900/70 dark:bg-indigo-950/30">
          <div className="flex items-start gap-3">
            <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-[#312E81] dark:text-indigo-300" />
            <div>
              <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">
                {lang === 'bn' ? 'নতুন এসেছেন? নমুনা ডেটা দিয়ে ঘুরে দেখুন' : 'First time here? Explore with sample data'}
              </p>
              <p className="mt-0.5 text-xs text-indigo-900/80 dark:text-indigo-200/80">
                {lang === 'bn'
                  ? 'নমুনা মোড আপনার আসল ডেটা পরিবর্তন করবে না—যেকোনো সময় বের হয়ে আসতে পারবেন।'
                  : 'Preview classes, attendance, exams, question drafts, and fees in an isolated sandbox without affecting your real records.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEnterSampleMode}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#312E81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-800"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'নমুনা ডেটা চালু করুন' : 'Load Sample Data'}
          </button>
        </div>
      )}

      {/* Head-Teacher / Department Overview */}
      {roleMode === 'head_teacher' && (
        <section className="overflow-hidden rounded-xl border border-emerald-200 bg-white dark:border-emerald-900/70 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-[#EBF4F0]/60 px-5 py-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0D5C43] dark:text-emerald-300">
                {lang === 'bn' ? 'প্রধান শিক্ষক / বিভাগীয় সারসংক্ষেপ' : 'Head Teacher / Department Overview'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Cross-module snapshot across classes, staff duties, syllabus &amp; tuition collections
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-y divide-slate-100 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800">
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Attendance Roster</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatNum(attendanceStudentCount, lang)} students
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatNum(attendanceClassCount, lang)} classes · {formatNum(routineCount, lang)} periods
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Syllabus Progress</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0D5C43] dark:text-emerald-400">
                {syllabusPct}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">completed topics</p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Exam Staff Pool</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatNum(teachersCount, lang)} teachers
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatNum(roomsCount, lang)} active rooms
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Fee Collection Rate</p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {totalFeeCollected + totalFeeDue > 0
                  ? Math.round((totalFeeCollected / (totalFeeCollected + totalFeeDue)) * 100)
                  : 0}
                %
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                ৳{formatNum(totalFeeCollected.toLocaleString(), lang)} collected
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Live Numeric Metrics Strip (semantic trio + tabular numerals) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'পাঠের শিক্ষার্থী' : 'Lesson Roster'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatNum(totalStudentsInLessons, lang)}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              {formatNum(blueCount, lang)} Blue
            </span>
            <span className="font-semibold text-red-600 dark:text-red-400">
              {formatNum(redCount, lang)} Red
            </span>
            <span className="font-semibold text-amber-700 dark:text-amber-400">
              {formatNum(absentCount, lang)} Absent
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'আসন্ন পরীক্ষা' : 'Upcoming Exams'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0D5C43] tabular-nums dark:text-emerald-400">
            {formatNum(upcomingExamsList.length, lang)}
          </p>
          <p className="mt-1.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {formatNum(assignmentsCount, lang)} shifts
            {conflictCount > 0 ? (
              <span className="ml-1.5 font-semibold text-red-600 dark:text-red-400">
                · {formatNum(conflictCount, lang)} conflict{conflictCount > 1 ? 's' : ''}
              </span>
            ) : (
              <span> · No conflicts</span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'সংরক্ষিত প্রশ্নপত্র' : 'Question Papers'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#312E81] tabular-nums dark:text-indigo-300">
            {formatNum(savedPapers, lang)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Print-ready A4 drafts
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'সংগৃহীত টিউশন ফি' : 'Tuition Collected'}
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            ৳{formatNum(totalFeeCollected.toLocaleString(), lang)}
          </p>
          <p className="mt-1.5 text-xs tabular-nums text-amber-700 dark:text-amber-400">
            ৳{formatNum(totalFeeDue.toLocaleString(), lang)} pending
          </p>
        </div>
      </div>

      {/* Live Intelligence Snapshots from Both Uploaded Tools (hidden in Simple Mode) */}
      {!simpleMode && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Lesson Tracker Follow-Up Snapshot */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'মনোযোগ প্রয়োজন (রেড ও অনুপস্থিত)'
                    : 'Students Needing Follow-Up'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live from Daily Lesson Tracker
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenModule('lessons')}
                className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
              >
                {lang === 'bn' ? 'সব দেখুন' : 'Open Tracker'}
              </button>
            </div>
            {followUpStudents.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No Red-marked or Absent students in your active rosters right now.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenModule('lessons')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {lang === 'bn' ? 'পাঠ ও হাজিরা খুলুন' : 'Open Lesson & Attendance'}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {followUpStudents.map((st) => (
                  <li
                    key={st.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs tabular-nums text-slate-400">
                        #{st.roll}
                      </span>{' '}
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {st.name}
                      </span>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {st.classLabel}
                        {st.note ? ` · ${st.note}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        st.status === 'red'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {st.status === 'red' ? 'Red' : 'Absent'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Exam & Duty Roster Upcoming Snapshot */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'bn'
                    ? 'আসন্ন পরীক্ষার সূচি ও ডিউটি'
                    : 'Upcoming Exam Schedule'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live from Exam &amp; Duty Roster Manager
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenModule('exam_duties')}
                className="text-xs font-semibold text-[#0D5C43] hover:underline dark:text-emerald-400"
              >
                {lang === 'bn' ? 'রোস্টার খুলুন' : 'Open Roster'}
              </button>
            </div>
            {upcomingExamsList.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No upcoming exams scheduled yet.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenModule('exam_duties')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#EBF4F0] px-3 py-1.5 text-xs font-semibold text-[#0D5C43] hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {lang === 'bn' ? 'পরীক্ষা যোগ করুন' : 'Schedule First Exam'}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingExamsList.slice(0, 4).map((ex) => {
                  const assignedCount = (data.exam_duties.assignments || []).filter(
                    (a) => a.examId === ex.id
                  ).length;
                  return (
                    <li
                      key={ex.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {lang === 'bn' && ex.titleBn ? ex.titleBn : ex.title}
                        </p>
                        <p className="truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {ex.date} · {ex.shift} · {ex.timeRange}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#0D5C43] dark:text-emerald-400">
                        {formatNum(assignedCount, lang)} staff
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {conflictCount > 0 && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {conflictCount} teacher double-booking conflict(s) detected — review in Exam Roster.
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modular Launch Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'টুলকিট মডিউলসমূহ' : 'Toolkit Modules'}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards
            .filter((card) => !simpleMode || card.id !== 'account')
            .map((card) => (
              <div
                key={card.id}
                onClick={() => onOpenModule(card.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenModule(card.id);
                  }
                }}
                role="button"
                tabIndex={0}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition duration-150 hover:border-slate-300 hover:bg-slate-50/50 focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700 dark:hover:bg-[#172033]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.accent}`}
                    >
                      {card.icon}
                    </div>
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className="font-mono text-xs tabular-nums">{card.index}</span>
                      <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900 dark:group-hover:text-white" />
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {card.meta}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {card.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
                  <span>{card.actionText}</span>
                  {card.standaloneHref &&
                    !(
                      typeof window !== 'undefined' &&
                      (window as { __TEACHMATE_STANDALONE_SINGLE_FILE__?: boolean })
                        .__TEACHMATE_STANDALONE_SINGLE_FILE__
                    ) && (
                      <a
                        href={card.standaloneHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="whitespace-nowrap font-medium text-slate-500 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
                      >
                        Open standalone
                      </a>
                    )}
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
