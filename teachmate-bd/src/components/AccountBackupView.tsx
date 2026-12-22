import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CloudUpload,
  Download,
  Eye,
  History,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SyncConflict } from '../hooks/useSyncEngine';
import { todayISO } from '../lib/defaults';
import type { WorkspaceUiPrefs } from '../lib/plannerStorage';
import { validateBackupJson } from '../lib/storage';
import { AndroidDownloadButton } from './AndroidDownloadButton';
import type {
  AllNamespaces,
  NamespaceKey,
  SettingsNamespace,
  UnifiedBackup,
} from '../types';

interface AccountBackupViewProps {
  user: User | null;
  uid: string;
  isGuest: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  syncError: string | null;
  conflicts: SyncConflict[];
  data: AllNamespaces;
  uiPrefs: WorkspaceUiPrefs;
  hasPin: boolean;
  onUpdateUiPrefs: (patch: Partial<WorkspaceUiPrefs>) => void;
  onSetPin: (pin: string) => Promise<void>;
  onRemovePin: () => void;
  onLockNow: () => void;
  onUpdateSettings: (patch: Partial<SettingsNamespace>) => void;
  onSyncNow: () => Promise<void>;
  onResolveConflict: (ns: NamespaceKey, choice: 'keep_local' | 'use_cloud') => Promise<void>;
  onOpenChangelog: () => void;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onExportUnified: () => Promise<UnifiedBackup>;
  onRestoreUnified: (backup: UnifiedBackup) => Promise<void>;
  onResetWorkspace: () => void;
}

const NAMESPACE_LABELS: Record<NamespaceKey, string> = {
  lessons: 'Daily Lesson Tracker',
  attendance: 'Attendance Tracker',
  exam_duties: 'Exam & Duty Roster',
  questions: 'Question Processor',
  grades_fees: 'Gradebook & Fee Ledger',
  settings: 'Preferences & Settings',
};

