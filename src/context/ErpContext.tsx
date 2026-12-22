import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  AdminDevice,
  AttendanceRecord,
  AuditLog,
  AutoVoiceEventType,
  CallRecord,
  ErpSettings,
  Examination,
  ExamResult,
  ExamRoutine,
  FeeTransaction,
  FinancialEntry,
  GuardianLink,
  GuardianRequest,
  InstitutionInfo,
  LanguageCode,
  NoticeRecord,
  OmrSheetConfig,
  OnlineExamAttempt,
  QuestionBankItem,
  SavedQuestionPaper,
  SheetEvaluationRecord,
  StudentDocumentBundle,
  StudentRecord,
  SubjectMark,
  TextbookSource,
} from '../types/erp';
import { DEFAULT_INSTITUTION, DEFAULT_SETTINGS, resolveFontStack } from '../data/curriculumDefaults';
import { TRANSLATIONS } from '../i18n/translations';
import { getWorldLanguageMeta, WORLD_LANGUAGES } from '../i18n/worldLanguages';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { matchStudentById, normalizeStudentId, transliterateBnToEn } from '../utils/imageAndExport';
import {
  buildFeeVoiceScript,
  getNotificationPermission,
  initAudioUnlock,
  playNoticeChime,
  requestNotificationPermission,
  sendSystemNotification,
  stopCallTones,
} from '../utils/soundAndNotify';

