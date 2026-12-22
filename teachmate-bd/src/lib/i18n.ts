import type { Language } from '../types';

export const COPY = {
  en: {
    appName: 'TeachMate BD',
    developer: 'Paradox Developers Bangladesh',
    tagline: 'All-in-One Teacher Toolkit',
    continueGoogle: 'Continue with Google',
    continueGuest: 'Continue as Guest',
    guestMode: 'Guest Mode',
    dashboard: 'Dashboard',
    lessons: 'Lesson Tracker',
    examDuties: 'Exam Duty Manager',
    questions: 'Question Processor',
    gradesFees: 'Gradebook & Fees',
    tools: 'Classroom Tools',
    account: 'Backup & Account',
    signOut: 'Sign Out',
    syncNow: 'Sync Now',
    synced: 'Synced',
    offline: 'Disconnected',
    pendingChanges: 'pending',
    openStandalone: 'Open Standalone',
    welcomeBack: 'Welcome back',
    quickLaunch: 'Toolkit Modules',
  },
  bn: {
    appName: 'TeachMate BD',
    developer: 'Paradox Developers Bangladesh',
    tagline: 'অল-ইন-ওয়ান শিক্ষক টুলকিট',
    continueGoogle: 'Google দিয়ে চালিয়ে যান',
    continueGuest: 'গেস্ট হিসেবে শুরু করুন',
    guestMode: 'গেস্ট মোড',
    dashboard: 'ড্যাশবোর্ড',
    lessons: 'পাঠ ট্র্যাকার',
    examDuties: 'পরীক্ষার ডিউটি',
    questions: 'প্রশ্নপত্র প্রসেসর',
    gradesFees: 'ফলাফল ও ফি',
    tools: 'ক্লাসরুম টুলস',
    account: 'ব্যাকআপ ও অ্যাকাউন্ট',
    signOut: 'সাইন আউট',
    syncNow: 'সিঙ্ক করুন',
    synced: 'সিঙ্ক হয়েছে',
    offline: 'সংযোগ বিচ্ছিন্ন',
    pendingChanges: 'বাকি',
    openStandalone: 'আলাদা ট্যাবে খুলুন',
    welcomeBack: 'স্বাগতম',
    quickLaunch: 'টুলকিট মডিউলসমূহ',
  },
} as const;

export function t(lang: Language, key: keyof typeof COPY.en): string {
  return COPY[lang]?.[key] ?? COPY.en[key];
}

export const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
export function formatNum(n: number | string, lang: Language): string {
  const s = String(n);
  if (lang !== 'bn') return s;
  return s.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}