export const AccountBackupView: React.FC<AccountBackupViewProps> = ({
  user,
  uid,
  isGuest,
  isOnline,
  isSyncing,
  pendingCount,
  lastSyncedAt,
  syncError,
  conflicts,
  data,
  uiPrefs,
  hasPin,
  onUpdateUiPrefs,
  onSetPin,
  onRemovePin,
  onLockNow,
  onUpdateSettings,
  onSyncNow,
  onResolveConflict,
  onOpenChangelog,
  onGoogleSignIn,
  onSignOut,
  onExportUnified,
  onRestoreUnified,
  onResetWorkspace,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [newPin, setNewPin] = useState('');

  const handleDownloadBackup = async () => {
    setErrorMsg(null);
    try {
      const backup = await onExportUnified();
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `teachmate-bd-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Unified JSON backup downloaded across all 6 namespaces.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateBackupJson(parsed);
      if (!valid) {
        setErrorMsg('Invalid TeachMate BD backup file structure.');
      } else {
        await onRestoreUnified(valid);
        setStatusMsg('All 6 namespaces restored successfully.');
      }
    } catch {
      setErrorMsg('Could not parse the selected JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Sync Conflict Resolution Banner */}
      {conflicts.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-800/80 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-sm font-bold text-amber-950 dark:text-amber-200">
                Cloud Sync Conflict Detected
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/85">
                Newer changes were found in Firebase from another device or session. Choose which copy to keep for each module below so nothing is overwritten accidentally.
              </p>
              <div className="mt-3 space-y-2.5">
                {conflicts.map((conflict) => (
                  <div
                    key={conflict.ns}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3 dark:border-amber-900/60 dark:bg-[#111827]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {NAMESPACE_LABELS[conflict.ns]}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Cloud updated: {new Date(conflict.remoteUpdatedAtMs).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onResolveConflict(conflict.ns, 'use_cloud')}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        Use Cloud Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveConflict(conflict.ns, 'keep_local')}
                        className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                      >
                        Keep Local Copy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account & Sync Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Account &amp; Cloud Sync
          </h2>

          <div className="mt-4 flex items-center gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Teacher'}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#312E81] font-display text-base font-bold text-white">
                {(data.settings.teacherName || 'T').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900 dark:text-white">
                {user?.displayName || data.settings.teacherName || 'Guest Teacher'}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {isGuest ? 'Guest Mode' : user?.email}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                UID: {uid}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-slate-500">Connectivity</p>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                {isOnline ? 'Connected' : 'Disconnected'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-slate-500">Pending Sync</p>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {pendingCount} namespace(s)
              </p>
            </div>
          </div>

          {lastSyncedAt && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Last synced: {new Date(lastSyncedAt).toLocaleString()}
            </p>
          )}
          {syncError && (
            <p className="mt-2 rounded bg-red-50 px-2.5 py-1.5 font-mono text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {syncError}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2.5">
            {isGuest ? (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="inline-flex items-center gap-2 rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                <CloudUpload className="h-4 w-4" />
                Sign in with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSyncNow()}
                disabled={!isOnline || isSyncing}
                className="inline-flex items-center gap-2 rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                <CloudUpload className="h-4 w-4" />
                {isSyncing ? 'Syncing...' : 'Sync Now'}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              {isGuest ? 'Exit Guest Mode' : 'Sign Out'}
            </button>
          </div>
        </div>

        {/* Unified Backup & Restore */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Unified JSON Backup &amp; Restore
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Export or restore all 6 cloud namespaces together plus your weekly routine, syllabus
            plan, and accessibility settings in one portable JSON file.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              lessons · {(data.lessons.profiles || []).length} classes
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              attendance · {(data.attendance.classes || []).length} classes ·{' '}
              {(data.attendance.students || []).length} students
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              exam_duties · {(data.exam_duties.exams || []).length} exams ·{' '}
              {(data.exam_duties.assignments || []).length} shifts
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              questions · {data.questions.papers.length} drafts
            </div>
            <div className="col-span-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              grades_fees · {data.grades_fees.students.length} students
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
            >
              <Download className="h-4 w-4" />
              Download Full Backup
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
              <Upload className="h-4 w-4" />
              Restore JSON
              <input
                type="file"
                accept="application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>
            {!(
              typeof window !== 'undefined' &&
              (window as { __TEACHMATE_STANDALONE_SINGLE_FILE__?: boolean })
                .__TEACHMATE_STANDALONE_SINGLE_FILE__
            ) && (
              <a
                href="/api/download-standalone"
                download="teachmate-bd-complete.html"
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-2 text-sm font-medium text-[#312E81] hover:bg-indigo-100 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-200 dark:hover:bg-indigo-950/70"
              >
                <Download className="h-4 w-4" />
                Download Single HTML
              </a>
            )}
            <AndroidDownloadButton className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-[#0D5C43] transition hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70" />
          </div>
        </div>
      </div>

      {/* Workspace Preferences */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Preferences
          </h2>
          <button
            type="button"
            onClick={onOpenChangelog}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <History className="h-3.5 w-3.5" />
            View Changelog (v1.5.0)
          </button>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Institution / Coaching Name
            </label>
            <input
              value={data.settings.institution}
              onChange={(e) => onUpdateSettings({ institution: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Display Language
            </label>
            <select
              value={data.settings.language}
              onChange={(e) =>
                onUpdateSettings({ language: e.target.value as 'en' | 'bn' })
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="en">English</option>
              <option value="bn">বাংলা (Bengali)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Appearance Theme
            </label>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  theme: data.settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {data.settings.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  Switch to Light Mode
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-indigo-800" />
                  Switch to Dark Mode
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Accessibility, Role View & Local PIN Lock */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#312E81] dark:text-indigo-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Accessibility &amp; Workspace Role
            </h2>
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Large Font Mode (বড় ফন্ট)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Increases text size across the whole toolkit for easier reading.
                </p>
              </div>
              <input
                type="checkbox"
                checked={uiPrefs.largeFont}
                onChange={(e) => onUpdateUiPrefs({ largeFont: e.target.checked })}
                className="h-4 w-4 accent-[#312E81]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  High-Contrast Mode
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sharpens borders and deepens text contrast in both themes.
                </p>
              </div>
              <input
                type="checkbox"
                checked={uiPrefs.highContrast}
                onChange={(e) => onUpdateUiPrefs({ highContrast: e.target.checked })}
                className="h-4 w-4 accent-[#312E81]"
              />
            </label>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <label className="block text-xs font-semibold text-slate-900 dark:text-white">
                Dashboard Role View
              </label>
              <select
                value={uiPrefs.roleMode}
                onChange={(e) =>
                  onUpdateUiPrefs({
                    roleMode:
                      e.target.value === 'head_teacher' ? 'head_teacher' : 'teacher',
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="teacher">Teacher View (Standard)</option>
                <option value="head_teacher">Head Teacher / Department Overview</option>
              </select>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#0D5C43] dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Local Privacy PIN Lock
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Protect personal student &amp; fee data on shared computers or phones with a 4–6 digit PIN (stored hashed locally).
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPin.length < 4) {
                setErrorMsg('PIN must be 4 to 6 digits.');
                return;
              }
              await onSetPin(newPin);
              setNewPin('');
              setErrorMsg(null);
              setStatusMsg('Local PIN lock enabled.');
            }}
            className="mt-4 flex flex-wrap gap-2"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={hasPin ? 'New 4–6 digit PIN' : 'Set 4–6 digit PIN'}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tracking-widest text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={newPin.length < 4}
              className="rounded-lg bg-[#0D5C43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a4a36] disabled:opacity-50"
            >
              {hasPin ? 'Update PIN' : 'Enable PIN'}
            </button>
          </form>

          {hasPin && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
              >
                <Lock className="h-3.5 w-3.5" />
                Lock Workspace Now
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemovePin();
                  setStatusMsg('Local PIN lock removed.');
                }}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Remove PIN
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Explicit Data Privacy & Export/Delete Guidance */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-900/70 dark:bg-indigo-950/30">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-900 dark:text-indigo-300" />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">
              Data Privacy, Export &amp; Deletion Guide
            </h3>
            <p className="text-sm leading-relaxed text-indigo-900/85 dark:text-indigo-200/90">
              All data in this site is hosted securely by Firebase under your personal account,
              and the developer (Paradox Developers Bangladesh) has no access to users&apos; data.
            </p>
            <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-indigo-900/85 dark:text-indigo-200/85">
              <li>
                <strong>Export a copy:</strong> Click <em>Download Full Backup</em> above to save all 6 namespaces (classes, attendance, exams, question drafts, grades/fees, and settings) as a portable JSON file.
              </li>
              <li>
                <strong>Erase workspace records:</strong> Use <em>Clear Workspace</em> below to wipe your local browser copy and overwrite your synced cloud records with an empty workspace.
              </li>
              <li>
                <strong>Revoke Google access:</strong> Sign out, then remove TeachMate BD under your Google Account &rarr; Security &rarr; Third-party apps &amp; services to disconnect sign-in completely.
              </li>
            </ol>
          </div>
        </div>
      </div>

      {/* Reset Danger Zone */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Clear &amp; Reset Workspace
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Removes local and synced records to start with an empty workspace. Export a backup first if needed.
          </p>
        </div>
        {confirmClearOpen ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-red-700 dark:text-red-300">
              Clear all records?
            </span>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetWorkspace();
                setConfirmClearOpen(false);
                setStatusMsg('Workspace cleared.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Confirm Clear
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Workspace
          </button>
        )}
      </div>
    </div>
  );
};
