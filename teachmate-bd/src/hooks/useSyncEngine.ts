import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createDefaultAllNamespaces } from '../lib/defaults';
import {
  getLastSyncedAt,
  getRemoteVersions,
  getSyncQueue,
  isValidAttendanceData,
  isValidExamDutiesData,
  isValidLessonsData,
  loadNamespace,
  NAMESPACE_KEYS,
  prepareLessonsForCloud,
  sanitizeForFirestore,
  saveNamespaceLocal,
  setLastSyncedAt,
  setRemoteVersions,
  setSyncQueue,
} from '../lib/storage';
import type {
  AllNamespaces,
  AttendanceNamespace,
  ExamDutiesNamespace,
  GradesFeesNamespace,
  LessonsNamespace,
  NamespaceKey,
  QuestionsNamespace,
  SettingsNamespace,
} from '../types';

export interface SyncConflict {
  ns: NamespaceKey;
  remoteUpdatedAtMs: number;
  remotePayload: AllNamespaces[NamespaceKey];
}

export interface SyncState {
  data: AllNamespaces;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  syncError: string | null;
  conflicts: SyncConflict[];
  updateNamespace: <K extends NamespaceKey>(
    ns: K,
    next: AllNamespaces[K] | ((prev: AllNamespaces[K]) => AllNamespaces[K]),
    skipCloud?: boolean
  ) => void;
  replaceAllNamespaces: (next: AllNamespaces) => Promise<void>;
  syncNow: () => Promise<void>;
  resolveConflict: (ns: NamespaceKey, choice: 'keep_local' | 'use_cloud') => Promise<void>;
  resetAllLocal: () => void;
}

function extractUpdatedAtMs(docData: Record<string, unknown> | undefined): number | null {
  if (!docData) return null;
  const ts = docData.updatedAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') {
    const ms = ts.toMillis();
    return Number.isFinite(ms) ? ms : null;
  }
  if (ts && typeof ts.seconds === 'number') {
    return ts.seconds * 1000;
  }
  return null;
}

function isValidNamespacePayload(ns: NamespaceKey, payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  if (ns === 'lessons') return isValidLessonsData(payload);
  if (ns === 'attendance') return isValidAttendanceData(payload);
  if (ns === 'exam_duties') return isValidExamDutiesData(payload);
  if (ns === 'questions') return Array.isArray((payload as { papers?: unknown }).papers);
  if (ns === 'grades_fees') return Array.isArray((payload as { students?: unknown }).students);
  return true;
}

/**
 * Guarantees outgoing namespace payloads strictly match our hardened
 * Firestore security rules (no stray keys, valid types, bounded sizes).
 */
