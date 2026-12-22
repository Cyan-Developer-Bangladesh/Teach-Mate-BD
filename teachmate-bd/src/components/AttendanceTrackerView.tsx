import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AttendanceClass,
  AttendanceDayEntry,
  AttendanceNamespace,
  AttendanceStatus,
  AttendanceStudent,
  Language,
} from '../types';
import { todayISO } from '../lib/defaults';
import type { ClassRoutineSlot } from '../lib/plannerStorage';
import { ClassRoutinePanel } from './ClassRoutinePanel';
import { PdfPreviewModal } from './PdfPreviewModal';

interface AttendanceTrackerViewProps {
  value: AttendanceNamespace;
  institutionName?: string;
  lang?: Language;
  routine?: ClassRoutineSlot[];
  onRoutineChange?: (next: ClassRoutineSlot[]) => void;
  onChange: (next: AttendanceNamespace) => void;
}

const STATUS_META: Record<
  AttendanceStatus,
  { short: string; label: string; activeCls: string; badgeCls: string }
> = {
  present: {
    short: 'P',
    label: 'Present',
    activeCls: 'bg-emerald-600 text-white border-emerald-600',
    badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  absent: {
    short: 'A',
    label: 'Absent',
    activeCls: 'bg-red-600 text-white border-red-600',
    badgeCls: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300',
  },
  late: {
    short: 'L',
    label: 'Late',
    activeCls: 'bg-amber-500 text-white border-amber-500',
    badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  excused: {
    short: 'E',
    label: 'Excused',
    activeCls: 'bg-blue-600 text-white border-blue-600',
    badgeCls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  },
};

const STATUS_ORDER: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];

function shiftDateISO(iso: string, deltaDays: number): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return todayISO();
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function recordKey(classId: string, dateISO: string): string {
  return `${classId}__${dateISO}`;
}

function parseBulkAttendanceLines(
  rawText: string,
  existingRolls: string[]
): Array<{ roll: string; name: string; phone?: string }> {
  const maxExisting = existingRolls.reduce((max, r) => {
    const n = parseInt(String(r).replace(/\D+/g, ''), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  let nextAutoRoll = maxExisting + 1;

  const parsed: Array<{ roll: string; name: string; phone?: string }> = [];
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    let roll = '';
    let name = '';
    let phone: string | undefined;

    if (line.includes('\t')) {
      const cols = line.split('\t').map((c) => c.trim()).filter(Boolean);
      if (cols.length >= 2) {
        roll = cols[0];
        name = cols[1];
        phone = cols[2];
      } else if (cols.length === 1) {
        name = cols[0];
      }
    } else if (line.includes(',')) {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length >= 2 && cols[0] && cols[1]) {
        const firstLooksRoll = /^\w{0,4}\d+[a-zA-Z]?$/.test(cols[0]) || cols[0].length <= 8;
        if (firstLooksRoll) {
          roll = cols[0];
          name = cols[1];
          phone = cols[2] || undefined;
        } else {
          name = cols[0];
          roll = cols[1];
          phone = cols[2] || undefined;
        }
      } else {
        name = cols[0] || '';
      }
    } else {
      const dashMatch = line.match(/^([A-Za-z0-9#/-]{1,12})\s*[-–:|.]\s+(.+)$/);
      if (dashMatch) {
        roll = dashMatch[1].replace(/^#/, '').trim();
        name = dashMatch[2].trim();
      } else {
        name = line;
      }
    }

    name = name.trim().slice(0, 100);
    if (!name) continue;

    if (!roll) {
      roll = String(nextAutoRoll++);
    } else {
      const num = parseInt(roll.replace(/\D+/g, ''), 10);
      if (Number.isFinite(num) && num >= nextAutoRoll) {
        nextAutoRoll = num + 1;
      }
    }

    parsed.push({
      roll: roll.slice(0, 20),
      name,
      phone: phone ? phone.trim().slice(0, 30) : undefined,
    });
  }

  return parsed.slice(0, 300);
}

function compareRolls(a: AttendanceStudent, b: AttendanceStudent): number {
  const na = parseInt(a.roll.replace(/\D+/g, ''), 10);
  const nb = parseInt(b.roll.replace(/\D+/g, ''), 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return a.roll.localeCompare(b.roll);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const AttendanceTrackerView: React.FC<AttendanceTrackerViewProps> = ({
  value,
  institutionName,
  lang = 'en',
  routine = [],
  onRoutineChange,
  onChange,
}) => {
  const classes = useMemo(
    () => (Array.isArray(value.classes) ? value.classes : []),
    [value.classes]
  );
  const allStudents = useMemo(
    () => (Array.isArray(value.students) ? value.students : []),
    [value.students]
  );
  const allRecords = useMemo(
    () => (value.records && typeof value.records === 'object' ? value.records : {}),
    [value.records]
  );

  const activeClass: AttendanceClass | undefined = useMemo(
    () => classes.find((c) => c.id === value.activeClassId) || classes[0],
    [classes, value.activeClassId]
  );

  const [subTab, setSubTab] = useState<'daily' | 'monthly' | 'routine'>('daily');
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [selectedMonth, setSelectedMonth] = useState(() => todayISO().slice(0, 7));
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showAddClass, setShowAddClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassSection, setNewClassSection] = useState('');

  const [showAddStudent, setShowAddStudent] = useState(false);
  const [stRoll, setStRoll] = useState('');
  const [stName, setStName] = useState('');
  const [stPhone, setStPhone] = useState('');

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [confirmDeleteClass, setConfirmDeleteClass] = useState<AttendanceClass | null>(null);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<AttendanceStudent | null>(null);
  const [confirmClearDay, setConfirmClearDay] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const classStudents = useMemo(() => {
    if (!activeClass) return [];
    return allStudents
      .filter((s) => s.classId === activeClass.id)
      .sort(compareRolls);
  }, [allStudents, activeClass]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.roll.toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
    );
  }, [classStudents, searchQuery]);

  const dayKey = activeClass ? recordKey(activeClass.id, selectedDate) : '';
  const dayMap: Record<string, AttendanceDayEntry> = useMemo(
    () => (dayKey && allRecords[dayKey] ? allRecords[dayKey] : {}),
    [allRecords, dayKey]
  );

  const dailyStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    for (const s of classStudents) {
      const st = dayMap[s.id]?.status;
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else if (st === 'late') late++;
      else if (st === 'excused') excused++;
    }
    const marked = present + absent + late + excused;
    const rate = marked > 0 ? Math.round(((present + late) / marked) * 100) : 0;
    return { total: classStudents.length, present, absent, late, excused, marked, rate };
  }, [classStudents, dayMap]);

  const parsedBulkPreview = useMemo(
    () =>
      parseBulkAttendanceLines(
        bulkText,
        classStudents.map((s) => s.roll)
      ),
    [bulkText, classStudents]
  );

  const monthlyData = useMemo(() => {
    if (!activeClass) return { dates: [] as string[], rows: [] as Array<{
      student: AttendanceStudent;
      present: number;
      absent: number;
      late: number;
      excused: number;
      marked: number;
      rate: number;
    }> };

    const prefix = `${activeClass.id}__${selectedMonth}-`;
    const dates = Object.keys(allRecords)
      .filter((k) => k.startsWith(prefix) && Object.keys(allRecords[k] || {}).length > 0)
      .map((k) => k.slice(`${activeClass.id}__`.length))
      .sort();

    const rows = classStudents.map((student) => {
      let present = 0;
      let absent = 0;
      let late = 0;
      let excused = 0;
      for (const date of dates) {
        const entry = allRecords[recordKey(activeClass.id, date)]?.[student.id];
        if (!entry) continue;
        if (entry.status === 'present') present++;
        else if (entry.status === 'absent') absent++;
        else if (entry.status === 'late') late++;
        else if (entry.status === 'excused') excused++;
      }
      const marked = present + absent + late + excused;
      const rate = marked > 0 ? Math.round(((present + late) / marked) * 100) : 0;
      return { student, present, absent, late, excused, marked, rate };
    });

    return { dates, rows };
  }, [activeClass, allRecords, classStudents, selectedMonth]);

  // --- Handlers ---
  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newClassName.trim().slice(0, 80);
    if (!name) return;
    const created: AttendanceClass = {
      id: `att-cls-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name,
      section: newClassSection.trim().slice(0, 40) || undefined,
      createdAt: new Date().toISOString(),
    };
    onChange({
      ...value,
      activeClassId: created.id,
      classes: [...classes, created],
    });
    setNewClassName('');
    setNewClassSection('');
    setShowAddClass(false);
  };

  const handleConfirmDeleteClass = () => {
    if (!confirmDeleteClass) return;
    const nextClasses = classes.filter((c) => c.id !== confirmDeleteClass.id);
    const nextStudents = allStudents.filter((s) => s.classId !== confirmDeleteClass.id);
    const nextRecords: AttendanceNamespace['records'] = {};
    const prefix = `${confirmDeleteClass.id}__`;
    for (const [k, v] of Object.entries(allRecords)) {
      if (!k.startsWith(prefix)) nextRecords[k] = v;
    }
    onChange({
      activeClassId:
        value.activeClassId === confirmDeleteClass.id
          ? nextClasses[0]?.id || ''
          : value.activeClassId,
      classes: nextClasses,
      students: nextStudents,
      records: nextRecords,
    });
    setConfirmDeleteClass(null);
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;
    const name = stName.trim().slice(0, 100);
    if (!name) return;
    const maxRoll = classStudents.reduce((m, s) => {
      const n = parseInt(s.roll.replace(/\D+/g, ''), 10);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    const student: AttendanceStudent = {
      id: `att-st-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      classId: activeClass.id,
      roll: stRoll.trim().slice(0, 20) || String(maxRoll + 1),
      name,
      phone: stPhone.trim().slice(0, 30) || undefined,
    };
    onChange({
      ...value,
      students: [...allStudents, student],
    });
    setStRoll('');
    setStName('');
    setStPhone('');
    setShowAddStudent(false);
  };

  const handleBulkAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || parsedBulkPreview.length === 0) return;
    const additions: AttendanceStudent[] = parsedBulkPreview.map((item, idx) => ({
      id: `att-st-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      classId: activeClass.id,
      roll: item.roll,
      name: item.name,
      phone: item.phone,
    }));
    onChange({
      ...value,
      students: [...allStudents, ...additions],
    });
    setBulkText('');
    setShowBulkModal(false);
  };

  const handleConfirmDeleteStudent = () => {
    if (!confirmDeleteStudent) return;
    const sid = confirmDeleteStudent.id;
    const nextRecords: AttendanceNamespace['records'] = {};
    for (const [dk, entryMap] of Object.entries(allRecords)) {
      if (entryMap && sid in entryMap) {
        const clone = { ...entryMap };
        delete clone[sid];
        nextRecords[dk] = clone;
      } else {
        nextRecords[dk] = entryMap;
      }
    }
    onChange({
      ...value,
      students: allStudents.filter((s) => s.id !== sid),
      records: nextRecords,
    });
    setConfirmDeleteStudent(null);
  };

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    if (!activeClass) return;
    const prevEntry = dayMap[studentId];
    const nextDay = { ...dayMap };
    if (prevEntry?.status === status) {
      delete nextDay[studentId];
    } else {
      nextDay[studentId] = {
        status,
        note: prevEntry?.note,
      };
    }
    onChange({
      ...value,
      records: { ...allRecords, [dayKey]: nextDay },
    });
  };

  const handleSetNote = (studentId: string, note: string) => {
    if (!activeClass) return;
    const prevEntry = dayMap[studentId];
    if (!prevEntry) return;
    onChange({
      ...value,
      records: {
        ...allRecords,
        [dayKey]: {
          ...dayMap,
          [studentId]: { ...prevEntry, note: note.slice(0, 140) || undefined },
        },
      },
    });
  };

  const handleBulkMark = (status: AttendanceStatus) => {
    if (!activeClass || classStudents.length === 0) return;
    const nextDay: Record<string, AttendanceDayEntry> = { ...dayMap };
    for (const s of classStudents) {
      nextDay[s.id] = { status, note: dayMap[s.id]?.note };
    }
    onChange({
      ...value,
      records: { ...allRecords, [dayKey]: nextDay },
    });
  };

  const handleClearDay = () => {
    if (!activeClass) return;
    const nextRecords = { ...allRecords };
    delete nextRecords[dayKey];
    onChange({ ...value, records: nextRecords });
    setConfirmClearDay(false);
  };

  const handleExportCsv = () => {
    if (!activeClass) return;
    const header = [
      'Roll',
      'Student Name',
      'Phone',
      ...monthlyData.dates,
      'Present',
      'Absent',
      'Late',
      'Excused',
      'Attendance %',
    ];
    const lines = [header.map(escapeCsvCell).join(',')];
    for (const row of monthlyData.rows) {
      const dayCells = monthlyData.dates.map((d) => {
        const st = allRecords[recordKey(activeClass.id, d)]?.[row.student.id]?.status;
        return st ? STATUS_META[st].short : '';
      });
      lines.push(
        [
          row.student.roll,
          row.student.name,
          row.student.phone || '',
          ...dayCells,
          row.present,
          row.absent,
          row.late,
          row.excused,
          `${row.rate}%`,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${activeClass.name.replace(/[^a-zA-Z0-9]+/g, '_')}_${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // --- Empty State: No Classes Yet ---
  if (classes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111827]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
          <Users className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
          Attendance Tracker
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          This tracker is completely separate from Daily Lesson Tracker—classes and students do not sync between them. Create a class here to start taking daily attendance.
        </p>
        <button
          type="button"
          onClick={() => setShowAddClass(true)}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" />
          Add First Class
        </button>

        {showAddClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
            <form
              onSubmit={handleCreateClass}
              className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xl dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Add Attendance Class
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddClass(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Class Name *
                  </label>
                  <input
                    autoFocus
                    required
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="e.g. Class 9 Science"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Section / Batch (optional)
                  </label>
                  <input
                    value={newClassSection}
                    onChange={(e) => setNewClassSection(e.target.value)}
                    placeholder="e.g. Section A · Morning"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddClass(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Create Class
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Class Bar & Primary Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeClass?.id || ''}
              onChange={(e) => onChange({ ...value, activeClassId: e.target.value })}
              aria-label="Select attendance class"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` (${c.section})` : ''} ·{' '}
                  {allStudents.filter((s) => s.classId === c.id).length} students
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowAddClass(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Class
            </button>
            {activeClass && (
              <button
                type="button"
                onClick={() => setConfirmDeleteClass(activeClass)}
                aria-label="Delete active class"
                title="Delete class"
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddStudent(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Student
            </button>
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Users className="h-3.5 w-3.5" />
              Bulk Add Students
            </button>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Independent from Daily Lesson Tracker — classes and students added here are kept separate.
        </p>
      </div>

      {/* Sub-Tabs: Daily Roll Call | Monthly Register | Class Routine */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111827]">
          <button
            type="button"
            onClick={() => setSubTab('daily')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'daily'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Daily Roll Call
          </button>
          <button
            type="button"
            onClick={() => setSubTab('monthly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'monthly'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Monthly Register
          </button>
          <button
            type="button"
            onClick={() => setSubTab('routine')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              subTab === 'routine'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {lang === 'bn' ? 'ক্লাস রুটিন' : 'Class Routine'}
          </button>
        </div>

        {subTab === 'routine' ? null : subTab === 'daily' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateISO(d, -1))}
              aria-label="Previous day"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-300"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || todayISO())}
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#111827] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateISO(d, 1))}
              aria-label="Next day"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-300"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {selectedDate !== todayISO() && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO())}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-[#111827] dark:text-blue-300"
              >
                Today
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || todayISO().slice(0, 7))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#111827] dark:text-white"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={classStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setPdfOpen(true)}
              disabled={classStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              PDF Report
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip (Daily view) */}
      {subTab === 'daily' && (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
          {[
            { label: 'Total', val: dailyStats.total, cls: 'text-slate-900 dark:text-white' },
            { label: 'Present', val: dailyStats.present, cls: 'text-emerald-700 dark:text-emerald-400' },
            { label: 'Absent', val: dailyStats.absent, cls: 'text-red-600 dark:text-red-400' },
            { label: 'Late', val: dailyStats.late, cls: 'text-amber-600 dark:text-amber-400' },
            { label: 'Excused', val: dailyStats.excused, cls: 'text-blue-700 dark:text-blue-400' },
            { label: 'Rate', val: `${dailyStats.rate}%`, cls: 'text-slate-900 dark:text-white' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center dark:border-slate-800 dark:bg-[#111827]"
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {k.label}
              </p>
              <p className={`mt-0.5 font-display text-lg font-bold ${k.cls}`}>{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Main Panel */}
      {subTab === 'routine' ? (
        <ClassRoutinePanel
          routine={routine}
          attendanceClasses={classes}
          lang={lang}
          onChange={(next) => onRoutineChange?.(next)}
          onTakeAttendance={(classId) => {
            onChange({ ...value, activeClassId: classId });
            setSelectedDate(todayISO());
            setSubTab('daily');
          }}
        />
      ) : classStudents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#111827]">
          <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
            No students in {activeClass?.name} yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add students one by one or paste your full roster with Bulk Add.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddStudent(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Student
            </button>
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Users className="h-3.5 w-3.5" />
              Bulk Add Students
            </button>
          </div>
        </div>
      ) : subTab === 'daily' ? (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          {/* Search & Bulk Mark Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roll or student name..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleBulkMark('present')}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Check className="h-3 w-3" />
                All Present
              </button>
              <button
                type="button"
                onClick={() => handleBulkMark('absent')}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
              >
                All Absent
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearDay(true)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear Day
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredStudents.map((st) => {
              const entry = dayMap[st.id];
              return (
                <div
                  key={st.id}
                  className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-7 min-w-[36px] shrink-0 items-center justify-center rounded-md bg-slate-100 px-1.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {st.roll}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {st.name}
                      </p>
                      {st.phone && (
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {st.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {STATUS_ORDER.map((statusKey) => {
                      const meta = STATUS_META[statusKey];
                      const active = entry?.status === statusKey;
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => handleSetStatus(st.id, statusKey)}
                          title={meta.label}
                          aria-pressed={active}
                          className={`rounded-md border px-2.5 py-1 text-xs font-bold transition ${
                            active
                              ? meta.activeCls
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="sm:hidden">{meta.short}</span>
                          <span className="hidden sm:inline">{meta.label}</span>
                        </button>
                      );
                    })}
                    {entry && (
                      <input
                        value={entry.note || ''}
                        onChange={(e) => handleSetNote(st.id, e.target.value)}
                        placeholder="Note"
                        aria-label={`Note for ${st.name}`}
                        className="w-24 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStudent(st)}
                      aria-label={`Remove ${st.name}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredStudents.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                No students match &ldquo;{searchQuery}&rdquo;.
              </p>
            )}
          </div>
        </div>
      ) : (
        /* Monthly Register Table */
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {monthlyData.dates.length} day(s) recorded in {selectedMonth} for{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {activeClass?.name}
              </strong>
            </p>
          </div>
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Roll</th>
                <th className="px-3 py-2.5 font-semibold">Student Name</th>
                <th className="px-3 py-2.5 text-center font-semibold">Present</th>
                <th className="px-3 py-2.5 text-center font-semibold">Absent</th>
                <th className="px-3 py-2.5 text-center font-semibold">Late</th>
                <th className="px-3 py-2.5 text-center font-semibold">Excused</th>
                <th className="px-3 py-2.5 text-center font-semibold">Marked Days</th>
                <th className="px-3 py-2.5 text-right font-semibold">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {monthlyData.rows.map((row) => (
                <tr key={row.student.id}>
                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {row.student.roll}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                    {row.student.name}
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-emerald-700 dark:text-emerald-400">
                    {row.present}
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-red-600 dark:text-red-400">
                    {row.absent}
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-amber-600 dark:text-amber-400">
                    {row.late}
                  </td>
                  <td className="px-3 py-2.5 text-center font-semibold text-blue-700 dark:text-blue-400">
                    {row.excused}
                  </td>
                  <td className="px-3 py-2.5 text-center text-slate-600 dark:text-slate-400">
                    {row.marked}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white">
                    {row.marked > 0 ? `${row.rate}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Add Class */}
      {showAddClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleCreateClass}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Add Attendance Class
              </h3>
              <button
                type="button"
                onClick={() => setShowAddClass(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Class Name *
                </label>
                <input
                  autoFocus
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g. Class 9 Science"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Section / Batch (optional)
                </label>
                <input
                  value={newClassSection}
                  onChange={(e) => setNewClassSection(e.target.value)}
                  placeholder="e.g. Section A · Morning"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddClass(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Create Class
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Single Student */}
      {showAddStudent && activeClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleAddStudent}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Add Student to {activeClass.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Roll
                  </label>
                  <input
                    value={stRoll}
                    onChange={(e) => setStRoll(e.target.value)}
                    placeholder="Auto"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Student Name *
                  </label>
                  <input
                    autoFocus
                    required
                    value={stName}
                    onChange={(e) => setStName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Guardian Phone (optional)
                </label>
                <input
                  value={stPhone}
                  onChange={(e) => setStPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Add Student
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Bulk Add Students */}
      {showBulkModal && activeClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleBulkAdd}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Bulk Add Students — {activeClass.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Paste one student per line. Accepted formats: <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">101, Amina Rahman, 01711000000</code>, <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">102 - Rafiqul Islam</code>, tab-separated Excel columns, or plain names (rolls auto-assigned).
            </p>
            <textarea
              autoFocus
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'101, Amina Rahman, 01711000001\n102, Rafiqul Islam\n103 - Nusrat Jahan\nTanvir Ahmed'}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            {parsedBulkPreview.length > 0 && (
              <div className="mt-3 max-h-32 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                <p className="mb-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                  Ready to add {parsedBulkPreview.length} student(s):
                </p>
                <div className="space-y-1 text-slate-700 dark:text-slate-300">
                  {parsedBulkPreview.slice(0, 8).map((p, i) => (
                    <div key={`${p.roll}-${i}`} className="flex gap-2">
                      <span className="font-mono font-semibold text-slate-500">{p.roll}</span>
                      <span className="truncate">{p.name}</span>
                      {p.phone && <span className="ml-auto text-slate-400">{p.phone}</span>}
                    </div>
                  ))}
                  {parsedBulkPreview.length > 8 && (
                    <p className="text-[11px] text-slate-400">
                      + {parsedBulkPreview.length - 8} more...
                    </p>
                  )}
                </div>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={parsedBulkPreview.length === 0}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Add {parsedBulkPreview.length || ''} Students
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Class */}
      {confirmDeleteClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Delete &ldquo;{confirmDeleteClass.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              This removes all students and attendance records in this Attendance Tracker class. Daily Lesson Tracker is unaffected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteClass(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteClass}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete Class
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Student */}
      {confirmDeleteStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Remove {confirmDeleteStudent.name}?
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Roll {confirmDeleteStudent.roll} and their attendance history in this class will be removed.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteStudent(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear Day */}
      {confirmClearDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Clear attendance for {selectedDate}?
            </h3>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              All marked statuses for {activeClass?.name} on this date will be reset.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearDay(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearDay}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Clear Day
              </button>
            </div>
          </div>
        </div>
      )}

      {/* A4 PDF Report Preview */}
      {activeClass && (
        <PdfPreviewModal
          open={pdfOpen}
          title={`Attendance Register — ${activeClass.name}`}
          subtitle={`${institutionName || 'TeachMate BD'} · ${selectedMonth}`}
          filename={`Attendance_${activeClass.name}_${selectedMonth}.pdf`}
          orientation="portrait"
          onClose={() => setPdfOpen(false)}
        >
          <div style={{ fontFamily: 'Inter, system-ui, sans-serif', color: '#0f172a' }}>
            <div
              style={{
                borderBottom: '2px solid #0f172a',
                paddingBottom: '10px',
                marginBottom: '14px',
                textAlign: 'center',
              }}
            >
              <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>
                {institutionName || 'TeachMate BD'}
              </h1>
              <p style={{ fontSize: '13px', fontWeight: 600, margin: '4px 0 0' }}>
                Monthly Attendance Register — {activeClass.name}
                {activeClass.section ? ` (${activeClass.section})` : ''}
              </p>
              <p style={{ fontSize: '11px', color: '#475569', margin: '3px 0 0' }}>
                Month: {selectedMonth} · {monthlyData.dates.length} Day(s) Recorded ·{' '}
                {classStudents.length} Student(s)
              </p>
            </div>

            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '11px',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9' }}>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'left' }}>Roll</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'left' }}>Student Name</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Present</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Absent</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Late</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Excused</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'center' }}>Total Days</th>
                  <th style={{ border: '1px solid #cbd5e1', padding: '6px', textAlign: 'right' }}>Rate</th>
                </tr>
              </thead>
              <tbody>
                {monthlyData.rows.map((row) => (
                  <tr key={row.student.id}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', fontWeight: 600 }}>
                      {row.student.roll}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px' }}>
                      {row.student.name}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'center', color: '#047857', fontWeight: 600 }}>
                      {row.present}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'center', color: '#dc2626', fontWeight: 600 }}>
                      {row.absent}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'center', color: '#d97706', fontWeight: 600 }}>
                      {row.late}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'center', color: '#1d4ed8', fontWeight: 600 }}>
                      {row.excused}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'center' }}>
                      {row.marked}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '5px 6px', textAlign: 'right', fontWeight: 700 }}>
                      {row.marked > 0 ? `${row.rate}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: '42px',
                fontSize: '11px',
                color: '#334155',
              }}
            >
              <div style={{ borderTop: '1px solid #64748b', paddingTop: '6px', width: '180px', textAlign: 'center' }}>
                Class Teacher Signature
              </div>
              <div style={{ borderTop: '1px solid #64748b', paddingTop: '6px', width: '180px', textAlign: 'center' }}>
                Head Teacher / Principal
              </div>
            </div>
            <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '10px', color: '#94a3b8' }}>
              Generated with TeachMate BD · Paradox Developers Bangladesh
            </p>
          </div>
        </PdfPreviewModal>
      )}
    </div>
  );
};
