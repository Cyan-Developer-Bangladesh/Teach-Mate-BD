import { todayISO } from './defaults';
import type { AllNamespaces } from '../types';

function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAheadISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Generates realistic, opt-in sample data across all 6 TeachMate BD namespaces
 * for first-time visitors exploring the toolkit in Sample Mode.
 * Never written to a signed-in user's real Firestore workspace automatically.
 */
export function createSampleAllNamespaces(): AllNamespaces {
  const today = todayISO();
  const d1 = daysAgoISO(1);
  const d2 = daysAgoISO(2);
  const d3 = daysAgoISO(3);
  const e1Date = daysAheadISO(3);
  const e2Date = daysAheadISO(6);
  const nowIso = new Date().toISOString();

  return {
    lessons: {
      activeProfileId: 'sample-dlt-9a',
      profiles: [
        {
          id: 'sample-dlt-9a',
          label: 'Class 9 Science · Sec A',
          header: {
            institutionName: 'Greenfield High School, Dhaka',
            institutionLogo: '',
            teacher: 'Md. Mahmudul Hasan',
            teacherPhoto: '',
            className: 'Class 9 (Science)',
            subject: 'Physics',
            topic: 'Equations of Motion & Uniform Acceleration',
            teacherComment: 'Most students solved v = u + at; revise graphical derivations tomorrow.',
            date: today,
          },
          students: [
            { id: 'ls-1', roll: '01', name: 'Nusrat Jahan', status: 'blue', note: 'Solved bonus problem' },
            { id: 'ls-2', roll: '02', name: 'Tanvir Ahmed', status: 'blue' },
            { id: 'ls-3', roll: '03', name: 'Mehedi Hasan', status: 'red', note: 'Needs help with unit conversion' },
            { id: 'ls-4', roll: '04', name: 'Farhana Akter', status: 'blue' },
            { id: 'ls-5', roll: '05', name: 'Rakibul Islam', status: 'absent', note: 'Fever (parent informed)' },
            { id: 'ls-6', roll: '06', name: 'Sadia Rahman', status: 'blue' },
            { id: 'ls-7', roll: '07', name: 'Ariful Haque', status: 'red', note: 'Missed homework twice' },
            { id: 'ls-8', roll: '08', name: 'Tasmia Chowdhury', status: 'blue' },
          ],
          history: [
            {
              id: 'lh-1',
              savedAt: new Date(Date.now() - 86400000).toISOString(),
              date: d1,
              institutionName: 'Greenfield High School, Dhaka',
              teacher: 'Md. Mahmudul Hasan',
              className: 'Class 9 (Science)',
              subject: 'Physics',
              topic: 'Scalar vs Vector Quantities',
              summary: { total: 8, blue: 6, red: 1, absent: 1, unmarked: 0 },
              students: [
                { id: 'ls-1', roll: '01', name: 'Nusrat Jahan', status: 'blue' },
                { id: 'ls-2', roll: '02', name: 'Tanvir Ahmed', status: 'blue' },
                { id: 'ls-3', roll: '03', name: 'Mehedi Hasan', status: 'red', note: 'Confused displacement' },
                { id: 'ls-4', roll: '04', name: 'Farhana Akter', status: 'blue' },
                { id: 'ls-5', roll: '05', name: 'Rakibul Islam', status: 'blue' },
                { id: 'ls-6', roll: '06', name: 'Sadia Rahman', status: 'blue' },
                { id: 'ls-7', roll: '07', name: 'Ariful Haque', status: 'absent' },
                { id: 'ls-8', roll: '08', name: 'Tasmia Chowdhury', status: 'blue' },
              ],
            },
          ],
        },
        {
          id: 'sample-dlt-8b',
          label: 'Class 8 · Sec B',
          header: {
            institutionName: 'Greenfield High School, Dhaka',
            institutionLogo: '',
            teacher: 'Md. Mahmudul Hasan',
            teacherPhoto: '',
            className: 'Class 8',
            subject: 'General Science',
            topic: 'Photosynthesis & Leaf Structure',
            teacherComment: 'Good participation during diagram labeling.',
            date: today,
          },
          students: [
            { id: 'ls-21', roll: '01', name: 'Imran Hossain', status: 'blue' },
            { id: 'ls-22', roll: '02', name: 'Mim Akter', status: 'blue' },
            { id: 'ls-23', roll: '03', name: 'Sabbir Rahman', status: 'none' },
            { id: 'ls-24', roll: '04', name: 'Sumaiya Islam', status: 'blue' },
          ],
          history: [],
        },
      ],
    },

    attendance: {
      activeClassId: 'sample-att-9a',
      classes: [
        { id: 'sample-att-9a', name: 'Class 9 Science', section: 'A', createdAt: d3 },
        { id: 'sample-att-10h', name: 'Class 10 Humanities', section: 'B', createdAt: d3 },
      ],
      students: [
        { id: 'as-1', classId: 'sample-att-9a', roll: '01', name: 'Nusrat Jahan', phone: '01711-220101' },
        { id: 'as-2', classId: 'sample-att-9a', roll: '02', name: 'Tanvir Ahmed', phone: '01711-220102' },
        { id: 'as-3', classId: 'sample-att-9a', roll: '03', name: 'Mehedi Hasan', phone: '01711-220103' },
        { id: 'as-4', classId: 'sample-att-9a', roll: '04', name: 'Farhana Akter', phone: '01711-220104' },
        { id: 'as-5', classId: 'sample-att-9a', roll: '05', name: 'Rakibul Islam', phone: '01711-220105' },
        { id: 'as-6', classId: 'sample-att-9a', roll: '06', name: 'Sadia Rahman', phone: '01711-220106' },
        { id: 'as-7', classId: 'sample-att-10h', roll: '01', name: 'Kamrul Islam' },
        { id: 'as-8', classId: 'sample-att-10h', roll: '02', name: 'Anika Tabassum' },
        { id: 'as-9', classId: 'sample-att-10h', roll: '03', name: 'Ashraful Alam' },
      ],
      records: {
        [`sample-att-9a__${d2}`]: {
          'as-1': { status: 'present' },
          'as-2': { status: 'present' },
          'as-3': { status: 'late', note: 'Traffic delay' },
          'as-4': { status: 'present' },
          'as-5': { status: 'present' },
          'as-6': { status: 'present' },
        },
        [`sample-att-9a__${d1}`]: {
          'as-1': { status: 'present' },
          'as-2': { status: 'present' },
          'as-3': { status: 'present' },
          'as-4': { status: 'present' },
          'as-5': { status: 'absent', note: 'Unwell' },
          'as-6': { status: 'present' },
        },
        [`sample-att-9a__${today}`]: {
          'as-1': { status: 'present' },
          'as-2': { status: 'present' },
          'as-3': { status: 'present' },
          'as-4': { status: 'excused', note: 'Inter-school debate' },
          'as-5': { status: 'absent', note: 'Fever' },
          'as-6': { status: 'present' },
        },
        [`sample-att-10h__${today}`]: {
          'as-7': { status: 'present' },
          'as-8': { status: 'present' },
          'as-9': { status: 'late' },
        },
      },
    },

    exam_duties: {
      schemaVersion: 1,
      appId: 'exam-duty-roster-manager',
      language: 'en',
      conflictPolicy: 'warn',
      institution: {
        nameEn: 'Greenfield High School, Dhaka',
        nameBn: 'গ্রিনফিল্ড হাই স্কুল, ঢাকা',
        subtitleEn: 'Half-Yearly Examination Roster',
        subtitleBn: 'অর্ধবার্ষিক পরীক্ষার ডিউটি রোস্টার',
        noticeNoteEn: 'Invigilators must report 20 minutes prior to the bell.',
        noticeNoteBn: 'পরীক্ষা শুরুর ২০ মিনিট পূর্বে পরিদর্শকদের কক্ষে উপস্থিত থাকতে হবে।',
      },
      activeExamId: 'sample-ex-1',
      exams: [
        {
          id: 'sample-ex-1',
          title: 'Class 9 Physics Half-Yearly',
          titleBn: 'নবম শ্রেণি পদার্থবিজ্ঞান অর্ধবার্ষিক',
          subject: 'Physics',
          date: e1Date,
          shift: 'Morning',
          timeRange: '10:00 AM - 01:00 PM',
          rollPrefix: 'SCI-',
          rollStart: 101,
          rollEnd: 160,
          distributionMode: 'balanced',
          selectedRoomIds: ['sr-101', 'sr-102'],
          seatPlans: {},
          studentAttendance: {},
          staffCheckIns: {},
          absentTeacherIds: [],
        },
        {
          id: 'sample-ex-2',
          title: 'Class 10 General Math Model Test',
          titleBn: 'দশম শ্রেণি গণিত মডেল টেস্ট',
          subject: 'Mathematics',
          date: e2Date,
          shift: 'Afternoon',
          timeRange: '02:00 PM - 05:00 PM',
          rollPrefix: 'MAT-',
          rollStart: 201,
          rollEnd: 245,
          distributionMode: 'sequential',
          selectedRoomIds: ['sr-101', 'sr-103'],
          seatPlans: {},
          studentAttendance: {},
          staffCheckIns: {},
          absentTeacherIds: [],
        },
      ],
      rooms: [
        { id: 'sr-101', name: 'Room 101', nameBn: 'কক্ষ ১০১', building: 'Main Building', capacity: 32, active: true },
        { id: 'sr-102', name: 'Room 102', nameBn: 'কক্ষ ১০২', building: 'Main Building', capacity: 30, active: true },
        { id: 'sr-103', name: 'Room 204', nameBn: 'কক্ষ ২০৪', building: 'Science Block', capacity: 36, active: true },
      ],
      teachers: [
        { id: 'st-1', name: 'Md. Mahmudul Hasan', nameBn: 'মোঃ মাহমুদুল হাসান', shortCode: 'MMH', department: 'Physics', maxShifts: 3, isStandbyPool: false },
        { id: 'st-2', name: 'Salma Begum', nameBn: 'সালমা বেগম', shortCode: 'SB', department: 'Mathematics', maxShifts: 3, isStandbyPool: false },
        { id: 'st-3', name: 'Rafiqul Islam', nameBn: 'রফিকুল ইসলাম', shortCode: 'RI', department: 'Chemistry', maxShifts: 2, isStandbyPool: false },
        { id: 'st-4', name: 'Nasrin Sultana', nameBn: 'নাসরিন সুলতানা', shortCode: 'NS', department: 'English', maxShifts: 2, isStandbyPool: true },
      ],
      assignments: [
        { examId: 'sample-ex-1', roomId: 'sr-101', teacherId: 'st-1' },
        { examId: 'sample-ex-1', roomId: 'sr-102', teacherId: 'st-2' },
        { examId: 'sample-ex-2', roomId: 'sr-101', teacherId: 'st-3' },
      ],
      updatedAt: nowIso,
    },

    questions: {
      activePaperId: 'sample-qp-1',
      papers: [
        {
          id: 'sample-qp-1',
          title: 'Class 9 Physics — Chapter 2 Quiz',
          institution: 'Greenfield High School, Dhaka',
          examName: 'Class Test 02',
          className: 'Class 9 (Science)',
          subject: 'Physics',
          duration: '45 Minutes',
          totalMarks: 17,
          date: today,
          setCode: 'A',
          instructions: 'Answer all questions clearly. Show units for numerical calculations.',
          layout: '1-col',
          language: 'en',
          showAnswerKey: false,
          fontSize: 'base',
          updatedAt: nowIso,
          blocks: [
            {
              id: 'sqb-1',
              type: 'mcq',
              stem: 'Which of the following is a vector quantity?',
              marks: 1,
              options: ['Speed', 'Distance', 'Displacement', 'Time'],
              correctIndex: 2,
            },
            {
              id: 'sqb-2',
              type: 'mcq',
              stem: 'What is the SI unit of acceleration?',
              marks: 1,
              options: ['m/s', 'm/s²', 'N', 'kg·m/s'],
              correctIndex: 1,
            },
            {
              id: 'sqb-3',
              type: 'short',
              stem: 'A car starts from rest and reaches 20 m/s in 4 s with uniform acceleration. Find its acceleration.',
              marks: 5,
              lines: 4,
            },
            {
              id: 'sqb-4',
              type: 'cq',
              stem: 'A cyclist rides along a straight road. In the first 10 s, speed rises uniformly from 0 to 15 m/s, then continues at constant speed for 20 s.',
              marks: 10,
              subQuestions: [
                { label: 'a', text: 'Define uniform acceleration.', marks: 1 },
                { label: 'b', text: 'Why is displacement never greater than distance?', marks: 2 },
                { label: 'c', text: 'Calculate the distance covered during the first 10 s.', marks: 3 },
                { label: 'd', text: 'Determine total distance covered over 30 s and comment on the velocity-time graph.', marks: 4 },
              ],
            },
          ],
        },
      ],
    },

    grades_fees: {
      termName: 'Half-Yearly Exam 2026',
      feeCycleLabel: 'Monthly Tuition · Dec 2026',
      classes: [
        { id: 'sgc-1', name: 'Class 9 Science', defaultFee: 1500 },
        { id: 'sgc-2', name: 'Class 8 General', defaultFee: 1200 },
      ],
      subjects: [
        { id: 'sub-phy', name: 'Physics', maxMarks: 100 },
        { id: 'sub-mat', name: 'Mathematics', maxMarks: 100 },
        { id: 'sub-eng', name: 'English', maxMarks: 100 },
      ],
      students: [
        {
          id: 'gs-1',
          roll: '01',
          name: 'Nusrat Jahan',
          className: 'Class 9 Science',
          phone: '01711-220101',
          marks: { 'sub-phy': 92, 'sub-mat': 88, 'sub-eng': 85 },
          feeDue: 1500,
          feePaid: 1500,
          lastPaymentDate: d2,
        },
        {
          id: 'gs-2',
          roll: '02',
          name: 'Tanvir Ahmed',
          className: 'Class 9 Science',
          phone: '01711-220102',
          marks: { 'sub-phy': 78, 'sub-mat': 82, 'sub-eng': 76 },
          feeDue: 1500,
          feePaid: 1000,
          lastPaymentDate: d3,
          feeNote: 'Remaining ৳500 next week',
        },
        {
          id: 'gs-3',
          roll: '03',
          name: 'Mehedi Hasan',
          className: 'Class 9 Science',
          phone: '01711-220103',
          marks: { 'sub-phy': 64, 'sub-mat': 71, 'sub-eng': 69 },
          feeDue: 1500,
          feePaid: 0,
        },
        {
          id: 'gs-4',
          roll: '04',
          name: 'Farhana Akter',
          className: 'Class 9 Science',
          phone: '01711-220104',
          marks: { 'sub-phy': 84, 'sub-mat': 79, 'sub-eng': 88 },
          feeDue: 1500,
          feePaid: 1500,
          lastPaymentDate: d1,
        },
        {
          id: 'gs-5',
          roll: '01',
          name: 'Imran Hossain',
          className: 'Class 8 General',
          marks: { 'sub-phy': 75, 'sub-mat': 81, 'sub-eng': 77 },
          feeDue: 1200,
          feePaid: 1200,
          lastPaymentDate: d1,
        },
      ],
    },

    settings: {
      institution: 'Greenfield High School, Dhaka',
      teacherName: 'Demo Teacher',
      language: 'en',
      theme: 'light',
      soundAlerts: true,
      academicSession: String(new Date().getFullYear()),
      customPickerNames: [
        'Nusrat Jahan',
        'Tanvir Ahmed',
        'Mehedi Hasan',
        'Farhana Akter',
        'Rakibul Islam',
        'Sadia Rahman',
      ],
    },
  };
}
