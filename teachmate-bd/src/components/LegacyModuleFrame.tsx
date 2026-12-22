import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import type { Language, NamespaceKey, ThemeMode } from '../types';

export interface LegacyBridgeHandle {
  requestExport: () => Promise<unknown>;
  importData: (data: unknown) => void;
  syncSnapshot: (data: unknown) => void;
}

interface LegacyModuleFrameProps {
  title: string;
  subtitle?: string;
  src: string;
  namespace: NamespaceKey;
  uid: string;
  theme: ThemeMode;
  lang: Language;
  initialData: unknown;
  accentColor?: 'blue' | 'emerald';
  onDataChanged: (data: unknown) => void;
  onLegacyReady?: (liveData: unknown) => void;
}

declare global {
  interface Window {
    __TEACHMATE_EMBEDDED_MODULES__?: Record<string, string>;
  }
}

export const LegacyModuleFrame = React.forwardRef<
  LegacyBridgeHandle,
  LegacyModuleFrameProps
>(function LegacyModuleFrame(
  {
    title,
    subtitle,
    src,
    namespace,
    uid,
    theme,
    lang,
    initialData,
    accentColor = 'blue',
    onDataChanged,
    onLegacyReady,
  },
  ref
) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [embeddedBlobUrl, setEmbeddedBlobUrl] = useState<string | null>(null);

  const embeddedHtml =
    typeof window !== 'undefined'
      ? window.__TEACHMATE_EMBEDDED_MODULES__?.[src]
      : undefined;
  const isEmbedded = Boolean(embeddedHtml);

  useEffect(() => {
    if (!embeddedHtml) {
      setEmbeddedBlobUrl(null);
      return;
    }
    const blob = new Blob([embeddedHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    setEmbeddedBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [embeddedHtml, reloadNonce]);

  const resolvedIframeSrc = isEmbedded ? embeddedBlobUrl || undefined : src;

  const pendingExportRef = useRef<Map<string, (data: unknown) => void>>(
    new Map()
  );

  const initialDataRef = useRef(initialData);
  initialDataRef.current = initialData;

  const onDataChangedRef = useRef(onDataChanged);
  onDataChangedRef.current = onDataChanged;

  const onLegacyReadyRef = useRef(onLegacyReady);
  onLegacyReadyRef.current = onLegacyReady;

  const uidRef = useRef(uid);
  const themeRef = useRef(theme);
  const langRef = useRef(lang);

  const prevSentThemeRef = useRef<ThemeMode | null>(null);
  const prevSentLangRef = useRef<Language | null>(null);
  const prevSentUidRef = useRef<string | null>(null);

  const postToIframe = (type: string, extra: Record<string, unknown> = {}) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      const targetOrigin =
        isEmbedded || window.location.origin === 'null' ? '*' : window.location.origin;
      win.postMessage(
        { source: 'teachmate-shell', type, ...extra },
        targetOrigin
      );
    } catch (err) {
      console.warn('Bridge postMessage error:', err);
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const validOrigin =
        event.origin === window.location.origin ||
        (isEmbedded && (event.origin === 'null' || event.origin === '' || event.origin.startsWith('blob:')));
      if (!validOrigin) return;
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }
      const msg = event.data;
      if (!msg || msg.source !== 'teachmate-legacy' || msg.module !== namespace) {
        return;
      }

      if (msg.type === 'LEGACY_READY') {
        setReady(true);
        prevSentUidRef.current = uidRef.current;
        prevSentThemeRef.current = themeRef.current;
        prevSentLangRef.current = langRef.current;

        const liveData = msg.payload?.data;
        if (onLegacyReadyRef.current && liveData) {
          onLegacyReadyRef.current(liveData);
        }

        postToIframe('TEACHMATE_INIT', {
          uid: uidRef.current,
          theme: themeRef.current,
          lang: langRef.current,
          forceHydrate: false,
          initialData: initialDataRef.current,
        });
      } else if (msg.type === 'LEGACY_DATA_CHANGED') {
        onDataChangedRef.current(msg.payload);
      } else if (msg.type === 'LEGACY_EXPORT_RESPONSE') {
        const { requestId, data } = msg.payload || {};
        const resolver = pendingExportRef.current.get(requestId);
        if (resolver) {
          pendingExportRef.current.delete(requestId);
          resolver(data);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [namespace]);

  // Allow Escape key to exit fullscreen workspace view
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  uidRef.current = uid;
  themeRef.current = theme;
  langRef.current = lang;

  useEffect(() => {
    if (!ready || prevSentThemeRef.current === theme) return;
    prevSentThemeRef.current = theme;
    postToIframe('TEACHMATE_SET_THEME', { theme });
  }, [theme, ready]);

  useEffect(() => {
    if (!ready || prevSentLangRef.current === lang) return;
    prevSentLangRef.current = lang;
    postToIframe('TEACHMATE_SET_LANG', { lang });
  }, [lang, ready]);

  useEffect(() => {
    if (!ready || prevSentUidRef.current === uid) return;
    prevSentUidRef.current = uid;
    postToIframe('TEACHMATE_SET_UID', { uid });
  }, [uid, ready]);

  useImperativeHandle(ref, () => ({
    requestExport: () =>
      new Promise((resolve) => {
        if (!ready) {
          resolve(initialDataRef.current);
          return;
        }
        const requestId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const timeout = window.setTimeout(() => {
          pendingExportRef.current.delete(requestId);
          resolve(initialDataRef.current);
        }, 1200);
        pendingExportRef.current.set(requestId, (data) => {
          window.clearTimeout(timeout);
          resolve(data);
        });
        postToIframe('TEACHMATE_REQUEST_EXPORT', { requestId });
      }),
    importData: (data: unknown) => {
      postToIframe('TEACHMATE_IMPORT_DATA', { data });
    },
    syncSnapshot: (data: unknown) => {
      postToIframe('TEACHMATE_SYNC_SNAPSHOT', { data });
    },
  }));

  const handleReload = () => {
    setReady(false);
    if (isEmbedded) {
      setReloadNonce((n) => n + 1);
      return;
    }
    if (iframeRef.current) {
      iframeRef.current.src = `${src}?r=${Date.now()}`;
    }
  };

  const titleAccentClass =
    accentColor === 'emerald'
      ? 'text-[#0D5C43] dark:text-emerald-400'
      : 'text-blue-700 dark:text-blue-400';

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#0b1120]'
          : 'flex h-[calc(100vh-140px)] min-h-[640px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]'
      }
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-2 dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <span className={`truncate font-display font-semibold ${titleAccentClass}`}>
            {title}
          </span>
          {subtitle && (
            <>
              <span className="hidden text-slate-300 sm:inline dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="hidden truncate text-slate-500 sm:inline dark:text-slate-400">
                {subtitle}
              </span>
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title={expanded ? 'Exit full screen (Esc)' : 'Expand workspace'}
          >
            {expanded ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Exit Full</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Full Screen</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reload</span>
          </button>
          {!isEmbedded && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Standalone</span>
            </a>
          )}
        </div>
      </div>
      {resolvedIframeSrc && (
        <iframe
          key={isEmbedded ? reloadNonce : src}
          ref={iframeRef}
          src={resolvedIframeSrc}
          title={title}
          className="w-full flex-1 border-0 bg-white dark:bg-[#0b1120]"
          sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-popups allow-forms"
        />
      )}
    </div>
  );
});
