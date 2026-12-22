import React, { useEffect, useState } from 'react';
import {
  Building2,
  BookOpen,
  Coins,
  Palette,
  Shield,
  DatabaseBackup,
  Plus,
  Trash2,
  Upload,
  Download,
  RotateCcw,
  Save,
  MonitorOff,
  Pencil,
  Check,
  X,
  Award,
  Sparkles,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  BANGLA_FONT_CATALOG,
  DEFAULT_GRADING_SCALE,
  DEFAULT_SETTINGS,
  resolveFontStack,
} from '../data/curriculumDefaults';
import { ClassFeeConfig, ClassItem, ErpSettings, FeeConfig, GradeRule, InstitutionInfo, SubjectItem } from '../types/erp';
import {
  compressImageFile,
  decryptBackupPayload,
  encryptBackupPayload,
  extractDominantColorsFromImage,
  formatNumberByLang,
  toEnglishDigits,
} from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { MadrasaLogoMark } from './SplashScreen';
import { LanguageSelector } from './LanguageSelector';
import { CountryFlagIcon } from './CountryFlagIcon';
import { isLanguageCachedOffline, WORLD_LANGUAGES } from '../i18n/worldLanguages';
import {
  computeNextClassStudentId,
  formatClassStudentId,
  resolveClassTwoDigitCode,
} from '../data/questionBankDefaults';

const THEME_PRESETS = [
  { id: 'teal', nameBn: 'মাদরাসা পান্না সবুজ', nameEn: 'Madrasa Emerald', primary: '#0f766e', secondary: '#0369a1', bg: '#f8fafc' },
  { id: 'sapphire', nameBn: 'নীলকান্তমণি নীল', nameEn: 'Royal Sapphire', primary: '#1d4ed8', secondary: '#0f766e', bg: '#f8fafc' },
  { id: 'olive', nameBn: 'জলপাই ও স্বর্ণালি', nameEn: 'Olive & Amber', primary: '#3f6212', secondary: '#b45309', bg: '#fafaf9' },
  { id: 'plum', nameBn: 'বেগুনি ও গোলাপি', nameEn: 'Royal Plum', primary: '#6d28d9', secondary: '#be185d', bg: '#faf9ff' },
  { id: 'crimson', nameBn: 'মেরুন ও গাঢ় স্লেট', nameEn: 'Crimson & Slate', primary: '#9f1239', secondary: '#1e3a8a', bg: '#fffbfa' },
];

