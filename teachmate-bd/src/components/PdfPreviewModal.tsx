import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, Loader2, Maximize2, Minimize2, Printer, X } from 'lucide-react';
import { downloadElementAsPdf, sanitizePdfFilename } from '../lib/pdfExport';

interface PdfPreviewModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  onClose: () => void;
  children: React.ReactNode;
}

const PORTRAIT_WIDTH_PX = 794;
const LANDSCAPE_WIDTH_PX = 1123;

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  open,
  title,
  subtitle,
  filename,
  orientation = 'portrait',
  onClose,
  children,
}) => {
  const deskRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fitMode, setFitMode] = useState(true);
  const [fitScale, setFitScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState<number>(0);

  const sheetWidthPx =
    orientation === 'landscape' ? LANDSCAPE_WIDTH_PX : PORTRAIT_WIDTH_PX;

  useEffect(() => {
    if (!open) return;
    setFitMode(true);
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open) return;
    const desk = deskRef.current;
    const sheet = sheetRef.current;
    if (!desk || !sheet) return;

    const measure = () => {
      const style = window.getComputedStyle(desk);
      const padX =
        (parseFloat(style.paddingLeft) || 0) +
        (parseFloat(style.paddingRight) || 0);
      const availableW = Math.max(240, desk.clientWidth - padX);
      const nextScale = Math.min(1, availableW / sheetWidthPx);
      setFitScale(nextScale);
      setSheetHeight(Math.max(sheet.scrollHeight, sheet.offsetHeight));
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(desk);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [open, sheetWidthPx, children]);

  if (!open) return null;

  const activeScale = fitMode ? fitScale : 1;

  const handleDownload = async () => {
    if (!sheetRef.current || downloading) return;
    setError(null);
    setDownloading(true);
    try {
      await downloadElementAsPdf(sheetRef.current, {
        filename: sanitizePdfFilename(filename),
        orientation,
        marginMm: 8,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate PDF. Try Print instead.'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex flex-col bg-slate-950/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Preview Toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3 dark:border-slate-800 dark:bg-[#111827]">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">
            {title}
          </h2>
          <p className="truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            {subtitle ||
              `A4 ${orientation === 'landscape' ? 'Landscape' : 'Portrait'} PDF Preview`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {fitScale < 0.99 && (
            <button
              type="button"
              onClick={() => setFitMode((v) => !v)}
              title={fitMode ? 'View at 100% zoom' : 'Fit entire page width'}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {fitMode ? (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">100%</span>
                </>
              ) : (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Fit</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#312E81] px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60 sm:px-3.5"
          >
            {downloading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden xs:inline">Saving...</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 sm:px-6 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Scrollable A4 Paper Desk with auto Fit-to-Width scaling */}
      <div
        ref={deskRef}
        className="flex-1 overflow-auto bg-slate-200/95 p-3 sm:p-6 dark:bg-[#0b1120]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="relative mx-auto overflow-hidden rounded-sm bg-white shadow-xl ring-1 ring-slate-300/80"
          style={{
            width: `${Math.round(sheetWidthPx * activeScale)}px`,
            height: sheetHeight > 0 ? `${Math.ceil(sheetHeight * activeScale)}px` : 'auto',
            backgroundColor: '#ffffff',
          }}
        >
          <div
            ref={sheetRef}
            className="pdf-paper-surface box-border overflow-hidden bg-white p-8 text-slate-900"
            style={{
              width: `${sheetWidthPx}px`,
              transformOrigin: 'top left',
              transform: `scale(${activeScale})`,
              backgroundColor: '#ffffff',
              color: '#0f172a',
              colorScheme: 'light',
            }}
          >
            {children}
          </div>
        </div>
        {fitMode && fitScale < 0.99 && (
          <p className="mt-2 text-center text-[11px] text-slate-600 dark:text-slate-400">
            Scaled to {Math.round(fitScale * 100)}% to fit your screen · Downloaded PDF exports at full A4 quality
          </p>
        )}
      </div>
    </div>
  );
};
