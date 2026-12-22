import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { SyllabusChapter, SyllabusStatus } from '../lib/plannerStorage';
import type { Language } from '../types';

interface SyllabusTrackerViewProps {
  items: SyllabusChapter[];
  lang: Language;
  onChange: (next: SyllabusChapter[]) => void;
}

const STATUS_ORDER: SyllabusStatus[] = [
  'not_started',
  'in_progress',
  'completed',
  'needs_revision',
];

const STATUS_META: Record<
  SyllabusStatus,
  { en: string; bn: string; badgeClass: string; icon: React.ReactNode }
> = {
  not_started: {
    en: 'Not Started',
    bn: 'শুরু হয়নি',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: <Circle className="h-3.5 w-3.5" />,
  },
  in_progress: {
    en: 'In Progress',
    bn: 'চলমান',
    badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  completed: {
    en: 'Completed',
    bn: 'সম্পন্ন',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  needs_revision: {
    en: 'Needs Revision',
    bn: 'রিভিশন প্রয়োজন',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    icon: <RotateCcw className="h-3.5 w-3.5" />,
  },
};

export const SyllabusTrackerView: React.FC<SyllabusTrackerViewProps> = ({
  items,
  lang,
  onChange,
}) => {
  const [statusFilter, setStatusFilter] = useState<SyllabusStatus | 'ALL'>('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [topic, setTopic] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  useEffect(() => {
    if (!showAdd) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAdd(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAdd]);

  const uniqueClasses = useMemo(
    () => Array.from(new Set(items.map((i) => i.className))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (classFilter !== 'ALL' && item.className !== classFilter) return false;
      return true;
    });
  }, [items, statusFilter, classFilter]);

  const counts = useMemo(() => {
    const total = items.length;
    const completed = items.filter((i) => i.status === 'completed').length;
    const inProgress = items.filter((i) => i.status === 'in_progress').length;
    const revision = items.filter((i) => i.status === 'needs_revision').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, revision, pct };
  }, [items]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !subject.trim() || !topic.trim()) return;
    const entry: SyllabusChapter = {
      id: `sy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      className: className.trim(),
      subject: subject.trim(),
      chapter: chapter.trim() || 'Unit',
      topic: topic.trim(),
      status: 'not_started',
      targetDate: targetDate || undefined,
      revisionNote: revisionNote.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    onChange([entry, ...items]);
    setChapter('');
    setTopic('');
    setRevisionNote('');
    setTargetDate('');
    setShowAdd(false);
  };

  const cycleStatus = (id: string) => {
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        const nextStatus =
          STATUS_ORDER[(STATUS_ORDER.indexOf(it.status) + 1) % STATUS_ORDER.length];
        return { ...it, status: nextStatus, updatedAt: new Date().toISOString() };
      })
    );
  };

  const updateNote = (id: string, note: string) => {
    onChange(
      items.map((it) =>
        it.id === id ? { ...it, revisionNote: note, updatedAt: new Date().toISOString() } : it
      )
    );
  };

  const deleteItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <div className="space-y-4">
      {/* Header & Progress */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'লেসন প্ল্যান ও সিলেবাস ট্র্যাকার' : 'Lesson Plan & Syllabus Tracker'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'অধ্যায়ভিত্তিক অগ্রগতি এবং পরীক্ষার আগে রিভিশন নোট সংরক্ষণ করুন।'
                : 'Track completed vs remaining chapters and keep pre-exam revision notes ready.'}
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Sheet
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C43] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0a4a36]"
            >
              <Plus className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'টপিক যোগ করুন' : 'Add Chapter / Topic'}
            </button>
          </div>
        </div>

        {/* Summary Strip + Bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-900/60">
            <p className="text-[11px] font-medium text-slate-500">Total Topics</p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {counts.total}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Completed
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
              {counts.completed} ({counts.pct}%)
            </p>
          </div>
          <div className="rounded-lg bg-blue-50/70 p-3 dark:bg-blue-950/30">
            <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
              In Progress
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-blue-800 dark:text-blue-300">
              {counts.inProgress}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50/70 p-3 dark:bg-amber-950/30">
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-400">
              Needs Revision
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-amber-900 dark:text-amber-300">
              {counts.revision}
            </p>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#0D5C43] transition-all duration-300 dark:bg-emerald-500"
            style={{ width: `${counts.pct}%` }}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              statusFilter === 'ALL'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            All
          </button>
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                statusFilter === s
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {lang === 'bn' ? STATUS_META[s].bn : STATUS_META[s].en}
            </button>
          ))}
        </div>
        {uniqueClasses.length > 0 && (
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">All Classes</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Topic List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-[#111827]">
          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {items.length === 0 ? 'No syllabus topics yet' : 'No topics match the current filter'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Add chapters with target dates and pre-exam revision notes so nothing gets missed before exams.
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a4a36]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Topic
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const meta = STATUS_META[item.status];
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {item.className} · {item.subject} · {item.chapter}
                      {item.targetDate ? ` · Target: ${item.targetDate}` : ''}
                    </p>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                      {item.topic}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cycleStatus(item.id)}
                      title="Click to cycle status"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${meta.badgeClass}`}
                    >
                      {meta.icon}
                      <span>{lang === 'bn' ? meta.bn : meta.en}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      aria-label="Delete topic"
                      className="no-print rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  value={item.revisionNote || ''}
                  onChange={(e) => updateNote(item.id, e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'পরীক্ষার আগে রিভিশন নোট লিখুন...'
                      : 'Pre-exam revision note (key formulas, tough pages, Qs to revisit)...'
                  }
                  className="mt-2.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-2 focus:outline-[#0D5C43] dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Add Topic Modal */}
      {showAdd && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleAdd}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Add Syllabus Topic
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Class *
                  </label>
                  <input
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Class 9 Science"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Subject *
                  </label>
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Physics"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Chapter / Unit
                  </label>
                  <input
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder="Chapter 2"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Topic *
                </label>
                <input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Equations of Motion & Graphs"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  Revision Note
                </label>
                <textarea
                  rows={2}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="Important examples or tricky concepts to revisit before exam..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0D5C43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a4a36]"
              >
                Save Topic
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