export const SettingsView: React.FC = () => {
  const {
    institution,
    settings,
    students,
    feeTransactions,
    financialEntries,
    adminDevices,
    auditLogs,
    saveInstitution,
    saveSettings,
    updateStudent,
    revokeAdminDevice,
    exportBackupData,
    restoreBackupData,
    t,
    tr,
    lang,
    setLanguage,
    isOnline,
    notify,
  } = useErp();

  const [tab, setTab] = useState<'institution' | 'academic' | 'fees_exams' | 'theme' | 'security' | 'backup'>(
    'institution'
  );

  // Institution Form
  const [instDraft, setInstDraft] = useState<InstitutionInfo>({ ...institution });
  const [savingInst, setSavingInst] = useState(false);

  // Academic & Fee/Exam Draft
  const [settingsDraft, setSettingsDraft] = useState<ErpSettings>({ ...settings });

  useEffect(() => {
    setInstDraft({ ...institution });
  }, [institution]);

  useEffect(() => {
    setSettingsDraft({ ...settings });
  }, [settings]);

  // Live theme preview while editing themeDraft
  useEffect(() => {
    const tc = settingsDraft.themeConfig;
    if (!tc) return;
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
    root.style.setProperty('--erp-primary', primary);
    root.style.setProperty('--erp-secondary', secondary);
    root.style.setProperty('--erp-bg', bgValue);
    root.style.setProperty('--erp-font-scale', String(tc.fontSizeScale || 1));
    root.style.setProperty('--erp-font-family', resolveFontStack(tc.fontFamily));
  }, [settingsDraft.themeConfig]);

  // Restore saved theme on unmount if user didn't save draft
  useEffect(() => {
    return () => {
      const tc = settings.themeConfig;
      const root = document.documentElement;
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark = tc.mode === 'dark' || (tc.mode === 'system' && prefersDark);
      const primary = tc.primaryColor || '#0f766e';
      const secondary = tc.secondaryColor || '#0369a1';
      const bgBase = shouldDark ? '#0b1120' : tc.backgroundColor || '#f8fafc';
      root.classList.toggle('dark', shouldDark);
      root.style.setProperty('--erp-primary', primary);
      root.style.setProperty('--erp-secondary', secondary);
      root.style.setProperty('--erp-bg', bgBase);
      root.style.setProperty('--erp-font-scale', String(tc.fontSizeScale || 1));
      root.style.setProperty('--erp-font-family', resolveFontStack(tc.fontFamily));
    };
  }, [settings.themeConfig]);

  // Class CRUD & Edit State
  const [newClassBn, setNewClassBn] = useState('');
  const [newClassEn, setNewClassEn] = useState('');
  const [newClassType, setNewClassType] = useState('প্রাথমিক');
  const [activeClassId, setActiveClassId] = useState(settings.classes[0]?.id || 'play');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassForm, setEditClassForm] = useState<{
    nameBn: string;
    nameEn: string;
    code: string;
    classType: string;
    active: boolean;
  }>({ nameBn: '', nameEn: '', code: '', classType: '', active: true });

  // Subject CRUD & Edit State
  const [newSubBn, setNewSubBn] = useState('');
  const [newSubEn, setNewSubEn] = useState('');
  const [newSubFull, setNewSubFull] = useState(100);
  const [newSubPass, setNewSubPass] = useState(33);
  const [newSubType, setNewSubType] = useState<'compulsory' | 'optional'>('compulsory');
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubForm, setEditSubForm] = useState<{
    nameBn: string;
    nameEn: string;
    code: string;
    fullMarks: number;
    passMarks: number;
    type: 'compulsory' | 'optional';
  }>({ nameBn: '', nameEn: '', code: '', fullMarks: 100, passMarks: 33, type: 'compulsory' });

  // Exam Types & Grading Scale & Session State
  const [newSession, setNewSession] = useState('');
  const [newExamBn, setNewExamBn] = useState('');
  const [newExamEn, setNewExamEn] = useState('');
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editExamForm, setEditExamForm] = useState({ nameBn: '', nameEn: '' });

  // Backup & Restore State
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoreFileText, setRestoreFileText] = useState('');
  const [restoring, setRestoring] = useState(false);

  // Class-wise Student ID Generator session preview & batch state
  const [idGenSession, setIdGenSession] = useState<string>('all');
  const [applyingClassIds, setApplyingClassIds] = useState<string | null>(null);

  const normalizeSess = (val?: string) =>
    toEnglishDigits(String(val || '')).replace(/\D/g, '').slice(0, 4);

  const normalizeText = (val?: string) =>
    String(val || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

  const matchesClassItem = (st: typeof students[number], cls: ClassItem) =>
    st.classId === cls.id ||
    (Boolean(cls.nameBn) && normalizeText(st.classNameBn) === normalizeText(cls.nameBn)) ||
    (Boolean(cls.nameEn) && normalizeText(st.classNameEn) === normalizeText(cls.nameEn));

  const getStudentsForIdGen = (cls: ClassItem) =>
    students
      .filter((s) => !s.isDeleted && matchesClassItem(s, cls))
      .filter((s) =>
        idGenSession === 'all'
          ? true
          : normalizeSess(s.session) === normalizeSess(idGenSession)
      )
      .sort((a, b) => {
        const rA = Number.parseInt(toEnglishDigits(a.rollNumber || ''), 10) || a.serialNo || 9999;
        const rB = Number.parseInt(toEnglishDigits(b.rollNumber || ''), 10) || b.serialNo || 9999;
        return rA - rB;
      });

  const handleBulkAssignClassIds = async (cls: ClassItem, clsIdx: number) => {
    const classStudents = getStudentsForIdGen(cls);
    if (classStudents.length === 0) {
      notify(
        'info',
        tr(
          'এই শ্রেণি ও সেশনে কোনো শিক্ষার্থী নেই। "সকল শিক্ষাবর্ষ" নির্বাচন করুন অথবা নতুন ভর্তিতে এই ফরম্যাট স্বয়ংক্রিয়ভাবে কাজ করবে।',
          'No students in this class/session. Switch session filter to "All Sessions" or admit new students.'
        )
      );
      return;
    }
    setApplyingClassIds(cls.id);
    try {
      await saveSettings(settingsDraft);
      const cc = resolveClassTwoDigitCode(cls, clsIdx);
      const startFrom = Math.max(1, Number(cls.idSerialStart) || 1);
      const fallbackYear = normalizeSess(settingsDraft.currentSession) || String(new Date().getFullYear());
      for (let i = 0; i < classStudents.length; i++) {
        const st = classStudents[i];
        const targetYear =
          idGenSession === 'all'
            ? normalizeSess(st.session) || fallbackYear
            : normalizeSess(idGenSession) || fallbackYear;
        const newId = formatClassStudentId(targetYear, cc, startFrom + i);
        await updateStudent(
          st.id,
          {
            studentId: newId,
            qrToken: `ATUNM_QR:${newId}:${st.id}`,
          },
          `Updated Class ID format to ${newId}`
        );
      }
      notify(
        'success',
        tr(
          `${cls.nameBn}-এর ${formatNumberByLang(classStudents.length, lang)} জন শিক্ষার্থীর ক্রমিক আইডি (${formatClassStudentId(
            idGenSession === 'all' ? fallbackYear : idGenSession,
            cc,
            startFrom
          )}...) সেট করা হয়েছে!`,
          `Assigned sequential IDs to ${classStudents.length} students!`
        )
      );
    } finally {
      setApplyingClassIds(null);
    }
  };

  const handleBulkAssignAllClasses = async () => {
    const activeAll = students.filter((s) => !s.isDeleted);
    if (activeAll.length === 0) {
      notify('info', tr('অ্যাপ্লিকেশনে কোনো সক্রিয় শিক্ষার্থী নেই।', 'No active students found.'));
      return;
    }
    setApplyingClassIds('__all__');
    try {
      await saveSettings(settingsDraft);
      const fallbackYear = normalizeSess(settingsDraft.currentSession) || String(new Date().getFullYear());
      let updatedCount = 0;
      for (let clsIdx = 0; clsIdx < settingsDraft.classes.length; clsIdx++) {
        const cls = settingsDraft.classes[clsIdx];
        const classStudents = getStudentsForIdGen(cls);
        if (classStudents.length === 0) continue;
        const cc = resolveClassTwoDigitCode(cls, clsIdx);
        const startFrom = Math.max(1, Number(cls.idSerialStart) || 1);
        for (let i = 0; i < classStudents.length; i++) {
          const st = classStudents[i];
          const targetYear =
            idGenSession === 'all'
              ? normalizeSess(st.session) || fallbackYear
              : normalizeSess(idGenSession) || fallbackYear;
          const newId = formatClassStudentId(targetYear, cc, startFrom + i);
          await updateStudent(
            st.id,
            {
              studentId: newId,
              qrToken: `ATUNM_QR:${newId}:${st.id}`,
            },
            `Updated Class ID format to ${newId}`
          );
          updatedCount++;
        }
      }
      notify(
        'success',
        tr(
          `মোট ${formatNumberByLang(updatedCount, lang)} জন শিক্ষার্থীর শ্রেণিভিত্তিক আইডি সফলভাবে আপডেট হয়েছে!`,
          `Updated class-wise IDs for ${updatedCount} students!`
        )
      );
    } finally {
      setApplyingClassIds(null);
    }
  };

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInst(true);
    try {
      await saveInstitution(instDraft);
    } finally {
      setSavingInst(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 320, 0.85);
    setInstDraft((prev) => ({ ...prev, logoDataUrl: compressed }));
  };

  const commitSettings = async (next: ErpSettings) => {
    setSettingsDraft(next);
    await saveSettings(next);
    notify('success', `${t('save')} ✓`);
  };

  // Class handlers
  const handleAddClass = async () => {
    if (!newClassBn.trim() && !newClassEn.trim()) {
      notify('error', tr('শ্রেণির বাংলা ও ইংরেজি নাম লিখুন।', 'Enter class name in Bangla and English.'));
      return;
    }
    const id = `cls_${Date.now()}`;
    const bnName = newClassBn.trim() || newClassEn.trim();
    const enName = newClassEn.trim() || newClassBn.trim();
    const nextClass: ClassItem = {
      id,
      code: enName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || `CLS-${settingsDraft.classes.length + 1}`,
      serial: settingsDraft.classes.length + 1,
      nameBn: bnName,
      nameEn: enName,
      classType: newClassType || tr('প্রাথমিক', 'Primary'),
      active: true,
      subjects: [],
    };
    const next = { ...settingsDraft, classes: [...settingsDraft.classes, nextClass] };
    setNewClassBn('');
    setNewClassEn('');
    setActiveClassId(id);
    await commitSettings(next);
  };

  const startEditClass = (cls: ClassItem) => {
    setEditingClassId(cls.id);
    setEditClassForm({
      nameBn: cls.nameBn,
      nameEn: cls.nameEn,
      code: cls.code,
      classType: cls.classType || '',
      active: cls.active,
    });
  };

  const handleSaveClassEdit = async (clsId: string) => {
    if (!editClassForm.nameBn.trim() && !editClassForm.nameEn.trim()) return;
    const nextClasses = settingsDraft.classes.map((c) =>
      c.id === clsId
        ? {
            ...c,
            nameBn: editClassForm.nameBn.trim() || c.nameBn,
            nameEn: editClassForm.nameEn.trim() || c.nameEn,
            code: editClassForm.code.trim() || c.code,
            classType: editClassForm.classType.trim() || c.classType,
            active: editClassForm.active,
          }
        : c
    );
    setEditingClassId(null);
    await commitSettings({ ...settingsDraft, classes: nextClasses });
  };

  const handleDeleteClass = async (clsId: string) => {
    const usedCount = students.filter((s) => !s.isDeleted && s.classId === clsId).length;
    if (usedCount > 0) {
      notify(
        'error',
        tr(
          `এই শ্রেণিতে ${formatNumberByLang(usedCount, lang)} জন শিক্ষার্থী আছে, তাই মুছে ফেলা যাবে না।`,
          `Cannot delete class: ${usedCount} students are enrolled.`
        )
      );
      return;
    }
    const remaining = settingsDraft.classes.filter((c) => c.id !== clsId);
    const next = {
      ...settingsDraft,
      classes: remaining,
    };
    if (activeClassId === clsId && remaining[0]) {
      setActiveClassId(remaining[0].id);
    }
    await commitSettings(next);
  };

  // Subject handlers
  const handleAddSubject = async () => {
    if (!newSubBn.trim() && !newSubEn.trim()) {
      notify('error', tr('বিষয়ের বাংলা ও ইংরেজি নাম লিখুন।', 'Enter subject name in Bangla and English.'));
      return;
    }
    const bnName = newSubBn.trim() || newSubEn.trim();
    const enName = newSubEn.trim() || newSubBn.trim();
    const nextClasses = settingsDraft.classes.map((cls) => {
      if (cls.id !== activeClassId) return cls;
      const sub: SubjectItem = {
        id: `sub_${Date.now()}`,
        code: `${cls.code}-${cls.subjects.length + 101}`,
        nameBn: bnName,
        nameEn: enName,
        fullMarks: Number(newSubFull) || 100,
        passMarks: Number(newSubPass) || 33,
        type: newSubType,
      };
      return { ...cls, subjects: [...cls.subjects, sub] };
    });
    setNewSubBn('');
    setNewSubEn('');
    await commitSettings({ ...settingsDraft, classes: nextClasses });
  };

  const startEditSubject = (sub: SubjectItem) => {
    setEditingSubId(sub.id);
    setEditSubForm({
      nameBn: sub.nameBn,
      nameEn: sub.nameEn,
      code: sub.code,
      fullMarks: sub.fullMarks,
      passMarks: sub.passMarks,
      type: sub.type,
    });
  };

  const handleSaveSubjectEdit = async (clsId: string, subId: string) => {
    const nextClasses = settingsDraft.classes.map((cls) => {
      if (cls.id !== clsId) return cls;
      return {
        ...cls,
        subjects: cls.subjects.map((s) =>
          s.id === subId
            ? {
                ...s,
                nameBn: editSubForm.nameBn.trim() || s.nameBn,
                nameEn: editSubForm.nameEn.trim() || s.nameEn,
                code: editSubForm.code.trim() || s.code,
                fullMarks: Number(editSubForm.fullMarks) || 100,
                passMarks: Number(editSubForm.passMarks) || 33,
                type: editSubForm.type,
              }
            : s
        ),
      };
    });
    setEditingSubId(null);
    await commitSettings({ ...settingsDraft, classes: nextClasses });
  };

  const handleRemoveSubject = async (clsId: string, subId: string) => {
    const nextClasses = settingsDraft.classes.map((cls) =>
      cls.id === clsId ? { ...cls, subjects: cls.subjects.filter((s) => s.id !== subId) } : cls
    );
    await commitSettings({ ...settingsDraft, classes: nextClasses });
  };

  // Exam Type handlers
  const handleAddExamType = async () => {
    if (!newExamBn.trim() && !newExamEn.trim()) return;
    const item = {
      id: `exam_${Date.now()}`,
      nameBn: newExamBn.trim() || newExamEn.trim(),
      nameEn: newExamEn.trim() || newExamBn.trim(),
    };
    const next = { ...settingsDraft, examTypes: [...(settingsDraft.examTypes || []), item] };
    setNewExamBn('');
    setNewExamEn('');
    await commitSettings(next);
  };

  const handleSaveExamEdit = async (examId: string) => {
    const next = {
      ...settingsDraft,
      examTypes: settingsDraft.examTypes.map((ex) =>
        ex.id === examId
          ? {
              ...ex,
              nameBn: editExamForm.nameBn.trim() || ex.nameBn,
              nameEn: editExamForm.nameEn.trim() || ex.nameEn,
            }
          : ex
      ),
    };
    setEditingExamId(null);
    await commitSettings(next);
  };

  const handleDeleteExamType = async (examId: string) => {
    if (settingsDraft.examTypes.length <= 1) return;
    const next = {
      ...settingsDraft,
      examTypes: settingsDraft.examTypes.filter((ex) => ex.id !== examId),
    };
    await commitSettings(next);
  };

  const handleGradeChange = (idx: number, field: keyof GradeRule, value: string | number) => {
    const nextScale = settingsDraft.gradingScale.map((row, i) =>
      i === idx ? { ...row, [field]: field === 'grade' ? String(value) : Number(value) } : row
    );
    setSettingsDraft({ ...settingsDraft, gradingScale: nextScale });
  };

  const handleThemeImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 480, 0.8);
    const colors = await extractDominantColorsFromImage(dataUrl);
    const next: ErpSettings = {
      ...settingsDraft,
      themeConfig: {
        ...settingsDraft.themeConfig,
        styleType: 'image',
        primaryColor: colors.primary,
        secondaryColor: colors.secondary,
        backgroundColor: colors.background,
        customImageUrl: dataUrl,
      },
    };
    await commitSettings(next);
  };

  const handleExportBackup = () => {
    if (backupPassphrase.trim().length < 6) {
      notify('error', tr('অন্তত ৬ অক্ষরের পাসফ্রেজ দিন।', 'Enter at least a 6-character passphrase.'));
      return;
    }
    const payload = exportBackupData();
    const encryptedText = encryptBackupPayload(payload, backupPassphrase.trim());
    const blob = new Blob([encryptedText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ATUNM_Backup_${new Date().toISOString().slice(0, 10)}.atunm`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', tr('এনক্রিপ্টেড ব্যাকআপ ডাউনলোড হয়েছে!', 'Encrypted backup exported!'));
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    setRestoreFileText(txt);
  };

  const handleExecuteRestore = async () => {
    if (!restoreFileText || !restorePassphrase.trim()) {
      notify('error', tr('ব্যাকআপ ফাইল ও পাসফ্রেজ দিন।', 'Select backup file and enter passphrase.'));
      return;
    }
    const check = decryptBackupPayload(restoreFileText, restorePassphrase.trim());
    if (!check.valid || !check.data) {
      notify(
        'error',
        tr('ডিক্রিপশন ব্যর্থ হয়েছে! পাসফ্রেজ যাচাই করুন।', check.error || 'Decryption failed')
      );
      return;
    }
    setRestoring(true);
    try {
      await restoreBackupData(check.data, restoreMode);
      notify('success', tr('ব্যাকআপ সফলভাবে রিস্টোর হয়েছে!', 'Backup restored successfully!'));
      setRestoreFileText('');
      setRestorePassphrase('');
    } finally {
      setRestoring(false);
    }
  };

  const activeClassObj = settingsDraft.classes.find((c) => c.id === activeClassId) || settingsDraft.classes[0];
  const lifetimeSessions = generateLifetimeSessions(settingsDraft.sessions);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('settings')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'প্রতিষ্ঠানের তথ্য, শ্রেণি ও বিষয় ব্যবস্থাপনা, ফি ও পরীক্ষা, ভাষা ও থিম, নিরাপত্তা এবং ব্যাকআপ',
            'Manage institution profile, classes & subjects, fees & exams, language & themes, security & backups'
          )}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        {[
          { id: 'institution', label: tr('প্রতিষ্ঠান', 'Institution'), icon: Building2 },
          { id: 'academic', label: tr('শ্রেণি ও বিষয়', 'Classes & Subjects'), icon: BookOpen },
          { id: 'fees_exams', label: tr('ফি ও পরীক্ষা', 'Fees & Exams'), icon: Coins },
          { id: 'theme', label: tr('ভাষা ও থিম', 'Language & Theme'), icon: Palette },
          { id: 'security', label: tr('নিরাপত্তা ও লগ', 'Security & Logs'), icon: Shield },
          { id: 'backup', label: tr('ব্যাকআপ ও রিস্টোর', 'Backup & Restore'), icon: DatabaseBackup },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`erp-hover-btn px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-teal-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Institution */}
      {tab === 'institution' && (
        <form
          onSubmit={handleSaveInstitution}
          className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-4">
              <MadrasaLogoMark logoDataUrl={instDraft.logoDataUrl} size={64} />
              <label className="erp-hover-btn cursor-pointer px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-50 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" />
                {tr('লোগো পরিবর্তন করুন', 'Upload Institution Logo')}
                <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingInst}
              className="erp-hover-btn px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {savingInst ? t('loading') : t('save')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('প্রতিষ্ঠানের নাম (বাংলা)', 'Institution Name (Bangla)')}
              </label>
              <input
                value={instDraft.nameBn}
                onChange={(e) => setInstDraft({ ...instDraft, nameBn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('প্রতিষ্ঠানের নাম (ইংরেজি)', 'Institution Name (English)')}
              </label>
              <input
                value={instDraft.nameEn}
                onChange={(e) => setInstDraft({ ...instDraft, nameEn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('সম্পূর্ণ ঠিকানা (বাংলা)', 'Full Address (Bangla)')}
              </label>
              <input
                value={instDraft.addressBn}
                onChange={(e) => setInstDraft({ ...instDraft, addressBn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {tr('সম্পূর্ণ ঠিকানা (ইংরেজি)', 'Full Address (English)')}
              </label>
              <input
                value={instDraft.addressEn}
                onChange={(e) => setInstDraft({ ...instDraft, addressEn: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('estYear')}</label>
              <input
                value={instDraft.estYear}
                onChange={(e) => setInstDraft({ ...instDraft, estYear: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('regNo')}</label>
              <input
                value={instDraft.regNo}
                onChange={(e) => setInstDraft({ ...instDraft, regNo: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('eiinNo')}</label>
              <input
                value={instDraft.eiin}
                onChange={(e) => setInstDraft({ ...instDraft, eiin: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('phoneLabel')}</label>
              <input
                value={instDraft.phone}
                onChange={(e) => setInstDraft({ ...instDraft, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('founderDirector')}</label>
              <input
                value={instDraft.founderName}
                onChange={(e) => setInstDraft({ ...instDraft, founderName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('muhtamim')}</label>
              <input
                value={instDraft.muhtamimName}
                onChange={(e) => setInstDraft({ ...instDraft, muhtamimName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: Classes & Subjects (Full Bilingual Create + Inline Edit + Delete) */}
      {tab === 'academic' && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Classes List & Editor */}
          <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">{tr('শ্রেণি তালিকা', 'Classes List')}</h2>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {formatNumberByLang(settingsDraft.classes.length, lang)}
              </span>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {settingsDraft.classes.map((cls) => {
                const isEditing = editingClassId === cls.id;
                const isSelected = activeClassId === cls.id;
                return (
                  <div
                    key={cls.id}
                    className={`erp-hover-card p-3 rounded-xl border cursor-pointer ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                    onClick={() => !isEditing && setActiveClassId(cls.id)}
                  >
                    {isEditing ? (
                      <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          value={editClassForm.nameBn}
                          onChange={(e) => setEditClassForm({ ...editClassForm, nameBn: e.target.value })}
                          placeholder={tr('শ্রেণির নাম (বাংলা)', 'Class Name (Bangla)')}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <input
                          value={editClassForm.nameEn}
                          onChange={(e) => setEditClassForm({ ...editClassForm, nameEn: e.target.value })}
                          placeholder={tr('শ্রেণির নাম (ইংরেজি)', 'Class Name (English)')}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={editClassForm.code}
                            onChange={(e) => setEditClassForm({ ...editClassForm, code: e.target.value })}
                            placeholder={tr('কোড', 'Code')}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <label className="flex items-center gap-1.5 text-xs font-medium px-2">
                            <input
                              type="checkbox"
                              checked={editClassForm.active}
                              onChange={(e) => setEditClassForm({ ...editClassForm, active: e.target.checked })}
                            />
                            {t('active')}
                          </label>
                        </div>
                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingClassId(null)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1"
                          >
                            <X className="w-3 h-3" />
                            {t('cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveClassEdit(cls.id)}
                            className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            {t('save')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-xs truncate">
                            {tr(cls.nameBn, cls.nameEn)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {tr(cls.nameEn, cls.nameBn)} ·{' '}
                            {tr(`${formatNumberByLang(cls.subjects.length, lang)}টি বিষয়`, `${cls.subjects.length} Subjects`)}
                            {!cls.active && ` · (${t('inactive')})`}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditClass(cls);
                            }}
                            title={t('edit')}
                            className="text-sky-600 hover:text-sky-800 dark:text-sky-400 p-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClass(cls.id);
                            }}
                            title={t('delete')}
                            className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <p className="text-xs font-bold">{tr('নতুন শ্রেণি যোগ করুন', 'Add New Class')}</p>
              <input
                value={newClassBn}
                onChange={(e) => setNewClassBn(e.target.value)}
                placeholder={tr('শ্রেণির নাম (বাংলা) — যেমন: পঞ্চম শ্রেণি', 'Class Name (Bangla)')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={newClassEn}
                onChange={(e) => setNewClassEn(e.target.value)}
                placeholder={tr('শ্রেণির নাম (ইংরেজি) — যেমন: পঞ্চম শ্রেণির ইংরেজি নাম', 'Class Name (English) e.g. Class 5')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={newClassType}
                onChange={(e) => setNewClassType(e.target.value)}
                placeholder={tr('স্তর (প্রাথমিক / মাধ্যমিক / হিফজ)', 'Level (Primary / Secondary / Hifz)')}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={handleAddClass}
                className="erp-hover-btn w-full py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr('শ্রেণি যোগ করুন', 'Add Class')}
              </button>
            </div>
          </div>

          {/* Right: Subjects for Selected Class (Add + Inline Edit + Delete) */}
          <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-bold text-sm">
                  {activeClassObj ? tr(activeClassObj.nameBn, activeClassObj.nameEn) : ''} —{' '}
                  {tr('বিষয়সমূহ', 'Subjects')} (
                  {formatNumberByLang(activeClassObj?.subjects.length || 0, lang)})
                </h2>
                <p className="text-[11px] text-slate-500">
                  {tr(
                    'পূর্বের যুক্ত করা যেকোনো বিষয়ের নাম ও নম্বর সম্পাদনা অথবা নতুন বিষয় যুক্ত করুন',
                    'Edit existing subject titles and marks inline or add new subjects for this class'
                  )}
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-[380px] overflow-y-auto pr-1">
              {activeClassObj?.subjects.map((sub) => {
                const isEditing = editingSubId === sub.id;
                return (
                  <div key={sub.id} className="py-2.5">
                    {isEditing ? (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-teal-500/40 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            value={editSubForm.nameBn}
                            onChange={(e) => setEditSubForm({ ...editSubForm, nameBn: e.target.value })}
                            placeholder={tr('বিষয়ের নাম (বাংলা)', 'Subject Name (Bangla)')}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <input
                            value={editSubForm.nameEn}
                            onChange={(e) => setEditSubForm({ ...editSubForm, nameEn: e.target.value })}
                            placeholder={tr('বিষয়ের নাম (ইংরেজি)', 'Subject Name (English)')}
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {tr('কোড', 'Code')}
                            </label>
                            <input
                              value={editSubForm.code}
                              onChange={(e) => setEditSubForm({ ...editSubForm, code: e.target.value })}
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {tr('পূর্ণমান', 'Full Marks')}
                            </label>
                            <input
                              type="number"
                              value={editSubForm.fullMarks}
                              onChange={(e) => setEditSubForm({ ...editSubForm, fullMarks: Number(e.target.value) })}
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {tr('পাশ নম্বর', 'Pass Marks')}
                            </label>
                            <input
                              type="number"
                              value={editSubForm.passMarks}
                              onChange={(e) => setEditSubForm({ ...editSubForm, passMarks: Number(e.target.value) })}
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-0.5">
                              {tr('ধরন', 'Type')}
                            </label>
                            <select
                              value={editSubForm.type}
                              onChange={(e) =>
                                setEditSubForm({ ...editSubForm, type: e.target.value as 'compulsory' | 'optional' })
                              }
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              <option value="compulsory">{t('compulsory')}</option>
                              <option value="optional">{t('optional')}</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingSubId(null)}
                            className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                          >
                            {t('cancel')}
                          </button>
                          <button
                            type="button"
                            onClick={() => activeClassObj && handleSaveSubjectEdit(activeClassObj.id, sub.id)}
                            className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            {t('save')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-2 py-1 transition-colors">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {tr(sub.nameBn, sub.nameEn)}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {tr(sub.nameEn, sub.nameBn)} ·{' '}
                            {tr(
                              `পূর্ণমান: ${formatNumberByLang(sub.fullMarks, lang)} / পাশ: ${formatNumberByLang(sub.passMarks, lang)}`,
                              `Full: ${sub.fullMarks} / Pass: ${sub.passMarks}`
                            )}{' '}
                            · {sub.type === 'optional' ? t('optional') : t('compulsory')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditSubject(sub)}
                            title={t('edit')}
                            className="text-sky-600 hover:text-sky-800 dark:text-sky-400 p-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => activeClassObj && handleRemoveSubject(activeClassObj.id, sub.id)}
                            title={t('delete')}
                            className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {(!activeClassObj || activeClassObj.subjects.length === 0) && (
                <p className="py-6 text-center text-slate-400">{t('noData')}</p>
              )}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <p className="text-xs font-bold">{tr('নতুন বিষয় যোগ করুন', 'Add New Subject')}</p>
              </div>
              <input
                value={newSubBn}
                onChange={(e) => setNewSubBn(e.target.value)}
                placeholder={tr('বিষয়ের নাম (বাংলা)', 'Subject Name (Bangla)')}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={newSubEn}
                onChange={(e) => setNewSubEn(e.target.value)}
                placeholder={tr('বিষয়ের নাম (ইংরেজি)', 'Subject Name (English)')}
                className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  {tr('পূর্ণমান', 'Full Marks')}
                </label>
                <input
                  type="number"
                  value={newSubFull}
                  onChange={(e) => setNewSubFull(Number(e.target.value))}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  {tr('পাশ নম্বর', 'Pass Marks')}
                </label>
                <input
                  type="number"
                  value={newSubPass}
                  onChange={(e) => setNewSubPass(Number(e.target.value))}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                  {tr('বিষয়ের ধরন', 'Subject Type')}
                </label>
                <select
                  value={newSubType}
                  onChange={(e) => setNewSubType(e.target.value as 'compulsory' | 'optional')}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="compulsory">{t('compulsory')}</option>
                  <option value="optional">{t('optional')}</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleAddSubject}
                  className="erp-hover-btn w-full py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('বিষয় যোগ করুন', 'Add Subject')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Class-Wise Student ID Number Generator (YYYY + CC + SSSS) */}
        <div className="mt-6 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                {tr('শ্রেণিভিত্তিক আইডি নম্বর জেনারেটর (Class-Wise ID Generator)', 'Class-Wise Student ID Generator')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {tr(
                  `ফরম্যাট: সেশন (৪ ডিজিট) + শ্রেণি কোড (২ ডিজিট) + ক্রমিক (৪ ডিজিট) · মোট সক্রিয় শিক্ষার্থী: ${formatNumberByLang(
                    students.filter((s) => !s.isDeleted).length,
                    lang
                  )} জন`,
                  `Format: Session (YYYY) + Class Code (CC) + 4-Digit Serial (SSSS) · Active Students: ${
                    students.filter((s) => !s.isDeleted).length
                  }`
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-semibold">{tr('সেশন:', 'Session:')}</label>
              <select
                value={idGenSession}
                onChange={(e) => setIdGenSession(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
              >
                <option value="all">{tr('সকল শিক্ষাবর্ষ (সব শিক্ষার্থী)', 'All Sessions (All Students)')}</option>
                {lifetimeSessions.map((s) => (
                  <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={applyingClassIds === '__all__'}
                onClick={handleBulkAssignAllClasses}
                className="erp-hover-btn px-3.5 py-1.5 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 font-bold flex items-center gap-1 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {applyingClassIds === '__all__'
                  ? tr('আপডেট হচ্ছে...', 'Updating...')
                  : tr('সকল শ্রেণিতে আইডি প্রয়োগ', 'Apply to All Classes')}
              </button>
              <button
                type="button"
                onClick={() => commitSettings(settingsDraft)}
                className="erp-hover-btn px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                {t('save')}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                  <th className="py-2 pr-3">{tr('শ্রেণি', 'Class')}</th>
                  <th className="py-2 pr-3">{tr('শ্রেণি কোড (২ ডিজিট)', 'Class Code (2-Digit)')}</th>
                  <th className="py-2 pr-3">{tr('শুরুর ক্রমিক', 'Start Serial')}</th>
                  <th className="py-2 pr-3">{tr('আইডি নমুনা (১ম ও ১০ম / পরবর্তী)', 'ID Preview (1st, 10th & Next)')}</th>
                  <th className="py-2 text-right">{tr('কার্যক্রম', 'Apply')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {settingsDraft.classes.map((cls, idx) => {
                  const cc = resolveClassTwoDigitCode(cls, idx);
                  const startNo = Math.max(1, Number(cls.idSerialStart) || 1);
                  const previewSession =
                    idGenSession === 'all'
                      ? normalizeSess(settingsDraft.currentSession) || String(new Date().getFullYear())
                      : idGenSession;
                  const sample1 = formatClassStudentId(previewSession, cc, startNo);
                  const sample10 = formatClassStudentId(previewSession, cc, startNo + 9);
                  const nextAuto = computeNextClassStudentId({
                    session: previewSession,
                    classItem: cls,
                    classIndex: idx,
                    existingStudents: students,
                  });
                  const matchedList = getStudentsForIdGen(cls);
                  const countInCls = matchedList.length;

                  return (
                    <tr key={cls.id}>
                      <td className="py-2.5 pr-3 font-bold">
                        {tr(cls.nameBn, cls.nameEn)}
                        <span className="block text-[10px] font-normal text-slate-500 tabular-nums">
                          {formatNumberByLang(countInCls, lang)} {tr('জন শিক্ষার্থী', 'students')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="text"
                          maxLength={2}
                          value={cls.classCodeNumber ?? cc}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                            setSettingsDraft((prev) => ({
                              ...prev,
                              classes: prev.classes.map((c) =>
                                c.id === cls.id ? { ...c, classCodeNumber: val } : c
                              ),
                            }));
                          }}
                          className="w-16 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="number"
                          min={1}
                          max={9999}
                          value={cls.idSerialStart ?? 1}
                          onChange={(e) => {
                            const num = Math.max(1, Number(e.target.value) || 1);
                            setSettingsDraft((prev) => ({
                              ...prev,
                              classes: prev.classes.map((c) =>
                                c.id === cls.id ? { ...c, idSerialStart: num } : c
                              ),
                            }));
                          }}
                          className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-center tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] tabular-nums">
                        <div className="font-bold text-teal-700 dark:text-teal-400">
                          {sample1} → ... → {sample10}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {tr('পরবর্তী ভর্তি আইডি:', 'Next Admission ID:')} <strong>{nextAuto}</strong>
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={applyingClassIds === cls.id || applyingClassIds === '__all__'}
                          onClick={() => handleBulkAssignClassIds(cls, idx)}
                          className="px-3 py-1.5 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 font-bold text-[11px] disabled:opacity-50"
                        >
                          {applyingClassIds === cls.id
                            ? tr('আপডেট হচ্ছে...', 'Updating...')
                            : countInCls > 0
                            ? tr(`আইডি জেনারেট (${formatNumberByLang(countInCls, lang)} জন)`, `Generate (${countInCls})`)
                            : tr('শিক্ষার্থীদের আইডি জেনারেট করুন', 'Generate IDs for Class')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* TAB 3: Modern Fees, Exam Types, Grading Scale & Lifetime Sessions */}
      {tab === 'fees_exams' && (
        <div className="space-y-6">
          {/* Fee Amounts */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-bold text-sm">
                {tr('নির্ধারিত ফি ও জরিমানার হার', 'Standard Fee & Fine Configuration')}
              </h2>
              <button
                type="button"
                onClick={() => commitSettings(settingsDraft)}
                className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                {t('save')}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 text-xs">
              {(
                [
                  { key: 'admissionFee', bn: 'ভর্তি ফি', en: 'Admission Fee' },
                  { key: 'monthlyFee', bn: 'সাধারণ মাসিক ফি', en: 'Standard Monthly Fee' },
                  { key: 'residentialMonthlyFee', bn: 'আবাসিক মাসিক ফি', en: 'Residential Monthly Fee' },
                  { key: 'nonResidentialMonthlyFee', bn: 'অনাবাসিক মাসিক ফি', en: 'Non-Residential Monthly Fee' },
                  { key: 'firstTermExamFee', bn: '১ম সাময়িক পরীক্ষা ফি', en: '1st Term Exam Fee' },
                  { key: 'secondTermExamFee', bn: '২য় সাময়িক পরীক্ষা ফি', en: '2nd Term Exam Fee' },
                  { key: 'annualExamFee', bn: 'বার্ষিক পরীক্ষা ফি', en: 'Annual Exam Fee' },
                  { key: 'renewalFee', bn: 'নবায়ন ফি', en: 'Renewal Fee' },
                  { key: 'tourFee', bn: 'ভ্রমণ ফি', en: 'Study Tour Fee' },
                  { key: 'lateFinePerDay', bn: 'দৈনিক বিলম্ব জরিমানা', en: 'Daily Late Fine' },
                  { key: 'lateFineGraceDay', bn: 'জরিমানা শুরু (মাসের দিন)', en: 'Fine After Day of Month' },
                ] as Array<{ key: Exclude<keyof FeeConfig, 'classFeeConfigs'>; bn: string; en: string }>
              ).map((item) => (
                <div key={item.key} className="erp-hover-card p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <label className="block font-semibold mb-1.5">{tr(item.bn, item.en)}</label>
                  <input
                    type="number"
                    min={item.key === 'lateFineGraceDay' ? 1 : 0}
                    max={item.key === 'lateFineGraceDay' ? 28 : undefined}
                    value={
                      settingsDraft.feeConfig[item.key] ??
                      (item.key === 'lateFineGraceDay' ? 10 : 0)
                    }
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        feeConfig: {
                          ...settingsDraft.feeConfig,
                          [item.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums font-semibold"
                  />
                </div>
              ))}
            </div>

            {/* Class-Wise Fee & Fine Rates Matrix */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm flex items-center gap-2 text-teal-800 dark:text-teal-300">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    {tr('শ্রেণিভিত্তিক নির্ধারিত ফি ও জরিমানার হার', 'Class-Wise Fee & Late Fine Rates')}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr(
                      'প্রতিটি শ্রেণির জন্য আলাদা পরীক্ষার ফি, মাসিক ফি, ভর্তি ফি ও জরিমানার হার নির্ধারণ করুন। খালি রাখলে উপরের ডিফল্ট হার প্রযোজ্য হবে এবং ফি কালেকশনে শ্রেণি অনুযায়ী স্বয়ংক্রিয়ভাবে হিসাব আসবে।',
                      'Set custom exam fees, monthly fees, admission fees, and late fine rates per class. Empty fields inherit the global defaults above and auto-populate in Fee Collection.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextMap: Record<string, ClassFeeConfig> = {
                        ...(settingsDraft.feeConfig.classFeeConfigs || {}),
                      };
                      settingsDraft.classes.forEach((c) => {
                        const existing = nextMap[c.id] || {};
                        nextMap[c.id] = {
                          admissionFee: existing.admissionFee ?? settingsDraft.feeConfig.admissionFee,
                          monthlyFee: existing.monthlyFee ?? settingsDraft.feeConfig.monthlyFee,
                          residentialMonthlyFee: existing.residentialMonthlyFee ?? settingsDraft.feeConfig.residentialMonthlyFee,
                          nonResidentialMonthlyFee: existing.nonResidentialMonthlyFee ?? settingsDraft.feeConfig.nonResidentialMonthlyFee,
                          firstTermExamFee: existing.firstTermExamFee ?? settingsDraft.feeConfig.firstTermExamFee,
                          secondTermExamFee: existing.secondTermExamFee ?? settingsDraft.feeConfig.secondTermExamFee,
                          annualExamFee: existing.annualExamFee ?? settingsDraft.feeConfig.annualExamFee,
                          renewalFee: existing.renewalFee ?? settingsDraft.feeConfig.renewalFee,
                          tourFee: existing.tourFee ?? settingsDraft.feeConfig.tourFee,
                          lateFinePerDay: existing.lateFinePerDay ?? settingsDraft.feeConfig.lateFinePerDay,
                          lateFineGraceDay: existing.lateFineGraceDay ?? (settingsDraft.feeConfig.lateFineGraceDay ?? 10),
                        };
                      });
                      setSettingsDraft({
                        ...settingsDraft,
                        feeConfig: {
                          ...settingsDraft.feeConfig,
                          classFeeConfigs: nextMap,
                        },
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 text-[11px] font-bold hover:bg-teal-50 dark:hover:bg-teal-950/40"
                  >
                    {tr('সকল শ্রেণিতে ডিফল্ট বসান', 'Fill Defaults to All')}
                  </button>
                  <button
                    type="button"
                    onClick={() => commitSettings(settingsDraft)}
                    className="erp-hover-btn px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {tr('শ্রেণিভিত্তিক ফি সংরক্ষণ', 'Save Class Fees')}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-left font-bold text-slate-600 dark:text-slate-300">
                      <th className="py-2.5 px-3 sticky left-0 bg-slate-50 dark:bg-slate-800 z-10 min-w-[130px]">
                        {tr('শ্রেণির নাম', 'Class')}
                      </th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('ভর্তি ফি', 'Admission')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('মাসিক (সাধারণ)', 'Monthly')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('আবাসিক মাসিক', 'Residential')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('অনাবাসিক মাসিক', 'Non-Res.')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('১ম সাময়িক', '1st Term')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('২য় সাময়িক', '2nd Term')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('বার্ষিক পরীক্ষা', 'Annual Exam')}</th>
                      <th className="py-2 px-2 min-w-[74px]">{tr('নবায়ন', 'Renewal')}</th>
                      <th className="py-2 px-2 min-w-[74px]">{tr('ভ্রমণ', 'Tour')}</th>
                      <th className="py-2 px-2 min-w-[78px]">{tr('দৈনিক জরিমানা', 'Fine/Day')}</th>
                      <th className="py-2 px-2 min-w-[74px]">{tr('মুক্ত দিন', 'Grace Day')}</th>
                      <th className="py-2 px-2 text-right">{tr('রিসেট', 'Reset')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {settingsDraft.classes.map((cls) => {
                      const clsOverride = settingsDraft.feeConfig.classFeeConfigs?.[cls.id] || {};
                      const hasAnyCustom = Object.values(clsOverride).some(
                        (v) => typeof v === 'number' && Number.isFinite(v)
                      );
                      const cols: Array<{
                        field: keyof ClassFeeConfig;
                        defVal: number;
                        min?: number;
                        max?: number;
                      }> = [
                        { field: 'admissionFee', defVal: settingsDraft.feeConfig.admissionFee },
                        { field: 'monthlyFee', defVal: settingsDraft.feeConfig.monthlyFee },
                        { field: 'residentialMonthlyFee', defVal: settingsDraft.feeConfig.residentialMonthlyFee },
                        { field: 'nonResidentialMonthlyFee', defVal: settingsDraft.feeConfig.nonResidentialMonthlyFee },
                        { field: 'firstTermExamFee', defVal: settingsDraft.feeConfig.firstTermExamFee },
                        { field: 'secondTermExamFee', defVal: settingsDraft.feeConfig.secondTermExamFee },
                        { field: 'annualExamFee', defVal: settingsDraft.feeConfig.annualExamFee },
                        { field: 'renewalFee', defVal: settingsDraft.feeConfig.renewalFee },
                        { field: 'tourFee', defVal: settingsDraft.feeConfig.tourFee },
                        { field: 'lateFinePerDay', defVal: settingsDraft.feeConfig.lateFinePerDay },
                        {
                          field: 'lateFineGraceDay',
                          defVal: settingsDraft.feeConfig.lateFineGraceDay ?? 10,
                          min: 1,
                          max: 28,
                        },
                      ];

                      const updateClassField = (field: keyof ClassFeeConfig, rawVal: string) => {
                        const prevMap = settingsDraft.feeConfig.classFeeConfigs || {};
                        const nextRow: ClassFeeConfig = { ...(prevMap[cls.id] || {}) };
                        if (rawVal.trim() === '') {
                          delete nextRow[field];
                        } else {
                          const num = Number(rawVal);
                          if (!Number.isNaN(num) && num >= 0) {
                            nextRow[field] = num;
                          }
                        }
                        const nextMap = { ...prevMap };
                        if (Object.keys(nextRow).length === 0) {
                          delete nextMap[cls.id];
                        } else {
                          nextMap[cls.id] = nextRow;
                        }
                        setSettingsDraft({
                          ...settingsDraft,
                          feeConfig: {
                            ...settingsDraft.feeConfig,
                            classFeeConfigs: nextMap,
                          },
                        });
                      };

                      return (
                        <tr key={cls.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="py-2 px-3 sticky left-0 bg-white dark:bg-slate-900 font-bold border-r border-slate-100 dark:border-slate-800">
                            <span className="block truncate">{tr(cls.nameBn, cls.nameEn)}</span>
                            <span
                              className={`text-[9.5px] font-semibold ${
                                hasAnyCustom ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                              }`}
                            >
                              {hasAnyCustom ? tr('কাস্টম হার সক্রিয়', 'Custom rates') : tr('ডিফল্ট হার', 'Default')}
                            </span>
                          </td>
                          {cols.map((col) => {
                            const val = clsOverride[col.field];
                            const isCustom = typeof val === 'number' && Number.isFinite(val);
                            return (
                              <td key={col.field} className="py-1.5 px-1.5">
                                <input
                                  type="number"
                                  min={col.min ?? 0}
                                  max={col.max}
                                  value={isCustom ? val : ''}
                                  placeholder={String(col.defVal)}
                                  onChange={(e) => updateClassField(col.field, e.target.value)}
                                  className={`w-full px-2 py-1 rounded-md border text-xs tabular-nums transition-colors ${
                                    isCustom
                                      ? 'border-teal-500/70 bg-teal-50/50 dark:bg-teal-950/30 font-bold text-teal-900 dark:text-teal-200'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                                  }`}
                                />
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-2 text-right">
                            <button
                              type="button"
                              disabled={!hasAnyCustom}
                              onClick={() => {
                                const prevMap = { ...(settingsDraft.feeConfig.classFeeConfigs || {}) };
                                delete prevMap[cls.id];
                                setSettingsDraft({
                                  ...settingsDraft,
                                  feeConfig: {
                                    ...settingsDraft.feeConfig,
                                    classFeeConfigs: prevMap,
                                  },
                                });
                              }}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-500 hover:text-rose-600 disabled:opacity-30"
                              title={tr('ডিফল্ট হারে ফেরান', 'Reset to default')}
                            >
                              {tr('রিসেট', 'Reset')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Lifetime Academic Sessions */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr('বর্তমান শিক্ষাবর্ষ (আজীবন)', 'Current Academic Session (Lifetime)')}
                </label>
                <select
                  value={settingsDraft.currentSession}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, currentSession: e.target.value })}
                  className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                >
                  {lifetimeSessions.map((s) => (
                    <option key={s} value={s}>
                      {formatNumberByLang(s, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={newSession}
                  onChange={(e) => setNewSession(e.target.value)}
                  placeholder={tr('নতুন বছর (যেমন: ২০৪৫)', 'Custom Year e.g. 2045')}
                  className="w-44 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newSession.trim();
                    if (!trimmed) return;
                    const updated = generateLifetimeSessions([...settingsDraft.sessions, trimmed]);
                    commitSettings({
                      ...settingsDraft,
                      sessions: updated,
                      currentSession: trimmed,
                    });
                    setNewSession('');
                  }}
                  className="erp-hover-btn px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('শিক্ষাবর্ষ যোগ', 'Add Session')}
                </button>
              </div>
            </div>
          </div>

          {/* Modern Exam Types & Grading Scale Editor */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Exam Types */}
            <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                {tr('পরীক্ষার ধরন ব্যবস্থাপনা', 'Exam Types Manager')}
              </h3>
              <div className="space-y-2">
                {(settingsDraft.examTypes || []).map((ex) => {
                  const isEditing = editingExamId === ex.id;
                  return (
                    <div
                      key={ex.id}
                      className="erp-hover-card p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            value={editExamForm.nameBn}
                            onChange={(e) => setEditExamForm({ ...editExamForm, nameBn: e.target.value })}
                            placeholder={tr('বাংলা নাম', 'Bangla Name')}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <input
                            value={editExamForm.nameEn}
                            onChange={(e) => setEditExamForm({ ...editExamForm, nameEn: e.target.value })}
                            placeholder={tr('ইংরেজি নাম', 'English Name')}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingExamId(null)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700"
                            >
                              {t('cancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveExamEdit(ex.id)}
                              className="px-3 py-1 rounded-lg bg-teal-700 text-white font-semibold"
                            >
                              {t('save')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-bold">{tr(ex.nameBn, ex.nameEn)}</p>
                            <p className="text-[11px] text-slate-500">{tr(ex.nameEn, ex.nameBn)}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExamId(ex.id);
                                setEditExamForm({ nameBn: ex.nameBn, nameEn: ex.nameEn });
                              }}
                              className="p-1.5 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExamType(ex.id)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
                <input
                  value={newExamBn}
                  onChange={(e) => setNewExamBn(e.target.value)}
                  placeholder={tr('পরীক্ষার নাম (বাংলা)', 'Exam Type (Bangla)')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  value={newExamEn}
                  onChange={(e) => setNewExamEn(e.target.value)}
                  placeholder={tr('পরীক্ষার নাম (ইংরেজি)', 'Exam Type (English)')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddExamType}
                  className="erp-hover-btn w-full py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('নতুন পরীক্ষা যোগ করুন', 'Add Exam Type')}
                </button>
              </div>
            </div>

            {/* Grading Scale */}
            <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Award className="w-4 h-4 text-teal-600" />
                  {tr('আধুনিক গ্রেডিং ও জিপিএ স্কেল', 'Grading & GPA Scale')}
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSettingsDraft({ ...settingsDraft, gradingScale: DEFAULT_GRADING_SCALE })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {tr('ডিফল্ট', 'Reset')}
                  </button>
                  <button
                    type="button"
                    onClick={() => commitSettings(settingsDraft)}
                    className="px-3.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Save className="w-3 h-3" />
                    {t('save')}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-left">
                      <th className="py-2 pr-2">{tr('লেটার গ্রেড', 'Grade')}</th>
                      <th className="py-2 pr-2">{tr('সর্বনিম্ন %', 'Min %')}</th>
                      <th className="py-2 pr-2">{tr('সর্বোচ্চ %', 'Max %')}</th>
                      <th className="py-2">{tr('জিপিএ পয়েন্ট', 'GPA Point')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {settingsDraft.gradingScale.map((row, idx) => (
                      <tr key={`${row.grade}_${idx}`}>
                        <td className="py-2 pr-2">
                          <input
                            value={row.grade}
                            onChange={(e) => handleGradeChange(idx, 'grade', e.target.value)}
                            className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.minPercent}
                            onChange={(e) => handleGradeChange(idx, 'minPercent', e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="number"
                            step="0.01"
                            value={row.maxPercent}
                            onChange={(e) => handleGradeChange(idx, 'maxPercent', e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                          />
                        </td>
                        <td className="py-2">
                          <input
                            type="number"
                            step="0.1"
                            value={row.gpa}
                            onChange={(e) => handleGradeChange(idx, 'gpa', e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums font-semibold"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: World Language Selector & Live Theme Builder */}
      {tab === 'theme' && (
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm">{t('languageLabel')}</h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tr('পতাকাসহ বিশ্বের যেকোনো ভাষা (অনলাইন ও অফলাইন)', 'Any world language with country flag (Online & Offline)')}
                </span>
              </div>

              <LanguageSelector compact={false} className="w-full justify-between py-2.5 px-3.5" />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {WORLD_LANGUAGES.slice(0, 8).map((item) => {
                  const isActive = lang.toLowerCase() === item.code.toLowerCase();
                  const readyOffline = item.builtinOffline || isLanguageCachedOffline(item.code);
                  const blockedOffline = !isOnline && !readyOffline;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      disabled={blockedOffline}
                      onClick={() => setLanguage(item.code)}
                      className={`erp-hover-btn px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                        isActive
                          ? 'border-teal-600 bg-teal-700 text-white'
                          : blockedOffline
                          ? 'border-slate-200 dark:border-slate-800 opacity-45 cursor-not-allowed'
                          : 'border-slate-200 dark:border-slate-700 hover:border-teal-500'
                      }`}
                    >
                      <CountryFlagIcon countryCode={item.countryCode} size={20} />
                      <span className="text-xs font-semibold truncate">{item.nativeName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-bold text-sm">{t('themeSettings')}</h3>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      commitSettings({
                        ...settingsDraft,
                        themeConfig: { ...settingsDraft.themeConfig, mode: m },
                      })
                    }
                    className={`erp-hover-btn py-2.5 rounded-xl border text-xs font-semibold ${
                      settingsDraft.themeConfig.mode === m
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m === 'light' ? t('lightMode') : m === 'dark' ? t('darkMode') : t('systemMode')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Theme Color Presets */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <h3 className="font-bold text-xs text-slate-600 dark:text-slate-300">
              {tr('প্রস্তুতকৃত কালার থিম (তাৎক্ষণিক পরিবর্তন)', 'Curated Theme Palettes (Instant Live Preview)')}
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setSettingsDraft({
                      ...settingsDraft,
                      themeConfig: {
                        ...settingsDraft.themeConfig,
                        primaryColor: preset.primary,
                        secondaryColor: preset.secondary,
                        backgroundColor: preset.bg,
                      },
                    })
                  }
                  className="erp-hover-card flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-white/60 shadow-sm"
                    style={{ background: `linear-gradient(135deg, ${preset.primary}, ${preset.secondary})` }}
                  />
                  {tr(preset.nameBn, preset.nameEn)}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">
                {tr('প্রাথমিক (প্রাইমারি) রঙ', 'Primary Accent Color')}
              </label>
              <input
                type="color"
                value={settingsDraft.themeConfig.primaryColor}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    themeConfig: { ...settingsDraft.themeConfig, primaryColor: e.target.value },
                  })
                }
                className="w-full h-10 rounded-lg cursor-pointer"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {tr('দ্বিতীয় (সেকেন্ডারি) রঙ', 'Secondary Accent Color')}
              </label>
              <input
                type="color"
                value={settingsDraft.themeConfig.secondaryColor}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    themeConfig: { ...settingsDraft.themeConfig, secondaryColor: e.target.value },
                  })
                }
                className="w-full h-10 rounded-lg cursor-pointer"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {tr('ব্যাকগ্রাউন্ড স্টাইল', 'Background Style')}
              </label>
              <select
                value={settingsDraft.themeConfig.styleType}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    themeConfig: {
                      ...settingsDraft.themeConfig,
                      styleType: e.target.value as 'single' | 'gradient' | 'image',
                    },
                  })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="single">{tr('সলিড পরিচ্ছন্ন', 'Clean Solid')}</option>
                <option value="gradient">{tr('মসৃণ গ্রেডিয়েন্ট', 'Soft Gradient')}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {tr(
                  `ফন্টের আকার (${formatNumberByLang(settingsDraft.themeConfig.fontSizeScale, lang)} গুণ)`,
                  `Font Scale (${settingsDraft.themeConfig.fontSizeScale}x)`
                )}
              </label>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.05}
                value={settingsDraft.themeConfig.fontSizeScale}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    themeConfig: { ...settingsDraft.themeConfig, fontSizeScale: Number(e.target.value) },
                  })
                }
                className="w-full mt-2"
              />
            </div>
            <div className="flex flex-col justify-between gap-2">
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.themeConfig.reducedMotion}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      themeConfig: { ...settingsDraft.themeConfig, reducedMotion: e.target.checked },
                    })
                  }
                />
                {tr('অ্যানিমেশন কমান', 'Reduced Motion')}
              </label>

              <label className="erp-hover-btn cursor-pointer px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-center font-semibold hover:bg-teal-50 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5 inline mr-1.5" />
                {tr('ছবি থেকে থিম রঙ নিন', 'Extract Theme from Image')}
                <input type="file" accept="image/*" className="hidden" onChange={handleThemeImageUpload} />
              </label>
            </div>
          </div>

          {/* Bangla & Application Font Selector */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {tr('বাংলা ও অ্যাপ্লিকেশন ফন্ট নির্বাচন (পুরো অ্যাপ ও ডকুমেন্ট)', 'Bangla & Application Font Style (Entire App & Documents)')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tr(
                    'পছন্দের বাংলা ফন্ট সিলেক্ট করলে ড্যাশবোর্ড, প্রশ্নপত্র, ওএমআর শিট, সনদপত্র ও রশিদসহ পুরো অ্যাপ্লিকেশনের ফন্ট স্বয়ংক্রিয়ভাবে পরিবর্তিত হবে।',
                    'Selecting a font updates the entire application, question papers, OMR sheets, certificates, and receipts immediately.'
                  )}
                </p>
              </div>
              <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                {tr('সক্রিয় ফন্ট:', 'Active:')}{' '}
                {(() => {
                  const activeFont =
                    BANGLA_FONT_CATALOG.find(
                      (f) => f.id === (settingsDraft.themeConfig.fontFamily || 'hind_siliguri')
                    ) || BANGLA_FONT_CATALOG[0];
                  return tr(activeFont.nameBn, activeFont.nameEn);
                })()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {BANGLA_FONT_CATALOG.map((font) => {
                const isSelected = (settingsDraft.themeConfig.fontFamily || 'hind_siliguri') === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => {
                      const nextSettings: ErpSettings = {
                        ...settingsDraft,
                        themeConfig: {
                          ...settingsDraft.themeConfig,
                          fontFamily: font.id,
                        },
                      };
                      setSettingsDraft(nextSettings);
                      commitSettings(nextSettings);
                    }}
                    className={`erp-hover-card text-left p-3.5 rounded-2xl border transition-all ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-500/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {tr(font.nameBn, font.nameEn)}
                        </p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {tr(font.styleNoteBn, font.styleNoteEn)}
                        </p>
                      </div>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <p
                      className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug"
                      style={{ fontFamily: font.cssStack }}
                    >
                      আত-তাদরিস উসমানিয়া নিসওয়ান মাদরাসা — সোনালি ভবিষ্যতের পথে
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() =>
                commitSettings({
                  ...settingsDraft,
                  themeConfig: DEFAULT_SETTINGS.themeConfig,
                })
              }
              className="erp-hover-btn px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tr('ডিফল্ট থিম ফিরিয়ে আনুন', 'Restore Default Theme')}
            </button>
            <button
              type="button"
              onClick={() => commitSettings(settingsDraft)}
              className="erp-hover-btn px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              {t('save')}
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: Security, Devices & Audit Logs */}
      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm">
              {tr('অনুমোদিত ডিভাইসসমূহ', 'Trusted Admin Devices')} (
              {formatNumberByLang(adminDevices.length, lang)})
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {adminDevices.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{d.deviceName}</p>
                    <p className="text-[11px] text-slate-500 truncate max-w-[220px]">{d.userAgent}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {tr('সর্বশেষ প্রবেশ:', 'Last login:')}{' '}
                      {formatNumberByLang(d.lastLoginAt.slice(0, 16).replace('T', ' '), lang)} ·{' '}
                      {d.status === 'trusted' ? tr('বিশ্বস্ত', 'Trusted') : tr('বাতিল', 'Revoked')}
                    </p>
                  </div>
                  {d.status === 'trusted' && (
                    <button
                      onClick={() => revokeAdminDevice(d.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-1"
                    >
                      <MonitorOff className="w-3 h-3" />
                      {tr('বাতিল করুন', 'Revoke')}
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 text-xs space-y-1">
              <p className="font-bold">{tr('ডাটাবেজ সারসংক্ষেপ', 'Database Health Summary')}</p>
              <p className="text-slate-500 tabular-nums">
                {tr(
                  `শিক্ষার্থী: ${formatNumberByLang(students.length, lang)} · ফি রশিদ: ${formatNumberByLang(feeTransactions.length, lang)} · হিসাব: ${formatNumberByLang(financialEntries.length, lang)}`,
                  `Students: ${students.length} · Fee Receipts: ${feeTransactions.length} · Ledger Entries: ${financialEntries.length}`
                )}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm">{tr('অডিট লগ ইতিহাস', 'System Audit Logs')}</h2>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      <span className="text-teal-700 dark:text-teal-400 mr-1.5">[{log.action}]</span>
                      {log.summary}
                    </p>
                    <p className="text-[11px] text-slate-400">{log.actorEmail}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {formatNumberByLang(log.timestamp.slice(0, 16).replace('T', ' '), lang)}
                  </span>
                </div>
              ))}
              {auditLogs.length === 0 && <p className="text-slate-400 py-6 text-center">{t('noData')}</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Encrypted Backup & Restore */}
      {tab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Download className="w-4 h-4 text-teal-600" />
              {t('exportBackup')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr(
                'সুরক্ষিত এনক্রিপশন ও অখণ্ডতা যাচাইসহ সম্পূর্ণ ডাটাবেজ ডাউনলোড করুন।',
                'Download AES-encrypted backup package (.atunm) with SHA-256 integrity checksum.'
              )}
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr('গোপন পাসফ্রেজ (কমপক্ষে ৬ অক্ষর)', 'Encryption Passphrase (min 6 chars)')}
              </label>
              <input
                type="password"
                value={backupPassphrase}
                onChange={(e) => setBackupPassphrase(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={handleExportBackup}
              className="erp-hover-btn w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t('exportBackup')}
            </button>
          </div>

          <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Upload className="w-4 h-4 text-sky-600" />
              {t('importBackup')}
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr('ব্যাকআপ ফাইল নির্বাচন করুন', 'Select Backup File (.atunm)')}
              </label>
              <input
                type="file"
                accept=".atunm,.json"
                onChange={handleRestoreFileChange}
                className="w-full text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr('পাসফ্রেজ', 'Passphrase')}
                </label>
                <input
                  type="password"
                  value={restorePassphrase}
                  onChange={(e) => setRestorePassphrase(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr('রিস্টোর পদ্ধতি', 'Restore Mode')}
                </label>
                <select
                  value={restoreMode}
                  onChange={(e) => setRestoreMode(e.target.value as 'merge' | 'replace')}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="merge">{tr('নিরাপদে সমন্বয়', 'Merge Safely')}</option>
                  <option value="replace">{tr('সম্পূর্ণ প্রতিস্থাপন', 'Replace Existing')}</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={restoring || !restoreFileText}
              onClick={handleExecuteRestore}
              className="erp-hover-btn w-full py-2.5 rounded-xl bg-sky-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              {restoring ? t('loading') : t('importBackup')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
