import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Columns2,
  Eye,
  FilePlus2,
  Highlighter,
  Italic,
  ListOrdered,
  PenLine,
  Printer,
  Redo2,
  RemoveFormatting,
  RotateCcw,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import { todayISO } from '../lib/defaults';

interface FreeEditorHeader {
  institution: string;
  examName: string;
  className: string;
  subject: string;
  time: string;
  fullMarks: string;
}

interface FreeEditorDraft {
  id: string;
  title: string;
  html: string;
  columns: '1-col' | '2-col';
  fontSize: number;
  lineHeight: '1.35' | '1.55' | '1.85';
  showHeader: boolean;
  header: FreeEditorHeader;
  updatedAt: string;
}

interface FreeEditorStore {
  activeDraftId: string;
  drafts: FreeEditorDraft[];
}

interface FreeWordProcessorProps {
  defaultInstitution: string;
}

const STORAGE_KEY = 'teachmate:free_editor_v1';
const FONT_SIZES = [12, 13, 14, 15, 16, 18, 20, 22, 24, 28];
const LINE_HEIGHTS: Array<{ value: '1.35' | '1.55' | '1.85'; label: string }> = [
  { value: '1.35', label: 'Compact' },
  { value: '1.55', label: 'Normal' },
  { value: '1.85', label: 'Relaxed' },
];

const MATH_SYMBOLS = [
  '√', 'π', '±', '×', '÷', '²', '³', '°', '≥', '≤', '≠', '→', '∑', '∞',
];

const STARTER_HTML = `<p><strong>১. নিচের প্রশ্নগুলোর উত্তর দাও:</strong> <span style="float:right;font-weight:600;">[মান: ১০]</span></p>
<p>ক) উদ্দীপকটি পড়ে মূল বক্তব্য লেখো।</p>
<p>খ) উদাহরণসহ ব্যাখ্যা করো।</p>
<div style="border:1px solid #94a3b8;background:#f8fafc;padding:10px 12px;margin:10px 0;border-radius:6px;">
  <p style="margin:0 0 6px 0;"><strong>উদ্দীপক:</strong> এখানে সৃজনশীল প্রশ্নের উদ্দীপক বা অনুচ্ছেদটি লিখুন।</p>
  <p style="margin:3px 0;">ক) জ্ঞানমূলক প্রশ্ন? <span style="float:right;">[১]</span></p>
  <p style="margin:3px 0;">খ) অনুধাবনমূলক প্রশ্নটি ব্যাখ্যা করো। <span style="float:right;">[২]</span></p>
  <p style="margin:3px 0;">গ) প্রয়োগমূলক প্রশ্নটি বিশ্লেষণ করো। <span style="float:right;">[৩]</span></p>
  <p style="margin:3px 0;">ঘ) উচ্চতর দক্ষতামূলক মতামত দাও। <span style="float:right;">[৪]</span></p>
</div>`;

const BENGALI_NUM_LIST_HTML = `<div style="margin:8px 0;">
  <p style="margin:4px 0;">১. প্রথম প্রশ্নটি এখানে লিখুন।</p>
  <p style="margin:4px 0;">২. দ্বিতীয় প্রশ্নটি এখানে লিখুন।</p>
  <p style="margin:4px 0;">৩. তৃতীয় প্রশ্নটি এখানে লিখুন।</p>
</div><p><br></p>`;

const MCQ_BLOCK_HTML = `<div style="margin:8px 0;">
  <p style="margin:4px 0;"><strong>প্রশ্ন:</strong> সঠিক উত্তরটি বাছাই করো: <span style="float:right;">[১]</span></p>
  <table style="width:100%;border-collapse:collapse;border:none;margin-top:4px;">
    <tr>
      <td style="border:none;padding:2px 6px;width:50%;">ক) প্রথম বিকল্প</td>
      <td style="border:none;padding:2px 6px;width:50%;">খ) দ্বিতীয় বিকল্প</td>
    </tr>
    <tr>
      <td style="border:none;padding:2px 6px;width:50%;">গ) তৃতীয় বিকল্প</td>
      <td style="border:none;padding:2px 6px;width:50%;">ঘ) চতুর্থ বিকল্প</td>
    </tr>
  </table>
</div><p><br></p>`;

