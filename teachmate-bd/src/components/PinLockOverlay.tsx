import React, { useState } from 'react';
import { Lock, LogOut } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface PinLockOverlayProps {
  teacherName: string;
  onUnlock: (pin: string) => Promise<boolean>;
  onSignOut: () => void;
}

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  teacherName,
  onUnlock,
  onSignOut,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      setError('Enter your 4–6 digit PIN.');
      return;
    }
    setChecking(true);
    setError(null);
    const ok = await onUnlock(pin);
    setChecking(false);
    if (!ok) {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#111827] p-7 text-center shadow-2xl"
      >
        <div className="mx-auto flex items-center justify-center gap-2.5">
          <BrandMark size={34} />
          <span className="font-display text-lg font-bold text-white">TeachMate BD</span>
        </div>

        <div className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-950 text-indigo-300">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-lg font-bold text-white">
          Workspace Locked
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Enter your PIN to access {teacherName}&apos;s records
        </p>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          maxLength={6}
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
            setError(null);
          }}
          placeholder="••••"
          className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-white focus:border-indigo-500 focus:outline-none"
        />

        {error && (
          <p className="mt-2.5 text-xs font-medium text-red-400">{error}</p>
        )}

        <button
          type="submit"
          disabled={checking || pin.length < 4}
          className="mt-5 w-full rounded-xl bg-[#312E81] px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {checking ? 'Verifying...' : 'Unlock Workspace'}
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out / Switch account
        </button>
      </form>
    </div>
  );
};
