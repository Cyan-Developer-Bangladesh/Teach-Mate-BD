import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ClipboardCheck,
  Download,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import {
  SCHOOL_DAYS,
  type ClassRoutineSlot,
  type SchoolDay,
} from '../lib/plannerStorage';
import type { AttendanceClass, Language } from '../types';

interface ClassRoutinePanelProps {
  routine: ClassRoutineSlot[];
  attendanceClasses: AttendanceClass[];
  lang: Language;
  onChange: (next: ClassRoutineSlot[]) => void;
  onTakeAttendance: (attendanceClassId: string) => void;
}

const DAY_LABELS: Record<SchoolDay, { en: string; bn: string }> = {
  Sat: { en: 'Saturday', bn: 'শনিবার' },
  Sun: { en: 'Sunday', bn: 'রবিবার' },
  Mon: { en: 'Monday', bn: 'সোমবার' },
  Tue: { en: 'Tuesday', bn: 'মঙ্গলবার' },
  Wed: { en: 'Wednesday', bn: 'বুধবার' },
  Thu: { en: 'Thursday', bn: 'বৃহস্পতিবার' },
};

export const ClassRoutinePanel: React.FC<ClassRoutinePanelProps> = ({
  routine,
  attendanceClasses,
  lang,
  onChange,
  onTakeAttendance,
}) => {
  const [selectedDay, setSelectedDay] = useState<SchoolDay | 'ALL'>('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [day, setDay] = useState<SchoolDay>('Sun');
  const [period, setPeriod] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:45');
  const [subject, setSubject] = useState('');
  const [className, setClassName] = useState(attendanceClasses[0]?.name || '');
  const [room, setRoom] = useState('');
  const [linkedClassId, setLinkedClassId] = useState(attendanceClasses[0]?.id || '');

  useEffect(() => {
    if (!showAdd) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAdd(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAdd]);

  const sortedSlots = useMemo(() => {
    return [...routine]
      .filter((s) => selectedDay === 'ALL' || s.day === selectedDay)
      .sort((a, b) => {
        const dayDiff = SCHOOL_DAYS.indexOf(a.day) - SCHOOL_DAYS.indexOf(b.day);
        if (dayDiff !== 0) return dayDiff;
        if (a.period !== b.period) return a.period - b.period;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [routine, selectedDay]);

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !className.trim()) return;
    const slot: ClassRoutineSlot = {
      id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      day,
      period: Math.max(1, Math.min(12, Number(period) || 1)),
      startTime: startTime.trim() || '09:00',
      endTime: endTime.trim() || '09:45',
      subject: subject.trim(),
      className: className.trim(),
      room: room.trim() || undefined,
      attendanceClassId: linkedClassId || undefined,
    };
    onChange([...routine, slot]);
    setSubject('');
    setRoom('');
    setShowAdd(false);
  };

  const handleDeleteSlot = (id: string) => {
    onChange(routine.filter((s) => s.id !== id));
  };

  const handleExportCsv = () => {
    const header = ['Day', 'Period', 'Start Time', 'End Time', 'Subject', 'Class', 'Room'];
    const rows = sortedSlots.map((s) => [
      s.day,
      String(s.period),
      s.startTime,
      s.endTime,
      s.subject,
      s.className,
      s.room || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teachmate-class-routine.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সাপ্তাহিক ক্লাস রুটিন' : 'Weekly Class Routine'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'বিষয় ও পিরিয়ডভিত্তিক রুটিন থেকে এক ক্লিকে হাজিরা নিন।'
              : 'Organize periods by day and jump straight into taking attendance.'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sortedSlots.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={sortedSlots.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'পিরিয়ড যোগ করুন' : 'Add Period'}
          </button>
        </div>
      </div>

      {/* Day Filter Strip */}
      <div className="no-print flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedDay('ALL')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            selectedDay === 'ALL'
              ? 'border-blue-700 bg-blue-700 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          {lang === 'bn' ? 'সব দিন' : 'All Days'} ({routine.length})
        </button>
        {SCHOOL_DAYS.map((d) => {
          const count = routine.filter((r) => r.day === d).length;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                selectedDay === d
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {lang === 'bn' ? DAY_LABELS[d].bn : d}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {/* Routine Table / Empty State */}
      {sortedSlots.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-[#111827]">
          <Calendar className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'এখনও কোনো রুটিন পিরিয়ড নেই' : 'No class periods scheduled yet'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Add your weekly subject periods to see your schedule and jump straight into attendance roll calls.
          </p>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Period
          </button>
        </div>
      ) : (
        <div className="print-only-surface overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="hidden border-b border-slate-300 px-4 py-3 print:block">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {lang === 'bn' ? 'সাপ্তাহিক ক্লাস রুটিন' : 'Weekly Class Routine'}
            </h2>
            <p className="text-xs text-slate-600">
              {selectedDay === 'ALL' ? 'Saturday – Thursday' : DAY_LABELS[selectedDay].en} · Printed {new Date().toLocaleDateString('en-GB')}
            </p>
          </div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <th className="px-4 py-2.5">Day</th>
                <th className="px-3 py-2.5">Period</th>
                <th className="px-3 py-2.5">Time</th>
                <th className="px-3 py-2.5">Subject</th>
                <th className="px-3 py-2.5">Class</th>
                <th className="px-3 py-2.5">Room</th>
                <th className="no-print px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedSlots.map((slot) => (
                <tr key={slot.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {lang === 'bn' ? DAY_LABELS[slot.day].bn : DAY_LABELS[slot.day].en}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                    #{slot.period}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {slot.startTime} – {slot.endTime}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                    {slot.subject}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                    {slot.className}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                    {slot.room || '—'}
                  </td>
                  <td className="no-print px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {slot.attendanceClassId &&
                        attendanceClasses.some((c) => c.id === slot.attendanceClassId) && (
                          <button
                            type="button"
                            onClick={() => onTakeAttendance(slot.attendanceClassId!)}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Take Attendance
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => handleDeleteSlot(slot.id)}
                        aria-label="Delete period"
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Period Modal */}
      {showAdd && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleAddSlot}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Add Routine Period
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Day
                </label>
                <select
                  value={day}
                  onChange={(e) => setDay(e.target.value as SchoolDay)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {SCHOOL_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {DAY_LABELS[d].en} ({DAY_LABELS[d].bn})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Period #
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={period}
                  onChange={(e) => setPeriod(Number(e.target.value) || 1)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Subject *
                </label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Physics"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Class Name *
                </label>
                <input
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. Class 9 Science"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Room (optional)
                </label>
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. Room 101"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              {attendanceClasses.length > 0 && (
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Link to Attendance Class (optional)
                  </label>
                  <select
                    value={linkedClassId}
                    onChange={(e) => {
                      setLinkedClassId(e.target.value);
                      const found = attendanceClasses.find((c) => c.id === e.target.value);
                      if (found && !className.trim()) setClassName(found.name);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="">None</option>
                    {attendanceClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.section ? ` (${c.section})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Save Period
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
