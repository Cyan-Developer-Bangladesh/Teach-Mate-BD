import React, { useEffect } from 'react';
import { History, X } from 'lucide-react';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

const RELEASES: {
  version: string;
  date: string;
  title: string;
  items: string[];
}[] = [
  {
    version: 'v1.5.0',
    date: 'Dec 2026',
    title: 'Word Processor & Streamlined Core',
    items: [
      'Added lightweight, mobile-friendly Word Processor / Free Editor inside Question Processor with Bangla/English typing, quick-insert MCQ/CQ/table/marks/math shortcuts, 1- & 2-column A4 preview, print CSS, and auto-saved drafts.',
      'Removed server-side AI features for a faster, leaner, offline-friendly core with instant local & cloud sync.',
      'Optimized Netlify and Cloud Run server bundles to eliminate cold-start errors.',
    ],
  },
  {
    version: 'v1.4.0',
    date: 'Dec 2026',
    title: 'Production Polish & Standalone Bundle',
    items: [
      'Added opt-in Sample Data mode so first-time visitors can explore every module safely.',
      'Added cloud sync conflict detection using updatedAt timestamps (Keep Local vs Use Cloud).',
      'Improved empty states with action buttons, print styling, and mobile safe-area layout.',
      'Added clear user data export/deletion guidance and a single-file standalone HTML build.',
    ],
  },
  {
    version: 'v1.3.0',
    date: 'Dec 2026',
    title: 'Independent Attendance Tracker',
    items: [
      'Added a dedicated Attendance Tracker beside Daily Lesson Tracker with separate rosters.',
      'Included Bulk Add Students (auto-roll parsing & preview), daily roll call, CSV, and A4 PDF export.',
    ],
  },
  {
    version: 'v1.0.0',
    date: 'Nov 2026',
    title: 'TeachMate BD Launch',
    items: [
      'Unified Daily Lesson Tracker, Exam & Duty Roster Manager, Question Processor, Gradebook & Fee Ledger, Quick Classroom Tools, and Firebase cloud sync.',
    ],
  },
];

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-modal-title"
    >
      <div
        className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-[#312E81] dark:text-indigo-400" />
            <h2
              id="changelog-modal-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Release Notes &amp; Changelog
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close changelog"
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5 py-2 dark:divide-slate-800">
          {RELEASES.map((rel) => (
            <section key={rel.version} className="py-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  <span className="mr-2 font-mono text-xs text-[#312E81] dark:text-indigo-400">
                    {rel.version}
                  </span>
                  {rel.title}
                </h3>
                <span className="shrink-0 text-[11px] font-medium text-slate-400">
                  {rel.date}
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {rel.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0f172a] dark:text-slate-400">
          <span>Paradox Developers Bangladesh</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
