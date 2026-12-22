import React from 'react';
import { Smartphone } from 'lucide-react';

interface AndroidDownloadButtonProps {
  className?: string;
}

export const AndroidDownloadButton: React.FC<AndroidDownloadButtonProps> = ({
  className,
}) => {
  const isStandalone =
    typeof window !== 'undefined' &&
    Boolean(
      (window as { __TEACHMATE_STANDALONE_SINGLE_FILE__?: boolean })
        .__TEACHMATE_STANDALONE_SINGLE_FILE__
    );

  if (isStandalone) return null;

  return (
    <a
      href="/TeachMateBD.apk"
      download="TeachMateBD.apk"
      className={
        className ||
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#0D5C43] transition hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
      }
    >
      <Smartphone className="h-3.5 w-3.5 shrink-0" />
      <span>Download Android App</span>
    </a>
  );
};