const CQ_TEMPLATE_HTML = `<div style="border:1px solid #94a3b8;background:#f8fafc;padding:10px 12px;margin:10px 0;border-radius:6px;break-inside:avoid;">
  <p style="margin:0 0 6px 0;"><strong>উদ্দীপক:</strong> এখানে সৃজনশীল প্রশ্নের উদ্দীপক বা ঘটনাটি লিখুন।</p>
  <p style="margin:4px 0;">ক) জ্ঞানমূলক প্রশ্নটি লিখুন? <span style="float:right;font-weight:600;">[১]</span></p>
  <p style="margin:4px 0;">খ) অনুধাবনমূলক প্রশ্নটি ব্যাখ্যা করো। <span style="float:right;font-weight:600;">[২]</span></p>
  <p style="margin:4px 0;">গ) প্রয়োগমূলক প্রশ্নটি নির্ণয় করো। <span style="float:right;font-weight:600;">[৩]</span></p>
  <p style="margin:4px 0;">ঘ) উদ্দীপকের আলোকে মতামত বিশ্লেষণ করো। <span style="float:right;font-weight:600;">[৪]</span></p>
</div><p><br></p>`;

const EDITABLE_TABLE_HTML = `<table style="width:100%;border-collapse:collapse;margin:10px 0;break-inside:avoid;">
  <thead>
    <tr>
      <th style="border:1px solid #64748b;background:#f1f5f9;padding:6px 8px;text-align:left;">কলাম ক / বিষয়</th>
      <th style="border:1px solid #64748b;background:#f1f5f9;padding:6px 8px;text-align:left;">কলাম খ / বিবরণ</th>
      <th style="border:1px solid #64748b;background:#f1f5f9;padding:6px 8px;text-align:right;width:80px;">মান</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border:1px solid #64748b;padding:6px 8px;">আইটেম ১</td>
      <td style="border:1px solid #64748b;padding:6px 8px;">বিবরণ লিখুন</td>
      <td style="border:1px solid #64748b;padding:6px 8px;text-align:right;">৫</td>
    </tr>
    <tr>
      <td style="border:1px solid #64748b;padding:6px 8px;">আইটেম ২</td>
      <td style="border:1px solid #64748b;padding:6px 8px;">বিবরণ লিখুন</td>
      <td style="border:1px solid #64748b;padding:6px 8px;text-align:right;">৫</td>
    </tr>
  </tbody>
</table><p><br></p>`;

const MARKS_TAG_HTML = `<span style="float:right;font-weight:600;margin-left:8px;">[মান: ১০]</span>&nbsp;`;

function sanitizeEditorHtml(raw: string): string {
  if (typeof DOMParser === 'undefined') return raw;
  try {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    doc
      .querySelectorAll('script, style, iframe, object, embed, link, meta, base')
      .forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim().toLowerCase();
        if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
        } else if (
          (name === 'href' || name === 'src' || name === 'action') &&
          (val.startsWith('javascript:') ||
            val.startsWith('vbscript:') ||
            val.startsWith('data:text/html'))
        ) {
          el.removeAttribute(attr.name);
        }
      }
    });
    return doc.body.innerHTML;
  } catch {
    return '';
  }
}

