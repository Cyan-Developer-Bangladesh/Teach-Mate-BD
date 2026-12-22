import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  FilePlus2,
  LayoutTemplate,
  Loader2,
  PenLine,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { todayISO } from '../lib/defaults';
import { formatNum } from '../lib/i18n';
import { downloadElementAsPdf, sanitizePdfFilename } from '../lib/pdfExport';
import { FreeWordProcessor } from './FreeWordProcessor';
import { PdfPreviewModal } from './PdfPreviewModal';
import type {
  Language,
  QuestionBlock,
  QuestionBlockType,
  QuestionPaperData,
  QuestionsNamespace,
} from '../types';

interface QuestionProcessorViewProps {
  value: QuestionsNamespace;
  defaultInstitution: string;
  onChange: (next: QuestionsNamespace) => void;
}

const SYMBOLS = [
  '√', 'π', 'θ', '±', '≤', '≥', '°', 'α', 'β', 'γ', 'Δ', '≠', '≈', '×', '÷',
  '∞', '→', '∑', '∫', '½', '¼', '¾', '²', '³', 'ⁿ', 'ˣ', '₀', '₁', '₂', 'ₓ', '৳',
  'ক', 'খ', 'গ', 'ঘ', '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯',
];

const MCQ_LABELS_BN = ['ক', 'খ', 'গ', 'ঘ'] as const;
const MCQ_LABELS_EN = ['A', 'B', 'C', 'D'] as const;