function buildStrictCloudPayload(
  ns: NamespaceKey,
  raw: unknown
): { payload: Record<string, unknown> | null; notice?: string } {
  if (ns === 'lessons' && isValidLessonsData(raw)) {
    const prepared = prepareLessonsForCloud(raw as LessonsNamespace);
    const cleaned = sanitizeForFirestore({
      activeProfileId: String(prepared.payload.activeProfileId || '').slice(0, 128),
      profiles: Array.isArray(prepared.payload.profiles)
        ? prepared.payload.profiles.slice(0, 100)
        : [],
    }) as Record<string, unknown>;
    return {
      payload: cleaned,
      notice: prepared.strippedImages
        ? 'Lesson photos are kept locally & in JSON backups (cloud sync skips oversized inline images).'
        : undefined,
    };
  }

  if (ns === 'attendance' && isValidAttendanceData(raw)) {
    const a = raw as AttendanceNamespace;
    const rawRecords = a.records && typeof a.records === 'object' ? a.records : {};
    const recordEntries = Object.entries(rawRecords).slice(-400);
    const boundedRecords: Record<string, unknown> = {};
    for (const [k, v] of recordEntries) {
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        boundedRecords[k.slice(0, 140)] = v;
      }
    }
    const cleaned = sanitizeForFirestore({
      activeClassId: String(a.activeClassId || '').slice(0, 128),
      classes: Array.isArray(a.classes) ? a.classes.slice(0, 100) : [],
      students: Array.isArray(a.students) ? a.students.slice(0, 1500) : [],
      records: boundedRecords,
    }) as Record<string, unknown>;
    return { payload: cleaned };
  }

  if (ns === 'exam_duties' && isValidExamDutiesData(raw)) {
    const d = raw as ExamDutiesNamespace;
    const cleaned = sanitizeForFirestore({
      schemaVersion: 1,
      appId: 'exam-duty-roster-manager',
      language: d.language === 'bn' ? 'bn' : 'en',
      conflictPolicy: d.conflictPolicy === 'block' ? 'block' : 'warn',
      institution:
        d.institution && typeof d.institution === 'object' ? d.institution : {},
      activeExamId: String(d.activeExamId || '').slice(0, 128),
      exams: Array.isArray(d.exams) ? d.exams.slice(0, 200) : [],
      rooms: Array.isArray(d.rooms) ? d.rooms.slice(0, 200) : [],
      teachers: Array.isArray(d.teachers) ? d.teachers.slice(0, 300) : [],
      assignments: Array.isArray(d.assignments) ? d.assignments.slice(0, 2000) : [],
      updatedAt: String(d.updatedAt || new Date().toISOString()).slice(0, 64),
    }) as Record<string, unknown>;
    return { payload: cleaned };
  }

  if (ns === 'questions' && raw && typeof raw === 'object') {
    const q = raw as QuestionsNamespace;
    const cleaned = sanitizeForFirestore({
      activePaperId: String(q.activePaperId || '').slice(0, 128),
      papers: Array.isArray(q.papers) ? q.papers.slice(0, 200) : [],
    }) as Record<string, unknown>;
    return { payload: cleaned };
  }

  if (ns === 'grades_fees' && raw && typeof raw === 'object') {
    const g = raw as GradesFeesNamespace;
    const base: Record<string, unknown> = {
      termName: String(g.termName || '').slice(0, 160),
      feeCycleLabel: String(g.feeCycleLabel || '').slice(0, 100),
      subjects: Array.isArray(g.subjects) ? g.subjects.slice(0, 50) : [],
      students: Array.isArray(g.students) ? g.students.slice(0, 1000) : [],
    };
    if (Array.isArray(g.classes)) {
      base.classes = g.classes.slice(0, 100);
    }
    return { payload: sanitizeForFirestore(base) as Record<string, unknown> };
  }

  if (ns === 'settings' && raw && typeof raw === 'object') {
    const s = raw as SettingsNamespace;
    const cleaned = sanitizeForFirestore({
      institution: String(s.institution || '').slice(0, 160),
      teacherName: String(s.teacherName || '').slice(0, 120),
      language: s.language === 'bn' ? 'bn' : 'en',
      theme: s.theme === 'dark' ? 'dark' : 'light',
      soundAlerts: Boolean(s.soundAlerts),
      academicSession: String(s.academicSession || '').slice(0, 40),
      customPickerNames: Array.isArray(s.customPickerNames)
        ? s.customPickerNames.map((n) => String(n)).slice(0, 500)
        : [],
    }) as Record<string, unknown>;
    return { payload: cleaned };
  }

  return { payload: null };
}

