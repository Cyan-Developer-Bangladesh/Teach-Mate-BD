import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Calculator,
  FileText,
  FlaskConical,
  UserCheck,
} from 'lucide-react';
import { t } from '../lib/i18n';
import type { Language } from '../types';
import { AndroidDownloadButton } from './AndroidDownloadButton';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginViewProps {
  lang: Language;
  onToggleLang: () => void;
  onGoogleSignIn: () => void;
  onGuestMode: () => void;
  onSampleMode: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  lang,
  onToggleLang,
  onGoogleSignIn,
  onGuestMode,
  onSampleMode,
  isSigningIn,
  authError,
}) => {
  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl items-stretch px-4 py-8 lg:items-center lg:px-8">
        <div className="grid w-full overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-[#111827]">
          {/* Left Panel: Editorial Brand Anchor */}
          <div className="flex flex-col justify-between bg-[#312E81] p-8 text-white lg:col-span-7 lg:p-12">
            <div>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BrandMark size={40} />
                  <span className="font-display text-xl font-bold tracking-tight">
                    TeachMate BD
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="rounded-lg border border-indigo-400/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-indigo-100 transition hover:bg-white/20 whitespace-nowrap"
                >
                  {lang === 'en' ? 'বাংলা' : 'English'}
                </button>
              </div>

              <h1 className="mt-10 text-3xl font-bold leading-tight tracking-tight text-balance lg:text-4xl">
                {lang === 'bn'
                  ? 'বাংলাদেশের শিক্ষকদের জন্য সম্পূর্ণ ডিজিটাল টুলকিট'
                  : 'Every classroom workflow, organized in one smart desk.'}
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-indigo-100/90 lg:text-base">
                {lang === 'bn'
                  ? 'দৈনিক পাঠ ও হাজিরা, পরীক্ষার ডিউটি, সৃজনশীল প্রশ্নপত্র তৈরি, ফলাফল ও টিউশন ফি হিসাব এবং ক্লাসরুম টুলস — সবকিছু এক জায়গায়।'
                  : 'Track daily lessons and attendance, schedule exam invigilation duties, typeset A4 MCQ/CQ question papers, compute NCTB GPA merit sheets, and collect tuition fees — all in one place.'}
              </p>

              <div className="mt-10 grid gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
                  <div>
                    <p className="text-sm font-semibold">Daily Lesson Tracker</p>
                    <p className="text-xs text-indigo-200/80">
                      Blue/Red/Absent checks, streaks &amp; A4 PDF/CSV
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <p className="text-sm font-semibold">Exam &amp; Duty Roster Manager</p>
                    <p className="text-xs text-indigo-200/80">
                      Seat planner, conflict detection &amp; bilingual PDF
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                  <div>
                    <p className="text-sm font-semibold">Question Processor</p>
                    <p className="text-xs text-indigo-200/80">
                      MCQ, CQ, Math/Bengali toolbar &amp; 2-col A4 print
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <p className="text-sm font-semibold">Gradebook &amp; Fee Ledger</p>
                    <p className="text-xs text-indigo-200/80">
                      Auto GPA, merit positions &amp; tuition tracking
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-xs text-indigo-200/90">
              <span>Developed by Paradox Developers Bangladesh</span>
              <span>Installable Web App</span>
            </div>
          </div>

          {/* Right Panel: Authentication */}
          <div className="flex flex-col justify-center p-8 lg:col-span-5 lg:p-12">
            <div>
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                {t(lang, 'developer')}
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {lang === 'bn' ? 'TeachMate BD-তে প্রবেশ করুন' : 'Sign in to TeachMate BD'}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'ক্লাউড সিঙ্ক চালু রাখতে Google অ্যাকাউন্ট দিয়ে লগইন করুন অথবা সরাসরি গেস্ট মোডে কাজ শুরু করুন।'
                  : 'Sync your classes, question drafts, and fee ledger across devices with Google, or start immediately as a guest.'}
              </p>

              {authError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                  {authError}
                </div>
              )}

              <div className="mt-7 space-y-3">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  className="flex w-full items-center justify-center gap-3 rounded-lg bg-[#312E81] px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#FFFFFF"
                      d="M21.8 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.09v2.57h3.3c1.93-1.78 3.04-4.4 3.04-7.53Z"
                    />
                    <path
                      fill="#E0E7FF"
                      d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.57c-.91.61-2.08.97-3.45.97-2.65 0-4.9-1.79-5.7-4.2H2.89v2.65A10 10 0 0 0 12 22Z"
                    />
                    <path
                      fill="#F59E0B"
                      d="M6.3 13.73a6.02 6.02 0 0 1 0-3.46V7.62H2.89a10 10 0 0 0 0 8.76l3.41-2.65Z"
                    />
                    <path
                      fill="#FFFFFF"
                      d="M12 6.07c1.5 0 2.84.51 3.9 1.52l2.92-2.92C17.05 3.01 14.74 2 12 2A10 10 0 0 0 2.89 7.62L6.3 10.27c.8-2.41 3.05-4.2 5.7-4.2Z"
                    />
                  </svg>
                  <span>{isSigningIn ? 'Signing in...' : t(lang, 'continueGoogle')}</span>
                </button>

                <button
                  type="button"
                  onClick={onGuestMode}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <UserCheck className="h-4 w-4 text-slate-500" />
                  <span>{t(lang, 'continueGuest')}</span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={onSampleMode}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-semibold text-[#312E81] transition hover:bg-indigo-100 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-200 dark:hover:bg-indigo-950/70"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'bn'
                      ? 'নমুনা ডেটা দিয়ে ঘুরে দেখুন'
                      : 'Try Sample Data (Isolated Demo)'}
                  </span>
                </button>
                <AndroidDownloadButton className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-[#0D5C43] transition hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70" />
              </div>

              <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <strong className="text-slate-800 dark:text-slate-200">Data Privacy:</strong>{' '}
                Any data in this site is hosted by Firebase, and the developer (Paradox Developers Bangladesh) has no access to users&apos; data.
              </p>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>All data scoped under your UID</span>
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