export const QuestionProcessorView: React.FC<QuestionProcessorViewProps> = ({
  value,
  defaultInstitution,
  onChange,
}) => {
  const [editorMode, setEditorMode] = useState<'structured' | 'free'>('structured');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [confirmDeletePaper, setConfirmDeletePaper] = useState(false);
  const paperExportRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<{
    el: HTMLInputElement | HTMLTextAreaElement | null;
    applyValue?: (val: string) => void;
  }>({ el: null });

  const activePaper: QuestionPaperData = useMemo(() => {
    return (
      value.papers.find((p) => p.id === value.activePaperId) ||
      value.papers[0]
    );
  }, [value]);

  const updatePaper = (patch: Partial<QuestionPaperData>) => {
    if (!activePaper) return;
    const updated: QuestionPaperData = {
      ...activePaper,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    onChange({
      ...value,
      papers: value.papers.map((p) => (p.id === activePaper.id ? updated : p)),
    });
  };

  const computeTotalMarks = (blocks: QuestionBlock[]) =>
    blocks.reduce((sum, b) => sum + (Number(b.marks) || 0), 0);

  const updateBlocks = (blocks: QuestionBlock[]) => {
    updatePaper({ blocks, totalMarks: computeTotalMarks(blocks) });
  };

  const handleCreatePaper = () => {
    const newPaper: QuestionPaperData = {
      id: `paper-${Date.now()}`,
      title: `New Exam Paper ${value.papers.length + 1}`,
      institution: defaultInstitution || 'School / Coaching Name',
      examName: 'Model Test 2026',
      className: 'Class 10',
      subject: 'Mathematics',
      duration: '1 Hour 30 Minutes',
      totalMarks: 1,
      date: todayISO(),
      setCode: 'SET-A',
      instructions: 'Answer all questions carefully.',
      layout: '2-col',
      language: 'bn',
      showAnswerKey: false,
      fontSize: 'base',
      updatedAt: new Date().toISOString(),
      blocks: [
        {
          id: `qb-${Date.now()}`,
          type: 'mcq',
          stem: 'প্রশ্নটি এখানে লিখুন...',
          marks: 1,
          options: ['বিকল্প ১', 'বিকল্প ২', 'বিকল্প ৩', 'বিকল্প ৪'],
          correctIndex: 0,
        },
      ],
    };
    onChange({
      activePaperId: newPaper.id,
      papers: [newPaper, ...value.papers],
    });
  };

  const handleDuplicatePaper = () => {
    if (!activePaper) return;
    const clone: QuestionPaperData = {
      ...JSON.parse(JSON.stringify(activePaper)),
      id: `paper-${Date.now()}`,
      title: `${activePaper.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    onChange({
      activePaperId: clone.id,
      papers: [clone, ...value.papers],
    });
  };

  const handleDeletePaper = () => {
    if (!activePaper || value.papers.length <= 1) return;
    setConfirmDeletePaper(true);
  };

  const executeDeletePaper = () => {
    if (!activePaper || value.papers.length <= 1) {
      setConfirmDeletePaper(false);
      return;
    }
    const remaining = value.papers.filter((p) => p.id !== activePaper.id);
    onChange({
      activePaperId: remaining[0].id,
      papers: remaining,
    });
    setConfirmDeletePaper(false);
  };

  const addBlock = (type: QuestionBlockType) => {
    const id = `qb-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const isBn = activePaper.language === 'bn';
    let block: QuestionBlock;

    if (type === 'mcq') {
      block = {
        id,
        type: 'mcq',
        stem: isBn ? 'নতুন বহুনির্বাচনি প্রশ্ন...' : 'New multiple choice question...',
        marks: 1,
        options: isBn
          ? ['অপশন ১', 'অপশন ২', 'অপশন ৩', 'অপশন ৪']
          : ['Option A', 'Option B', 'Option C', 'Option D'],
        correctIndex: 0,
      };
    } else if (type === 'cq') {
      block = {
        id,
        type: 'cq',
        stem: isBn ? 'উদ্দীপকটি এখানে লিখুন...' : 'Write stimulus / passage here...',
        marks: 10,
        subQuestions: [
          { label: isBn ? 'ক' : 'a', text: isBn ? 'জ্ঞানমূলক প্রশ্ন...' : 'Knowledge question...', marks: 1 },
          { label: isBn ? 'খ' : 'b', text: isBn ? 'অনুধাবনমূলক প্রশ্ন...' : 'Comprehension question...', marks: 2 },
          { label: isBn ? 'গ' : 'c', text: isBn ? 'প্রয়োগমূলক প্রশ্ন...' : 'Application question...', marks: 3 },
          { label: isBn ? 'ঘ' : 'd', text: isBn ? 'উচ্চতর দক্ষতামূলক প্রশ্ন...' : 'Higher-order question...', marks: 4 },
        ],
      };
    } else {
      block = {
        id,
        type: 'short',
        stem: isBn ? 'সংক্ষিপ্ত প্রশ্নটি লিখুন...' : 'Write short answer question...',
        marks: 3,
        lines: 3,
      };
    }
    updateBlocks([...activePaper.blocks, block]);
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= activePaper.blocks.length) return;
    const copy = [...activePaper.blocks];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    updateBlocks(copy);
  };

  const duplicateBlock = (index: number) => {
    const orig = activePaper.blocks[index];
    const clone: QuestionBlock = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `qb-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    };
    const copy = [...activePaper.blocks];
    copy.splice(index + 1, 0, clone);
    updateBlocks(copy);
  };

  const deleteBlock = (index: number) => {
    updateBlocks(activePaper.blocks.filter((_, i) => i !== index));
  };

  const insertSymbol = (sym: string) => {
    const ref = lastFocusedRef.current;
    if (!ref.el || !ref.applyValue) return;
    const el = ref.el;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextVal = el.value.slice(0, start) + sym + el.value.slice(end);
    ref.applyValue(nextVal);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + sym.length, start + sym.length);
    });
  };

  const registerFocus = (
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
    applyValue: (val: string) => void
  ) => {
    lastFocusedRef.current = { el: e.currentTarget, applyValue };
  };

  const renderEditorModeTabs = () => (
    <div
      className="no-print flex w-full flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 sm:w-fit dark:border-slate-800 dark:bg-slate-900"
      role="tablist"
      aria-label="Question editor mode"
    >
      <button
        type="button"
        role="tab"
        aria-selected={editorMode === 'structured'}
        onClick={() => setEditorMode('structured')}
        className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:flex-initial ${
          editorMode === 'structured'
            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <LayoutTemplate className="h-3.5 w-3.5" />
        Structured Builder
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={editorMode === 'free'}
        onClick={() => setEditorMode('free')}
        className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:flex-initial ${
          editorMode === 'free'
            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <PenLine className="h-3.5 w-3.5" />
        Word Processor / Free Editor
      </button>
    </div>
  );

  if (editorMode === 'free') {
    return (
      <div className="space-y-4">
        {renderEditorModeTabs()}
        <FreeWordProcessor defaultInstitution={defaultInstitution} />
      </div>
    );
  }

  if (!activePaper) {
    return (
      <div className="space-y-4">
        {renderEditorModeTabs()}
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#111827]">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No Question Papers Yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Create a blank structured paper draft below, or switch to the Word Processor / Free Editor tab to type freely in Bangla and English.
          </p>
          <button
            type="button"
            onClick={handleCreatePaper}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#312E81] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-800"
          >
            <FilePlus2 className="h-4 w-4" />
            Create Blank Draft
          </button>
        </div>
      </div>
    );
  }

  const lang: Language = activePaper.language;
  const optLabels = lang === 'bn' ? MCQ_LABELS_BN : MCQ_LABELS_EN;
  const previewFontClass =
    activePaper.fontSize === 'sm'
      ? 'text-[12.5px]'
      : activePaper.fontSize === 'lg'
      ? 'text-[15.5px]'
      : 'text-[14px]';

  const handleDirectDownloadPdf = async () => {
    if (!paperExportRef.current || downloadingPdf) return;
    setPdfError(null);
    setDownloadingPdf(true);
    try {
      await downloadElementAsPdf(paperExportRef.current, {
        filename: sanitizePdfFilename(`${activePaper.title}-${activePaper.setCode}`),
        orientation: 'portrait',
        marginMm: 8,
      });
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'PDF download failed. Try Preview or Print.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const renderPaperContent = () => (
    <>
      {/* Print Exam Header */}
      <div className="border-b-2 border-slate-900 pb-3 text-center">
        <h2 className="font-display text-xl font-bold leading-tight text-slate-900">
          {activePaper.institution}
        </h2>
        <p className="mt-0.5 text-sm font-semibold text-slate-800">
          {activePaper.examName}
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-xs text-slate-700">
          <span>
            {lang === 'bn' ? 'শ্রেণি' : 'Class'}: <strong>{activePaper.className}</strong>
          </span>
          <span>
            {lang === 'bn' ? 'বিষয়' : 'Subject'}: <strong>{activePaper.subject}</strong>
          </span>
          <span>
            {lang === 'bn' ? 'সেট' : 'Set'}: <strong>{activePaper.setCode}</strong>
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs font-semibold text-slate-800">
          <span>
            {lang === 'bn' ? 'সময়' : 'Time'}: {activePaper.duration}
          </span>
          <span>{activePaper.date}</span>
          <span className="tabular-nums">
            {lang === 'bn' ? 'পূর্ণমান' : 'Full Marks'}:{' '}
            {formatNum(computeTotalMarks(activePaper.blocks), lang)}
          </span>
        </div>
      </div>

      {activePaper.instructions && (
        <p className="mt-2.5 border-b border-slate-300 pb-2 text-center text-xs italic text-slate-700">
          {activePaper.instructions}
        </p>
      )}

      {/* Question Body (1-col or 2-col newspaper layout) */}
      <div
        className={`mt-4 ${previewFontClass} leading-relaxed text-slate-900 ${
          activePaper.layout === '2-col'
            ? 'qp-two-col columns-1 gap-6 sm:columns-2 [column-rule:1px_solid_#cbd5e1]'
            : 'space-y-4'
        }`}
      >
        {activePaper.blocks.map((block, idx) => (
          <div key={block.id} className="qp-block mb-4 break-inside-avoid">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">
                <span className="mr-1.5 font-bold tabular-nums">
                  {formatNum(idx + 1, lang)}.
                </span>
                {block.stem}
              </p>
              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-700">
                [{formatNum(block.marks, lang)}]
              </span>
            </div>

            {block.type === 'mcq' && block.options && (
              <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 pl-5">
                {block.options.map((opt, oIdx) => (
                  <div
                    key={oIdx}
                    className={
                      activePaper.showAnswerKey && block.correctIndex === oIdx
                        ? 'font-bold text-indigo-900 underline'
                        : ''
                    }
                  >
                    <span className="mr-1 font-semibold">{optLabels[oIdx]})</span>
                    {opt}
                  </div>
                ))}
              </div>
            )}

            {block.type === 'cq' && block.subQuestions && (
              <div className="mt-1.5 space-y-1 pl-5">
                {block.subQuestions.map((sub, sIdx) => (
                  <div
                    key={sIdx}
                    className="flex items-start justify-between gap-2"
                  >
                    <span>
                      <strong className="mr-1">({sub.label})</strong>
                      {sub.text}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-600">
                      {formatNum(sub.marks, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {block.type === 'short' && (
              <div className="mt-2 space-y-2.5 pl-5">
                {Array.from({ length: Math.min(block.lines || 2, 6) }).map(
                  (_, lIdx) => (
                    <div
                      key={lIdx}
                      className="border-b border-dashed border-slate-300"
                    />
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">
        Typeset with TeachMate BD · Paradox Developers Bangladesh
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      {renderEditorModeTabs()}

      {/* Top Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePaper.id}
            onChange={(e) =>
              onChange({ ...value, activePaperId: e.target.value })
            }
            aria-label="Select question paper draft"
            className="max-w-[260px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 focus:outline-2 focus:outline-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {value.papers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreatePaper}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            New Draft
          </button>
          <button
            type="button"
            onClick={handleDuplicatePaper}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </button>
          {value.papers.length > 1 && (
            <button
              type="button"
              onClick={handleDeletePaper}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layout switcher */}
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => updatePaper({ layout: '1-col' })}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                activePaper.layout === '1-col'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              1-Column
            </button>
            <button
              type="button"
              onClick={() => updatePaper({ layout: '2-col' })}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                activePaper.layout === '2-col'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              2-Col Newspaper
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              updatePaper({ language: activePaper.language === 'bn' ? 'en' : 'bn' })
            }
            className="whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {activePaper.language === 'bn' ? 'ক,খ,গ (BN)' : 'A,B,C (EN)'}
          </button>

          <button
            type="button"
            onClick={() =>
              updatePaper({ showAnswerKey: !activePaper.showAnswerKey })
            }
            className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              activePaper.showAnswerKey
                ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Answer Key: {activePaper.showAnswerKey ? 'Shown' : 'Hidden'}
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview PDF
          </button>

          <button
            type="button"
            onClick={handleDirectDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#312E81] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="no-print rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {pdfError}
        </div>
      )}

      {/* Mobile Edit/Preview toggle */}
      <div className="no-print flex rounded-lg bg-slate-200/70 p-1 xl:hidden dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold ${
            mobilePane === 'edit'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Editor &amp; Blocks
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold ${
            mobilePane === 'preview'
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          A4 Print Preview
        </button>
      </div>

      {/* Split Desktop Workspace: Editor Left + Live A4 Preview Right */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Editor Pane */}
        <div
          className={`no-print space-y-4 xl:col-span-6 ${
            mobilePane === 'preview' ? 'hidden xl:block' : ''
          }`}
        >
          {/* Math & Bengali Symbol Toolbar */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111827]">
            <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Quick Math &amp; Bengali Symbol Toolbar (click inside any field, then tap a symbol)
            </p>
            <div className="flex flex-wrap gap-1">
              {SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertSymbol(sym);
                  }}
                  className="h-7 min-w-[28px] rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-xs font-medium text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-indigo-950"
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          {/* Auto Exam Header Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="mb-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
              Auto Exam Header
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">Draft Title</label>
                <input
                  value={activePaper.title}
                  onChange={(e) => updatePaper({ title: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ title: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">School / Coaching Name</label>
                <input
                  value={activePaper.institution}
                  onChange={(e) => updatePaper({ institution: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ institution: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Exam Name</label>
                <input
                  value={activePaper.examName}
                  onChange={(e) => updatePaper({ examName: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ examName: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Class</label>
                <input
                  value={activePaper.className}
                  onChange={(e) => updatePaper({ className: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ className: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Subject</label>
                <input
                  value={activePaper.subject}
                  onChange={(e) => updatePaper({ subject: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ subject: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Duration</label>
                  <input
                    value={activePaper.duration}
                    onChange={(e) => updatePaper({ duration: e.target.value })}
                    onFocus={(e) => registerFocus(e, (v) => updatePaper({ duration: v }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Set Code</label>
                  <input
                    value={activePaper.setCode}
                    onChange={(e) => updatePaper({ setCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">Instructions</label>
                <input
                  value={activePaper.instructions}
                  onChange={(e) => updatePaper({ instructions: e.target.value })}
                  onFocus={(e) => registerFocus(e, (v) => updatePaper({ instructions: v }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Question Blocks */}
          <div className="space-y-3">
            {activePaper.blocks.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center dark:border-slate-700 dark:bg-[#111827]">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  No questions added yet
                </p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Add question blocks manually below, or switch to the Word Processor / Free Editor tab for free-form typing.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => addBlock('mcq')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#312E81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    + Add MCQ
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('cq')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    + Add CQ
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('short')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    + Add Short
                  </button>
                </div>
              </div>
            )}
            {activePaper.blocks.map((block, idx) => {
              const patchBlock = (patch: Partial<QuestionBlock>) => {
                const next = [...activePaper.blocks];
                next[idx] = { ...block, ...patch };
                updateBlocks(next);
              };

              return (
                <div
                  key={block.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <span className="font-mono tabular-nums">
                        Q{idx + 1}.
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {block.type === 'mcq'
                          ? 'MCQ'
                          : block.type === 'cq'
                          ? 'Creative (CQ)'
                          : 'Short Answer'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <label className="mr-1 text-xs text-slate-500">
                        Marks
                        <input
                          type="number"
                          min={0}
                          value={block.marks}
                          onChange={(e) =>
                            patchBlock({ marks: Number(e.target.value) || 0 })
                          }
                          className="ml-1.5 w-14 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-center font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, -1)}
                        disabled={idx === 0}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, 1)}
                        disabled={idx === activePaper.blocks.length - 1}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateBlock(idx)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Duplicate block"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlock(idx)}
                        className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50"
                        title="Delete block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={block.type === 'cq' ? 3 : 2}
                    value={block.stem}
                    onChange={(e) => patchBlock({ stem: e.target.value })}
                    onFocus={(e) => registerFocus(e, (v) => patchBlock({ stem: v }))}
                    placeholder={
                      block.type === 'cq' ? 'Stimulus / passage...' : 'Question stem...'
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />

                  {block.type === 'mcq' && block.options && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {block.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`ans-${block.id}`}
                            checked={block.correctIndex === oIdx}
                            onChange={() => patchBlock({ correctIndex: oIdx })}
                            title="Mark correct answer"
                            className="accent-indigo-800"
                          />
                          <span className="w-5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                            {optLabels[oIdx]})
                          </span>
                          <input
                            value={opt}
                            onChange={(e) => {
                              const nextOpts = [...block.options!] as [
                                string,
                                string,
                                string,
                                string
                              ];
                              nextOpts[oIdx] = e.target.value;
                              patchBlock({ options: nextOpts });
                            }}
                            onFocus={(e) =>
                              registerFocus(e, (v) => {
                                const nextOpts = [...block.options!] as [
                                  string,
                                  string,
                                  string,
                                  string
                                ];
                                nextOpts[oIdx] = v;
                                patchBlock({ options: nextOpts });
                              })
                            }
                            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {block.type === 'cq' && block.subQuestions && (
                    <div className="mt-3 space-y-2">
                      {block.subQuestions.map((sub, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2">
                          <span className="w-6 text-xs font-semibold text-slate-600 dark:text-slate-400">
                            ({sub.label})
                          </span>
                          <input
                            value={sub.text}
                            onChange={(e) => {
                              const nextSubs = [...block.subQuestions!];
                              nextSubs[sIdx] = { ...sub, text: e.target.value };
                              patchBlock({ subQuestions: nextSubs });
                            }}
                            onFocus={(e) =>
                              registerFocus(e, (v) => {
                                const nextSubs = [...block.subQuestions!];
                                nextSubs[sIdx] = { ...sub, text: v };
                                patchBlock({ subQuestions: nextSubs });
                              })
                            }
                            className="flex-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                          <input
                            type="number"
                            min={0}
                            value={sub.marks}
                            onChange={(e) => {
                              const nextSubs = [...block.subQuestions!];
                              nextSubs[sIdx] = {
                                ...sub,
                                marks: Number(e.target.value) || 0,
                              };
                              const total = nextSubs.reduce(
                                (sum, s) => sum + s.marks,
                                0
                              );
                              patchBlock({ subQuestions: nextSubs, marks: total });
                            }}
                            className="w-12 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-center font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add Block Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addBlock('mcq')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add MCQ Block
            </button>
            <button
              type="button"
              onClick={() => addBlock('cq')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Creative (CQ)
            </button>
            <button
              type="button"
              onClick={() => addBlock('short')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Short Answer
            </button>
          </div>
        </div>

        {/* Live A4 Print-Ready Preview Pane */}
        <div
          className={`xl:col-span-6 ${
            mobilePane === 'edit' ? 'hidden xl:block' : ''
          }`}
        >
          <div
            className="pdf-paper-surface print-only-surface sticky top-20 rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8"
            style={{ backgroundColor: '#ffffff', color: '#0f172a', colorScheme: 'light' }}
          >
            {renderPaperContent()}
          </div>
        </div>
      </div>

      {/* Hidden dedicated A4 capture sheet for crisp direct Download PDF (even on mobile Edit tab) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 z-[-1]"
      >
        <div
          ref={paperExportRef}
          className="pdf-paper-surface box-border w-[794px] bg-white p-8 text-slate-900"
          style={{ backgroundColor: '#ffffff', color: '#0f172a', colorScheme: 'light' }}
        >
          {renderPaperContent()}
        </div>
      </div>

      <PdfPreviewModal
        open={previewOpen}
        title={activePaper.title}
        subtitle={`${activePaper.className} · ${activePaper.subject} · ${activePaper.layout === '2-col' ? '2-Column' : '1-Column'} A4`}
        filename={`${activePaper.title}-${activePaper.setCode}`}
        orientation="portrait"
        onClose={() => setPreviewOpen(false)}
      >
        {renderPaperContent()}
      </PdfPreviewModal>

      {confirmDeletePaper && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-paper-title"
          onClick={() => setConfirmDeletePaper(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3
                id="delete-paper-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Delete Question Draft
              </h3>
              <button
                type="button"
                onClick={() => setConfirmDeletePaper(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Delete <span className="font-semibold text-slate-900 dark:text-white">&ldquo;{activePaper.title}&rdquo;</span>? This draft will be permanently removed from your workspace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePaper(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeletePaper}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