function createDraft(defaultInstitution: string, index = 1): FreeEditorDraft {
  return {
    id: `free-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: index === 1 ? 'Free Draft 1' : `Free Draft ${index}`,
    html: index === 1 ? STARTER_HTML : '<p>এখানে প্রশ্ন বা লেখা শুরু করুন...</p>',
    columns: '1-col',
    fontSize: 15,
    lineHeight: '1.55',
    showHeader: true,
    header: {
      institution: defaultInstitution || 'Institution / Coaching Name',
      examName: 'Model Test / Class Test',
      className: 'Class 9',
      subject: 'বাংলা / English / Science',
      time: '১ ঘণ্টা ৩০ মিনিট',
      fullMarks: '৫০',
    },
    updatedAt: new Date().toISOString(),
  };
}

function loadStore(defaultInstitution: string): FreeEditorStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FreeEditorStore>;
      if (Array.isArray(parsed.drafts) && parsed.drafts.length > 0) {
        const cleanDrafts = parsed.drafts.map((d, i) => ({
          ...createDraft(defaultInstitution, i + 1),
          ...d,
          html: sanitizeEditorHtml(typeof d.html === 'string' ? d.html : ''),
          header: {
            institution: d.header?.institution ?? (defaultInstitution || 'Institution / Coaching Name'),
            examName: d.header?.examName ?? 'Model Test / Class Test',
            className: d.header?.className ?? 'Class 9',
            subject: d.header?.subject ?? 'Subject',
            time: d.header?.time ?? '১ ঘণ্টা ৩০ মিনিট',
            fullMarks: d.header?.fullMarks ?? '৫০',
          },
        }));
        const activeId = cleanDrafts.some((d) => d.id === parsed.activeDraftId)
          ? String(parsed.activeDraftId)
          : cleanDrafts[0].id;
        return { activeDraftId: activeId, drafts: cleanDrafts };
      }
    }
  } catch {
    // Storage unavailable (e.g., restricted browser privacy mode)
  }
  const initial = createDraft(defaultInstitution, 1);
  return { activeDraftId: initial.id, drafts: [initial] };
}

function saveStore(store: FreeEditorStore): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export const FreeWordProcessor: React.FC<FreeWordProcessorProps> = ({
  defaultInstitution,
}) => {
  const [store, setStore] = useState<FreeEditorStore>(() =>
    loadStore(defaultInstitution)
  );
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [textColor, setTextColor] = useState('#0f172a');
  const [highlightColor, setHighlightColor] = useState('#fef08a');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [confirmReset, setConfirmReset] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastDraftIdRef = useRef<string>('');
  const activeHtmlRef = useRef<string>('');

  const activeDraft = useMemo(() => {
    return (
      store.drafts.find((d) => d.id === store.activeDraftId) || store.drafts[0]
    );
  }, [store]);

  activeHtmlRef.current = activeDraft.html;
  const activeDraftId = activeDraft.id;

  // Sync contentEditable DOM when switching drafts or returning to Edit mode
  useEffect(() => {
    if (mode !== 'edit' || !editorRef.current) return;
    if (
      lastDraftIdRef.current !== activeDraftId ||
      editorRef.current.innerHTML !== activeHtmlRef.current
    ) {
      editorRef.current.innerHTML = sanitizeEditorHtml(activeHtmlRef.current);
      lastDraftIdRef.current = activeDraftId;
    }
  }, [activeDraftId, mode]);

  const scheduleSave = useCallback((nextStore: FreeEditorStore) => {
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveStore(nextStore);
      setSaveState('saved');
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateActiveDraft = useCallback(
    (patch: Partial<FreeEditorDraft>) => {
      setStore((prev) => {
        const nextDrafts = prev.drafts.map((d) =>
          d.id === prev.activeDraftId
            ? { ...d, ...patch, updatedAt: new Date().toISOString() }
            : d
        );
        const next = { ...prev, drafts: nextDrafts };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const updateHeader = (patch: Partial<FreeEditorHeader>) => {
    updateActiveDraft({ header: { ...activeDraft.header, ...patch } });
  };

  const syncHtmlFromDom = () => {
    if (!editorRef.current) return;
    updateActiveDraft({ html: editorRef.current.innerHTML });
  };

  const ensureSelectionInsideEditor = (el: HTMLDivElement) => {
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  };

  const keepFocus = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const execCmd = (command: string, value?: string) => {
    const run = () => {
      const el = editorRef.current;
      if (!el) return;
      ensureSelectionInsideEditor(el);
      try {
        document.execCommand(command, false, value);
        syncHtmlFromDom();
      } catch {
        // Ignore unsupported execCommand variants gracefully
      }
    };
    if (mode !== 'edit') {
      setMode('edit');
      window.requestAnimationFrame(run);
    } else {
      run();
    }
  };

  const insertHtmlAtCursor = (snippet: string) => {
    const run = () => {
      const el = editorRef.current;
      if (!el) return;
      ensureSelectionInsideEditor(el);
      try {
        const ok = document.execCommand('insertHTML', false, snippet);
        if (!ok) {
          el.innerHTML += snippet;
        }
      } catch {
        el.innerHTML += snippet;
      }
      syncHtmlFromDom();
    };
    if (mode !== 'edit') {
      setMode('edit');
      window.requestAnimationFrame(run);
    } else {
      run();
    }
  };

  const insertPlainSymbol = (symbol: string) => {
    const run = () => {
      const el = editorRef.current;
      if (!el) return;
      ensureSelectionInsideEditor(el);
      try {
        const ok = document.execCommand('insertText', false, symbol);
        if (!ok) {
          el.innerHTML += symbol;
        }
      } catch {
        el.innerHTML += symbol;
      }
      syncHtmlFromDom();
    };
    if (mode !== 'edit') {
      setMode('edit');
      window.requestAnimationFrame(run);
    } else {
      run();
    }
  };

  const handleNewDraft = () => {
    const fresh = createDraft(defaultInstitution, store.drafts.length + 1);
    const next: FreeEditorStore = {
      activeDraftId: fresh.id,
      drafts: [fresh, ...store.drafts],
    };
    setStore(next);
    scheduleSave(next);
    setMode('edit');
  };

  const handleDeleteDraft = () => {
    if (store.drafts.length <= 1) return;
    const remaining = store.drafts.filter((d) => d.id !== activeDraft.id);
    const next: FreeEditorStore = {
      activeDraftId: remaining[0].id,
      drafts: remaining,
    };
    setStore(next);
    scheduleSave(next);
  };

  const handleResetDraft = () => {
    const blank = '<p>এখানে প্রশ্ন বা লেখা শুরু করুন...</p>';
    updateActiveDraft({ html: blank });
    if (editorRef.current) editorRef.current.innerHTML = blank;
    setConfirmReset(false);
  };

  const handlePrintPdf = () => {
    document.body.classList.add('tm-printing-free-editor');
    const cleanup = () => {
      document.body.classList.remove('tm-printing-free-editor');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const cycleLineHeight = () => {
    const idx = LINE_HEIGHTS.findIndex((lh) => lh.value === activeDraft.lineHeight);
    const next = LINE_HEIGHTS[(idx + 1) % LINE_HEIGHTS.length];
    updateActiveDraft({ lineHeight: next.value });
  };

  const activeLineHeightLabel =
    LINE_HEIGHTS.find((lh) => lh.value === activeDraft.lineHeight)?.label || 'Normal';

  return (
    <div className="space-y-3">
      {/* Draft Controls & Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <select
            value={activeDraft.id}
            onChange={(e) => {
              const next = { ...store, activeDraftId: e.target.value };
              setStore(next);
              scheduleSave(next);
            }}
            aria-label="Select free editor draft"
            className="max-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {store.drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <input
            value={activeDraft.title}
            onChange={(e) => updateActiveDraft({ title: e.target.value })}
            aria-label="Draft title"
            placeholder="Draft title..."
            className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="h-3 w-3" />
            {saveState === 'saving' ? 'Saving...' : 'Saved'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleNewDraft}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            New Draft
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs dark:border-red-900 dark:bg-red-950/50">
              <span className="font-medium text-red-700 dark:text-red-300">Clear?</span>
              <button
                type="button"
                onClick={handleResetDraft}
                className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-1 text-[11px] font-medium text-slate-600 dark:text-slate-300"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}

          {store.drafts.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteDraft}
              aria-label="Delete draft"
              className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'preview'
                ? 'border-[#312E81] bg-[#312E81] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {mode === 'preview' ? (
              <>
                <PenLine className="h-3.5 w-3.5" />
                Back to Editor
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                A4 Preview
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0D5C43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0a4a36]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Formatting Toolbar (compact & horizontally scrollable on mobile) */}
      <div className="no-print space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('undo')}
            title="Undo"
            aria-label="Undo"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('redo')}
            title="Redo"
            aria-label="Redo"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('bold')}
            title="Bold"
            aria-label="Bold"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('italic')}
            title="Italic"
            aria-label="Italic"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('underline')}
            title="Underline"
            aria-label="Underline"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('strikeThrough')}
            title="Strikethrough"
            aria-label="Strikethrough"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          {/* Text Color & Highlight */}
          <label
            title="Text Color"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>A</span>
            <input
              type="color"
              value={textColor}
              onChange={(e) => {
                setTextColor(e.target.value);
                execCmd('foreColor', e.target.value);
              }}
              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
          <label
            title="Highlight Color"
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-1.5 py-1 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Highlighter className="h-3.5 w-3.5" />
            <input
              type="color"
              value={highlightColor}
              onChange={(e) => {
                setHighlightColor(e.target.value);
                execCmd('hiliteColor', e.target.value);
              }}
              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>

          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          {/* Font Size & Line Height */}
          <select
            value={activeDraft.fontSize}
            onChange={(e) => updateActiveDraft({ fontSize: Number(e.target.value) || 15 })}
            aria-label="Font size"
            className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {FONT_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz}px
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={cycleLineHeight}
            title="Toggle line height"
            className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            LH: {activeLineHeightLabel}
          </button>

          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          {/* Alignments */}
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('justifyLeft')}
            title="Align Left"
            aria-label="Align Left"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('justifyCenter')}
            title="Align Center"
            aria-label="Align Center"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('justifyRight')}
            title="Align Right"
            aria-label="Align Right"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('justifyFull')}
            title="Justify"
            aria-label="Justify"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <AlignJustify className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => execCmd('removeFormat')}
            title="Clear Formatting"
            aria-label="Clear Formatting"
            className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          {/* Column layout toggle */}
          <button
            type="button"
            onClick={() =>
              updateActiveDraft({
                columns: activeDraft.columns === '1-col' ? '2-col' : '1-col',
              })
            }
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
              activeDraft.columns === '2-col'
                ? 'border-[#312E81] bg-indigo-50 text-[#312E81] dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {activeDraft.columns === '2-col' ? '2-Column' : '1-Column'}
          </button>
        </div>

        {/* Bangladesh Exam Quick-Insert Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-2 dark:border-slate-800">
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => insertHtmlAtCursor(BENGALI_NUM_LIST_HTML)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ListOrdered className="h-3 w-3" />
            ১. ২. ৩. তালিকা
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => insertHtmlAtCursor(MCQ_BLOCK_HTML)}
            className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            + MCQ (ক/খ/গ/ঘ)
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => insertHtmlAtCursor(CQ_TEMPLATE_HTML)}
            className="shrink-0 whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#312E81] hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200"
          >
            + CQ উদ্দীপক
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => insertHtmlAtCursor(EDITABLE_TABLE_HTML)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <TableIcon className="h-3 w-3" />
            Table
          </button>
          <button
            type="button"
            onMouseDown={keepFocus}
            onClick={() => insertHtmlAtCursor(MARKS_TAG_HTML)}
            className="shrink-0 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#0D5C43] hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            + [মান: ১০]
          </button>

          <span className="mx-1 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

          {MATH_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => insertPlainSymbol(sym)}
              className="shrink-0 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {sym}
            </button>
          ))}
        </div>
      </div>

      {/* Optional School / Exam Header Editor */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={activeDraft.showHeader}
              onChange={(e) => updateActiveDraft({ showHeader: e.target.checked })}
              className="h-3.5 w-3.5 accent-[#312E81]"
            />
            Show School / Exam Header on A4 Paper
          </label>
          <span className="text-[11px] text-slate-400">{todayISO()}</span>
        </div>

        {activeDraft.showHeader && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <input
              value={activeDraft.header.institution}
              onChange={(e) => updateHeader({ institution: e.target.value })}
              placeholder="Institution name"
              className="col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              value={activeDraft.header.examName}
              onChange={(e) => updateHeader({ examName: e.target.value })}
              placeholder="Exam name"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              value={activeDraft.header.className}
              onChange={(e) => updateHeader({ className: e.target.value })}
              placeholder="Class"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              value={activeDraft.header.subject}
              onChange={(e) => updateHeader({ subject: e.target.value })}
              placeholder="Subject"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={activeDraft.header.time}
                onChange={(e) => updateHeader({ time: e.target.value })}
                placeholder="Time"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <input
                value={activeDraft.header.fullMarks}
                onChange={(e) => updateHeader({ fullMarks: e.target.value })}
                placeholder="Marks"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </div>

      {/* Live A4 Paper Sheet (Editable in Edit Mode, Crisp Read-Only in A4 Preview Mode) */}
      <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-2 sm:p-5 dark:border-slate-800 dark:bg-slate-950/60">
        <div
          className="free-editor-print-surface mx-auto w-full max-w-[210mm] rounded-lg border border-slate-300 bg-white px-5 py-6 text-slate-900 shadow-sm sm:px-[16mm] sm:py-[14mm]"
          style={{
            fontFamily:
              '"Hind Siliguri", "DM Sans", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
          }}
        >
          {activeDraft.showHeader && (
            <div className="mb-4 border-b-2 border-slate-900 pb-2.5 text-center">
              <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {activeDraft.header.institution || 'Institution Name'}
              </h2>
              <p className="text-sm font-semibold text-slate-800">
                {activeDraft.header.examName}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700">
                <span>
                  শ্রেণি / Class: <strong>{activeDraft.header.className}</strong>
                </span>
                <span>
                  বিষয় / Subject: <strong>{activeDraft.header.subject}</strong>
                </span>
                <span>
                  সময় / Time: <strong>{activeDraft.header.time}</strong>
                </span>
                <span>
                  পূর্ণমান / Marks: <strong>{activeDraft.header.fullMarks}</strong>
                </span>
              </div>
            </div>
          )}

          {mode === 'edit' ? (
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={syncHtmlFromDom}
              onBlur={syncHtmlFromDom}
              aria-label="Free rich text exam editor"
              className={`free-editor-content min-h-[420px] outline-none ${
                activeDraft.columns === '2-col' ? 'free-editor-two-col' : ''
              }`}
              style={{
                fontSize: `${activeDraft.fontSize}px`,
                lineHeight: activeDraft.lineHeight,
              }}
            />
          ) : (
            <div
              className={`free-editor-content min-h-[420px] ${
                activeDraft.columns === '2-col' ? 'free-editor-two-col' : ''
              }`}
              style={{
                fontSize: `${activeDraft.fontSize}px`,
                lineHeight: activeDraft.lineHeight,
              }}
              dangerouslySetInnerHTML={{
                __html: sanitizeEditorHtml(activeDraft.html),
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
