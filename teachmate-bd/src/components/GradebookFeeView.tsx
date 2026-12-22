import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileDown,
  FolderPlus,
  Loader2,
  Plus,
  Printer,
  Search,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { gpaToLetter, pctToGradePoint, todayISO } from '../lib/defaults';
import { copyTextToClipboard } from '../lib/clipboard';
import { downloadElementAsPdf, sanitizePdfFilename } from '../lib/pdfExport';
import type {
  GradebookClass,
  GradebookStudent,
  GradesFeesNamespace,
} from '../types';
import { PdfPreviewModal } from './PdfPreviewModal';

interface GradebookFeeViewProps {
  value: GradesFeesNamespace;
  institutionName?: string;
  onChange: (next: GradesFeesNamespace) => void;
}

interface ParsedBulkStudent {
  roll: string;
  name: string;
  feeDue: number;
  phone: string;
}

function parseBulkStudentLines(
  text: string,
  defaultFee: number,
  startRoll: number
): ParsedBulkStudent[] {
  const lines = text.split(/\r?\n/);
  const result: ParsedBulkStudent[] = [];
  let autoRoll = Math.max(1, Number(startRoll) || 1);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Split by comma, pipe, or tab if present
    if (/[,|\t]/.test(line)) {
      const parts = line
        .split(/[,|\t]+/)
        .map((p) => p.trim())
        .filter(Boolean);

      if (parts.length === 1) {
        result.push({
          roll: String(autoRoll++),
          name: parts[0],
          feeDue: defaultFee,
          phone: '',
        });
        continue;
      }

      // Detect whether first token looks like a roll/ID or name
      const firstLooksLikeRoll = /^[A-Za-z]{0,4}\d+[\w-]*$/.test(parts[0]);
      if (firstLooksLikeRoll) {
        const roll = parts[0];
        const name = parts[1];
        let phone = '';
        let feeDue = defaultFee;
        for (const extra of parts.slice(2)) {
          const digitsOnly = extra.replace(/[^\d]/g, '');
          if (/^01\d{8,9}$/.test(digitsOnly) || digitsOnly.length >= 10) {
            phone = extra;
          } else if (/^\d+(\.\d+)?$/.test(extra.replace(/[৳,\s]/g, ''))) {
            feeDue = Math.max(0, Number(extra.replace(/[৳,\s]/g, '')) || defaultFee);
          } else if (!phone) {
            phone = extra;
          }
        }
        result.push({ roll, name, feeDue, phone });
      } else {
        const name = parts[0];
        let phone = '';
        let feeDue = defaultFee;
        for (const extra of parts.slice(1)) {
          const digitsOnly = extra.replace(/[^\d]/g, '');
          if (/^01\d{8,9}$/.test(digitsOnly) || digitsOnly.length >= 10) {
            phone = extra;
          } else if (/^\d+(\.\d+)?$/.test(extra.replace(/[৳,\s]/g, ''))) {
            feeDue = Math.max(0, Number(extra.replace(/[৳,\s]/g, '')) || defaultFee);
          } else if (!phone) {
            phone = extra;
          }
        }
        result.push({ roll: String(autoRoll++), name, feeDue, phone });
      }
      continue;
    }

    // Space-separated: check "101 Student Name"
    const spaceMatch = line.match(/^([A-Za-z]{0,4}\d+[\w-]*)\s+(.+)$/);
    if (spaceMatch) {
      result.push({
        roll: spaceMatch[1].trim(),
        name: spaceMatch[2].trim(),
        feeDue: defaultFee,
        phone: '',
      });
    } else {
      result.push({
        roll: String(autoRoll++),
        name: line,
        feeDue: defaultFee,
        phone: '',
      });
    }
  }

  return result;
}

