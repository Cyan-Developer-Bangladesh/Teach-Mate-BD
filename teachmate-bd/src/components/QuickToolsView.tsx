import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language, LessonsNamespace } from '../types';
import { NoticeTemplatesPanel } from './NoticeTemplatesPanel';

interface QuickToolsViewProps {
  lessonsData: LessonsNamespace;
  soundAlerts: boolean;
  customPickerNames: string[];
  lang?: Language;
  institutionName?: string;
  teacherName?: string;
  onToggleSound: () => void;
  onUpdateCustomNames: (names: string[]) => void;
}

const TIMER_PRESETS: { label: string; seconds: number }[] = [
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '2m', seconds: 120 },
  { label: '5m', seconds: 300 },
  { label: '10m', seconds: 600 },
  { label: '15m', seconds: 900 },
  { label: '30m', seconds: 1800 },
  { label: '45m', seconds: 2700 },
  { label: '1h', seconds: 3600 },
];

const MAX_TIMER_SECONDS = 23 * 3600 + 59 * 60 + 59;

function splitHMS(totalSeconds: number): { h: number; m: number; s: number } {
  const clamped = Math.max(0, Math.min(MAX_TIMER_SECONDS, Math.round(totalSeconds)));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return { h, m, s };
}

function clampInt(val: string | number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : parseInt(val, 10);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export const QuickToolsView: React.FC<QuickToolsViewProps> = ({
  lessonsData,
  soundAlerts,
  customPickerNames,
  lang = 'en',
  institutionName = '',
  teacherName = '',
  onToggleSound,
  onUpdateCustomNames,
}) => {
  const [toolTab, setToolTab] = useState<'classroom' | 'notices'>('classroom');
  // Reuse a single AudioContext across chimes so browsers don't hit context limits
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bellTimeoutRef = useRef<number | null>(null);
  const pickIntervalRef = useRef<number | null>(null);

  const playBellTone = useCallback((freq = 784, duration = 0.5) => {
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }, []);

  useEffect(() => {
    return () => {
      if (pickIntervalRef.current) window.clearInterval(pickIntervalRef.current);
      if (bellTimeoutRef.current) window.clearTimeout(bellTimeoutRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  // --- Random Name Picker ---
  const [source, setSource] = useState<'class' | 'custom'>('class');
  const profiles = useMemo(
    () => (Array.isArray(lessonsData.profiles) ? lessonsData.profiles : []),
    [lessonsData.profiles]
  );
  const [selectedClassId, setSelectedClassId] = useState(
    lessonsData.activeProfileId || lessonsData.profiles?.[0]?.id || ''
  );
  const [customText, setCustomText] = useState(customPickerNames.join('\n'));
  const [excludePicked, setExcludePicked] = useState(true);
  const [pickedHistory, setPickedHistory] = useState<string[]>([]);
  const [currentPick, setCurrentPick] = useState<string | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  // Sync external updates into custom picker textarea
  useEffect(() => {
    const joined = customPickerNames.join('\n');
    setCustomText((prev) => (prev === joined ? prev : joined));
  }, [customPickerNames]);

  // Keep selected class in sync if profiles load asynchronously
  useEffect(() => {
    if (!profiles.length) {
      if (selectedClassId) setSelectedClassId('');
      return;
    }
    const stillExists = profiles.some((p) => p.id === selectedClassId);
    if (!stillExists) {
      setSelectedClassId(lessonsData.activeProfileId || profiles[0].id);
    }
  }, [profiles, selectedClassId, lessonsData.activeProfileId]);

  const rosterNames = useMemo(() => {
    if (source === 'custom') {
      return customText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    const profile =
      profiles.find((p) => p.id === selectedClassId) || profiles[0];
    return profile
      ? (profile.students || []).map((s) => `${s.roll} · ${s.name}`)
      : [];
  }, [source, customText, profiles, selectedClassId]);

  const availablePool = useMemo(() => {
    if (!excludePicked) return rosterNames;
    const pickedSet = new Set(pickedHistory);
    return rosterNames.filter((n) => !pickedSet.has(n));
  }, [rosterNames, excludePicked, pickedHistory]);

  const stopPickerSpin = () => {
    if (pickIntervalRef.current) {
      window.clearInterval(pickIntervalRef.current);
      pickIntervalRef.current = null;
    }
    setIsSpinning(false);
  };

  const handlePick = () => {
    const pool = availablePool.length ? availablePool : rosterNames;
    if (!pool.length || isSpinning) return;
    setIsSpinning(true);
    let ticks = 0;
    pickIntervalRef.current = window.setInterval(() => {
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      setCurrentPick(candidate);
      ticks++;
      if (ticks >= 12) {
        stopPickerSpin();
        const winner = pool[Math.floor(Math.random() * pool.length)];
        setCurrentPick(winner);
        setPickedHistory((prev) => [winner, ...prev.slice(0, 19)]);
        if (soundAlerts) playBellTone(659, 0.35);
      }
    }, 65);
  };

  // --- Class Timer & Stopwatch ---
  const [mode, setMode] = useState<'timer' | 'stopwatch'>('timer');
  const [presetSec, setPresetSec] = useState(300); // 5 min default
  const [remainingSec, setRemainingSec] = useState(300);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(false);
  const [alertFlash, setAlertFlash] = useState(false);
  const [laps, setLaps] = useState<string[]>([]);

  // Customizable HH : MM : SS fields
  const [customHours, setCustomHours] = useState('0');
  const [customMinutes, setCustomMinutes] = useState('5');
  const [customSeconds, setCustomSeconds] = useState('0');
  const [timerFeedback, setTimerFeedback] = useState<string | null>(null);

  const lastTickRef = useRef<number>(0);
  const completedRef = useRef(false);

  const showTimerFeedback = (msg: string) => {
    setTimerFeedback(msg);
    window.setTimeout(() => setTimerFeedback(null), 2200);
  };

  const syncCustomFields = (totalSec: number) => {
    const { h, m, s } = splitHMS(totalSec);
    setCustomHours(String(h));
    setCustomMinutes(String(m));
    setCustomSeconds(String(s));
  };

  const formatTimer = (sec: number) => {
    const total = Math.max(0, Math.ceil(sec));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const formatStopwatch = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const cs = Math.floor((ms % 1000) / 10);
    const base = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
    return h > 0 ? `${String(h).padStart(2, '0')}:${base}` : base;
  };

  // Pure interval loop — completion side effects happen in effect below
  useEffect(() => {
    if (!running) return;
    lastTickRef.current = performance.now();

    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;

      if (mode === 'timer') {
        setRemainingSec((prev) => Math.max(0, prev - delta / 1000));
      } else {
        setElapsedMs((prev) => prev + delta);
      }
    }, 50);

    return () => window.clearInterval(id);
  }, [running, mode]);

  // Handle timer reaching zero cleanly outside state updater
  useEffect(() => {
    if (mode !== 'timer' || !running) return;
    if (remainingSec <= 0 && !completedRef.current) {
      completedRef.current = true;
      setRunning(false);
      setAlertFlash(true);
      if (soundAlerts) {
        playBellTone(880, 0.45);
        bellTimeoutRef.current = window.setTimeout(() => playBellTone(1046, 0.65), 320);
      }
    }
  }, [mode, running, remainingSec, soundAlerts, playBellTone]);

  const applyPreset = (sec: number, label?: string) => {
    const clamped = Math.max(1, Math.min(MAX_TIMER_SECONDS, Math.round(sec)));
    completedRef.current = false;
    setRunning(false);
    setAlertFlash(false);
    setPresetSec(clamped);
    setRemainingSec(clamped);
    syncCustomFields(clamped);
    showTimerFeedback(`Timer set to ${label || formatTimer(clamped)}`);
  };

  const applyCustomTime = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const h = clampInt(customHours, 0, 23);
    const m = clampInt(customMinutes, 0, 59);
    const s = clampInt(customSeconds, 0, 59);
    const total = h * 3600 + m * 60 + s;
    if (total <= 0) {
      showTimerFeedback('Enter at least 1 second.');
      return;
    }
    applyPreset(total);
  };

  const adjustCustomField = (
    field: 'h' | 'm' | 's',
    delta: number
  ) => {
    const currentH = clampInt(customHours, 0, 23);
    const currentM = clampInt(customMinutes, 0, 59);
    const currentS = clampInt(customSeconds, 0, 59);
    const nextTotal = Math.max(
      1,
      Math.min(
        MAX_TIMER_SECONDS,
        currentH * 3600 +
          currentM * 60 +
          currentS +
          (field === 'h' ? delta * 3600 : field === 'm' ? delta * 60 : delta)
      )
    );
    syncCustomFields(nextTotal);
    if (!running) {
      completedRef.current = false;
      setAlertFlash(false);
      setPresetSec(nextTotal);
      setRemainingSec(nextTotal);
    }
  };

  const adjustLiveRemaining = (deltaSec: number) => {
    completedRef.current = false;
    setAlertFlash(false);
    setRemainingSec((prev) => {
      const next = Math.max(0, Math.min(MAX_TIMER_SECONDS, prev + deltaSec));
      if (!running) {
        setPresetSec(Math.max(1, Math.round(next)));
        syncCustomFields(Math.max(1, Math.round(next)));
      }
      return next;
    });
  };

  const handleStartPause = () => {
    setAlertFlash(false);
    if (mode === 'timer' && !running && remainingSec <= 0) {
      // Restart cleanly from preset duration instead of ringing immediately
      completedRef.current = false;
      setRemainingSec(Math.max(1, presetSec));
      setRunning(true);
      return;
    }
    completedRef.current = false;
    setRunning((r) => !r);
  };

  const handleResetTimer = () => {
    if (bellTimeoutRef.current) window.clearTimeout(bellTimeoutRef.current);
    completedRef.current = false;
    setRunning(false);
    setAlertFlash(false);
    if (mode === 'timer') {
      setRemainingSec(presetSec);
    } else {
      setElapsedMs(0);
      setLaps([]);
    }
  };

  const timerPct = presetSec > 0 ? Math.max(0, Math.min(1, remainingSec / presetSec)) : 0;
  const ringCircumference = 2 * Math.PI * 82;
  const customTotalSec =
    clampInt(customHours, 0, 23) * 3600 +
    clampInt(customMinutes, 0, 59) * 60 +
    clampInt(customSeconds, 0, 59);

  return (
    <div className="space-y-4">
      <div className="no-print inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setToolTab('classroom')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            toolTab === 'classroom'
              ? 'bg-[#312E81] text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {lang === 'bn' ? 'টাইমার ও নাম বাছাই' : 'Timer & Name Picker'}
        </button>
        <button
          type="button"
          onClick={() => setToolTab('notices')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
            toolTab === 'notices'
              ? 'bg-[#312E81] text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {lang === 'bn' ? 'নোটিশ ও শেয়ারিং' : 'Notices & WhatsApp Share'}
        </button>
      </div>

      {toolTab === 'notices' ? (
        <NoticeTemplatesPanel
          institutionName={institutionName}
          teacherName={teacherName}
          lang={lang}
        />
      ) : (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Random Name Picker */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Random Name Picker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pick a fair volunteer from any active class roster or custom list
              </p>
            </div>
            <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSource('class')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  source === 'class'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Class
              </button>
              <button
                type="button"
                onClick={() => setSource('custom')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  source === 'custom'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          <div className="mt-4">
            {source === 'class' ? (
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setPickedHistory([]);
                  setCurrentPick(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {profiles.length === 0 ? (
                  <option value="">
                    No classes yet — add one in Lesson Tracker or switch to Custom
                  </option>
                ) : (
                  profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.header?.className || p.label} ({(p.students || []).length} students)
                    </option>
                  ))
                )}
              </select>
            ) : (
              <textarea
                rows={4}
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  onUpdateCustomNames(
                    e.target.value
                      .split(/\r?\n/)
                      .map((s) => s.trim())
                      .filter(Boolean)
                  );
                }}
                placeholder="Paste one student name per line..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            )}
          </div>

          {/* Spotlight Display */}
          <div className="mt-5 flex min-h-[150px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isSpinning
                ? 'Selecting...'
                : currentPick
                ? 'Selected Student'
                : `${availablePool.length} ready to pick`}
            </p>
            <p
              className={`mt-2 font-display text-2xl font-bold tracking-tight transition sm:text-3xl ${
                isSpinning
                  ? 'scale-95 text-indigo-700 dark:text-indigo-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {currentPick || '—'}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={excludePicked}
                onChange={(e) => setExcludePicked(e.target.checked)}
                className="accent-indigo-800"
              />
              Exclude picked until reset
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopPickerSpin();
                  setPickedHistory([]);
                  setCurrentPick(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handlePick}
                disabled={isSpinning || rosterNames.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Shuffle className="h-4 w-4" />
                Pick Name
              </button>
            </div>
          </div>
        </div>

        {pickedHistory.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Picked History ({pickedHistory.length})
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {pickedHistory.join(' · ')}
            </p>
          </div>
        )}
      </div>

      {/* Class Timer & Stopwatch */}
      <div
        className={`flex flex-col justify-between rounded-xl border p-6 transition ${
          alertFlash
            ? 'border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-950/40'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Class Timer &amp; Stopwatch
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Custom hours, minutes, seconds &amp; audio bell alert
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleSound}
                title={soundAlerts ? 'Mute alert sound' : 'Enable alert sound'}
                aria-label={soundAlerts ? 'Mute alert sound' : 'Enable alert sound'}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {soundAlerts ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    completedRef.current = false;
                    setRunning(false);
                    setAlertFlash(false);
                    setMode('timer');
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    mode === 'timer'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Timer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    completedRef.current = false;
                    setRunning(false);
                    setAlertFlash(false);
                    setMode('stopwatch');
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    mode === 'stopwatch'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Stopwatch
                </button>
              </div>
            </div>
          </div>

          {/* Ring Readout */}
          <div className="my-5 flex flex-col items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 184 184">
                <circle
                  cx="92"
                  cy="92"
                  r="82"
                  fill="none"
                  strokeWidth="8"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                {mode === 'timer' && (
                  <circle
                    cx="92"
                    cy="92"
                    r="82"
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - timerPct)}
                    className={
                      alertFlash
                        ? 'stroke-amber-500 transition-all duration-150'
                        : 'stroke-[#312E81] transition-all duration-150 dark:stroke-indigo-400'
                    }
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className={`font-mono font-bold tracking-tight text-slate-900 tabular-nums dark:text-white ${
                    formatTimer(remainingSec).length > 5 && mode === 'timer'
                      ? 'text-2xl'
                      : 'text-3xl'
                  }`}
                >
                  {mode === 'timer'
                    ? formatTimer(remainingSec)
                    : formatStopwatch(elapsedMs)}
                </span>
                {alertFlash && (
                  <span className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Time is up
                  </span>
                )}
                {!alertFlash && timerFeedback && mode === 'timer' && (
                  <span className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {timerFeedback}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Live Adjust buttons while in Timer mode */}
            {mode === 'timer' && (
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustLiveRemaining(-30)}
                  className="rounded-md border border-slate-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  -30s
                </button>
                <button
                  type="button"
                  onClick={() => adjustLiveRemaining(30)}
                  className="rounded-md border border-slate-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  +30s
                </button>
                <button
                  type="button"
                  onClick={() => adjustLiveRemaining(60)}
                  className="rounded-md border border-slate-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  +1m
                </button>
              </div>
            )}
          </div>

          {mode === 'timer' && (
            <div className="mb-5 space-y-3">
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {TIMER_PRESETS.map((p) => {
                  const active = presetSec === p.seconds;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p.seconds, p.label)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                        active
                          ? 'border-[#312E81] bg-[#312E81] text-white dark:border-indigo-500 dark:bg-indigo-600'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Hours : Minutes : Seconds Picker */}
              <form
                onSubmit={applyCustomTime}
                noValidate
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <p className="mb-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Custom Duration (Hours : Minutes : Seconds)
                </p>
                <div className="flex flex-wrap items-end justify-center gap-2">
                  {(
                    [
                      { key: 'h', label: 'Hours', val: customHours, max: 23, setter: setCustomHours },
                      { key: 'm', label: 'Minutes', val: customMinutes, max: 59, setter: setCustomMinutes },
                      { key: 's', label: 'Seconds', val: customSeconds, max: 59, setter: setCustomSeconds },
                    ] as const
                  ).map((unit) => (
                    <div key={unit.key} className="flex flex-col items-center">
                      <span className="mb-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {unit.label}
                      </span>
                      <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => adjustCustomField(unit.key, -1)}
                          aria-label={`Decrease ${unit.label}`}
                          className="flex h-8 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          aria-label={unit.label}
                          value={unit.val}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                            unit.setter(digits);
                          }}
                          onBlur={() => {
                            unit.setter(String(clampInt(unit.val, 0, unit.max)));
                          }}
                          className="h-8 w-10 border-x border-slate-200 bg-transparent text-center font-mono text-sm font-bold tabular-nums text-slate-900 focus:outline-none dark:border-slate-700 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => adjustCustomField(unit.key, 1)}
                          aria-label={`Increase ${unit.label}`}
                          className="flex h-8 w-7 items-center justify-center text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="submit"
                    disabled={customTotalSec <= 0}
                    className="h-8 rounded-lg bg-[#0D5C43] px-3.5 text-xs font-semibold text-white transition hover:bg-[#0a4a36] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Set Time
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Playback Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleStartPause}
              className="inline-flex items-center gap-2 rounded-lg bg-[#312E81] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-800"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  {mode === 'timer' && remainingSec <= 0 ? 'Restart' : 'Start'}
                </>
              )}
            </button>

            {mode === 'stopwatch' && (
              <button
                type="button"
                disabled={!running && elapsedMs === 0}
                onClick={() =>
                  setLaps((prev) => [formatStopwatch(elapsedMs), ...prev.slice(0, 7)])
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Flag className="h-4 w-4" />
                Lap
              </button>
            )}

            <button
              type="button"
              onClick={handleResetTimer}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </div>

        {mode === 'stopwatch' && laps.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-3 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Recorded Laps
            </p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
              {laps.map((lap, i) => (
                <span key={i}>
                  #{laps.length - i}: {lap}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
      )}
    </div>
  );
};
