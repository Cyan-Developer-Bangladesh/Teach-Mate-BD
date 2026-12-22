import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Printer } from 'lucide-react';
import type { Language } from '../types';
import { copyTextToClipboard } from '../lib/clipboard';

interface NoticeTemplatesPanelProps {
  institutionName: string;
  teacherName: string;
  lang: Language;
}

type TemplateId = 'meeting' | 'exam' | 'fee' | 'homework' | 'schedule';

const TEMPLATES: Record<
  TemplateId,
  { labelEn: string; labelBn: string; titleEn: string; titleBn: string; bodyEn: string; bodyBn: string }
> = {
  meeting: {
    labelEn: 'Parent Meeting',
    labelBn: 'অভিভাবক সভা',
    titleEn: 'Parent-Teacher Meeting Notice',
    titleBn: 'অভিভাবক-শিক্ষক সভার নোটিশ',
    bodyEn:
      'Dear Guardian,\nA parent-teacher meeting for {{class}} will be held on {{date}} regarding student progress and upcoming exams. Your kind presence is requested.\n\n{{note}}',
    bodyBn:
      'সম্মানিত অভিভাবক,\n{{class}}-এর শিক্ষার্থীদের অগ্রগতি ও আসন্ন পরীক্ষা সম্পর্কে আলোচনা করতে আগামী {{date}} তারিখে অভিভাবক সভা অনুষ্ঠিত হবে। আপনার সদয় উপস্থিতি কামনা করছি।\n\n{{note}}',
  },
  exam: {
    labelEn: 'Exam Notice',
    labelBn: 'পরীক্ষার নোটিশ',
    titleEn: 'Class Test / Exam Notice',
    titleBn: 'ক্লাস টেস্ট / পরীক্ষার নোটিশ',
    bodyEn:
      'Dear Students & Guardians,\nThe upcoming exam for {{class}} is scheduled for {{date}}. Please bring admit/stationery and arrive 15 minutes early.\n\n{{note}}',
    bodyBn:
      'প্রিয় শিক্ষার্থী ও অভিভাবকবৃন্দ,\n{{class}}-এর আসন্ন পরীক্ষা আগামী {{date}} তারিখে অনুষ্ঠিত হবে। সকলকে প্রয়োজনীয় সামগ্রীসহ ১৫ মিনিট পূর্বে উপস্থিত থাকতে বলা হচ্ছে।\n\n{{note}}',
  },
  fee: {
    labelEn: 'Fee Reminder',
    labelBn: 'ফি তাগাদা',
    titleEn: 'Tuition Fee Reminder',
    titleBn: 'টিউশন ফি পরিশোধের স্মারক',
    bodyEn:
      'Dear Guardian,\nThis is a gentle reminder to clear the pending tuition fee for {{class}} by {{date}}. Please disregard if already paid.\n\n{{note}}',
    bodyBn:
      'সম্মানিত অভিভাবক,\n{{class}}-এর বকেয়া টিউশন ফি আগামী {{date}} তারিখের মধ্যে পরিশোধ করার জন্য বিনীত অনুরোধ করা হলো। ইতোমধ্যে পরিশোধ করে থাকলে এই বার্তাটি উপেক্ষা করুন।\n\n{{note}}',
  },
  homework: {
    labelEn: 'Homework Alert',
    labelBn: 'বাড়ির কাজ',
    titleEn: 'Homework & Revision Update',
    titleBn: 'বাড়ির কাজ ও রিভিশন বার্তা',
    bodyEn:
      'Homework update for {{class}} (Due: {{date}}):\n{{note}}',
    bodyBn:
      '{{class}}-এর বাড়ির কাজ ও রিভিশন (জমার তারিখ: {{date}}):\n{{note}}',
  },
  schedule: {
    labelEn: 'Schedule Change',
    labelBn: 'সময়সূচি পরিবর্তন',
    titleEn: 'Class Schedule / Holiday Notice',
    titleBn: 'ক্লাস সময়সূচি / ছুটির নোটিশ',
    bodyEn:
      'Notice for {{class}}:\nPlease note the schedule update effective {{date}}.\n\n{{note}}',
    bodyBn:
      '{{class}}-এর জন্য জরুরি নোটিশ:\nআগামী {{date}} তারিখ থেকে নিচের সময়সূচি কার্যকর হবে।\n\n{{note}}',
  },
};