export const GradebookFeeView: React.FC<GradebookFeeViewProps> = ({
  value,
  institutionName,
  onChange,
}) => {
  const [tab, setTab] = useState<'gradebook' | 'fees'>('gradebook');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [feeFilter, setFeeFilter] = useState<'all' | 'paid' | 'partial' | 'pending'>('all');
  const [notice, setNotice] = useState<string | null>(null);

  // Modals
  const [paymentStudent, setPaymentStudent] = useState<GradebookStudent | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<GradebookStudent | null>(null);

  const [addClassOpen, setAddClassOpen] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassFee, setNewClassFee] = useState('1500');

  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentRoll, setStudentRoll] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [studentFee, setStudentFee] = useState('1500');

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkClass, setBulkClass] = useState('');
  const [bulkNewClass, setBulkNewClass] = useState('');
  const [bulkDefaultFee, setBulkDefaultFee] = useState('1500');
  const [bulkStartRoll, setBulkStartRoll] = useState('101');
  const [bulkText, setBulkText] = useState('');

  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectMax, setNewSubjectMax] = useState('100');

  const [previewDoc, setPreviewDoc] = useState<'gradebook' | 'fees' | null>(null);
  const [parentCardStudentId, setParentCardStudentId] = useState<string | null>(null);
  const [parentCardCopied, setParentCardCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!parentCardStudentId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setParentCardStudentId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [parentCardStudentId]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  // Combine explicit saved classes with any classes present on students
  const allClasses: GradebookClass[] = useMemo(() => {
    const map = new Map<string, GradebookClass>();
    for (const c of value.classes || []) {
      const key = c.name.trim();
      if (key) map.set(key, { ...c, name: key });
    }
    for (const st of value.students) {
      const key = (st.className || 'General').trim();
      if (key && !map.has(key)) {
        map.set(key, {
          id: `cls-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: key,
          defaultFee: st.feeDue || 1500,
        });
      }
    }
    return Array.from(map.values());
  }, [value.classes, value.students]);

  const classStudentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const st of value.students) {
      const key = (st.className || 'General').trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [value.students]);

  const getDefaultFeeForClass = (clsName: string) => {
    const found = allClasses.find((c) => c.name === clsName);
    return found?.defaultFee ?? 1500;
  };

  const handleOpenAddStudent = () => {
    const targetCls =
      selectedClass !== 'ALL' ? selectedClass : allClasses[0]?.name || 'General';
    setStudentClass(targetCls);
    setStudentName('');
    setStudentPhone('');
    setStudentRoll(String(101 + value.students.length));
    setStudentFee(String(getDefaultFeeForClass(targetCls)));
    setAddStudentOpen(true);
  };

  const handleOpenBulk = () => {
    const targetCls =
      selectedClass !== 'ALL' ? selectedClass : allClasses[0]?.name || '';
    setBulkClass(targetCls);
    setBulkNewClass('');
    setBulkDefaultFee(String(targetCls ? getDefaultFeeForClass(targetCls) : 1500));
    setBulkStartRoll(String(101 + value.students.length));
    setBulkText('');
    setBulkOpen(true);
  };

  const parsedBulkPreview = useMemo(() => {
    const feeNum = Math.max(0, Number(bulkDefaultFee) || 0);
    return parseBulkStudentLines(bulkText, feeNum, Number(bulkStartRoll) || 1);
  }, [bulkText, bulkDefaultFee, bulkStartRoll]);

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) return;
    const feeNum = Math.max(0, Number(newClassFee) || 0);

    const existing = allClasses.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setSelectedClass(
        allClasses.find((c) => c.name.toLowerCase() === trimmed.toLowerCase())!.name
      );
      setAddClassOpen(false);
      setNewClassName('');
      flashNotice(`Class "${trimmed}" already exists — selected it.`);
      return;
    }

    const updatedClasses: GradebookClass[] = [
      ...allClasses,
      { id: `gf-cls-${Date.now()}`, name: trimmed, defaultFee: feeNum },
    ];
    onChange({ ...value, classes: updatedClasses });
    setSelectedClass(trimmed);
    setAddClassOpen(false);
    setNewClassName('');
    setNewClassFee('1500');
    flashNotice(`Added class "${trimmed}" (default fee ৳${feeNum.toLocaleString()}).`);
  };

  const handleDeleteEmptyClass = (clsName: string) => {
    if ((classStudentCounts.get(clsName) || 0) > 0) return;
    const updatedClasses = allClasses.filter((c) => c.name !== clsName);
    onChange({ ...value, classes: updatedClasses });
    if (selectedClass === clsName) setSelectedClass('ALL');
    flashNotice(`Removed empty class "${clsName}".`);
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const name = studentName.trim();
    if (!name) return;
    const clsName = studentClass.trim() || 'General';
    const roll = studentRoll.trim() || String(value.students.length + 1);
    const feeNum = Math.max(0, Number(studentFee) || 0);
    const id = `ST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    const nextClasses = allClasses.some((c) => c.name === clsName)
      ? allClasses
      : [...allClasses, { id: `gf-cls-${Date.now()}`, name: clsName, defaultFee: feeNum }];

    onChange({
      ...value,
      classes: nextClasses,
      students: [
        ...value.students,
        {
          id,
          roll,
          name,
          className: clsName,
          phone: studentPhone.trim() || undefined,
          marks: {},
          feeDue: feeNum,
          feePaid: 0,
        },
      ],
    });
    setAddStudentOpen(false);
    flashNotice(`Added ${name} (Roll ${roll}) to ${clsName}.`);
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCls = (bulkNewClass.trim() || bulkClass.trim() || 'General').trim();
    if (!parsedBulkPreview.length) return;
    const feeNum = Math.max(0, Number(bulkDefaultFee) || 0);

    const stamp = Date.now().toString(36);
    const additions: GradebookStudent[] = parsedBulkPreview.map((item, idx) => ({
      id: `ST-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      roll: item.roll,
      name: item.name,
      className: targetCls,
      phone: item.phone || undefined,
      marks: {},
      feeDue: item.feeDue,
      feePaid: 0,
    }));

    const nextClasses = allClasses.some(
      (c) => c.name.toLowerCase() === targetCls.toLowerCase()
    )
      ? allClasses
      : [...allClasses, { id: `gf-cls-${Date.now()}`, name: targetCls, defaultFee: feeNum }];

    onChange({
      ...value,
      classes: nextClasses,
      students: [...value.students, ...additions],
    });

    setSelectedClass(targetCls);
    setBulkOpen(false);
    setBulkText('');
    flashNotice(`Added ${additions.length} student(s) to ${targetCls}.`);
  };

  const handleDeleteStudent = (st: GradebookStudent) => {
    setConfirmDeleteStudent(st);
  };

  const executeDeleteStudent = () => {
    if (!confirmDeleteStudent) return;
    onChange({
      ...value,
      students: value.students.filter((s) => s.id !== confirmDeleteStudent.id),
    });
    flashNotice(`Removed ${confirmDeleteStudent.name}.`);
    setConfirmDeleteStudent(null);
  };

  const handleCreateSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newSubjectName.trim();
    if (!name) return;
    const maxMarks = Math.max(1, Number(newSubjectMax) || 100);
    onChange({
      ...value,
      subjects: [...value.subjects, { id: `sub-${Date.now()}`, name, maxMarks }],
    });
    setAddSubjectOpen(false);
    setNewSubjectName('');
    setNewSubjectMax('100');
  };

  const handleDeleteSubject = (subId: string) => {
    if (value.subjects.length <= 1) return;
    onChange({
      ...value,
      subjects: value.subjects.filter((s) => s.id !== subId),
    });
  };

  const updateMark = (studentId: string, subjectId: string, raw: string) => {
    const num = Math.max(0, Number(raw) || 0);
    onChange({
      ...value,
      students: value.students.map((st) =>
        st.id === studentId
          ? { ...st, marks: { ...st.marks, [subjectId]: num } }
          : st
      ),
    });
  };

  // Scope computation to active class first so merit ranking & fee totals match the selected class!
  const classScopedStudents = useMemo(() => {
    if (selectedClass === 'ALL') return value.students;
    return value.students.filter(
      (s) => (s.className || 'General').trim() === selectedClass
    );
  }, [value.students, selectedClass]);

  const computedRows = useMemo(() => {
    const rows = classScopedStudents.map((st) => {
      let total = 0;
      let maxTotal = 0;
      let pointSum = 0;
      let failedAny = false;

      for (const sub of value.subjects) {
        const score = Number(st.marks[sub.id]) || 0;
        const pct = sub.maxMarks > 0 ? (score / sub.maxMarks) * 100 : 0;
        const gp = pctToGradePoint(pct);
        total += score;
        maxTotal += sub.maxMarks;
        pointSum += gp.point;
        if (gp.point === 0) failedAny = true;
      }

      const avgPct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
      const gpa = failedAny
        ? 0
        : value.subjects.length > 0
        ? pointSum / value.subjects.length
        : 0;
      const grade = gpaToLetter(gpa, failedAny);
      const balance = Math.max(0, (st.feeDue || 0) - (st.feePaid || 0));
      const feeStatus: 'paid' | 'partial' | 'pending' =
        balance === 0 && st.feeDue > 0
          ? 'paid'
          : st.feePaid > 0
          ? 'partial'
          : 'pending';

      return {
        student: st,
        total,
        maxTotal,
        avgPct,
        gpa,
        grade,
        failedAny,
        balance,
        feeStatus,
      };
    });

    const ranked = [...rows].sort((a, b) => {
      if (a.failedAny !== b.failedAny) return a.failedAny ? 1 : -1;
      if (b.gpa !== a.gpa) return b.gpa - a.gpa;
      return b.total - a.total;
    });

    const meritMap = new Map<string, number>();
    let rank = 1;
    ranked.forEach((r, idx) => {
      if (r.failedAny) {
        meritMap.set(r.student.id, 0);
        return;
      }
      if (
        idx > 0 &&
        !ranked[idx - 1].failedAny &&
        ranked[idx - 1].gpa === r.gpa &&
        ranked[idx - 1].total === r.total
      ) {
        meritMap.set(r.student.id, meritMap.get(ranked[idx - 1].student.id) || rank);
      } else {
        meritMap.set(r.student.id, rank);
      }
      rank++;
    });

    return rows.map((r) => ({ ...r, merit: meritMap.get(r.student.id) || 0 }));
  }, [classScopedStudents, value.subjects]);

  const filteredRows = computedRows.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.student.name.toLowerCase().includes(q) ||
      r.student.roll.toLowerCase().includes(q) ||
      r.student.className.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (tab === 'fees' && feeFilter !== 'all') return r.feeStatus === feeFilter;
    return true;
  });

  const feeSummary = useMemo(() => {
    let expected = 0;
    let collected = 0;
    let paidCount = 0;
    computedRows.forEach((r) => {
      expected += r.student.feeDue || 0;
      collected += r.student.feePaid || 0;
      if (r.feeStatus === 'paid') paidCount++;
    });
    return {
      expected,
      collected,
      pending: Math.max(0, expected - collected),
      paidCount,
    };
  }, [computedRows]);

  const exportCSV = () => {
    const headers =
      tab === 'gradebook'
        ? [
            'Roll',
            'Name',
            'Class',
            ...value.subjects.map((s) => `${s.name} (/${s.maxMarks})`),
            'Total',
            'Percent',
            'GPA',
            'Grade',
            'Merit',
          ]
        : [
            'Roll',
            'Name',
            'Class',
            'Phone',
            'FeeDue',
            'FeePaid',
            'Balance',
            'Status',
            'LastPaymentDate',
            'Note',
          ];

    const lines = filteredRows.map((r) =>
      tab === 'gradebook'
        ? [
            r.student.roll,
            r.student.name,
            r.student.className,
            ...value.subjects.map((s) => r.student.marks[s.id] ?? 0),
            r.total,
            `${r.avgPct.toFixed(1)}%`,
            r.gpa.toFixed(2),
            r.grade,
            r.merit || 'Fail',
          ]
        : [
            r.student.roll,
            r.student.name,
            r.student.className,
            r.student.phone || '',
            r.student.feeDue,
            r.student.feePaid,
            r.balance,
            r.feeStatus,
            r.student.lastPaymentDate || '',
            r.student.feeNote || '',
          ]
    );

    const csv = '\uFEFF' + [headers, ...lines]
      .map((row) =>
        row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const classSlug =
      selectedClass === 'ALL' ? 'all-classes' : selectedClass.toLowerCase().replace(/\s+/g, '-');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teachmate-${tab}-${classSlug}-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentStudent) return;
    const amt = Math.max(0, Number(paymentAmount) || 0);
    onChange({
      ...value,
      students: value.students.map((st) =>
        st.id === paymentStudent.id
          ? {
              ...st,
              feePaid: (st.feePaid || 0) + amt,
              lastPaymentDate: todayISO(),
              feeNote: paymentNote.trim() || st.feeNote,
            }
          : st
      ),
    });
    setPaymentStudent(null);
    setPaymentAmount('');
    setPaymentNote('');
  };

  const markFullyPaid = (st: GradebookStudent) => {
    onChange({
      ...value,
      students: value.students.map((s) =>
        s.id === st.id
          ? { ...s, feePaid: s.feeDue, lastPaymentDate: todayISO() }
          : s
      ),
    });
  };

  const sortedMeritRows = useMemo(() => {
    return [...filteredRows].sort((a, b) => {
      if (a.failedAny !== b.failedAny) return a.failedAny ? 1 : -1;
      if (b.gpa !== a.gpa) return b.gpa - a.gpa;
      return b.total - a.total;
    });
  }, [filteredRows]);

  const meritStats = useMemo(() => {
    const total = sortedMeritRows.length;
    const passed = sortedMeritRows.filter((r) => !r.failedAny).length;
    const failed = total - passed;
    const highestGpa = sortedMeritRows.reduce((m, r) => Math.max(m, r.gpa), 0);
    const avgPct =
      total > 0
        ? sortedMeritRows.reduce((s, r) => s + r.avgPct, 0) / total
        : 0;
    return { total, passed, failed, highestGpa, avgPct };
  }, [sortedMeritRows]);

  const meritOrientation: 'portrait' | 'landscape' =
    value.subjects.length > 3 ? 'landscape' : 'portrait';

  const activeSchoolName = institutionName || 'TeachMate BD Institution';
  const activeClassSubtitle =
    selectedClass === 'ALL' ? 'All Classes' : selectedClass;

  const handleDirectDownloadPdf = async () => {
    if (!pdfCaptureRef.current || downloadingPdf) return;
    setPdfError(null);
    setDownloadingPdf(true);
    try {
      const orient = tab === 'gradebook' ? meritOrientation : 'portrait';
      const clsSuffix = selectedClass === 'ALL' ? 'all' : selectedClass;
      const label =
        tab === 'gradebook'
          ? `merit-grade-sheet-${clsSuffix}-${value.termName}-${todayISO()}`
          : `tuition-fee-ledger-${clsSuffix}-${value.feeCycleLabel}-${todayISO()}`;
      await downloadElementAsPdf(pdfCaptureRef.current, {
        filename: sanitizePdfFilename(label),
        orientation: orient,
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

  const renderMeritSheet = () => (
    <div
      className="bg-white text-slate-900"
      style={{ backgroundColor: '#ffffff', color: '#0f172a', colorScheme: 'light' }}
    >
      <div className="border-b-2 border-slate-900 pb-3 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
          {activeSchoolName}
        </h2>
        <p className="mt-0.5 text-sm font-semibold text-slate-800">
          Merit Grade Sheet — {value.termName}
        </p>
        <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
          Class: {activeClassSubtitle} · Generated {todayISO()} · {meritStats.total} Student(s) · NCTB Scale (5.00)
        </p>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Total Students</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            {meritStats.total}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Passed / Failed</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            {meritStats.passed} / {meritStats.failed}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Highest GPA</p>
          <p className="font-mono text-sm font-bold tabular-nums text-emerald-800">
            {meritStats.highestGpa.toFixed(2)}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Average Score</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            {meritStats.avgPct.toFixed(1)}%
          </p>
        </div>
      </div>

      <table className="mt-4 w-full border-collapse border border-slate-400 bg-white text-[11px] text-slate-900">
        <thead>
          <tr className="bg-slate-100 text-slate-900">
            <th className="w-[52px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-center font-semibold">
              Merit
            </th>
            <th className="w-[52px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-center font-semibold">
              Roll
            </th>
            <th className="border border-slate-400 bg-slate-100 px-2 py-2 text-left font-semibold">
              Student Name
            </th>
            {value.subjects.map((sub) => (
              <th
                key={sub.id}
                className="border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold leading-tight break-words"
              >
                {sub.name}
                <span className="block text-[9px] font-normal text-slate-600">
                  (/{sub.maxMarks})
                </span>
              </th>
            ))}
            <th className="w-[68px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              Total
            </th>
            <th className="w-[52px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              %
            </th>
            <th className="w-[48px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              GPA
            </th>
            <th className="w-[52px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-center font-semibold">
              Grade
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedMeritRows.length === 0 ? (
            <tr className="bg-white">
              <td
                colSpan={7 + value.subjects.length}
                className="border border-slate-300 bg-white px-3 py-6 text-center text-xs text-slate-500"
              >
                No student records to display yet.
              </td>
            </tr>
          ) : (
            sortedMeritRows.map((r) => (
              <tr key={r.student.id} className="bg-white text-slate-900">
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-center font-mono font-bold tabular-nums text-slate-900">
                  {r.merit ? `#${r.merit}` : '—'}
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-900">
                  {r.student.roll}
                </td>
                <td className="border border-slate-300 bg-white px-2 py-1.5 font-medium text-slate-900 break-words">
                  {r.student.name}
                </td>
                {value.subjects.map((sub) => (
                  <td
                    key={sub.id}
                    className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono tabular-nums text-slate-900"
                  >
                    {r.student.marks[sub.id] ?? 0}
                  </td>
                ))}
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {r.total}/{r.maxTotal}
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono tabular-nums text-slate-900">
                  {r.avgPct.toFixed(1)}%
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono font-bold tabular-nums text-slate-900">
                  {r.gpa.toFixed(2)}
                </td>
                <td
                  className={`border border-slate-300 bg-white px-1.5 py-1.5 text-center font-mono font-bold ${
                    r.failedAny ? 'text-red-700' : 'text-emerald-800'
                  }`}
                >
                  {r.grade}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
        Grading Scale: 80–100% = A+ (5.00) · 70–79% = A (4.00) · 60–69% = A- (3.50) · 50–59% = B (3.00) · 40–49% = C (2.00) · 33–39% = D (1.00) · Below 33% = F (0.00)
      </p>

      <div className="mt-10 flex items-end justify-between px-4 text-xs text-slate-700">
        <div className="w-44 border-t border-slate-500 pt-1 text-center">
          Class Teacher Signature
        </div>
        <div className="w-44 border-t border-slate-500 pt-1 text-center">
          Head Teacher / Principal
        </div>
      </div>

      <p className="mt-6 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">
        Generated with TeachMate BD · Paradox Developers Bangladesh
      </p>
    </div>
  );

  const renderFeeLedgerSheet = () => (
    <div
      className="bg-white text-slate-900"
      style={{ backgroundColor: '#ffffff', color: '#0f172a', colorScheme: 'light' }}
    >
      <div className="border-b-2 border-slate-900 pb-3 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
          {activeSchoolName}
        </h2>
        <p className="mt-0.5 text-sm font-semibold text-slate-800">
          Tuition Fee Ledger — {value.feeCycleLabel}
        </p>
        <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
          Class: {activeClassSubtitle} · Generated {todayISO()} · {filteredRows.length} Record(s)
          {feeFilter !== 'all' ? ` · Filter: ${feeFilter.toUpperCase()}` : ''}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Expected</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            ৳{feeSummary.expected.toLocaleString()}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Collected</p>
          <p className="font-mono text-sm font-bold tabular-nums text-emerald-800">
            ৳{feeSummary.collected.toLocaleString()}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Pending</p>
          <p className="font-mono text-sm font-bold tabular-nums text-amber-800">
            ৳{feeSummary.pending.toLocaleString()}
          </p>
        </div>
        <div className="border border-slate-300 bg-slate-50 px-2 py-1.5">
          <p className="text-[10px] text-slate-500">Fully Paid</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            {feeSummary.paidCount}/{computedRows.length}
          </p>
        </div>
      </div>

      <table className="mt-4 w-full border-collapse border border-slate-400 bg-white text-[11px] text-slate-900">
        <thead>
          <tr className="bg-slate-100 text-slate-900">
            <th className="w-[52px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-center font-semibold">
              Roll
            </th>
            <th className="border border-slate-400 bg-slate-100 px-2 py-2 text-left font-semibold">
              Student Name
            </th>
            <th className="border border-slate-400 bg-slate-100 px-2 py-2 text-left font-semibold">
              Class
            </th>
            <th className="w-[70px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              Due (৳)
            </th>
            <th className="w-[70px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              Paid (৳)
            </th>
            <th className="w-[76px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-right font-semibold">
              Balance (৳)
            </th>
            <th className="w-[62px] border border-slate-400 bg-slate-100 px-1.5 py-2 text-center font-semibold">
              Status
            </th>
            <th className="border border-slate-400 bg-slate-100 px-2 py-2 text-left font-semibold">
              Date / Note
            </th>
          </tr>
        </thead>
        <tbody>
          {filteredRows.length === 0 ? (
            <tr className="bg-white">
              <td
                colSpan={8}
                className="border border-slate-300 bg-white px-3 py-6 text-center text-xs text-slate-500"
              >
                No tuition fee records to display yet.
              </td>
            </tr>
          ) : (
            filteredRows.map((r) => (
              <tr key={r.student.id} className="bg-white text-slate-900">
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-center font-mono tabular-nums text-slate-900">
                  {r.student.roll}
                </td>
                <td className="border border-slate-300 bg-white px-2 py-1.5 font-medium text-slate-900 break-words">
                  {r.student.name}
                </td>
                <td className="border border-slate-300 bg-white px-2 py-1.5 text-slate-700 break-words">
                  {r.student.className}
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono tabular-nums text-slate-900">
                  {r.student.feeDue.toLocaleString()}
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums text-emerald-800">
                  {r.student.feePaid.toLocaleString()}
                </td>
                <td className="border border-slate-300 bg-white px-1.5 py-1.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {r.balance.toLocaleString()}
                </td>
                <td
                  className={`border border-slate-300 bg-white px-1.5 py-1.5 text-center font-semibold capitalize ${
                    r.feeStatus === 'paid'
                      ? 'text-emerald-800'
                      : r.feeStatus === 'partial'
                      ? 'text-amber-800'
                      : 'text-red-700'
                  }`}
                >
                  {r.feeStatus}
                </td>
                <td className="border border-slate-300 bg-white px-2 py-1.5 text-[10px] text-slate-700 break-words">
                  {r.student.lastPaymentDate || '—'}
                  {r.student.feeNote ? ` · ${r.student.feeNote}` : ''}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="mt-10 flex items-end justify-between px-4 text-xs text-slate-700">
        <div className="w-44 border-t border-slate-500 pt-1 text-center">
          Accounts / Teacher Signature
        </div>
        <div className="w-44 border-t border-slate-500 pt-1 text-center">
          Head Teacher / Principal
        </div>
      </div>

      <p className="mt-6 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">
        Generated with TeachMate BD · Paradox Developers Bangladesh
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Primary Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('gradebook')}
            className={`whitespace-nowrap rounded-md px-4 py-1.5 text-sm font-semibold transition ${
              tab === 'gradebook'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Gradebook &amp; Merit
          </button>
          <button
            type="button"
            onClick={() => setTab('fees')}
            className={`whitespace-nowrap rounded-md px-4 py-1.5 text-sm font-semibold transition ${
              tab === 'fees'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Tuition Fee Ledger
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddClassOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#0D5C43] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            Add Class
          </button>
          <button
            type="button"
            onClick={handleOpenBulk}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
          >
            <Users className="h-3.5 w-3.5" />
            Bulk Add
          </button>
          <button
            type="button"
            onClick={handleOpenAddStudent}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Student
          </button>
          <button
            type="button"
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setPreviewDoc(tab)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview PDF
          </button>
          <button
            type="button"
            onClick={handleDirectDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#312E81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <FileDown className="h-3.5 w-3.5" />
                Download PDF
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Individual Class Selector Strip */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-[#111827]">
        <button
          type="button"
          onClick={() => setSelectedClass('ALL')}
          className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition ${
            selectedClass === 'ALL'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          All Classes ({value.students.length})
        </button>
        {allClasses.map((cls) => {
          const count = classStudentCounts.get(cls.name) || 0;
          const active = selectedClass === cls.name;
          return (
            <div key={cls.id} className="inline-flex items-center">
              <button
                type="button"
                onClick={() => setSelectedClass(cls.name)}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0D5C43] text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cls.name} ({count})
              </button>
              {count === 0 && (
                <button
                  type="button"
                  onClick={() => handleDeleteEmptyClass(cls.name)}
                  title={`Remove empty class ${cls.name}`}
                  className="ml-0.5 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {pdfError && (
        <div className="no-print rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {pdfError}
        </div>
      )}

      {notice && (
        <div className="no-print flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </div>
      )}

      {/* Fee Ledger KPIs (scoped to selected class!) */}
      {tab === 'fees' && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Expected · {activeClassSubtitle}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
              ৳{feeSummary.expected.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">Collected</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0D5C43] tabular-nums dark:text-emerald-400">
              ৳{feeSummary.collected.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Balance</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums dark:text-amber-400">
              ৳{feeSummary.pending.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
            <p className="text-xs text-slate-500 dark:text-slate-400">Fully Paid</p>
            <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums dark:text-blue-400">
              {feeSummary.paidCount}/{computedRows.length}
            </p>
          </div>
        </div>
      )}

      {/* Main High-Density Data Table */}
      <div className="print-only-surface overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="relative min-w-[200px] max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, roll, or class..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:outline-2 focus:outline-indigo-700 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          {tab === 'gradebook' ? (
            <button
              type="button"
              onClick={() => setAddSubjectOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Subject
            </button>
          ) : (
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['all', 'paid', 'partial', 'pending'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFeeFilter(f)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition ${
                    feeFilter === f
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          {filteredRows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No students in {activeClassSubtitle} yet.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Use <strong>Bulk Add</strong> to paste an entire class list at once or <strong>Add Student</strong> individually.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenBulk}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#312E81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  <Users className="h-3.5 w-3.5" />
                  Bulk Add Students
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddStudent}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Student
                </button>
              </div>
            </div>
          ) : tab === 'gradebook' ? (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Roll</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Student</th>
                  {value.subjects.map((sub) => (
                    <th key={sub.id} className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        {sub.name} (/{sub.maxMarks})
                        {value.subjects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubject(sub.id)}
                            className="no-print text-slate-400 hover:text-red-500"
                            title="Remove subject"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Total</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">GPA</th>
                  <th className="px-3 py-2.5 text-center whitespace-nowrap">Grade</th>
                  <th className="px-4 py-2.5 text-right whitespace-nowrap">Merit</th>
                  <th className="no-print px-3 py-2.5 text-right whitespace-nowrap"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((r) => (
                  <tr key={r.student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {r.student.roll}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {r.student.name}
                      </div>
                      {selectedClass === 'ALL' && (
                        <div className="text-[11px] text-slate-500">{r.student.className}</div>
                      )}
                    </td>
                    {value.subjects.map((sub) => (
                      <td key={sub.id} className="px-3 py-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          max={sub.maxMarks}
                          value={r.student.marks[sub.id] ?? 0}
                          onChange={(e) =>
                            updateMark(r.student.id, sub.id, e.target.value)
                          }
                          className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums focus:outline-2 focus:outline-indigo-700 dark:border-slate-700 dark:bg-slate-800"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                      {r.total}/{r.maxTotal}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-bold tabular-nums text-indigo-900 dark:text-indigo-300">
                      {r.gpa.toFixed(2)}
                    </td>
                    <td
                      className={`px-3 py-2 text-center font-mono text-xs font-bold ${
                        r.failedAny
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {r.grade}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-xs font-semibold tabular-nums">
                      {r.merit ? `#${r.merit}` : '—'}
                    </td>
                    <td className="no-print px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setParentCardStudentId(r.student.id);
                            setParentCardCopied(false);
                          }}
                          title="Parent summary card & WhatsApp share"
                          className="rounded p-1 text-indigo-700 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(r.student)}
                          title="Remove student"
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 whitespace-nowrap">Roll</th>
                  <th className="px-4 py-2.5 whitespace-nowrap">Student</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Due (৳)</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Paid (৳)</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Balance (৳)</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Status</th>
                  <th className="px-3 py-2.5 whitespace-nowrap">Last Payment / Note</th>
                  <th className="no-print px-4 py-2.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map((r) => (
                  <tr key={r.student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {r.student.roll}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {r.student.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.student.className}
                        {r.student.phone ? ` · ${r.student.phone}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                      ৳{r.student.feeDue.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      ৳{r.student.feePaid.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      ৳{r.balance.toLocaleString()}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-xs font-semibold capitalize ${
                        r.feeStatus === 'paid'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : r.feeStatus === 'partial'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {r.feeStatus}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                      {r.student.lastPaymentDate ? `${r.student.lastPaymentDate}` : 'No payment yet'}
                      {r.student.feeNote ? ` · ${r.student.feeNote}` : ''}
                    </td>
                    <td className="no-print px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentStudent(r.student);
                          setPaymentAmount(String(r.balance || r.student.feeDue));
                          setPaymentNote('');
                        }}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Record
                      </button>
                      {r.balance > 0 && (
                        <button
                          type="button"
                          onClick={() => markFullyPaid(r.student)}
                          className="ml-1.5 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteStudent(r.student)}
                        title="Remove student"
                        className="ml-1.5 inline-flex rounded p-1 text-slate-400 align-middle hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add Class Modal */}
      {addClassOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateClass}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Add New Class / Batch
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Organize students and tuition fees separately by class
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddClassOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Class / Batch Name
                </label>
                <input
                  required
                  autoFocus
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g., Class 9 — Commerce (B)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Default Monthly Tuition Fee (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newClassFee}
                  onChange={(e) => setNewClassFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddClassOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0D5C43] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a4a36]"
              >
                Add Class
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Single Student Modal */}
      {addStudentOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateStudent}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Add Student
              </h3>
              <button
                type="button"
                onClick={() => setAddStudentOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Class / Batch
                </label>
                <select
                  value={studentClass}
                  onChange={(e) => {
                    const cls = e.target.value;
                    setStudentClass(cls);
                    setStudentFee(String(getDefaultFeeForClass(cls)));
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {allClasses.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                  {!allClasses.length && <option value="General">General</option>}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Roll
                  </label>
                  <input
                    required
                    value={studentRoll}
                    onChange={(e) => setStudentRoll(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Student Name
                  </label>
                  <input
                    required
                    autoFocus
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Monthly Fee (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={studentFee}
                    onChange={(e) => setStudentFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Phone (optional)
                  </label>
                  <input
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddStudentOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                Add Student
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Add Students Modal */}
      {bulkOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleBulkSubmit}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Bulk Add Students to Class
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste one student per line (Roll, Name, Phone or Fee — supports commas, tabs, or names only)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Select Existing Class
                  </label>
                  <select
                    value={bulkClass}
                    disabled={Boolean(bulkNewClass.trim())}
                    onChange={(e) => {
                      const cls = e.target.value;
                      setBulkClass(cls);
                      setBulkDefaultFee(String(getDefaultFeeForClass(cls)));
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                  >
                    {allClasses.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    {!allClasses.length && <option value="General">General</option>}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Or Create New Class Name
                  </label>
                  <input
                    value={bulkNewClass}
                    onChange={(e) => setBulkNewClass(e.target.value)}
                    placeholder="Optional — overrides selector"
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Default Monthly Fee (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bulkDefaultFee}
                    onChange={(e) => setBulkDefaultFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Starting Roll (for name-only lines)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={bulkStartRoll}
                    onChange={(e) => setBulkStartRoll(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Student List (one per line)
                </label>
                <textarea
                  rows={6}
                  autoFocus
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Format (one per line):\nRoll, Student Name, Phone\nRoll | Student Name | Fee\nRoll Student Name\nStudent Name`}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {parsedBulkPreview.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Preview ({parsedBulkPreview.length} student(s) ready to import into{' '}
                    {bulkNewClass.trim() || bulkClass || 'General'})
                  </div>
                  <div className="max-h-40 overflow-y-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-slate-500 dark:border-slate-700">
                          <th className="px-3 py-1.5">Roll</th>
                          <th className="px-3 py-1.5">Name</th>
                          <th className="px-3 py-1.5 text-right">Fee (৳)</th>
                          <th className="px-3 py-1.5">Phone</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {parsedBulkPreview.slice(0, 50).map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-1 font-mono tabular-nums">{row.roll}</td>
                            <td className="px-3 py-1 font-medium">{row.name}</td>
                            <td className="px-3 py-1 text-right font-mono tabular-nums">
                              ৳{row.feeDue.toLocaleString()}
                            </td>
                            <td className="px-3 py-1 text-slate-500">{row.phone || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={parsedBulkPreview.length === 0}
                className="rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                Add {parsedBulkPreview.length} Student{parsedBulkPreview.length === 1 ? '' : 's'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Subject Modal */}
      {addSubjectOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateSubject}
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Add Subject
              </h3>
              <button
                type="button"
                onClick={() => setAddSubjectOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Subject Name
                </label>
                <input
                  required
                  autoFocus
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g., Bangla"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Maximum Marks
                </label>
                <input
                  type="number"
                  min={1}
                  value={newSubjectMax}
                  onChange={(e) => setNewSubjectMax(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddSubjectOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                Add Subject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentStudent && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Record Tuition Payment
                </h3>
                <p className="text-xs text-slate-500">
                  {paymentStudent.name} · Roll {paymentStudent.roll} · {paymentStudent.className}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentStudent(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Amount Received (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Receipt / Payment Note
                </label>
                <input
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="e.g., Paid via bKash / Cash receipt #210"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaymentStudent(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#312E81] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Student Modal */}
      {confirmDeleteStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-student-title"
          onClick={() => setConfirmDeleteStudent(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3
                id="delete-student-title"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Remove Student
              </h3>
              <button
                type="button"
                onClick={() => setConfirmDeleteStudent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Remove <span className="font-semibold text-slate-900 dark:text-white">{confirmDeleteStudent.name}</span>{' '}
              (Roll {confirmDeleteStudent.roll}) from{' '}
              <span className="font-medium text-slate-900 dark:text-white">
                {confirmDeleteStudent.className || 'General'}
              </span>
              ? Their marks and fee records will be permanently removed.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteStudent(null)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeleteStudent}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Student
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden off-screen A4 sheet for direct Download PDF */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 z-[-1]"
      >
        <div
          ref={pdfCaptureRef}
          className={`pdf-paper-surface box-border bg-white p-8 text-slate-900 ${
            tab === 'gradebook' && meritOrientation === 'landscape'
              ? 'w-[1123px]'
              : 'w-[794px]'
          }`}
          style={{ backgroundColor: '#ffffff', color: '#0f172a', colorScheme: 'light' }}
        >
          {tab === 'gradebook' ? renderMeritSheet() : renderFeeLedgerSheet()}
        </div>
      </div>

      {/* Full A4 Preview & Download Modal */}
      <PdfPreviewModal
        open={previewDoc !== null}
        title={
          previewDoc === 'gradebook'
            ? `Merit Grade Sheet — ${activeClassSubtitle}`
            : `Tuition Fee Ledger — ${activeClassSubtitle}`
        }
        subtitle={
          previewDoc === 'gradebook'
            ? `${activeSchoolName} · ${value.termName} · A4 ${meritOrientation === 'landscape' ? 'Landscape' : 'Portrait'}`
            : `${activeSchoolName} · ${value.feeCycleLabel} · A4 Portrait`
        }
        filename={
          previewDoc === 'gradebook'
            ? `merit-grade-sheet-${selectedClass === 'ALL' ? 'all' : selectedClass}-${value.termName}-${todayISO()}`
            : `tuition-fee-ledger-${selectedClass === 'ALL' ? 'all' : selectedClass}-${value.feeCycleLabel}-${todayISO()}`
        }
        orientation={previewDoc === 'gradebook' ? meritOrientation : 'portrait'}
        onClose={() => setPreviewDoc(null)}
      >
        {previewDoc === 'gradebook' ? renderMeritSheet() : renderFeeLedgerSheet()}
      </PdfPreviewModal>

      {/* Shareable Parent Summary Card Modal */}
      {(() => {
        const cardRow = parentCardStudentId
          ? computedRows.find((r) => r.student.id === parentCardStudentId) || null
          : null;
        if (!cardRow) return null;
        const st = cardRow.student;
        const due = Math.max(0, (st.feeDue || 0) - (st.feePaid || 0));
        const subjectLines = value.subjects.map(
          (sub) => `• ${sub.name}: ${st.marks[sub.id] ?? 0}/${sub.maxMarks}`
        );
        const waText = [
          activeSchoolName,
          `Student Progress Card (${value.termName})`,
          '--------------------',
          `Name: ${st.name} (Roll: ${st.roll})`,
          `Class: ${st.className}`,
          '',
          ...subjectLines,
          '',
          `Total: ${cardRow.total}/${cardRow.maxTotal}`,
          `GPA: ${cardRow.gpa.toFixed(2)} | Grade: ${cardRow.grade}${cardRow.merit ? ` | Merit: #${cardRow.merit}` : ''}`,
          `Tuition Fee: Paid ৳${st.feePaid || 0} / Due ৳${st.feeDue || 0} (${due > 0 ? `Pending ৳${due}` : 'Cleared'})`,
        ].join('\n');

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
            onClick={() => setParentCardStudentId(null)}
          >
            <div
              className="tm-print-modal-target w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 border-b-2 border-slate-900 pb-3">
                <div>
                  <p className="text-xs font-semibold text-[#312E81]">
                    {activeSchoolName}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Parent Summary Card
                  </h3>
                  <p className="text-xs text-slate-500">{value.termName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setParentCardStudentId(null)}
                  className="no-print rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between text-sm">
                <div>
                  <p className="font-bold text-slate-900">{st.name}</p>
                  <p className="text-xs text-slate-500">
                    Roll #{st.roll} · {st.className}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-bold text-[#312E81]">
                    GPA {cardRow.gpa.toFixed(2)}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700">
                    Grade {cardRow.grade}
                    {cardRow.merit ? ` · Merit #${cardRow.merit}` : ''}
                  </p>
                </div>
              </div>

              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-50 text-left">
                    <th className="py-1.5 px-2 font-semibold">Subject</th>
                    <th className="py-1.5 px-2 text-right font-semibold">Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {value.subjects.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-1.5 px-2">{sub.name}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                        {st.marks[sub.id] ?? 0} / {sub.maxMarks}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-slate-300 font-bold">
                    <td className="py-1.5 px-2">Total</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                      {cardRow.total} / {cardRow.maxTotal}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <strong>Fee Status:</strong> Paid ৳{st.feePaid || 0} of ৳{st.feeDue || 0}{' '}
                {due > 0 ? (
                  <span className="font-semibold text-amber-700">(৳{due} pending)</span>
                ) : (
                  <span className="font-semibold text-emerald-700">(Cleared)</span>
                )}
              </div>

              <div className="no-print mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextToClipboard(waText);
                    if (ok) {
                      setParentCardCopied(true);
                      window.setTimeout(() => setParentCardCopied(false), 2000);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#312E81] px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  {parentCardCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {parentCardCopied ? 'Copied!' : 'Copy'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0D5C43] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0a4a36]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    document.body.classList.add('tm-printing-modal');
                    const cleanup = () => {
                      document.body.classList.remove('tm-printing-modal');
                      window.removeEventListener('afterprint', cleanup);
                    };
                    window.addEventListener('afterprint', cleanup);
                    window.print();
                    window.setTimeout(cleanup, 1200);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