export const AUTHORIZED_ADMIN_EMAILS = ['mdronymia164@gmail.com', 'mdsafwan12022023@gmail.com'];
export const AUTHORIZED_ADMIN_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ErpContextValue {
  authReady: boolean;
  user: User | null;
  portalMode: 'admin' | 'guardian' | null;
  setPortalMode: (mode: 'admin' | 'guardian' | null) => void;
  adminVerified: boolean;
  authChecking: boolean;
  authError: string | null;
  isOnline: boolean;
  syncStatus: 'synced' | 'syncing' | 'offline';
  pendingWriteCount: number;
  offlineGuardianApproved: boolean;
  institution: InstitutionInfo;
  settings: ErpSettings;
  students: StudentRecord[];
  feeTransactions: FeeTransaction[];
  financialEntries: FinancialEntry[];
  attendance: AttendanceRecord[];
  examinations: Examination[];
  examRoutines: ExamRoutine[];
  examResults: ExamResult[];
  notices: NoticeRecord[];
  guardianRequests: GuardianRequest[];
  guardianLinks: GuardianLink[];
  adminDevices: AdminDevice[];
  auditLogs: AuditLog[];
  calls: CallRecord[];
  activeCall: CallRecord | null;
  pendingOutgoingCallDraft: { callKind: 'webrtc_audio' | 'webrtc_video'; student: StudentRecord } | null;
  notifPermission: NotificationPermission | 'unsupported';
  enableNotifications: () => Promise<NotificationPermission | 'unsupported'>;
  initiateCallWithStudent: (callKind: 'webrtc_audio' | 'webrtc_video', student: StudentRecord) => void;
  clearOutgoingCallDraft: () => void;
  createCallDoc: (call: CallRecord) => Promise<void>;
  updateCallDoc: (callId: string, patch: Record<string, unknown>) => Promise<void>;
  appendCallIce: (callId: string, side: 'callerIce' | 'calleeIce', candidateJson: string) => Promise<void>;
  triggerAutoVoiceCall: (params: {
    student: StudentRecord;
    eventType: AutoVoiceEventType;
    voiceScriptBn: string;
    voiceScriptEn: string;
  }) => Promise<{ sent: boolean }>;
  setActiveCall: (call: CallRecord | null) => void;
  toasts: ToastMessage[];
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
  dismissToast: (id: string) => void;
  t: (key: string) => string;
  tr: (bnText: string, enText: string) => string;
  lang: LanguageCode;
  langDir: 'ltr' | 'rtl';
  translatingLanguage: string | null;
  setLanguage: (code: LanguageCode, customName?: string) => Promise<void>;
  signInAdminWithGoogle: () => Promise<void>;
  signInGuardianWithGoogle: () => Promise<void>;
  logoutUser: () => Promise<void>;
  saveInstitution: (info: InstitutionInfo) => Promise<void>;
  saveSettings: (next: ErpSettings) => Promise<void>;
  admitStudent: (student: StudentRecord, docBundle: StudentDocumentBundle) => Promise<void>;
  updateStudent: (studentId: string, patch: Partial<StudentRecord>, summary: string, docBundle?: Partial<StudentDocumentBundle>) => Promise<void>;
  getStudentDocs: (studentDocId: string) => Promise<StudentDocumentBundle | null>;
  collectFee: (tx: FeeTransaction) => Promise<void>;
  updateFeeTransaction: (txId: string, newPaidAmount: number, note: string) => Promise<void>;
  addFinancialEntry: (entry: FinancialEntry) => Promise<void>;
  markAttendanceBulk: (records: AttendanceRecord[]) => Promise<void>;
  saveExamination: (exam: Examination) => Promise<void>;
  saveExamRoutine: (routine: ExamRoutine) => Promise<void>;
  deleteExamRoutine: (routineId: string) => Promise<void>;
  saveExamResult: (result: ExamResult) => Promise<void>;
  sendNotice: (notice: NoticeRecord) => Promise<void>;
  submitGuardianRequest: (req: Omit<GuardianRequest, 'id' | 'requesterUid' | 'requesterEmail' | 'status' | 'createdAt'>) => Promise<void>;
  reviewGuardianRequest: (req: GuardianRequest, approve: boolean, overrideStudentDocId?: string) => Promise<void>;
  submitGuardianOnlinePayment: (tx: Omit<FeeTransaction, 'id' | 'receiptNo' | 'status' | 'submittedByUid' | 'createdAt' | 'updatedAt' | 'isDeleted'>) => Promise<FeeTransaction>;
  reviewPendingPayment: (tx: FeeTransaction, approve: boolean) => Promise<void>;
  softDeleteRecord: (collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices', id: string, title: string) => Promise<void>;
  restoreRecord: (collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices', id: string, title: string) => Promise<void>;
  permanentlyDeleteRecord: (collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices', id: string, title: string) => Promise<void>;
  promoteStudentsBulk: (studentDocIds: string[], nextClassId: string, nextSession: string) => Promise<void>;
  revokeAdminDevice: (deviceId: string) => Promise<void>;
  exportBackupData: () => Record<string, unknown>;
  restoreBackupData: (data: Record<string, unknown>, mode: 'replace' | 'merge') => Promise<void>;
  textbooks: TextbookSource[];
  questionBank: QuestionBankItem[];
  questionPapers: SavedQuestionPaper[];
  omrSheets: OmrSheetConfig[];
  onlineExamAttempts: OnlineExamAttempt[];
  sheetEvaluations: SheetEvaluationRecord[];
  saveTextbook: (book: TextbookSource) => Promise<void>;
  deleteTextbook: (bookId: string) => Promise<void>;
  saveQuestionBankItems: (items: QuestionBankItem[]) => Promise<void>;
  deleteQuestionBankItem: (qId: string) => Promise<void>;
  deleteQuestionBankItems: (qIds: string[]) => Promise<void>;
  saveQuestionPaper: (paper: SavedQuestionPaper) => Promise<void>;
  deleteQuestionPaper: (paperId: string) => Promise<void>;
  saveOmrSheet: (sheet: OmrSheetConfig) => Promise<void>;
  deleteOmrSheet: (omrId: string) => Promise<void>;
  submitOnlineExamAttempt: (attempt: OnlineExamAttempt) => Promise<void>;
  saveSheetEvaluation: (record: SheetEvaluationRecord) => Promise<void>;
  syncSubjectMarksToExamResult: (params: {
    studentDocId: string;
    examTypeId: string;
    examNameBn: string;
    examNameEn: string;
    session: string;
    classId: string;
    subjectId: string;
    obtainedMarks: number;
    fullMarks: number;
    evaluationId?: string;
    attemptId?: string;
  }) => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export const useErp = () => {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
};

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [portalMode, setPortalMode] = useState<'admin' | 'guardian' | null>(() => {
    const saved = localStorage.getItem('atunm_portal_mode');
    return saved === 'admin' || saved === 'guardian' ? saved : null;
  });
  const [adminVerified, setAdminVerified] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'offline'>(
    navigator.onLine ? 'synced' : 'offline'
  );
  const [pendingWriteCount, setPendingWriteCount] = useState<number>(() => {
    const raw = Number(localStorage.getItem('atunm_pending_sync_count') || '0');
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  });
  const [offlineGuardianApproved, setOfflineGuardianApproved] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('atunm_offline_guardian_approved');
      return Boolean(raw && JSON.parse(raw)?.uid);
    } catch {
      return false;
    }
  });

  const [institution, setInstitution] = useState<InstitutionInfo>(DEFAULT_INSTITUTION);
  const [settings, setSettings] = useState<ErpSettings>(() => {
    const savedLang = localStorage.getItem('atunm_selected_language');
    return savedLang ? { ...DEFAULT_SETTINGS, language: savedLang } : DEFAULT_SETTINGS;
  });
  const [translatingLanguage, setTranslatingLanguage] = useState<string | null>(null);
  const [langPackVersion, setLangPackVersion] = useState(0);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [feeTransactions, setFeeTransactions] = useState<FeeTransaction[]>([]);
  const [financialEntries, setFinancialEntries] = useState<FinancialEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [examRoutines, setExamRoutines] = useState<ExamRoutine[]>([]);
  const [examResults, setExamResults] = useState<ExamResult[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [guardianRequests, setGuardianRequests] = useState<GuardianRequest[]>([]);
  const [guardianLinks, setGuardianLinks] = useState<GuardianLink[]>([]);
  const [adminDevices, setAdminDevices] = useState<AdminDevice[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [textbooks, setTextbooks] = useState<TextbookSource[]>([]);
  const [questionBank, setQuestionBank] = useState<QuestionBankItem[]>([]);
  const [questionPapers, setQuestionPapers] = useState<SavedQuestionPaper[]>([]);
  const [omrSheets, setOmrSheets] = useState<OmrSheetConfig[]>([]);
  const [onlineExamAttempts, setOnlineExamAttempts] = useState<OnlineExamAttempt[]>([]);
  const [sheetEvaluations, setSheetEvaluations] = useState<SheetEvaluationRecord[]>([]);
  const [activeCall, setActiveCall] = useState<CallRecord | null>(null);
  const [pendingOutgoingCallDraft, setPendingOutgoingCallDraft] = useState<{
    callKind: 'webrtc_audio' | 'webrtc_video';
    student: StudentRecord;
  } | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Alert de-duplication refs (avoid ringing on initial snapshot load)
  const seenNoticeIdsRef = useRef<Set<string> | null>(null);
  const seenGreqIdsRef = useRef<Set<string> | null>(null);
  const seenFeeStateRef = useRef<Map<string, string> | null>(null);
  const seenCallStateRef = useRef<Map<string, string> | null>(null);
  const activeCallRef = useRef<CallRecord | null>(null);
  const studentsRef = useRef<StudentRecord[]>([]);
  const guardianLinksRef = useRef<GuardianLink[]>([]);
  const langRef = useRef<LanguageCode>('bn');
  const pendingWriteCountRef = useRef<number>(pendingWriteCount);
  const lastOfflineToastAtRef = useRef<number>(0);
  const staticLangPacksRef = useRef<Record<string, Record<string, string>>>({});
  const dynamicLangPacksRef = useRef<Record<string, Record<string, string>>>({});
  const pendingDynamicQueueRef = useRef<Record<string, Set<string>>>({});
  const inflightDynamicRef = useRef<Record<string, Set<string>>>({});
  const dynamicFlushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    pendingWriteCountRef.current = pendingWriteCount;
    localStorage.setItem('atunm_pending_sync_count', String(pendingWriteCount));
  }, [pendingWriteCount]);

  const bumpPendingWrites = (delta: number) => {
    setPendingWriteCount((prev) => {
      const next = Math.max(0, prev + delta);
      pendingWriteCountRef.current = next;
      localStorage.setItem('atunm_pending_sync_count', String(next));
      return next;
    });
  };

  // Executes Firestore write cleanly both online and offline without hanging UI spinners
  const runFirestoreMutation = async (
    task: () => Promise<unknown>,
    operationType: OperationType,
    path: string,
    afterOnlineCommit?: () => void
  ): Promise<void> => {
    setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
    const timeoutMs = navigator.onLine ? 4500 : 300;
    const writePromise = task();
    let settled = false;

    writePromise
      .then(() => {
        settled = true;
        if (afterOnlineCommit) {
          try {
            afterOnlineCommit();
          } catch {
            // non-fatal audit write
          }
        }
        waitForPendingWrites(db)
          .then(() => {
            if (navigator.onLine) {
              setPendingWriteCount(0);
              localStorage.setItem('atunm_pending_sync_count', '0');
              setSyncStatus('synced');
            }
          })
          .catch(() => {});
      })
      .catch(() => {
        settled = true;
      });

    try {
      const outcome = await Promise.race([
        writePromise.then(() => 'done' as const),
        new Promise<'queued'>((resolve) => setTimeout(() => resolve('queued'), timeoutMs)),
      ]);

      if (outcome === 'done') {
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
        return;
      }

      if (!settled) {
        bumpPendingWrites(1);
        setSyncStatus('offline');
        const now = Date.now();
        if (now - lastOfflineToastAtRef.current > 3500) {
          lastOfflineToastAtRef.current = now;
          notify(
            'info',
            langRef.current === 'bn'
              ? 'অফলাইনে সংরক্ষিত হয়েছে — ইন্টারনেট পেলে অটোমেটিক সিঙ্ক হবে ✓'
              : 'Saved offline — will auto-sync when internet returns ✓'
          );
        }
      }
    } catch (err) {
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      handleFirestoreError(err, operationType, path);
    }
  };

  const notify = (type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const lang = settings.language || 'bn';
  const langLower = lang.toLowerCase();
  const langMeta = useMemo(() => getWorldLanguageMeta(lang), [lang, langPackVersion]);
  const langDir = langMeta.dir;

  const getCachedStaticPack = (code: string): Record<string, string> => {
    const clean = code.toLowerCase();
    if (clean === 'bn') return TRANSLATIONS.bn;
    if (clean === 'en' || clean === 'en-gb') return TRANSLATIONS.en;
    if (staticLangPacksRef.current[clean]) return staticLangPacksRef.current[clean];
    try {
      const raw = localStorage.getItem(`atunm_lang_pack_${clean}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        staticLangPacksRef.current[clean] = parsed;
        return parsed;
      }
    } catch {
      // ignore corrupted cache
    }
    return {};
  };

  const getCachedDynamicPack = (code: string): Record<string, string> => {
    const clean = code.toLowerCase();
    if (dynamicLangPacksRef.current[clean]) return dynamicLangPacksRef.current[clean];
    try {
      const raw = localStorage.getItem(`atunm_dyn_pack_${clean}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        dynamicLangPacksRef.current[clean] = parsed;
        return parsed;
      }
    } catch {
      // ignore
    }
    dynamicLangPacksRef.current[clean] = {};
    return dynamicLangPacksRef.current[clean];
  };

  const flushDynamicQueue = (targetCode: string) => {
    const clean = targetCode.toLowerCase();
    const queueSet = pendingDynamicQueueRef.current[clean];
    if (!queueSet || queueSet.size === 0 || !navigator.onLine) return;

    const batchTexts = Array.from(queueSet);
    queueSet.clear();

    if (!inflightDynamicRef.current[clean]) inflightDynamicRef.current[clean] = new Set();
    const toTranslate = batchTexts.filter((txt) => !inflightDynamicRef.current[clean].has(txt));
    if (toTranslate.length === 0) return;

    toTranslate.forEach((txt) => inflightDynamicRef.current[clean].add(txt));
    const meta = getWorldLanguageMeta(clean);

    fetch('/api/i18n/translate-pack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetLangCode: clean,
        targetLangName: meta.englishName || clean,
        entries: toTranslate.map((text) => ({ key: text, text })),
      }),
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { translations?: Record<string, string> };
        if (data.translations && Object.keys(data.translations).length > 0) {
          const existing = getCachedDynamicPack(clean);
          const merged = { ...existing, ...data.translations };
          dynamicLangPacksRef.current[clean] = merged;
          try {
            localStorage.setItem(`atunm_dyn_pack_${clean}`, JSON.stringify(merged));
          } catch {
            // quota fallback
          }
          setLangPackVersion((v) => v + 1);
        }
      })
      .catch(() => {})
      .finally(() => {
        toTranslate.forEach((txt) => inflightDynamicRef.current[clean]?.delete(txt));
      });
  };

  const t = (key: string) => {
    if (langLower === 'bn') return TRANSLATIONS.bn[key] || key;
    if (langLower === 'en' || langLower === 'en-gb') return TRANSLATIONS.en[key] || TRANSLATIONS.bn[key] || key;
    const pack = getCachedStaticPack(langLower);
    return pack[key] || TRANSLATIONS.en[key] || TRANSLATIONS.bn[key] || key;
  };

  const tr = (bnText: string, enText: string) => {
    if (langLower === 'bn') return bnText;
    if (langLower === 'en' || langLower === 'en-gb') return enText;
    const dynPack = getCachedDynamicPack(langLower);
    const hit = dynPack[enText];
    if (hit) return hit;

    // Schedule lightweight debounced background batch translation for untranslated inline phrases
    if (navigator.onLine && enText && enText.trim().length > 0) {
      if (!pendingDynamicQueueRef.current[langLower]) {
        pendingDynamicQueueRef.current[langLower] = new Set();
      }
      const alreadyInflight = inflightDynamicRef.current[langLower]?.has(enText);
      if (!alreadyInflight) {
        pendingDynamicQueueRef.current[langLower].add(enText);
        if (dynamicFlushTimerRef.current) {
          window.clearTimeout(dynamicFlushTimerRef.current);
        }
        const activeTarget = langLower;
        dynamicFlushTimerRef.current = window.setTimeout(() => {
          flushDynamicQueue(activeTarget);
        }, 120);
      }
    }
    return enText;
  };

  const setLanguage = async (code: LanguageCode, customName?: string) => {
    const clean = (code || 'bn').trim().toLowerCase();
    const known = WORLD_LANGUAGES.find((l) => l.code.toLowerCase() === clean);
    const resolvedName = customName?.trim() || known?.englishName || clean;

    if (customName?.trim() && !known) {
      try {
        const rtlGuess = /^(ar|ur|fa|ps|he|ku|sd|dv)/i.test(clean) ? 'rtl' : 'ltr';
        localStorage.setItem(
          `atunm_lang_meta_${clean}`,
          JSON.stringify({
            code: clean,
            countryCode: clean.toUpperCase().slice(0, 2) || 'UN',
            nativeName: customName.trim(),
            englishName: customName.trim(),
            locale: clean,
            dir: rtlGuess,
          })
        );
      } catch {
        // ignore
      }
    }

    if (clean !== 'bn' && clean !== 'en' && clean !== 'en-gb') {
      const existingStatic = getCachedStaticPack(clean);
      const totalKeys = Object.keys(TRANSLATIONS.en).length;
      if (Object.keys(existingStatic).length < Math.min(40, totalKeys)) {
        if (!navigator.onLine) {
          notify(
            'error',
            tr(
              'নতুন বিশ্ব ভাষা ডাউনলোড করতে ইন্টারনেট সংযোগ প্রয়োজন। আগে ব্যবহৃত ভাষাগুলো অফলাইনে কাজ করবে।',
              'Internet is required to download a new language pack for the first time. Cached languages work offline.'
            )
          );
          return;
        }
        setTranslatingLanguage(resolvedName);
        try {
          const entries = Object.entries(TRANSLATIONS.en).map(([key, text]) => ({ key, text }));
          const res = await fetch('/api/i18n/translate-pack', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              targetLangCode: clean,
              targetLangName: resolvedName,
              entries,
            }),
          });
          if (!res.ok) {
            const errData = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(errData.error || 'Language translation failed.');
          }
          const data = (await res.json()) as { translations?: Record<string, string> };
          if (data.translations && Object.keys(data.translations).length > 0) {
            staticLangPacksRef.current[clean] = { ...existingStatic, ...data.translations };
            localStorage.setItem(
              `atunm_lang_pack_${clean}`,
              JSON.stringify(staticLangPacksRef.current[clean])
            );
          }
        } catch (err) {
          notify(
            'error',
            err instanceof Error ? err.message : 'Failed to translate application language.'
          );
          setTranslatingLanguage(null);
          return;
        } finally {
          setTranslatingLanguage(null);
        }
      }
    }

    localStorage.setItem('atunm_selected_language', clean);
    const nextSettings: ErpSettings = { ...settings, language: clean };
    setSettings(nextSettings);
    setLangPackVersion((v) => v + 1);

    if (adminVerified) {
      saveSettings(nextSettings).catch(() => {});
    }
  };

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    studentsRef.current = students;
  }, [students]);

  useEffect(() => {
    guardianLinksRef.current = guardianLinks;
  }, [guardianLinks]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    return initAudioUnlock();
  }, []);

  const enableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotifPermission(res);
    if (res === 'granted') {
      notify(
        'success',
        langRef.current === 'bn'
          ? 'রিংটোন ও ব্যাকগ্রাউন্ড নোটিফিকেশন সক্রিয় হয়েছে ✓'
          : 'Ringtones & background notifications enabled ✓'
      );
    } else if (res === 'denied') {
      notify(
        'error',
        langRef.current === 'bn'
          ? 'ব্রাউজার সেটিংস থেকে নোটিফিকেশন পারমিশন চালু করুন।'
          : 'Please allow notifications in your browser settings.'
      );
    }
    return res;
  };

  // Apply theme & typography CSS variables
  useEffect(() => {
    const tc = settings.themeConfig || DEFAULT_SETTINGS.themeConfig;
    const root = document.documentElement;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const shouldDark = tc.mode === 'dark' || (tc.mode === 'system' && prefersDark);
    const primary = tc.primaryColor || '#0f766e';
    const secondary = tc.secondaryColor || '#0369a1';
    const bgBase = shouldDark ? '#0b1120' : tc.backgroundColor || '#f8fafc';
    const bgValue =
      tc.styleType === 'gradient'
        ? shouldDark
          ? `linear-gradient(${tc.gradientAngle || 135}deg, color-mix(in srgb, ${primary} 16%, #0b1120), color-mix(in srgb, ${secondary} 14%, #0b1120))`
          : `linear-gradient(${tc.gradientAngle || 135}deg, color-mix(in srgb, ${primary} 7%, ${bgBase}), color-mix(in srgb, ${secondary} 7%, ${bgBase}))`
        : bgBase;

    root.classList.toggle('dark', shouldDark);
    root.classList.toggle('reduced-motion', Boolean(tc.reducedMotion));
    root.style.setProperty('--erp-primary', primary);
    root.style.setProperty('--erp-secondary', secondary);
    root.style.setProperty('--erp-bg', bgValue);
    root.style.setProperty('--erp-font-scale', String(tc.fontSizeScale || 1));
    root.style.setProperty('--erp-font-family', resolveFontStack(tc.fontFamily));
    root.lang = lang;
    root.dir = langDir;
  }, [settings.themeConfig, lang, langDir]);

  // Network listeners, reconnect auto-sync & initial Firestore connection check
  useEffect(() => {
    const syncPendingOnReconnect = async () => {
      setIsOnline(true);
      const hadPending = pendingWriteCountRef.current > 0;
      setSyncStatus('syncing');

      // Re-verify admin token in background if returning from offline admin session
      const curUser = auth.currentUser;
      const savedMode = localStorage.getItem('atunm_portal_mode');
      if (curUser && savedMode === 'admin') {
        try {
          const idToken = await curUser.getIdToken(true);
          const res = await fetch('/api/auth/verify-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (res.status === 401 || res.status === 403) {
            localStorage.removeItem('atunm_offline_auth');
            setAdminVerified(false);
            await signOut(auth);
            return;
          }
          if (res.ok) {
            localStorage.setItem(
              'atunm_offline_auth',
              JSON.stringify({
                uid: curUser.uid,
                email: (curUser.email || '').toLowerCase(),
                role: 'admin',
                verifiedAt: new Date().toISOString(),
              })
            );
          }
        } catch {
          // Transient network blip — keep session active and let Firestore retry
        }
      }

      try {
        await waitForPendingWrites(db);
        setPendingWriteCount(0);
        localStorage.setItem('atunm_pending_sync_count', '0');
        setSyncStatus('synced');
        if (hadPending) {
          notify(
            'success',
            langRef.current === 'bn'
              ? 'ইন্টারনেট সংযুক্ত — অফলাইন তথ্য অটোমেটিক সিঙ্ক সম্পন্ন হয়েছে ✓'
              : 'Back online — offline changes auto-synced ✓'
          );
        }
      } catch {
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      }
    };

    const onOnline = () => {
      syncPendingOnReconnect();
    };
    const onOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (navigator.onLine) {
      testFirestoreConnection().then((res) => {
        if (!res.online) {
          setSyncStatus('offline');
        } else if (pendingWriteCountRef.current > 0) {
          syncPendingOnReconnect();
        }
      });
    } else {
      setSyncStatus('offline');
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Load public institution header
  useEffect(() => {
    getDoc(doc(db, 'institutionPublic', 'main'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<InstitutionInfo>;
          setInstitution({
            ...DEFAULT_INSTITUTION,
            ...data,
            logoDataUrl: data.logoDataUrl && data.logoDataUrl.trim() ? data.logoDataUrl : '/madrasa-logo.png',
          });
        }
      })
      .catch(() => {
        // Offline or initial empty state falls back cleanly to DEFAULT_INSTITUTION
      });
  }, []);

  // Firebase Auth listener + online/offline-resilient Admin & Guardian verification
  useEffect(() => {
    const readCachedOfflineAuth = (): { uid?: string; email?: string; role?: string } | null => {
      try {
        const raw = localStorage.getItem('atunm_offline_auth');
        return raw ? (JSON.parse(raw) as { uid?: string; email?: string; role?: string }) : null;
      } catch {
        return null;
      }
    };

    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthError(null);
      if (!currentUser) {
        setAdminVerified(false);
        setOfflineGuardianApproved(false);
        setAuthReady(true);
        return;
      }

      const emailLower = (currentUser.email || '').trim().toLowerCase();
      const savedMode = localStorage.getItem('atunm_portal_mode') as 'admin' | 'guardian' | null;
      const activeMode = portalMode || savedMode;
      const cachedOffline = readCachedOfflineAuth();

      if (activeMode === 'admin') {
        const canTrustOfflineAdmin =
          AUTHORIZED_ADMIN_EMAILS.includes(emailLower) &&
          (Boolean(currentUser.emailVerified) ||
            (cachedOffline?.uid === currentUser.uid &&
              cachedOffline?.role === 'admin' &&
              cachedOffline?.email === emailLower));

        // Offline boot immediately after first Gmail login
        if (!navigator.onLine) {
          if (canTrustOfflineAdmin) {
            localStorage.setItem(
              'atunm_offline_auth',
              JSON.stringify({
                uid: currentUser.uid,
                email: emailLower,
                role: 'admin',
                verifiedAt: new Date().toISOString(),
              })
            );
            setAdminVerified(true);
            setPortalMode('admin');
            setSyncStatus('offline');
          } else {
            setAdminVerified(false);
            setAuthError(
              langRef.current === 'bn'
                ? 'অফলাইন মোডে অনুমোদিত অ্যাডমিন যাচাই ব্যর্থ হয়েছে।'
                : 'Authorized admin verification unavailable offline.'
            );
          }
          setAuthChecking(false);
          setAuthReady(true);
          return;
        }

        setAuthChecking(true);
        try {
          const idToken = await currentUser.getIdToken();
          const res = await fetch('/api/auth/verify-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          const data = (await res.json()) as { authorized?: boolean; error?: string };
          if (res.ok && data.authorized) {
            setAdminVerified(true);
            setPortalMode('admin');
            localStorage.setItem(
              'atunm_offline_auth',
              JSON.stringify({
                uid: currentUser.uid,
                email: emailLower,
                role: 'admin',
                verifiedAt: new Date().toISOString(),
              })
            );
            // Register trusted device record
            const deviceId =
              localStorage.getItem('atunm_device_id') ||
              `dev_${Math.random().toString(36).slice(2, 10)}`;
            localStorage.setItem('atunm_device_id', deviceId);
            const now = new Date().toISOString();
            setDoc(
              doc(db, 'adminDevices', deviceId),
              {
                id: deviceId,
                deviceName: navigator.platform || 'Web Browser',
                platform: navigator.platform || 'Web',
                userAgent: navigator.userAgent.slice(0, 140),
                status: 'trusted',
                lastLoginAt: now,
                createdAt: now,
              },
              { merge: true }
            ).catch(() => {});
          } else if (res.status === 401 || res.status === 403) {
            localStorage.removeItem('atunm_offline_auth');
            setAdminVerified(false);
            setAuthError(
              data.error ||
                `Unauthorized account (${currentUser.email}). Only ${AUTHORIZED_ADMIN_EMAIL} is allowed.`
            );
            await signOut(auth);
          } else if (canTrustOfflineAdmin) {
            setAdminVerified(true);
            setPortalMode('admin');
            setSyncStatus('offline');
          } else {
            setAdminVerified(false);
            setAuthError(data.error || 'Server verification failed.');
          }
        } catch {
          if (canTrustOfflineAdmin) {
            setAdminVerified(true);
            setPortalMode('admin');
            setSyncStatus('offline');
          } else {
            setAdminVerified(false);
            setAuthError('Server verification failed.');
          }
        } finally {
          setAuthChecking(false);
          setAuthReady(true);
        }
      } else {
        setAdminVerified(false);
        if (activeMode === 'guardian') {
          setPortalMode('guardian');
          localStorage.setItem(
            'atunm_offline_auth',
            JSON.stringify({
              uid: currentUser.uid,
              email: emailLower,
              role: 'guardian',
              verifiedAt: new Date().toISOString(),
            })
          );
          try {
            const rawApproved = localStorage.getItem('atunm_offline_guardian_approved');
            const parsed = rawApproved ? (JSON.parse(rawApproved) as { uid?: string }) : null;
            setOfflineGuardianApproved(parsed?.uid === currentUser.uid);
          } catch {
            setOfflineGuardianApproved(false);
          }
        }
        setAuthReady(true);
      }
    });
    return unsub;
  }, [portalMode]);

  // Firestore real-time listeners gated on authReady & verified role
  useEffect(() => {
    if (!authReady || !user) return;

    // Reset alert baselines whenever auth session / portal changes
    seenNoticeIdsRef.current = null;
    seenGreqIdsRef.current = null;
    seenFeeStateRef.current = null;
    seenCallStateRef.current = null;

    if (adminVerified && portalMode === 'admin') {
      const unsubs: Array<() => void> = [];

      // Seed defaults once if missing
      getDoc(doc(db, 'institutionPublic', 'main')).then((snap) => {
        if (!snap.exists()) {
          setDoc(doc(db, 'institutionPublic', 'main'), DEFAULT_INSTITUTION).catch(() => {});
        }
      });
      getDoc(doc(db, 'settings', 'erpConfig')).then((snap) => {
        if (!snap.exists()) {
          setDoc(doc(db, 'settings', 'erpConfig'), DEFAULT_SETTINGS).catch(() => {});
        }
      });

      unsubs.push(
        onSnapshot(
          doc(db, 'institutionPublic', 'main'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as Partial<InstitutionInfo>;
              setInstitution({
                ...DEFAULT_INSTITUTION,
                ...data,
                logoDataUrl: data.logoDataUrl && data.logoDataUrl.trim() ? data.logoDataUrl : '/madrasa-logo.png',
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, 'institutionPublic/main')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'settings', 'erpConfig'),
          (snap) => {
            if (snap.exists()) {
              const d = snap.data() as Partial<ErpSettings>;
              const localOverrideLang = localStorage.getItem('atunm_selected_language');
              setSettings({
                ...DEFAULT_SETTINGS,
                ...d,
                language: localOverrideLang || d.language || DEFAULT_SETTINGS.language,
                sessions: generateLifetimeSessions(d.sessions || DEFAULT_SETTINGS.sessions),
                feeConfig: { ...DEFAULT_SETTINGS.feeConfig, ...(d.feeConfig || {}) },
                themeConfig: { ...DEFAULT_SETTINGS.themeConfig, ...(d.themeConfig || {}) },
                attendanceConfig: { ...DEFAULT_SETTINGS.attendanceConfig, ...(d.attendanceConfig || {}) },
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, 'settings/erpConfig')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'students'), orderBy('serialNo', 'asc'), limit(400)),
          (snap) => setStudents(snap.docs.map((d) => d.data() as StudentRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'students')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'feeTransactions'), orderBy('createdAt', 'desc'), limit(500)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as FeeTransaction);
            setFeeTransactions(list);

            const prevMap = seenFeeStateRef.current;
            if (prevMap === null) {
              const initial = new Map<string, string>();
              list.forEach((tx) => initial.set(tx.id, tx.status));
              seenFeeStateRef.current = initial;
            } else {
              list.forEach((tx) => {
                if (!prevMap.has(tx.id) && tx.status === 'pending' && !tx.isDeleted) {
                  playNoticeChime();
                  const curLang = langRef.current;
                  const title =
                    curLang === 'bn' ? 'নতুন অনলাইন ফি আবেদন' : 'New Online Fee Payment';
                  const body =
                    curLang === 'bn'
                      ? `${tx.studentNameBn} (${tx.studentId}) — ৳${tx.paidAmount} (${tx.paymentMethod})`
                      : `${tx.studentNameEn || tx.studentNameBn} (${tx.studentId}) — BDT ${tx.paidAmount}`;
                  notify('info', `${title}: ${body}`);
                  sendSystemNotification(title, body, `fee_${tx.id}`, true);
                }
                prevMap.set(tx.id, tx.status);
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'feeTransactions')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'financialEntries'), orderBy('date', 'desc'), limit(500)),
          (snap) => setFinancialEntries(snap.docs.map((d) => d.data() as FinancialEntry)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'financialEntries')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), orderBy('date', 'desc'), limit(600)),
          (snap) => setAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examinations'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => setExaminations(snap.docs.map((d) => d.data() as Examination)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'examinations')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examRoutines'), orderBy('updatedAt', 'desc'), limit(60)),
          (snap) => setExamRoutines(snap.docs.map((d) => d.data() as ExamRoutine)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'examRoutines')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examResults'), orderBy('updatedAt', 'desc'), limit(500)),
          (snap) => setExamResults(snap.docs.map((d) => d.data() as ExamResult)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'examResults')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => setNotices(snap.docs.map((d) => d.data() as NoticeRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notices')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'guardianRequests'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as GuardianRequest);
            setGuardianRequests(list);

            const prevSet = seenGreqIdsRef.current;
            if (prevSet === null) {
              seenGreqIdsRef.current = new Set(list.map((r) => r.id));
            } else {
              list.forEach((req) => {
                if (!prevSet.has(req.id) && req.status === 'pending') {
                  prevSet.add(req.id);
                  playNoticeChime();
                  const curLang = langRef.current;
                  const title =
                    curLang === 'bn'
                      ? 'নতুন অভিভাবক অনুমোদন আবেদন'
                      : 'New Guardian Portal Request';
                  const body =
                    curLang === 'bn'
                      ? `${req.guardianName} (${req.relation}) — শিক্ষার্থী আইডি: ${req.studentId}`
                      : `${req.guardianName} (${req.relation}) — Student ID: ${req.studentId}`;
                  notify('info', `${title}: ${body}`);
                  sendSystemNotification(title, body, `greq_${req.id}`, true);
                }
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'guardianRequests')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'guardianLinks'), limit(200)),
          (snap) => setGuardianLinks(snap.docs.map((d) => d.data() as GuardianLink)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'guardianLinks')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminDevices'), limit(50)),
          (snap) => setAdminDevices(snap.docs.map((d) => d.data() as AdminDevice)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'adminDevices')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(150)),
          (snap) => setAuditLogs(snap.docs.map((d) => d.data() as AuditLog)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'calls'), orderBy('createdAt', 'desc'), limit(25)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as CallRecord);
            setCalls(list);

            const curActive = activeCallRef.current;
            if (curActive) {
              const updated = list.find((c) => c.id === curActive.id);
              if (updated) {
                setActiveCall(updated);
              }
            }

            const prevCallMap = seenCallStateRef.current;
            const nowMs = Date.now();
            const recentIncoming = list.find(
              (c) =>
                c.calleeRole === 'admin' &&
                c.callerUid !== user.uid &&
                c.status === 'ringing' &&
                nowMs - new Date(c.createdAt).getTime() < 180_000
            );

            if (prevCallMap === null) {
              const initMap = new Map<string, string>();
              list.forEach((c) => initMap.set(c.id, c.status));
              seenCallStateRef.current = initMap;
              if (recentIncoming && !curActive) {
                setActiveCall(recentIncoming);
              }
            } else {
              list.forEach((c) => {
                const oldStatus = prevCallMap.get(c.id);
                if (
                  oldStatus !== 'ringing' &&
                  c.calleeRole === 'admin' &&
                  c.callerUid !== user.uid &&
                  c.status === 'ringing' &&
                  nowMs - new Date(c.createdAt).getTime() < 180_000
                ) {
                  setActiveCall(c);
                  const curLang = langRef.current;
                  const kindText =
                    c.callKind === 'webrtc_video'
                      ? curLang === 'bn'
                        ? 'লাইভ ভিডিও কল'
                        : 'Incoming Video Call'
                      : curLang === 'bn'
                      ? 'লাইভ অডিও কল'
                      : 'Incoming Audio Call';
                  sendSystemNotification(
                    `${kindText} — ${c.callerName}`,
                    `${curLang === 'bn' ? c.studentNameBn : c.studentNameEn || c.studentNameBn} (${c.studentId})`,
                    `call_${c.id}`,
                    true
                  );
                }
                prevCallMap.set(c.id, c.status);
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'textbooks'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => setTextbooks(snap.docs.map((d) => d.data() as TextbookSource)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'textbooks')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'questionBank'), orderBy('createdAt', 'desc'), limit(2500)),
          (snap) => setQuestionBank(snap.docs.map((d) => d.data() as QuestionBankItem)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'questionBank')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'questionPapers'), orderBy('createdAt', 'desc'), limit(150)),
          (snap) => setQuestionPapers(snap.docs.map((d) => d.data() as SavedQuestionPaper)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'questionPapers')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'omrSheets'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => setOmrSheets(snap.docs.map((d) => d.data() as OmrSheetConfig)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'omrSheets')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'onlineExamAttempts'), orderBy('submittedAt', 'desc'), limit(200)),
          (snap) => setOnlineExamAttempts(snap.docs.map((d) => d.data() as OnlineExamAttempt)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'onlineExamAttempts')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'sheetEvaluations'), orderBy('evaluatedAt', 'desc'), limit(200)),
          (snap) => setSheetEvaluations(snap.docs.map((d) => d.data() as SheetEvaluationRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'sheetEvaluations')
        )
      );

      return () => unsubs.forEach((u) => u());
    }

    if (portalMode === 'guardian') {
      const uid = user.uid;
      const unsubs: Array<() => void> = [];

      unsubs.push(
        onSnapshot(
          doc(db, 'settings', 'erpConfig'),
          (snap) => {
            if (snap.exists()) {
              const d = snap.data() as Partial<ErpSettings>;
              const localOverrideLang = localStorage.getItem('atunm_selected_language');
              setSettings({
                ...DEFAULT_SETTINGS,
                ...d,
                language: localOverrideLang || d.language || DEFAULT_SETTINGS.language,
                sessions: generateLifetimeSessions(d.sessions || DEFAULT_SETTINGS.sessions),
                feeConfig: { ...DEFAULT_SETTINGS.feeConfig, ...(d.feeConfig || {}) },
                themeConfig: { ...DEFAULT_SETTINGS.themeConfig, ...(d.themeConfig || {}) },
                attendanceConfig: { ...DEFAULT_SETTINGS.attendanceConfig, ...(d.attendanceConfig || {}) },
              });
            }
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'guardianRequests'), where('requesterUid', '==', uid), limit(20)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as GuardianRequest);
            setGuardianRequests(list);
            if (list.some((r) => r.status === 'approved')) {
              setOfflineGuardianApproved(true);
              localStorage.setItem(
                'atunm_offline_guardian_approved',
                JSON.stringify({ uid, email: user.email || '', verifiedAt: new Date().toISOString() })
              );
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'guardianRequests')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'guardianLinks'), where('guardianUid', '==', uid), limit(20)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as GuardianLink);
            setGuardianLinks(list);
            if (list.some((l) => l.status === 'active')) {
              setOfflineGuardianApproved(true);
              localStorage.setItem(
                'atunm_offline_guardian_approved',
                JSON.stringify({ uid, email: user.email || '', verifiedAt: new Date().toISOString() })
              );
            } else if (!snap.metadata.fromCache && list.length === 0) {
              // Confirmed from server that guardian is not linked
              setOfflineGuardianApproved(false);
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'guardianLinks')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'students'), where('authorizedGuardianUids', 'array-contains', uid), limit(20)),
          (snap) => setStudents(snap.docs.map((d) => d.data() as StudentRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'students')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'feeTransactions'), where('authorizedGuardianUids', 'array-contains', uid), limit(100)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as FeeTransaction);
            setFeeTransactions(list);

            const prevMap = seenFeeStateRef.current;
            if (prevMap === null) {
              const initMap = new Map<string, string>();
              list.forEach((tx) => initMap.set(tx.id, tx.status));
              seenFeeStateRef.current = initMap;
            } else {
              list.forEach((tx) => {
                const prevStatus = prevMap.get(tx.id);
                if (!tx.isDeleted && tx.status === 'completed' && prevStatus !== 'completed') {
                  playNoticeChime();
                  const curLang = langRef.current;
                  const title = curLang === 'bn' ? 'ফি পরিশোধ নিশ্চিত হয়েছে' : 'Fee Receipt Confirmed';
                  const body =
                    curLang === 'bn'
                      ? `${tx.studentNameBn} — ৳${tx.paidAmount} (${tx.feeTypeLabelBn})`
                      : `${tx.studentNameEn || tx.studentNameBn} — BDT ${tx.paidAmount} (${tx.feeTypeLabelEn})`;
                  notify('success', `${title}: ${body}`);
                  sendSystemNotification(title, body, `g_fee_${tx.id}`, true);
                }
                prevMap.set(tx.id, tx.status);
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'feeTransactions')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'attendance'), where('authorizedGuardianUids', 'array-contains', uid), limit(200)),
          (snap) => setAttendance(snap.docs.map((d) => d.data() as AttendanceRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examResults'), where('authorizedGuardianUids', 'array-contains', uid), limit(100)),
          (snap) => setExamResults(snap.docs.map((d) => d.data() as ExamResult)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'examResults')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'notices'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as NoticeRecord);
            setNotices(list);

            const prevSet = seenNoticeIdsRef.current;
            if (prevSet === null) {
              seenNoticeIdsRef.current = new Set(list.map((n) => n.id));
            } else {
              const curStudents = studentsRef.current;
              list.forEach((n) => {
                if (!prevSet.has(n.id) && !n.isDeleted) {
                  prevSet.add(n.id);
                  const targetsMe =
                    n.targetClassId === 'all' ||
                    curStudents.some(
                      (s) =>
                        s.classId === n.targetClassId ||
                        (n.targetStudentDocId && n.targetStudentDocId === s.id)
                    );
                  if (targetsMe || curStudents.length === 0) {
                    playNoticeChime();
                    const curLang = langRef.current;
                    const title = curLang === 'bn' ? n.title : transliterateBnToEn(n.title);
                    const body = curLang === 'bn' ? n.body : transliterateBnToEn(n.body);
                    notify('info', `${title}`);
                    sendSystemNotification(title, body, `notice_${n.id}`, true);
                  }
                }
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'notices')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examinations'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => setExaminations(snap.docs.map((d) => d.data() as Examination)),
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'examRoutines'), orderBy('updatedAt', 'desc'), limit(30)),
          (snap) => setExamRoutines(snap.docs.map((d) => d.data() as ExamRoutine)),
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'calls'), where('authorizedGuardianUids', 'array-contains', uid), limit(25)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as CallRecord)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setCalls(list);

            const curActive = activeCallRef.current;
            if (curActive) {
              const updated = list.find((c) => c.id === curActive.id);
              if (updated) {
                setActiveCall(updated);
              }
            }

            const prevCallMap = seenCallStateRef.current;
            const nowMs = Date.now();
            const recentIncoming = list.find(
              (c) =>
                c.calleeRole === 'guardian' &&
                c.callerUid !== uid &&
                c.status === 'ringing' &&
                nowMs - new Date(c.createdAt).getTime() < 240_000
            );

            if (prevCallMap === null) {
              const initMap = new Map<string, string>();
              list.forEach((c) => initMap.set(c.id, c.status));
              seenCallStateRef.current = initMap;
              if (recentIncoming && !curActive) {
                setActiveCall(recentIncoming);
              }
            } else {
              list.forEach((c) => {
                const oldStatus = prevCallMap.get(c.id);
                if (
                  oldStatus !== 'ringing' &&
                  c.calleeRole === 'guardian' &&
                  c.callerUid !== uid &&
                  c.status === 'ringing' &&
                  nowMs - new Date(c.createdAt).getTime() < 240_000
                ) {
                  setActiveCall(c);
                  const curLang = langRef.current;
                  const kindText =
                    c.callKind === 'auto_voice'
                      ? curLang === 'bn'
                        ? 'আসসালামু আলাইকুম • মাদরাসা ভয়েস কল'
                        : 'Madrasa Automated Voice Call'
                      : c.callKind === 'webrtc_video'
                      ? curLang === 'bn'
                        ? 'লাইভ ভিডিও কল (অ্যাডমিন)'
                        : 'Incoming Video Call (Admin)'
                      : curLang === 'bn'
                      ? 'লাইভ অডিও কল (অ্যাডমিন)'
                      : 'Incoming Audio Call (Admin)';
                  sendSystemNotification(
                    kindText,
                    `${curLang === 'bn' ? c.studentNameBn : c.studentNameEn || c.studentNameBn} (${c.studentId})`,
                    `call_${c.id}`,
                    true
                  );
                }
                prevCallMap.set(c.id, c.status);
              });
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'questionPapers'), where('publishedOnline', '==', true), limit(50)),
          (snap) => setQuestionPapers(snap.docs.map((d) => d.data() as SavedQuestionPaper)),
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'onlineExamAttempts'), where('submittedByUid', '==', uid), limit(50)),
          (snap) => setOnlineExamAttempts(snap.docs.map((d) => d.data() as OnlineExamAttempt)),
          () => {}
        )
      );

      return () => unsubs.forEach((u) => u());
    }
  }, [authReady, user, adminVerified, portalMode]);

  const writeAudit = async (action: string, entityType: string, entityId: string, summary: string) => {
    if (!adminVerified) return;
    const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: AuditLog = {
      id,
      actorEmail: user?.email || AUTHORIZED_ADMIN_EMAIL,
      action,
      entityType,
      entityId,
      summary,
      timestamp: new Date().toISOString(),
    };
    await setDoc(doc(db, 'auditLogs', id), payload).catch(() => {});
  };

  const signInAdminWithGoogle = async () => {
    setAuthError(null);
    localStorage.setItem('atunm_portal_mode', 'admin');
    setPortalMode('admin');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled';
      setAuthError(msg);
      notify('error', msg);
    }
  };

  const signInGuardianWithGoogle = async () => {
    setAuthError(null);
    localStorage.setItem('atunm_portal_mode', 'guardian');
    setPortalMode('guardian');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled';
      setAuthError(msg);
      notify('error', msg);
    }
  };

  const logoutUser = async () => {
    stopCallTones();
    await signOut(auth);
    localStorage.removeItem('atunm_portal_mode');
    localStorage.removeItem('atunm_offline_auth');
    localStorage.removeItem('atunm_offline_guardian_approved');
    localStorage.removeItem('atunm_pending_sync_count');
    setPendingWriteCount(0);
    setOfflineGuardianApproved(false);
    setPortalMode(null);
    setAdminVerified(false);
    setActiveCall(null);
    setPendingOutgoingCallDraft(null);
    setCalls([]);
    setStudents([]);
    setFeeTransactions([]);
    setFinancialEntries([]);
    setAttendance([]);
    setExamResults([]);
    setGuardianRequests([]);
    setGuardianLinks([]);
    setTextbooks([]);
    setQuestionBank([]);
    setQuestionPapers([]);
    setOmrSheets([]);
    setOnlineExamAttempts([]);
    setSheetEvaluations([]);
  };

  const saveInstitution = async (info: InstitutionInfo) => {
    setInstitution(info);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'institutionPublic', 'main'), info),
      OperationType.WRITE,
      'institutionPublic/main',
      () => {
        writeAudit('UPDATE_INSTITUTION', 'institutionPublic', 'main', `Updated institution info: ${info.nameBn}`);
      }
    );
    notify('success', t('save') + ' ✓');
  };

  const saveSettings = async (next: ErpSettings) => {
    if (next.language) {
      localStorage.setItem('atunm_selected_language', next.language);
    }
    setSettings(next);
    if (!adminVerified) return;
    await runFirestoreMutation(
      () => setDoc(doc(db, 'settings', 'erpConfig'), next),
      OperationType.WRITE,
      'settings/erpConfig',
      () => {
        writeAudit('UPDATE_SETTINGS', 'settings', 'erpConfig', 'Updated ERP configuration');
      }
    );
  };

  const admitStudent = async (student: StudentRecord, docBundle: StudentDocumentBundle) => {
    setSyncStatus('syncing');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'students', student.id), student);
      batch.set(doc(db, 'studentDocs', student.id), docBundle);

      // Automatic Admission Fee Transaction & Income Ledger Entry if paid > 0
      if (student.admissionFeePaid > 0) {
        const txId = `tx_adm_${Date.now()}`;
        const receiptNo = `RCP-${new Date().getFullYear()}-${String(feeTransactions.length + 1).padStart(4, '0')}`;
        const payable = Math.max(0, student.admissionFeeAmount - student.admissionFeeDiscount);
        const tx: FeeTransaction = {
          id: txId,
          receiptNo,
          studentDocId: student.id,
          studentId: student.studentId,
          studentNameBn: student.nameBn,
          studentNameEn: student.nameEn,
          fatherNameBn: student.fatherNameBn,
          classId: student.classId,
          classNameBn: student.classNameBn,
          classNameEn: student.classNameEn,
          photoDataUrl: student.photoDataUrl,
          feeType: 'admission_fee',
          feeTypeLabelBn: 'ভর্তি ফি',
          feeTypeLabelEn: 'Admission Fee',
          paymentMonth: new Date().toLocaleString('en-US', { month: 'long' }),
          paymentYear: String(new Date().getFullYear()),
          amount: student.admissionFeeAmount,
          discount: student.admissionFeeDiscount,
          previousDue: 0,
          totalPayable: payable,
          paidAmount: student.admissionFeePaid,
          remainingDue: Math.max(0, payable - student.admissionFeePaid),
          paymentDate: student.admissionDate,
          paymentMethod: 'Cash',
          status: 'completed',
          authorizedGuardianUids: student.authorizedGuardianUids,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        batch.set(doc(db, 'feeTransactions', txId), tx);

        const finId = `fin_adm_${Date.now()}`;
        const fin: FinancialEntry = {
          id: finId,
          type: 'income',
          category: 'admission_fee',
          title: `${student.nameBn} (${student.studentId}) - ভর্তি ফি`,
          description: `Admission Fee Receipt ${receiptNo}`,
          amount: student.admissionFeePaid,
          date: student.admissionDate,
          voucherNo: receiptNo,
          linkedTxId: txId,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        batch.set(doc(db, 'financialEntries', finId), fin);
      }

      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.WRITE,
        `students/${student.id}`,
        () => {
          writeAudit('ADMIT_STUDENT', 'students', student.id, `Admitted ${student.nameBn} (${student.studentId})`);
        }
      );
    } catch (err) {
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      handleFirestoreError(err, OperationType.WRITE, `students/${student.id}`);
    }
  };

  const updateStudent = async (
    studentId: string,
    patch: Partial<StudentRecord>,
    summary: string,
    docBundle?: Partial<StudentDocumentBundle>
  ) => {
    const existing = students.find((s) => s.id === studentId);
    const nextHistory = [
      ...(existing?.history || []),
      { timestamp: new Date().toISOString(), changedBy: user?.email || AUTHORIZED_ADMIN_EMAIL, summary },
    ].slice(-25);

    await runFirestoreMutation(
      async () => {
        await updateDoc(doc(db, 'students', studentId), {
          ...patch,
          history: nextHistory,
          updatedAt: new Date().toISOString(),
        });
        if (docBundle) {
          await setDoc(doc(db, 'studentDocs', studentId), { studentDocId: studentId, ...docBundle }, { merge: true });
        }
      },
      OperationType.UPDATE,
      `students/${studentId}`,
      () => {
        writeAudit('UPDATE_STUDENT', 'students', studentId, summary);
      }
    );
  };

  const getStudentDocs = async (studentDocId: string): Promise<StudentDocumentBundle | null> => {
    try {
      const snap = await getDoc(doc(db, 'studentDocs', studentDocId));
      return snap.exists() ? (snap.data() as StudentDocumentBundle) : null;
    } catch {
      return null;
    }
  };

  const collectFee = async (tx: FeeTransaction) => {
    setSyncStatus('syncing');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'feeTransactions', tx.id), tx);
      const finId = `fin_${tx.id}`;
      const fin: FinancialEntry = {
        id: finId,
        type: 'income',
        category: tx.feeType.includes('exam') ? 'exam_fee' : tx.feeType === 'admission_fee' ? 'admission_fee' : 'monthly_fee',
        title: `${tx.studentNameBn} (${tx.studentId}) - ${tx.feeTypeLabelBn}`,
        description: `Receipt ${tx.receiptNo} (${tx.paymentMethod})`,
        amount: tx.paidAmount,
        date: tx.paymentDate,
        voucherNo: tx.receiptNo,
        linkedTxId: tx.id,
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      batch.set(doc(db, 'financialEntries', finId), fin);
      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.WRITE,
        `feeTransactions/${tx.id}`,
        () => {
          writeAudit('COLLECT_FEE', 'feeTransactions', tx.id, `Collected ${tx.paidAmount} BDT from ${tx.studentId} (${tx.receiptNo})`);
        }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `feeTransactions/${tx.id}`);
    }
  };

  const updateFeeTransaction = async (txId: string, newPaidAmount: number, note: string) => {
    const tx = feeTransactions.find((f) => f.id === txId);
    if (!tx) return;
    const remainingDue = Math.max(0, tx.totalPayable - newPaidAmount);
    const editHistory = [
      ...(tx.editHistory || []),
      { timestamp: new Date().toISOString(), previousPaid: tx.paidAmount, newPaid: newPaidAmount, note },
    ];
    const batch = writeBatch(db);
    batch.update(doc(db, 'feeTransactions', txId), {
      paidAmount: newPaidAmount,
      remainingDue,
      editHistory,
      updatedAt: new Date().toISOString(),
    });
    const linkedFin = financialEntries.find((f) => f.linkedTxId === txId);
    if (linkedFin) {
      batch.update(doc(db, 'financialEntries', linkedFin.id), {
        amount: newPaidAmount,
        updatedAt: new Date().toISOString(),
      });
    }
    await runFirestoreMutation(
      () => batch.commit(),
      OperationType.UPDATE,
      `feeTransactions/${txId}`,
      () => {
        writeAudit('EDIT_FEE_TX', 'feeTransactions', txId, `Updated paid amount ${tx.paidAmount} -> ${newPaidAmount} (${note})`);
      }
    );
  };

  const addFinancialEntry = async (entry: FinancialEntry) => {
    await runFirestoreMutation(
      () => setDoc(doc(db, 'financialEntries', entry.id), entry),
      OperationType.WRITE,
      `financialEntries/${entry.id}`,
      () => {
        writeAudit('ADD_FINANCE_ENTRY', 'financialEntries', entry.id, `${entry.type}: ${entry.title} (${entry.amount})`);
      }
    );
  };

  const markAttendanceBulk = async (records: AttendanceRecord[]) => {
    const batch = writeBatch(db);
    for (const rec of records) {
      batch.set(doc(db, 'attendance', rec.id), rec, { merge: true });
    }
    await runFirestoreMutation(
      () => batch.commit(),
      OperationType.WRITE,
      'attendance',
      () => {
        writeAudit('MARK_ATTENDANCE', 'attendance', records[0]?.date || 'bulk', `Marked ${records.length} attendance records`);
      }
    );
  };

  const saveExamination = async (exam: Examination) => {
    await runFirestoreMutation(
      () => setDoc(doc(db, 'examinations', exam.id), exam, { merge: true }),
      OperationType.WRITE,
      `examinations/${exam.id}`,
      () => {
        writeAudit('SAVE_EXAM', 'examinations', exam.id, `Saved examination: ${exam.nameBn}`);
      }
    );
  };

  const saveExamRoutine = async (routine: ExamRoutine) => {
    const cleanRoutine = stripUndefinedDeep(routine);
    setExamRoutines((prev) => [cleanRoutine, ...prev.filter((r) => r.id !== cleanRoutine.id)]);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'examRoutines', cleanRoutine.id), cleanRoutine, { merge: true }),
      OperationType.WRITE,
      `examRoutines/${cleanRoutine.id}`,
      () => {
        writeAudit('SAVE_EXAM_ROUTINE', 'examRoutines', cleanRoutine.id, `Saved exam routine: ${cleanRoutine.examNameBn} (${cleanRoutine.session})`);
      }
    );
  };

  const deleteExamRoutine = async (routineId: string) => {
    setExamRoutines((prev) => prev.filter((r) => r.id !== routineId));
    await runFirestoreMutation(
      () => deleteDoc(doc(db, 'examRoutines', routineId)),
      OperationType.DELETE,
      `examRoutines/${routineId}`,
      () => {
        writeAudit('DELETE_EXAM_ROUTINE', 'examRoutines', routineId, `Deleted exam routine ${routineId}`);
      }
    );
  };

  const saveExamResult = async (result: ExamResult) => {
    await runFirestoreMutation(
      () => setDoc(doc(db, 'examResults', result.id), result, { merge: true }),
      OperationType.WRITE,
      `examResults/${result.id}`,
      () => {
        writeAudit('SAVE_RESULT', 'examResults', result.id, `Saved marks for ${result.studentId} (${result.examNameBn})`);
      }
    );
  };

  const sendNotice = async (notice: NoticeRecord) => {
    await runFirestoreMutation(
      () => setDoc(doc(db, 'notices', notice.id), notice),
      OperationType.WRITE,
      `notices/${notice.id}`,
      () => {
        writeAudit('SEND_NOTICE', 'notices', notice.id, `Notice: ${notice.title}`);
      }
    );
  };

  const submitGuardianRequest = async (
    req: Omit<GuardianRequest, 'id' | 'requesterUid' | 'requesterEmail' | 'status' | 'createdAt'>
  ) => {
    if (!user) return;
    const normalizedSid = normalizeStudentId(req.studentId) || req.studentId.trim();
    const id = `greq_${user.uid}_${normalizedSid.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now().toString().slice(-4)}`;
    const payload: GuardianRequest = {
      ...req,
      studentId: normalizedSid,
      id,
      requesterUid: user.uid,
      requesterEmail: user.email || '',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await runFirestoreMutation(
      () => setDoc(doc(db, 'guardianRequests', id), payload),
      OperationType.CREATE,
      `guardianRequests/${id}`
    );
  };

  const reviewGuardianRequest = async (
    req: GuardianRequest,
    approve: boolean,
    overrideStudentDocId?: string
  ) => {
    setSyncStatus('syncing');
    try {
      const matchedStudent = overrideStudentDocId
        ? students.find((s) => !s.isDeleted && s.id === overrideStudentDocId)
        : matchStudentById(students, req.studentId);
      if (approve && !matchedStudent) {
        notify('error', `Student ID "${req.studentId}" not found.`);
        return;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'guardianRequests', req.id), {
        status: approve ? 'approved' : 'rejected',
        studentDocId: matchedStudent?.id || '',
        studentNameBn: matchedStudent?.nameBn || '',
        studentPhoto: matchedStudent?.photoDataUrl || '',
        reviewedAt: new Date().toISOString(),
      });

      if (approve && matchedStudent) {
        const linkId = `${req.requesterUid}_${matchedStudent.id}`;
        const linkDoc: GuardianLink = {
          id: linkId,
          guardianUid: req.requesterUid,
          guardianEmail: req.requesterEmail,
          guardianName: req.guardianName,
          relation: req.relation,
          phone: req.phone,
          studentDocId: matchedStudent.id,
          studentId: matchedStudent.studentId,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        batch.set(doc(db, 'guardianLinks', linkId), linkDoc);

        const nextUids = Array.from(new Set([...(matchedStudent.authorizedGuardianUids || []), req.requesterUid])).slice(0, 5);
        batch.update(doc(db, 'students', matchedStudent.id), { authorizedGuardianUids: nextUids });

        // Propagate guardian UID to existing student transactions, attendance, and exam results
        feeTransactions
          .filter((f) => f.studentDocId === matchedStudent.id)
          .forEach((f) => batch.update(doc(db, 'feeTransactions', f.id), { authorizedGuardianUids: nextUids }));
        attendance
          .filter((a) => a.studentDocId === matchedStudent.id)
          .forEach((a) => batch.update(doc(db, 'attendance', a.id), { authorizedGuardianUids: nextUids }));
        examResults
          .filter((r) => r.studentDocId === matchedStudent.id)
          .forEach((r) => batch.update(doc(db, 'examResults', r.id), { authorizedGuardianUids: nextUids }));
      }

      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.UPDATE,
        `guardianRequests/${req.id}`,
        () => {
          writeAudit(
            approve ? 'APPROVE_GUARDIAN' : 'REJECT_GUARDIAN',
            'guardianRequests',
            req.id,
            `${approve ? 'Approved' : 'Rejected'} guardian ${req.guardianName} for ${req.studentId}`
          );
        }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `guardianRequests/${req.id}`);
    }
  };

  const submitGuardianOnlinePayment = async (
    txInput: Omit<FeeTransaction, 'id' | 'receiptNo' | 'status' | 'submittedByUid' | 'createdAt' | 'updatedAt' | 'isDeleted'>
  ): Promise<FeeTransaction> => {
    if (!user) throw new Error('Not authenticated');
    const id = `tx_g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const tx: FeeTransaction = {
      ...txInput,
      id,
      receiptNo: `ONL-${Date.now().toString().slice(-6)}`,
      status: 'pending',
      submittedByUid: user.uid,
      authorizedGuardianUids: Array.from(new Set([...(txInput.authorizedGuardianUids || []), user.uid])),
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };
    await runFirestoreMutation(
      () => setDoc(doc(db, 'feeTransactions', id), tx),
      OperationType.CREATE,
      `feeTransactions/${id}`
    );
    return tx;
  };

  const reviewPendingPayment = async (tx: FeeTransaction, approve: boolean) => {
    setSyncStatus('syncing');
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'feeTransactions', tx.id), {
        status: approve ? 'completed' : 'rejected',
        updatedAt: new Date().toISOString(),
      });
      if (approve) {
        const finId = `fin_${tx.id}`;
        const fin: FinancialEntry = {
          id: finId,
          type: 'income',
          category: 'monthly_fee',
          title: `${tx.studentNameBn} (${tx.studentId}) - ${tx.feeTypeLabelBn}`,
          description: `Approved Online Payment (${tx.paymentMethod} Ref: ${tx.transactionRef || '-'})`,
          amount: tx.paidAmount,
          date: tx.paymentDate,
          voucherNo: tx.receiptNo,
          linkedTxId: tx.id,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        batch.set(doc(db, 'financialEntries', finId), fin);
      }
      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.UPDATE,
        `feeTransactions/${tx.id}`,
        () => {
          writeAudit(
            approve ? 'APPROVE_ONLINE_FEE' : 'REJECT_ONLINE_FEE',
            'feeTransactions',
            tx.id,
            `${approve ? 'Approved' : 'Rejected'} online payment ${tx.receiptNo} (${tx.paidAmount})`
          );
        }
      );
      if (approve) {
        const matchedStudent = students.find((s) => s.id === tx.studentDocId);
        if (matchedStudent) {
          const scripts = buildFeeVoiceScript({
            institutionNameBn: institution.nameBn,
            institutionNameEn: institution.nameEn || institution.nameBn,
            studentNameBn: matchedStudent.nameBn,
            studentNameEn: matchedStudent.nameEn || matchedStudent.nameBn,
            studentId: matchedStudent.studentId,
            classNameBn: matchedStudent.classNameBn,
            classNameEn: matchedStudent.classNameEn || matchedStudent.classNameBn,
            feeTypeLabelBn: tx.feeTypeLabelBn,
            feeTypeLabelEn: tx.feeTypeLabelEn,
            paymentMonth: tx.paymentMonth,
            paidAmount: tx.paidAmount,
            remainingDue: tx.remainingDue,
            receiptNo: tx.receiptNo,
          });
          triggerAutoVoiceCall({
            student: matchedStudent,
            eventType: 'fee',
            voiceScriptBn: scripts.bn,
            voiceScriptEn: scripts.en,
          }).catch(() => {});
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `feeTransactions/${tx.id}`);
    }
  };

  const softDeleteRecord = async (
    collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices',
    id: string,
    title: string
  ) => {
    const batch = writeBatch(db);
    batch.update(doc(db, collectionName, id), {
      isDeleted: true,
      deletedAt: new Date().toISOString(),
    });
    if (collectionName === 'feeTransactions') {
      const linkedFin = financialEntries.find((f) => f.linkedTxId === id);
      if (linkedFin) {
        batch.update(doc(db, 'financialEntries', linkedFin.id), {
          isDeleted: true,
          deletedAt: new Date().toISOString(),
        });
      }
    }
    await runFirestoreMutation(
      () => batch.commit(),
      OperationType.UPDATE,
      `${collectionName}/${id}`,
      () => {
        writeAudit('SOFT_DELETE', collectionName, id, `Moved to Recycle Bin: ${title}`);
      }
    );
  };

  const restoreRecord = async (
    collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices',
    id: string,
    title: string
  ) => {
    const batch = writeBatch(db);
    batch.update(doc(db, collectionName, id), { isDeleted: false });
    if (collectionName === 'feeTransactions') {
      const linkedFin = financialEntries.find((f) => f.linkedTxId === id);
      if (linkedFin) {
        batch.update(doc(db, 'financialEntries', linkedFin.id), { isDeleted: false });
      }
    }
    await runFirestoreMutation(
      () => batch.commit(),
      OperationType.UPDATE,
      `${collectionName}/${id}`,
      () => {
        writeAudit('RESTORE', collectionName, id, `Restored from Recycle Bin: ${title}`);
      }
    );
  };

  const permanentlyDeleteRecord = async (
    collectionName: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices',
    id: string,
    title: string
  ) => {
    await runFirestoreMutation(
      async () => {
        await deleteDoc(doc(db, collectionName, id));
        if (collectionName === 'students') {
          await deleteDoc(doc(db, 'studentDocs', id)).catch(() => {});
        }
      },
      OperationType.DELETE,
      `${collectionName}/${id}`,
      () => {
        writeAudit('PERMANENT_DELETE', collectionName, id, `Permanently deleted: ${title}`);
      }
    );
  };

  const promoteStudentsBulk = async (studentDocIds: string[], nextClassId: string, nextSession: string) => {
    const targetClass = settings.classes.find((c) => c.id === nextClassId);
    if (!targetClass) return;
    const batch = writeBatch(db);
    for (const id of studentDocIds) {
      const st = students.find((s) => s.id === id);
      if (!st) continue;
      batch.update(doc(db, 'students', id), {
        previousClass: st.classNameBn,
        previousSession: st.session,
        classId: targetClass.id,
        classNameBn: targetClass.nameBn,
        classNameEn: targetClass.nameEn,
        session: nextSession,
        updatedAt: new Date().toISOString(),
      });
    }
    await runFirestoreMutation(
      () => batch.commit(),
      OperationType.UPDATE,
      'students',
      () => {
        writeAudit('PROMOTE_STUDENTS', 'students', nextClassId, `Promoted ${studentDocIds.length} students to ${targetClass.nameBn} (${nextSession})`);
      }
    );
  };

  const revokeAdminDevice = async (deviceId: string) => {
    await runFirestoreMutation(
      () => updateDoc(doc(db, 'adminDevices', deviceId), { status: 'revoked' }),
      OperationType.UPDATE,
      `adminDevices/${deviceId}`,
      () => {
        writeAudit('REVOKE_DEVICE', 'adminDevices', deviceId, `Revoked device session ${deviceId}`);
      }
    );
  };

  const resolveGuardianUidsForStudent = (student: StudentRecord): string[] => {
    const fromLinks = guardianLinksRef.current
      .filter((l) => l.status === 'active' && l.studentDocId === student.id)
      .map((l) => l.guardianUid);
    return Array.from(
      new Set([...(student.authorizedGuardianUids || []), ...fromLinks].filter(Boolean))
    ).slice(0, 10);
  };

  const initiateCallWithStudent = (
    callKind: 'webrtc_audio' | 'webrtc_video',
    student: StudentRecord
  ) => {
    if (!user) return;
    if (adminVerified) {
      const targetUids = resolveGuardianUidsForStudent(student);
      if (targetUids.length === 0) {
        notify(
          'error',
          tr(
            'এই শিক্ষার্থীর কোনো অনুমোদিত অভিভাবক পোর্টাল সংযুক্ত নেই। অনুমোদন হওয়ার পর কল করুন।',
            'No approved Guardian Portal is linked to this student yet.'
          )
        );
        return;
      }
    }
    setPendingOutgoingCallDraft({ callKind, student });
  };

  const clearOutgoingCallDraft = () => {
    setPendingOutgoingCallDraft(null);
  };

  const createCallDoc = async (call: CallRecord) => {
    try {
      await setDoc(doc(db, 'calls', call.id), call);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `calls/${call.id}`);
    }
  };

  const updateCallDoc = async (callId: string, patch: Record<string, unknown>) => {
    try {
      await updateDoc(doc(db, 'calls', callId), {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `calls/${callId}`);
    }
  };

  const appendCallIce = async (
    callId: string,
    side: 'callerIce' | 'calleeIce',
    candidateJson: string
  ) => {
    try {
      await updateDoc(doc(db, 'calls', callId), {
        [side]: arrayUnion(candidateJson),
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Non-fatal ICE trickle error
    }
  };

  const triggerAutoVoiceCall = async (params: {
    student: StudentRecord;
    eventType: AutoVoiceEventType;
    voiceScriptBn: string;
    voiceScriptEn: string;
  }): Promise<{ sent: boolean }> => {
    if (!user || !adminVerified) return { sent: false };
    const guardianUids = resolveGuardianUidsForStudent(params.student);
    if (guardianUids.length === 0) {
      return { sent: false };
    }
    const now = new Date().toISOString();
    const id = `vcall_${params.eventType || 'msg'}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const payload: CallRecord = {
      id,
      callKind: 'auto_voice',
      callerRole: 'admin',
      callerUid: user.uid,
      callerName: institution.nameBn || 'Madrasa Admin',
      calleeRole: 'guardian',
      studentDocId: params.student.id,
      studentId: params.student.studentId,
      studentNameBn: params.student.nameBn,
      studentNameEn: params.student.nameEn || transliterateBnToEn(params.student.nameBn),
      authorizedGuardianUids: guardianUids,
      status: 'ringing',
      voiceEventType: params.eventType,
      voiceScriptBn: params.voiceScriptBn.slice(0, 2900),
      voiceScriptEn: params.voiceScriptEn.slice(0, 2900),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'calls', id), payload);
      return { sent: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `calls/${id}`);
    }
  };

  const exportBackupData = () => ({
    institution,
    settings,
    students,
    feeTransactions,
    financialEntries,
    attendance,
    examinations,
    examResults,
    notices,
    guardianLinks,
  });

  const restoreBackupData = async (data: Record<string, unknown>, mode: 'replace' | 'merge') => {
    setSyncStatus('syncing');
    try {
      const batch = writeBatch(db);
      if (data.institution) {
        batch.set(doc(db, 'institutionPublic', 'main'), data.institution, { merge: mode === 'merge' });
      }
      if (data.settings) {
        batch.set(doc(db, 'settings', 'erpConfig'), data.settings, { merge: mode === 'merge' });
      }
      const collectionsMap: Array<[string, string]> = [
        ['students', 'students'],
        ['feeTransactions', 'feeTransactions'],
        ['financialEntries', 'financialEntries'],
        ['attendance', 'attendance'],
        ['examinations', 'examinations'],
        ['examResults', 'examResults'],
        ['notices', 'notices'],
      ];
      for (const [key, colName] of collectionsMap) {
        const items = data[key];
        if (Array.isArray(items)) {
          if (mode === 'replace') {
            const existingSnap = await getDocs(collection(db, colName));
            existingSnap.docs.forEach((d) => batch.delete(d.ref));
          }
          for (const item of items.slice(0, 200)) {
            if (item && typeof item === 'object' && 'id' in item) {
              const id = String((item as { id: string }).id);
              batch.set(doc(db, colName, id), item, { merge: mode === 'merge' });
            }
          }
        }
      }
      await batch.commit();
      await writeAudit('RESTORE_BACKUP', 'system', 'backup', `Restored backup (${mode} mode)`);
      setSyncStatus('synced');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'backupRestore');
    }
  };

  const stripUndefinedDeep = <T,>(obj: T): T => {
    if (Array.isArray(obj)) {
      return obj.map((v) => stripUndefinedDeep(v)) as unknown as T;
    }
    if (obj && typeof obj === 'object') {
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
        if (v !== undefined) {
          clean[k] = stripUndefinedDeep(v);
        }
      }
      return clean as T;
    }
    return obj;
  };

  const saveTextbook = async (book: TextbookSource) => {
    const cleanBook = stripUndefinedDeep(book);
    setTextbooks((prev) => [cleanBook, ...prev.filter((b) => b.id !== cleanBook.id)]);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'textbooks', cleanBook.id), cleanBook, { merge: true }),
      OperationType.WRITE,
      `textbooks/${cleanBook.id}`,
      () => {
        writeAudit('SAVE_TEXTBOOK', 'textbooks', cleanBook.id, `Saved textbook: ${cleanBook.titleBn} (${cleanBook.chapters.length} chapters)`);
      }
    );
  };

  const deleteTextbook = async (bookId: string) => {
    setTextbooks((prev) => prev.filter((b) => b.id !== bookId));
    await runFirestoreMutation(
      () => deleteDoc(doc(db, 'textbooks', bookId)),
      OperationType.DELETE,
      `textbooks/${bookId}`
    );
  };

  const saveQuestionBankItems = async (items: QuestionBankItem[]) => {
    if (items.length === 0) return;
    const cleanItems = items.map((it) => stripUndefinedDeep(it));
    setQuestionBank((prev) => {
      const ids = new Set(cleanItems.map((c) => c.id));
      return [...cleanItems, ...prev.filter((x) => !ids.has(x.id))];
    });
    const chunkSize = 150;
    for (let i = 0; i < cleanItems.length; i += chunkSize) {
      const slice = cleanItems.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      slice.forEach((item) => {
        batch.set(doc(db, 'questionBank', item.id), item, { merge: true });
      });
      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.WRITE,
        'questionBank',
        () => {
          writeAudit('SAVE_QUESTIONS', 'questionBank', slice[0].id, `Saved ${slice.length} question bank items`);
        }
      );
    }
  };

  const deleteQuestionBankItem = async (qId: string) => {
    setQuestionBank((prev) => prev.filter((q) => q.id !== qId));
    await runFirestoreMutation(
      () => deleteDoc(doc(db, 'questionBank', qId)),
      OperationType.DELETE,
      `questionBank/${qId}`
    );
  };

  const deleteQuestionBankItems = async (qIds: string[]) => {
    const uniqueIds = Array.from(new Set(qIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;
    const idSet = new Set(uniqueIds);
    setQuestionBank((prev) => prev.filter((q) => !idSet.has(q.id)));
    const chunkSize = 150;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const slice = uniqueIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      slice.forEach((qId) => {
        batch.delete(doc(db, 'questionBank', qId));
      });
      await runFirestoreMutation(
        () => batch.commit(),
        OperationType.DELETE,
        'questionBank',
        () => {
          writeAudit('DELETE_QUESTIONS', 'questionBank', slice[0], `Deleted ${slice.length} question bank items`);
        }
      );
    }
  };

  const saveQuestionPaper = async (paper: SavedQuestionPaper) => {
    const cleanPaper = stripUndefinedDeep(paper);
    const batch = writeBatch(db);
    batch.set(doc(db, 'questionPapers', cleanPaper.id), cleanPaper, { merge: true });
    const existingBankIds = new Set(questionBank.map((q) => q.id));
    const sourceIds = Array.from(
      new Set(cleanPaper.items.map((it) => it.sourceQuestionId).filter(Boolean) as string[])
    )
      .filter((qId) => existingBankIds.has(qId))
      .slice(0, 450);
    sourceIds.forEach((qId) => {
      batch.update(doc(db, 'questionBank', qId), {
        usedInPaperIds: arrayUnion(cleanPaper.id),
      });
    });
    await runFirestoreMutation(
      async () => {
        try {
          await batch.commit();
        } catch {
          await setDoc(doc(db, 'questionPapers', cleanPaper.id), cleanPaper, { merge: true });
        }
      },
      OperationType.WRITE,
      `questionPapers/${cleanPaper.id}`,
      () => {
        writeAudit('SAVE_PAPER', 'questionPapers', cleanPaper.id, `Saved question paper: ${cleanPaper.examNameBn} - ${cleanPaper.subjectNameBn}`);
      }
    );
  };

  const deleteQuestionPaper = async (paperId: string) => {
    await runFirestoreMutation(
      () => deleteDoc(doc(db, 'questionPapers', paperId)),
      OperationType.DELETE,
      `questionPapers/${paperId}`
    );
  };

  const saveOmrSheet = async (sheet: OmrSheetConfig) => {
    const cleanSheet = stripUndefinedDeep(sheet);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'omrSheets', cleanSheet.id), cleanSheet, { merge: true }),
      OperationType.WRITE,
      `omrSheets/${cleanSheet.id}`,
      () => {
        writeAudit('SAVE_OMR', 'omrSheets', cleanSheet.id, `Saved OMR sheet: ${cleanSheet.examName} (${cleanSheet.questionCount} Qs)`);
      }
    );
  };

  const deleteOmrSheet = async (omrId: string) => {
    await runFirestoreMutation(
      () => deleteDoc(doc(db, 'omrSheets', omrId)),
      OperationType.DELETE,
      `omrSheets/${omrId}`
    );
  };

  const submitOnlineExamAttempt = async (attempt: OnlineExamAttempt) => {
    const cleanAttempt = stripUndefinedDeep(attempt);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'onlineExamAttempts', cleanAttempt.id), cleanAttempt, { merge: true }),
      OperationType.CREATE,
      `onlineExamAttempts/${cleanAttempt.id}`
    );
  };

  const saveSheetEvaluation = async (record: SheetEvaluationRecord) => {
    const cleanRecord = stripUndefinedDeep(record);
    await runFirestoreMutation(
      () => setDoc(doc(db, 'sheetEvaluations', cleanRecord.id), cleanRecord, { merge: true }),
      OperationType.WRITE,
      `sheetEvaluations/${cleanRecord.id}`
    );
  };

  const syncSubjectMarksToExamResult = async (params: {
    studentDocId: string;
    examTypeId: string;
    examNameBn: string;
    examNameEn: string;
    session: string;
    classId: string;
    subjectId: string;
    obtainedMarks: number;
    fullMarks: number;
    evaluationId?: string;
    attemptId?: string;
  }) => {
    const student = students.find((s) => s.id === params.studentDocId);
    const classObj = settings.classes.find((c) => c.id === params.classId);
    if (!student || !classObj) return;

    const resolveGrade = (pct: number) => {
      const rule =
        settings.gradingScale.find((g) => pct >= g.minPercent && pct <= g.maxPercent) ||
        settings.gradingScale[settings.gradingScale.length - 1];
      return { grade: rule?.grade || 'F', gpa: rule?.gpa ?? 0 };
    };

    const now = new Date().toISOString();
    const cleanExamKey = (
      params.examTypeId === 'custom'
        ? (params.examNameEn || params.examNameBn).replace(/[^a-zA-Z0-9_-]+/g, '_') || 'custom'
        : params.examTypeId.replace(/[^a-zA-Z0-9_-]+/g, '_')
    );
    const cleanSession = (params.session || '2026').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const cleanStudentDocId = student.id.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const examId = `ex_${cleanExamKey}_${cleanSession}`;
    const resultId = `${examId}_${cleanStudentDocId}`;
    let existingResult = examResults.find((r) => !r.isDeleted && r.id === resultId);
    try {
      const freshSnap = await getDoc(doc(db, 'examResults', resultId));
      if (freshSnap.exists()) {
        existingResult = freshSnap.data() as ExamResult;
      }
    } catch {
      // Fall back to in-memory snapshot if offline
    }

    await setDoc(
      doc(db, 'examinations', examId),
      {
        id: examId,
        nameBn: params.examNameBn,
        nameEn: params.examNameEn,
        session: params.session,
        examDate: now.slice(0, 10),
        scheduleNote: '',
        isDeleted: false,
        createdAt: now,
      },
      { merge: true }
    );

    const updatedSubjects: SubjectMark[] = classObj.subjects.map((sub) => {
      const prevSub = existingResult?.subjects.find((x) => x.subjectId === sub.id);
      const isTarget = sub.id === params.subjectId;
      const full = isTarget ? Math.max(1, params.fullMarks) : (prevSub?.fullMarks ?? sub.fullMarks);
      const obt = isTarget
        ? Math.min(full, Math.max(0, Number(params.obtainedMarks.toFixed(2))))
        : (prevSub?.obtainedMarks ?? 0);
      const passM = isTarget ? Math.round(full * 0.33) : sub.passMarks;
      const subPct = full > 0 ? (obt / full) * 100 : 0;
      const g = resolveGrade(subPct);
      return {
        subjectId: sub.id,
        subjectBn: sub.nameBn,
        subjectEn: sub.nameEn,
        fullMarks: full,
        passMarks: passM,
        obtainedMarks: obt,
        grade: g.grade,
        gpa: g.gpa,
      };
    });

    const totalFull = updatedSubjects.reduce((s, x) => s + x.fullMarks, 0);
    const totalObt = updatedSubjects.reduce((s, x) => s + x.obtainedMarks, 0);
    const anyFail = updatedSubjects.some((x) => x.obtainedMarks < x.passMarks || x.grade === 'F');
    const pct = totalFull > 0 ? Number(((totalObt / totalFull) * 100).toFixed(2)) : 0;
    const avgGpa = updatedSubjects.length > 0
      ? Number((anyFail ? 0 : updatedSubjects.reduce((s, x) => s + x.gpa, 0) / updatedSubjects.length).toFixed(2))
      : 0;
    const overallGrade = anyFail ? 'F' : resolveGrade(pct).grade;

    const nextResult: ExamResult = {
      id: resultId,
      examId,
      examNameBn: params.examNameBn,
      examNameEn: params.examNameEn,
      session: params.session,
      studentDocId: student.id,
      studentId: student.studentId,
      studentNameBn: student.nameBn,
      studentNameEn: student.nameEn,
      fatherNameBn: student.fatherNameBn,
      motherNameBn: student.motherNameBn,
      dob: student.dob,
      rollNumber: student.rollNumber,
      classId: classObj.id,
      classNameBn: classObj.nameBn,
      classNameEn: classObj.nameEn,
      photoDataUrl: student.photoDataUrl,
      subjects: updatedSubjects,
      totalFullMarks: Number(totalFull.toFixed(2)),
      totalObtainedMarks: Number(totalObt.toFixed(2)),
      percentage: pct,
      gpa: avgGpa,
      grade: overallGrade,
      resultStatus: anyFail ? 'Fail' : 'Pass',
      publishedAt: now.slice(0, 10),
      authorizedGuardianUids: student.authorizedGuardianUids || [],
      isDeleted: false,
      updatedAt: now,
    };

    await runFirestoreMutation(
      async () => {
        await setDoc(doc(db, 'examResults', resultId), nextResult, { merge: true });
        if (params.evaluationId) {
          await updateDoc(doc(db, 'sheetEvaluations', params.evaluationId), { syncedToExamResult: true });
        }
        if (params.attemptId) {
          await updateDoc(doc(db, 'onlineExamAttempts', params.attemptId), { syncedToResult: true });
        }
      },
      OperationType.WRITE,
      `examResults/${resultId}`,
      () => {
        writeAudit('AUTO_SYNC_RESULT', 'examResults', resultId, `Synced marks for ${student.nameBn}: ${params.obtainedMarks}/${params.fullMarks}`);
      }
    );
  };

  const value = useMemo<ErpContextValue>(
    () => ({
      authReady,
      user,
      portalMode,
      setPortalMode,
      adminVerified,
      authChecking,
      authError,
      isOnline,
      syncStatus,
      pendingWriteCount,
      offlineGuardianApproved,
      institution,
      settings,
      students,
      feeTransactions,
      financialEntries,
      attendance,
      examinations,
      examRoutines,
      examResults,
      notices,
      guardianRequests,
      guardianLinks,
      adminDevices,
      auditLogs,
      calls,
      activeCall,
      pendingOutgoingCallDraft,
      notifPermission,
      enableNotifications,
      initiateCallWithStudent,
      clearOutgoingCallDraft,
      createCallDoc,
      updateCallDoc,
      appendCallIce,
      triggerAutoVoiceCall,
      setActiveCall,
      toasts,
      notify,
      dismissToast,
      t,
      tr,
      lang,
      langDir,
      translatingLanguage,
      setLanguage,
      signInAdminWithGoogle,
      signInGuardianWithGoogle,
      logoutUser,
      saveInstitution,
      saveSettings,
      admitStudent,
      updateStudent,
      getStudentDocs,
      collectFee,
      updateFeeTransaction,
      addFinancialEntry,
      markAttendanceBulk,
      saveExamination,
      saveExamRoutine,
      deleteExamRoutine,
      saveExamResult,
      sendNotice,
      submitGuardianRequest,
      reviewGuardianRequest,
      submitGuardianOnlinePayment,
      reviewPendingPayment,
      softDeleteRecord,
      restoreRecord,
      permanentlyDeleteRecord,
      promoteStudentsBulk,
      revokeAdminDevice,
      exportBackupData,
      restoreBackupData,
      textbooks,
      questionBank,
      questionPapers,
      omrSheets,
      onlineExamAttempts,
      sheetEvaluations,
      saveTextbook,
      deleteTextbook,
      saveQuestionBankItems,
      deleteQuestionBankItem,
      deleteQuestionBankItems,
      saveQuestionPaper,
      deleteQuestionPaper,
      saveOmrSheet,
      deleteOmrSheet,
      submitOnlineExamAttempt,
      saveSheetEvaluation,
      syncSubjectMarksToExamResult,
    }),
    [
      authReady,
      user,
      portalMode,
      adminVerified,
      authChecking,
      authError,
      isOnline,
      syncStatus,
      pendingWriteCount,
      offlineGuardianApproved,
      institution,
      settings,
      students,
      feeTransactions,
      financialEntries,
      attendance,
      examinations,
      examRoutines,
      examResults,
      notices,
      guardianRequests,
      guardianLinks,
      adminDevices,
      auditLogs,
      calls,
      activeCall,
      pendingOutgoingCallDraft,
      notifPermission,
      toasts,
      lang,
      langDir,
      translatingLanguage,
      langPackVersion,
      textbooks,
      questionBank,
      questionPapers,
      omrSheets,
      onlineExamAttempts,
      sheetEvaluations,
    ]
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
};