export function useSyncEngine(
  uid: string,
  user: User | null,
  isGuest: boolean,
  isOnline: boolean
): SyncState {
  const [data, setData] = useState<AllNamespaces>(() => ({
    lessons: loadNamespace(uid, 'lessons'),
    attendance: loadNamespace(uid, 'attendance'),
    exam_duties: loadNamespace(uid, 'exam_duties'),
    questions: loadNamespace(uid, 'questions'),
    grades_fees: loadNamespace(uid, 'grades_fees'),
    settings: loadNamespace(uid, 'settings'),
  }));

  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<NamespaceKey[]>(() =>
    getSyncQueue(uid)
  );
  const [lastSyncedAt, setLastSynced] = useState<string | null>(() =>
    getLastSyncedAt(uid)
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);

  const dataRef = useRef(data);
  dataRef.current = data;

  const debounceRef = useRef<number | null>(null);
  const uidRef = useRef(uid);
  uidRef.current = uid;
  const profileEnsuredUidRef = useRef<string | null>(null);
  const lastUploadedHashRef = useRef<Partial<Record<NamespaceKey, string>>>({});
  const remoteVersionsRef = useRef<Partial<Record<NamespaceKey, number>>>(
    getRemoteVersions(uid)
  );

  // Reload local namespaces when UID changes
  useEffect(() => {
    const loaded: AllNamespaces = {
      lessons: loadNamespace(uid, 'lessons'),
      attendance: loadNamespace(uid, 'attendance'),
      exam_duties: loadNamespace(uid, 'exam_duties'),
      questions: loadNamespace(uid, 'questions'),
      grades_fees: loadNamespace(uid, 'grades_fees'),
      settings: loadNamespace(uid, 'settings'),
    };
    setData(loaded);
    setPendingKeys(getSyncQueue(uid));
    setLastSynced(getLastSyncedAt(uid));
    setSyncError(null);
    setConflicts([]);
    profileEnsuredUidRef.current = null;
    lastUploadedHashRef.current = {};
    remoteVersionsRef.current = getRemoteVersions(uid);
  }, [uid]);

  // Clear pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const canSyncCloud = Boolean(
    !isGuest && user && user.emailVerified && user.uid === uid
  );

  const ensureProfileDoc = useCallback(async (currentUser: User) => {
    if (profileEnsuredUidRef.current === currentUser.uid) return;
    const profileRef = doc(db, 'users', currentUser.uid);
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      const settings = dataRef.current.settings;
      const profileData: Record<string, unknown> = {
        uid: currentUser.uid,
        displayName: (currentUser.displayName || settings.teacherName || 'Teacher').slice(
          0,
          120
        ),
        email: (currentUser.email || '').slice(0, 200),
        institution: (settings.institution || '').slice(0, 160),
        language: settings.language === 'bn' ? 'bn' : 'en',
        theme: settings.theme === 'dark' ? 'dark' : 'light',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (
        currentUser.photoURL &&
        currentUser.photoURL.length <= 500 &&
        /^https:\/\/[^\s]+$/.test(currentUser.photoURL)
      ) {
        profileData.photoURL = currentUser.photoURL;
      }
      await setDoc(profileRef, profileData);
    }
    profileEnsuredUidRef.current = currentUser.uid;
  }, []);

  // Pull cloud profile & namespaces on initial authenticated sign-in
  useEffect(() => {
    if (!canSyncCloud || !isOnline || !user) return;
    let cancelled = false;

    const hydrateFromCloud = async () => {
      setIsSyncing(true);
      setSyncError(null);
      try {
        await ensureProfileDoc(user);

        // Only hydrate namespaces that aren't locally dirty in sync queue
        const dirty = new Set(getSyncQueue(user.uid));
        const next: AllNamespaces = { ...dataRef.current };
        const nextVersions: Partial<Record<NamespaceKey, number>> = {
          ...remoteVersionsRef.current,
        };
        let changed = false;

        const snaps = await Promise.all(
          NAMESPACE_KEYS.filter((ns) => !dirty.has(ns)).map(async (ns) => {
            const snap = await getDoc(doc(db, 'users', user.uid, 'namespaces', ns));
            return { ns, snap };
          })
        );

        for (const { ns, snap } of snaps) {
          if (snap.exists()) {
            const docData = snap.data() as Record<string, unknown>;
            const remoteMs = extractUpdatedAtMs(docData);
            if (remoteMs !== null) {
              nextVersions[ns] = remoteMs;
            }
            const payload = docData?.payload;
            if (isValidNamespacePayload(ns, payload)) {
              (next as unknown as Record<string, unknown>)[ns] = payload;
              saveNamespaceLocal(user.uid, ns, payload as AllNamespaces[typeof ns]);
              lastUploadedHashRef.current[ns] = JSON.stringify(payload);
              changed = true;
            }
          }
        }

        remoteVersionsRef.current = nextVersions;
        setRemoteVersions(user.uid, nextVersions);

        if (!cancelled) {
          if (changed) setData(next);
          const iso = new Date().toISOString();
          setLastSyncedAt(user.uid, iso);
          setLastSynced(iso);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setSyncError(msg);
          if (msg.toLowerCase().includes('permission')) {
            try {
              handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
            } catch (wrapped) {
              setSyncError(wrapped instanceof Error ? wrapped.message : msg);
            }
          }
        }
      } finally {
        if (!cancelled) setIsSyncing(false);
      }
    };

    hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [canSyncCloud, isOnline, user, ensureProfileDoc]);

  const flushQueue = useCallback(
    async (forceOverwriteSet?: Set<NamespaceKey>) => {
      if (!canSyncCloud || !isOnline || !user) return;
      const queue = getSyncQueue(user.uid);
      if (!queue.length) return;

      setIsSyncing(true);
      setSyncError(null);
      const remaining: NamespaceKey[] = [];
      const detectedConflicts: SyncConflict[] = [];

      try {
        await ensureProfileDoc(user);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSyncError(msg);
        setIsSyncing(false);
        return;
      }

      for (const ns of queue) {
        const path = `users/${user.uid}/namespaces/${ns}`;
        try {
          const { payload, notice } = buildStrictCloudPayload(ns, dataRef.current[ns]);
          if (!payload) continue;
          if (notice) setSyncError(notice);

          const serialized = JSON.stringify(payload);
          // Skip no-op writes to conserve Firestore daily write quota
          if (lastUploadedHashRef.current[ns] === serialized && !forceOverwriteSet?.has(ns)) {
            continue;
          }
          if (serialized.length > 950_000) {
            setSyncError(
              `Skipped cloud upload for "${ns}" (>950 KB). Data stays saved locally and in JSON backups.`
            );
            continue;
          }

          const docRef = doc(db, 'users', user.uid, 'namespaces', ns);
          const knownRemoteMs = remoteVersionsRef.current[ns];

          // Conflict check: verify cloud updatedAt has not moved ahead of our last known version
          if (!forceOverwriteSet?.has(ns) && typeof knownRemoteMs === 'number') {
            const remoteSnap = await getDoc(docRef);
            if (remoteSnap.exists()) {
              const remoteData = remoteSnap.data() as Record<string, unknown>;
              const remoteMs = extractUpdatedAtMs(remoteData);
              const remotePayload = remoteData?.payload;
              if (
                remoteMs !== null &&
                remoteMs > knownRemoteMs &&
                isValidNamespacePayload(ns, remotePayload) &&
                JSON.stringify(remotePayload) !== serialized
              ) {
                detectedConflicts.push({
                  ns,
                  remoteUpdatedAtMs: remoteMs,
                  remotePayload: remotePayload as AllNamespaces[typeof ns],
                });
                remaining.push(ns);
                continue;
              }
            }
          }

          await setDoc(docRef, {
            ownerId: user.uid,
            namespace: ns,
            schemaVersion: 1,
            payload,
            updatedAt: serverTimestamp(),
          });
          lastUploadedHashRef.current[ns] = serialized;

          // Record new server updatedAt version after push
          try {
            const updatedSnap = await getDoc(docRef);
            const newRemoteMs = extractUpdatedAtMs(
              updatedSnap.exists() ? (updatedSnap.data() as Record<string, unknown>) : undefined
            );
            if (newRemoteMs !== null) {
              remoteVersionsRef.current = { ...remoteVersionsRef.current, [ns]: newRemoteMs };
              setRemoteVersions(user.uid, remoteVersionsRef.current);
            }
          } catch {
            remoteVersionsRef.current = { ...remoteVersionsRef.current, [ns]: Date.now() };
            setRemoteVersions(user.uid, remoteVersionsRef.current);
          }
        } catch (err) {
          remaining.push(ns);
          const msg = err instanceof Error ? err.message : String(err);
          setSyncError(msg);
          if (msg.toLowerCase().includes('permission')) {
            try {
              handleFirestoreError(err, OperationType.WRITE, path);
            } catch (wrapped) {
              setSyncError(wrapped instanceof Error ? wrapped.message : msg);
            }
          }
        }
      }

      if (detectedConflicts.length > 0) {
        setConflicts((prev) => {
          const map = new Map(prev.map((c) => [c.ns, c]));
          for (const c of detectedConflicts) map.set(c.ns, c);
          return Array.from(map.values());
        });
        setSyncError(
          `Sync paused for ${detectedConflicts.map((c) => c.ns).join(', ')} because newer cloud changes exist. Resolve in Backup & Account.`
        );
      }

      setSyncQueue(user.uid, remaining);
      setPendingKeys(remaining);
      if (remaining.length === 0) {
        const iso = new Date().toISOString();
        setLastSyncedAt(user.uid, iso);
        setLastSynced(iso);
      }
      setIsSyncing(false);
    },
    [canSyncCloud, isOnline, user, ensureProfileDoc]
  );

  const resolveConflict = useCallback(
    async (ns: NamespaceKey, choice: 'keep_local' | 'use_cloud') => {
      const target = conflicts.find((c) => c.ns === ns);
      if (!target) return;

      const currentUid = uidRef.current;
      setConflicts((prev) => prev.filter((c) => c.ns !== ns));

      if (choice === 'use_cloud') {
        const nextPayload = target.remotePayload;
        saveNamespaceLocal(currentUid, ns, nextPayload as AllNamespaces[typeof ns]);
        setData((prev) => ({ ...prev, [ns]: nextPayload }));
        lastUploadedHashRef.current[ns] = JSON.stringify(nextPayload);
        remoteVersionsRef.current = {
          ...remoteVersionsRef.current,
          [ns]: target.remoteUpdatedAtMs,
        };
        setRemoteVersions(currentUid, remoteVersionsRef.current);

        const nextQueue = getSyncQueue(currentUid).filter((k) => k !== ns);
        setSyncQueue(currentUid, nextQueue);
        setPendingKeys(nextQueue);
        setSyncError(null);
        return;
      }

      // keep_local: force push local data and update remote version
      const nextQueue = Array.from(new Set([...getSyncQueue(currentUid), ns]));
      setSyncQueue(currentUid, nextQueue);
      setPendingKeys(nextQueue);
      setSyncError(null);
      await flushQueue(new Set([ns]));
    },
    [conflicts, flushQueue]
  );

  const isFlushingRef = useRef(false);
  const lastAutoRetryRef = useRef(0);

  // Auto-sync hook when connectivity returns (skip if paused on unresolved conflict or just failed)
  const conflictKeyStr = conflicts
    .map((c) => c.ns)
    .sort()
    .join(',');
  const nonConflictedCount = pendingKeys.filter(
    (k) => !conflicts.some((c) => c.ns === k)
  ).length;

  useEffect(() => {
    if (!isOnline || !canSyncCloud || nonConflictedCount === 0) return;
    if (isFlushingRef.current) return;
    const now = Date.now();
    if (now - lastAutoRetryRef.current < 10_000) return;
    lastAutoRetryRef.current = now;
    isFlushingRef.current = true;
    void flushQueue().finally(() => {
      isFlushingRef.current = false;
    });
  }, [isOnline, canSyncCloud, nonConflictedCount, conflictKeyStr, flushQueue]);

  const enqueueNamespace = useCallback(
    (ns: NamespaceKey) => {
      const currentUid = uidRef.current;
      const nextQueue = Array.from(new Set([...getSyncQueue(currentUid), ns]));
      setSyncQueue(currentUid, nextQueue);
      setPendingKeys(nextQueue);

      if (canSyncCloud && isOnline) {
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(() => {
          flushQueue();
        }, 1500);
      }
    },
    [canSyncCloud, isOnline, flushQueue]
  );

  const updateNamespace = useCallback(
    <K extends NamespaceKey>(
      ns: K,
      next: AllNamespaces[K] | ((prev: AllNamespaces[K]) => AllNamespaces[K]),
      skipCloud?: boolean
    ) => {
      setData((prev) => {
        const resolved =
          typeof next === 'function'
            ? (next as (p: AllNamespaces[K]) => AllNamespaces[K])(prev[ns])
            : next;
        saveNamespaceLocal(uidRef.current, ns, resolved);
        return { ...prev, [ns]: resolved };
      });
      if (!skipCloud) enqueueNamespace(ns);
    },
    [enqueueNamespace]
  );

  const replaceAllNamespaces = useCallback(
    async (next: AllNamespaces) => {
      const currentUid = uidRef.current;
      lastUploadedHashRef.current = {};
      setConflicts([]);
      for (const ns of NAMESPACE_KEYS) {
        saveNamespaceLocal(currentUid, ns, next[ns]);
      }
      setData(next);
      setSyncQueue(currentUid, NAMESPACE_KEYS);
      setPendingKeys(NAMESPACE_KEYS);
      if (canSyncCloud && isOnline) {
        await flushQueue(new Set(NAMESPACE_KEYS));
      }
    },
    [canSyncCloud, isOnline, flushQueue]
  );

  const syncNow = useCallback(async () => {
    if (!canSyncCloud || !isOnline || !user) return;
    lastUploadedHashRef.current = {};
    setSyncQueue(user.uid, NAMESPACE_KEYS);
    setPendingKeys(NAMESPACE_KEYS);
    await flushQueue();
  }, [canSyncCloud, isOnline, user, flushQueue]);

  const resetAllLocal = useCallback(() => {
    const defaults = createDefaultAllNamespaces();
    const currentUid = uidRef.current;
    lastUploadedHashRef.current = {};
    setConflicts([]);
    for (const ns of NAMESPACE_KEYS) {
      saveNamespaceLocal(currentUid, ns, defaults[ns]);
    }
    setData(defaults);
    setSyncQueue(currentUid, canSyncCloud ? NAMESPACE_KEYS : []);
    setPendingKeys(canSyncCloud ? NAMESPACE_KEYS : []);
    if (canSyncCloud && isOnline) {
      flushQueue(new Set(NAMESPACE_KEYS));
    }
  }, [canSyncCloud, isOnline, flushQueue]);

  return {
    data,
    isSyncing,
    pendingCount: pendingKeys.length,
    lastSyncedAt,
    syncError,
    conflicts,
    updateNamespace,
    replaceAllNamespaces,
    syncNow,
    resolveConflict,
    resetAllLocal,
  };
}