export const NoticeTemplatesPanel: React.FC<NoticeTemplatesPanelProps> = ({
  institutionName,
  teacherName,
  lang,
}) => {
  const [templateId, setTemplateId] = useState<TemplateId>('meeting');
  const [noticeLang, setNoticeLang] = useState<Language>(lang);
  const [className, setClassName] = useState('Class 9 Science');
  const [dateLabel, setDateLabel] = useState(
    new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  );
  const [extraNote, setExtraNote] = useState(
    lang === 'bn'
      ? 'সময়: সকাল ১০:০০টা। স্থান: শ্রেণিকক্ষ ১০১।'
      : 'Time: 10:00 AM · Venue: Room 101.'
  );
  const [copied, setCopied] = useState(false);

  const composed = useMemo(() => {
    const tpl = TEMPLATES[templateId];
    const title = noticeLang === 'bn' ? tpl.titleBn : tpl.titleEn;
    const rawBody = noticeLang === 'bn' ? tpl.bodyBn : tpl.bodyEn;
    const body = rawBody
      .replace(/\{\{class\}\}/g, className.trim() || 'All Classes')
      .replace(/\{\{date\}\}/g, dateLabel.trim() || 'TBD')
      .replace(/\{\{note\}\}/g, extraNote.trim())
      .trim();
    const header = institutionName.trim() ? `${institutionName.trim()}\n` : '';
    const sig = `\n\n— ${teacherName || 'Teacher'}`;
    return {
      title,
      body,
      fullText: `${header}${title}\n${'—'.repeat(20)}\n${body}${sig}`,
    };
  }, [templateId, noticeLang, className, dateLabel, extraNote, institutionName, teacherName]);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(composed.fullText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(composed.fullText)}`;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Builder */}
      <div className="no-print space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'বাংলা-ইংরেজি নোটিশ টেমপ্লেট' : 'Notice & Message Templates'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              One-click WhatsApp share or print-ready notice sheet.
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setNoticeLang('bn')}
              className={`rounded-md px-2.5 py-1 ${
                noticeLang === 'bn'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setNoticeLang('en')}
              className={`rounded-md px-2.5 py-1 ${
                noticeLang === 'en'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTemplateId(id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                templateId === id
                  ? 'border-[#312E81] bg-[#312E81] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {noticeLang === 'bn' ? TEMPLATES[id].labelBn : TEMPLATES[id].labelEn}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Class / Group
            </label>
            <input
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Date / Deadline
            </label>
            <input
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
              Additional Details / Venue / Syllabus
            </label>
            <textarea
              rows={3}
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Notice'}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C43] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a4a36]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Share on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Notice
          </button>
        </div>
      </div>

      {/* Live Print-Ready Preview */}
      <div className="space-y-2">
        <p className="no-print text-xs font-medium text-slate-500 dark:text-slate-400">
          Print-ready paper preview
        </p>
        <div className="print-only-surface rounded-xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-white">
          <div className="border-b-2 border-slate-900 pb-3 text-center">
            <p className="font-display text-lg font-bold tracking-tight">
              {institutionName || 'TeachMate BD'}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#312E81]">
              {composed.title}
            </p>
          </div>
          <div className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-800">
            {composed.body}
          </div>
          <div className="mt-10 flex items-end justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
            <span>Date: {new Date().toLocaleDateString('en-GB')}</span>
            <span className="font-semibold text-slate-900">
              {teacherName || 'Teacher'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
