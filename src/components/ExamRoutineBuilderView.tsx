import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  Copy,
  Download,
  FilePlus2,
  MousePointerClick,
  Palette,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { useVisualDocStudio } from '../hooks/useVisualDocStudio';
import {
  ClassItem,
  DocumentCustomConfig,
  ExamRoutine,
  ExamRoutineCell,
  ExamRoutineRow,
  LanguageCode,
} from '../types/erp';
import { exportElementAsPng, exportElementsAsPdf, formatNumberByLang } from '../utils/imageAndExport';
import { generateLifetimeSessions, getBanglaDate, getHijriDate, toBnDigits } from '../utils/trilingualCalendar';
import { CustomDocBlocksLayer } from './CustomDocBlocksLayer';
import { MadrasaLogoMark } from './SplashScreen';
import { VisualElementInspector } from './VisualElementInspector';

const COLOR_PRESETS: Array<{ labelBn: string; labelEn: string; primary: string; accent: string; headerBg: string }> = [
  { labelBn: 'এমেরাল্ড টিল', labelEn: 'Emerald Teal', primary: '#0F4C5C', accent: '#0B6B53', headerBg: '#0F766E' },
  { labelBn: 'রয়্যাল নেভি', labelEn: 'Royal Navy', primary: '#0D3B8E', accent: '#D97706', headerBg: '#1E3A8A' },
  { labelBn: 'মেরুন গোল্ড', labelEn: 'Maroon Gold', primary: '#580830', accent: '#B45309', headerBg: '#7F1D1D' },
  { labelBn: 'গাঢ় সবুজ', labelEn: 'Deep Green', primary: '#065F46', accent: '#CA8A04', headerBg: '#047857' },
  { labelBn: 'ক্লাসিক চারকোল', labelEn: 'Classic Charcoal', primary: '#1E293B', accent: '#475569', headerBg: '#334155' },
];

const WEEKDAYS_FULL_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const WEEKDAYS_FULL_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DEFAULT_INSTRUCTIONS_BN = [
  'পরীক্ষা শুরুর কমপক্ষে ১৫ মিনিট পূর্বে পরীক্ষার হলে নিজ আসন গ্রহণ করতে হবে।',
  'প্রবেশপত্র ও প্রয়োজনীয় কলম/সামগ্রী ব্যতীত কোনো বই, খাতা বা ইলেকট্রনিক ডিভাইস সঙ্গে আনা যাবে না।',
  'মাদরাসার সকল বকেয়া বেতন ও পরীক্ষার ফি পরিশোধ করে অফিস থেকে প্রবেশপত্র সংগ্রহ করতে হবে।',
  'পরীক্ষাকালীন পূর্ণ ইসলামী শালীনতা, পর্দা ও শৃঙ্খলা বজায় রাখা বাধ্যতামূলক।',
];

const DEFAULT_INSTRUCTIONS_EN = [
  'Examinees must take their seats in the exam hall at least 15 minutes before start time.',
  'Only Admit Card and permitted stationery are allowed; books or electronic devices are prohibited.',
  'All pending tuition and examination fees must be cleared to collect the Admit Card.',
  'Strict adherence to Islamic dress code, modesty, and examination discipline is mandatory.',
];

const DEFAULT_ROUTINE_DESIGN: DocumentCustomConfig = {
  templateVariant: 'modern_color',
  showWatermark: true,
  showBorder: true,
  fontScale: 1,
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function addDaysIso(isoDate: string, daysToAdd: number): string {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10);
  base.setDate(base.getDate() + daysToAdd);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function nextNonFridayIso(isoDate: string): string {
  let cursor = isoDate;
  for (let i = 0; i < 7; i++) {
    const dt = new Date(`${cursor}T00:00:00`);
    if (!Number.isNaN(dt.getTime()) && dt.getDay() !== 5) return cursor;
    cursor = addDaysIso(cursor, 1);
  }
  return cursor;
}

function formatRoutineDateParts(isoDate: string, lang: LanguageCode) {
  if (!isoDate) {
    return {
      gregFormatted: '—',
      weekday: '',
      hijriLine: '',
      banglaLine: '',
    };
  }
  const dt = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(dt.getTime())) {
    return {
      gregFormatted: isoDate,
      weekday: '',
      hijriLine: '',
      banglaLine: '',
    };
  }
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = String(dt.getFullYear());
  const rawGreg = `${dd}/${mm}/${yyyy}`;
  const gregFormatted = lang === 'bn' ? toBnDigits(rawGreg) : rawGreg;
  const weekday = lang === 'bn' ? WEEKDAYS_FULL_BN[dt.getDay()] : WEEKDAYS_FULL_EN[dt.getDay()];
  const hj = getHijriDate(dt);
  const bg = getBanglaDate(dt);
  const hijriLine =
    lang === 'bn'
      ? `${toBnDigits(hj.day)} ${hj.monthBn} ${toBnDigits(hj.year)} হি.`
      : `${hj.day} ${hj.monthEn} ${hj.year} AH`;
  const banglaLine =
    lang === 'bn'
      ? `${toBnDigits(bg.day)} ${bg.monthBn} ${toBnDigits(bg.year)} ব.`
      : `${bg.day} ${bg.monthEn}`;

  return { gregFormatted, weekday, hijriLine, banglaLine };
}

function pxStyle(customPx?: number): React.CSSProperties | undefined {
  return customPx !== undefined ? { fontSize: `${customPx}px` } : undefined;
}

function createDraftRoutine(
  classes: ClassItem[],
  examTypes: Array<{ id: string; nameBn: string; nameEn: string }>,
  defaultSession: string
): ExamRoutine {
  const activeClasses = classes.filter((c) => c.active);
  const pickedClasses = (activeClasses.length > 0 ? activeClasses : classes).slice(0, 6);
  const firstExam = examTypes[0] || {
    id: 'first_term',
    nameBn: 'প্রথম সাময়িক পরীক্ষা',
    nameEn: 'First Term Examination',
  };

  const todayIso = nextNonFridayIso(new Date().toISOString().slice(0, 10));
  const maxSubjects = Math.min(5, Math.max(3, ...pickedClasses.map((c) => c.subjects.length)));
  const rows: ExamRoutineRow[] = [];
  let cursorDate = todayIso;

  for (let i = 0; i < maxSubjects; i++) {
    cursorDate = nextNonFridayIso(cursorDate);
    const cells: Record<string, ExamRoutineCell> = {};
    pickedClasses.forEach((cls) => {
      const sub = cls.subjects[i];
      if (sub) {
        cells[cls.id] = {
          subjectId: sub.id,
          subjectBn: sub.nameBn,
          subjectEn: sub.nameEn,
        };
      }
    });
    rows.push({
      id: makeId('rrow'),
      examDate: cursorDate,
      timeSlotBn: 'সকাল ১০:০০ – দুপুর ১:০০',
      timeSlotEn: '10:00 AM – 01:00 PM',
      cells,
    });
    cursorDate = addDaysIso(cursorDate, 1);
  }

  const now = new Date().toISOString();
  return {
    id: makeId('routine'),
    session: defaultSession,
    examTypeId: firstExam.id,
    examNameBn: firstExam.nameBn,
    examNameEn: firstExam.nameEn,
    shiftLabelBn: 'সকাল ১০:০০ ঘটিকা হইতে দুপুর ১:০০ ঘটিকা পর্যন্ত',
    shiftLabelEn: '10:00 AM to 01:00 PM',
    selectedClassIds: pickedClasses.map((c) => c.id),
    rows,
    instructionsBn: [...DEFAULT_INSTRUCTIONS_BN],
    instructionsEn: [...DEFAULT_INSTRUCTIONS_EN],
    designConfig: { ...DEFAULT_ROUTINE_DESIGN },
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

export const ExamRoutineBuilderView: React.FC = () => {
  const {
    institution,
    settings,
    examRoutines,
    saveExamRoutine,
    deleteExamRoutine,
    tr,
    t,
    lang,
    notify,
  } = useErp();

  const activeRoutines = useMemo(
    () =>
      examRoutines
        .filter((r) => !r.isDeleted)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [examRoutines]
  );

  const lifetimeSessions = useMemo(
    () => generateLifetimeSessions(settings.sessions, 2020, 15),
    [settings.sessions]
  );

  const defaultSession = settings.sessions[0] || String(new Date().getFullYear());

  const [routine, setRoutine] = useState<ExamRoutine>(() =>
    createDraftRoutine(settings.classes, settings.examTypes, defaultSession)
  );
  const [hasLoadedSaved, setHasLoadedSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'element' | 'theme'>('element');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [previewZoom, setPreviewZoom] = useState<number>(85);
  const [showTrilingualDates, setShowTrilingualDates] = useState<boolean>(true);
  const [showRowTimeCol, setShowRowTimeCol] = useState<boolean>(false);
  const [autoStartDate, setAutoStartDate] = useState<string>(() =>
    nextNonFridayIso(new Date().toISOString().slice(0, 10))
  );
  const [builderCollapsed, setBuilderCollapsed] = useState(false);
  const [newInstruction, setNewInstruction] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Load most recent saved routine on initial arrival if available
  useEffect(() => {
    if (!hasLoadedSaved && activeRoutines.length > 0) {
      setRoutine(activeRoutines[0]);
      setHasLoadedSaved(true);
    }
  }, [activeRoutines, hasLoadedSaved]);

  const design: DocumentCustomConfig = routine.designConfig || DEFAULT_ROUTINE_DESIGN;

  const updateDesign = (patch: Partial<DocumentCustomConfig>) => {
    setRoutine((prev) => ({
      ...prev,
      designConfig: { ...(prev.designConfig || DEFAULT_ROUTINE_DESIGN), ...patch },
    }));
  };

  const editingActive = editorOpen && !exporting;

  const studio = useVisualDocStudio({
    containerRef,
    editingActive,
    elementEdits: design.elementEdits,
    customBlocks: design.customBlocks,
    onChange: (patch) => updateDesign(patch),
    tr,
    deps: [
      routine.id,
      routine.selectedClassIds.join(','),
      routine.rows.length,
      design.templateVariant,
      orientation,
      showTrilingualDates,
      showRowTimeCol,
      lang,
    ],
    onElementSelected: () => setInspectorTab('element'),
  });

  const selectedClasses = useMemo(() => {
    const map = new Map(settings.classes.map((c) => [c.id, c]));
    return routine.selectedClassIds.map((id) => map.get(id)).filter((c): c is ClassItem => Boolean(c));
  }, [settings.classes, routine.selectedClassIds]);

  const handleExamTypeChange = (examTypeId: string) => {
    const found = settings.examTypes.find((et) => et.id === examTypeId);
    setRoutine((prev) => ({
      ...prev,
      examTypeId,
      examNameBn: found ? found.nameBn : prev.examNameBn,
      examNameEn: found ? found.nameEn : prev.examNameEn,
    }));
  };

  const toggleClassSelection = (classId: string) => {
    setRoutine((prev) => {
      const exists = prev.selectedClassIds.includes(classId);
      const nextIds = exists
        ? prev.selectedClassIds.filter((id) => id !== classId)
        : settings.classes
            .map((c) => c.id)
            .filter((id) => id === classId || prev.selectedClassIds.includes(id));
      return { ...prev, selectedClassIds: nextIds };
    });
  };

  const selectClassPreset = (mode: 'active' | 'all' | 'clear') => {
    const nextIds =
      mode === 'active'
        ? settings.classes.filter((c) => c.active).map((c) => c.id)
        : mode === 'all'
        ? settings.classes.map((c) => c.id)
        : [];
    setRoutine((prev) => ({ ...prev, selectedClassIds: nextIds }));
  };

  const handleAutoPopulateSchedule = () => {
    if (selectedClasses.length === 0) {
      notify('error', tr('কমপক্ষে একটি শ্রেণি নির্বাচন করুন।', 'Select at least one class first.'));
      return;
    }
    const maxSubjects = Math.max(1, ...selectedClasses.map((c) => c.subjects.length));
    const newRows: ExamRoutineRow[] = [];
    let cursor = nextNonFridayIso(autoStartDate || new Date().toISOString().slice(0, 10));

    for (let i = 0; i < maxSubjects; i++) {
      cursor = nextNonFridayIso(cursor);
      const cells: Record<string, ExamRoutineCell> = {};
      selectedClasses.forEach((cls) => {
        const sub = cls.subjects[i];
        if (sub) {
          cells[cls.id] = {
            subjectId: sub.id,
            subjectBn: sub.nameBn,
            subjectEn: sub.nameEn,
          };
        }
      });
      newRows.push({
        id: makeId('rrow'),
        examDate: cursor,
        timeSlotBn: routine.shiftLabelBn || 'সকাল ১০:০০ – দুপুর ১:০০',
        timeSlotEn: routine.shiftLabelEn || '10:00 AM – 01:00 PM',
        cells,
      });
      cursor = addDaysIso(cursor, 1);
    }

    setRoutine((prev) => ({ ...prev, rows: newRows }));
    notify(
      'success',
      tr(
        'শ্রেণি ও বিষয় তালিকা অনুযায়ী স্বয়ংক্রিয়ভাবে রুটিন সাজানো হয়েছে (শুক্রবার বাদ দিয়ে)।',
        'Auto-scheduled subjects across selected classes (skipping Fridays).'
      )
    );
  };

  const handleAddRow = () => {
    const lastDate = routine.rows[routine.rows.length - 1]?.examDate || autoStartDate;
    const nextDate = nextNonFridayIso(addDaysIso(lastDate, 1));
    setRoutine((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: makeId('rrow'),
          examDate: nextDate,
          timeSlotBn: prev.shiftLabelBn || 'সকাল ১০:০০ – দুপুর ১:০০',
          timeSlotEn: prev.shiftLabelEn || '10:00 AM – 01:00 PM',
          cells: {},
        },
      ],
    }));
  };

  const updateRowField = (rowId: string, patch: Partial<ExamRoutineRow>) => {
    setRoutine((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    }));
  };

  const moveRow = (index: number, delta: -1 | 1) => {
    setRoutine((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.rows.length) return prev;
      const next = [...prev.rows];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, rows: next };
    });
  };

  const removeRow = (rowId: string) => {
    setRoutine((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== rowId),
    }));
  };

  const updateRowCellSubject = (rowId: string, classItem: ClassItem, subjectIdOrCustom: string) => {
    setRoutine((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => {
        if (r.id !== rowId) return r;
        const nextCells = { ...r.cells };
        if (subjectIdOrCustom === '') {
          delete nextCells[classItem.id];
        } else if (subjectIdOrCustom === '__CUSTOM__') {
          nextCells[classItem.id] = {
            subjectId: '__CUSTOM__',
            subjectBn: nextCells[classItem.id]?.subjectBn || tr('বিশেষ বিষয়', 'Custom Subject'),
            subjectEn: nextCells[classItem.id]?.subjectEn || 'Custom Subject',
          };
        } else {
          const found = classItem.subjects.find((s) => s.id === subjectIdOrCustom);
          if (found) {
            nextCells[classItem.id] = {
              subjectId: found.id,
              subjectBn: found.nameBn,
              subjectEn: found.nameEn,
            };
          }
        }
        return { ...r, cells: nextCells };
      }),
    }));
  };

  const updateCustomCellText = (rowId: string, classId: string, text: string) => {
    setRoutine((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => {
        if (r.id !== rowId) return r;
        const current = r.cells[classId] || { subjectId: '__CUSTOM__', subjectBn: '', subjectEn: '' };
        return {
          ...r,
          cells: {
            ...r.cells,
            [classId]: {
              ...current,
              subjectId: '__CUSTOM__',
              subjectBn: lang === 'bn' ? text : current.subjectBn || text,
              subjectEn: lang === 'en' ? text : current.subjectEn || text,
            },
          },
        };
      }),
    }));
  };

  const handleSaveRoutine = async () => {
    if (!routine.examNameBn.trim() && !routine.examNameEn.trim()) {
      notify('error', tr('পরীক্ষার নাম লিখুন।', 'Enter examination name.'));
      return;
    }
    if (routine.selectedClassIds.length === 0) {
      notify('error', tr('কমপক্ষে একটি শ্রেণি নির্বাচন করুন।', 'Select at least one class.'));
      return;
    }
    setSaving(true);
    try {
      const payload: ExamRoutine = {
        ...routine,
        updatedAt: new Date().toISOString(),
        createdAt: routine.createdAt || new Date().toISOString(),
      };
      await saveExamRoutine(payload);
      setRoutine(payload);
      notify('success', tr('পরীক্ষার রুটিন ও ডিজাইন সংরক্ষিত হয়েছে।', 'Exam routine & design saved!'));
    } catch {
      notify('error', tr('রুটিন সংরক্ষণে সমস্যা হয়েছে।', 'Failed to save exam routine.'));
    } finally {
      setSaving(false);
    }
  };

  const handleNewRoutine = () => {
    const draft = createDraftRoutine(settings.classes, settings.examTypes, defaultSession);
    setRoutine(draft);
    studio.clearSelection();
    notify('info', tr('নতুন পরীক্ষার রুটিন তৈরি শুরু হয়েছে।', 'Started a fresh exam routine draft.'));
  };

  const handleDuplicateRoutine = () => {
    const now = new Date().toISOString();
    setRoutine((prev) => ({
      ...prev,
      id: makeId('routine'),
      examNameBn: `${prev.examNameBn} (কপি)`,
      examNameEn: `${prev.examNameEn} (Copy)`,
      createdAt: now,
      updatedAt: now,
    }));
    notify('info', tr('বর্তমান রুটিনের কপি তৈরি হয়েছে। সংরক্ষণ করুন।', 'Created a duplicate copy. Click Save to store.'));
  };

  const handleDeleteRoutine = async (id: string) => {
    await deleteExamRoutine(id);
    if (routine.id === id) {
      const remaining = activeRoutines.filter((r) => r.id !== id);
      if (remaining.length > 0) {
        setRoutine(remaining[0]);
      } else {
        setRoutine(createDraftRoutine(settings.classes, settings.examTypes, defaultSession));
      }
    }
    notify('info', tr('রুটিন মুছে ফেলা হয়েছে।', 'Exam routine removed.'));
  };

  const resetDesign = () => {
    setRoutine((prev) => ({ ...prev, designConfig: { ...DEFAULT_ROUTINE_DESIGN } }));
    studio.clearSelection();
    notify('info', tr('মূল ডিজাইন ও লেখা ফিরিয়ে আনা হয়েছে।', 'Restored default template design.'));
  };

  const waitForCleanExportFrame = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  const handleDownloadPdf = async () => {
    if (!containerRef.current) return;
    setExporting(true);
    try {
      await waitForCleanExportFrame();
      const pages = Array.from(containerRef.current.querySelectorAll('.doc-page')) as HTMLElement[];
      const targetEls = pages.length > 0 ? pages : [containerRef.current.firstElementChild as HTMLElement];
      await exportElementsAsPdf(
        targetEls,
        `Exam_Routine_${routine.session}_${routine.examTypeId}.pdf`,
        orientation,
        false
      );
      notify('success', tr('পরীক্ষার রুটিন পিডিএফ ডাউনলোড হয়েছে।', 'Exam routine PDF downloaded.'));
    } catch {
      notify('error', tr('পিডিএফ ডাউনলোড করতে সমস্যা হয়েছে।', 'Failed to export PDF.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!containerRef.current) return;
    setExporting(true);
    try {
      await waitForCleanExportFrame();
      const pages = Array.from(containerRef.current.querySelectorAll('.doc-page')) as HTMLElement[];
      const targetEl = pages[0] || (containerRef.current.firstElementChild as HTMLElement);
      await exportElementAsPng(
        targetEl,
        `Exam_Routine_${routine.session}_${routine.examTypeId}.png`,
        3
      );
      notify('success', tr('পরীক্ষার রুটিন ছবি (পিএনজি) ডাউনলোড হয়েছে।', 'Exam routine PNG downloaded.'));
    } catch {
      notify('error', tr('পিএনজি ডাউনলোড করতে সমস্যা হয়েছে।', 'Failed to export PNG.'));
    } finally {
      setExporting(false);
    }
  };

  const isFormalMode = design.templateVariant === 'formal_classic' || design.templateVariant === 'formal';
  const primary = design.primaryColor || (isFormalMode ? '#0F172A' : '#0F4C5C');
  const accent = design.accentColor || (isFormalMode ? '#334155' : '#B45309');
  const headerBg = design.headerBg || (isFormalMode ? '#1E293B' : '#0B6B53');
  const paperBg = design.paperBg || (isFormalMode ? '#FFFFFF' : '#FCFBF7');
  const fontScale = design.fontScale || 1;
  const showWatermark = design.showWatermark !== false;
  const showBorder = design.showBorder !== false;

  const instName = design.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design.customPhone || institution.phone;
  const titleText =
    design.customTitle ||
    `${tr(routine.examNameBn, routine.examNameEn)} — ${formatNumberByLang(design.customSession || routine.session, lang)}`;
  const shiftDisplay = tr(routine.shiftLabelBn, routine.shiftLabelEn);
  const issueDateDisplay = formatRoutineDateParts(
    design.customDate || new Date().toISOString().slice(0, 10),
    lang
  ).gregFormatted;

  const pageWidthPx = orientation === 'landscape' ? 1040 : 790;
  const effectiveZoom = previewZoom / 100;

  return (
    <div className="space-y-5">
      {/* Saved Exam Routines Bar */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white">
              <CalendarClock className="w-4 h-4 text-teal-600" />
              {tr('পরীক্ষার রুটিন ও সময়সূচী স্টুডিও', 'Examination Routine & Schedule Studio')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr(
                'সেটিংসে নির্ধারিত শ্রেণি ও বিষয়ের তালিকা ব্যবহার করে রুটিন তৈরি করুন এবং প্রিভিউতে যেকোনো লেখা ক্লিক করে এডিট করুন',
                'Build exam routines from configured classes & subjects and visually edit any element in the live preview'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNewRoutine}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-teal-600" />
              {tr('নতুন রুটিন', 'New Routine')}
            </button>
            <button
              type="button"
              onClick={handleDuplicateRoutine}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5 text-sky-600" />
              {tr('কপি করুন', 'Duplicate')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRoutine}
              className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('রুটিন সংরক্ষণ করুন', 'Save Routine')}
            </button>
          </div>
        </div>

        {/* Saved Routines List */}
        {activeRoutines.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 self-center mr-1">
              {tr('সংরক্ষিত রুটিনসমূহ:', 'Saved Routines:')}
            </span>
            {activeRoutines.map((item) => {
              const isSelected = item.id === routine.id;
              return (
                <div
                  key={item.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition-all ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200 font-bold'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setRoutine(item);
                      studio.clearSelection();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    {isSelected && <Check className="w-3 h-3 text-teal-600" />}
                    <span>
                      {tr(item.examNameBn, item.examNameEn)} ({formatNumberByLang(item.session, lang)})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRoutine(item.id)}
                    className="p-0.5 text-slate-400 hover:text-rose-600"
                    title={tr('মুছুন', 'Delete')}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SCHEDULE BUILDER FORM */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden no-print">
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-600" />
            <h3 className="font-bold text-sm">
              {tr('১. পরীক্ষার তথ্য, শ্রেণি ও বিষয়ভিত্তিক সময়সূচী সেটআপ', '1. Exam Info, Class Selection & Subject Schedule')}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setBuilderCollapsed((v) => !v)}
            className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
          >
            {builderCollapsed ? tr('সম্পাদনা খুলুন', 'Expand Builder') : tr('সংকুচিত করুন', 'Collapse Builder')}
          </button>
        </div>

        {!builderCollapsed && (
          <div className="p-5 space-y-5">
            {/* Metadata Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  {tr('পরীক্ষার ধরন', 'Exam Type')}
                </label>
                <select
                  value={routine.examTypeId}
                  onChange={(e) => handleExamTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {settings.examTypes.map((et) => (
                    <option key={et.id} value={et.id}>
                      {tr(et.nameBn, et.nameEn)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  {tr('পরীক্ষার শিরোনাম (বাংলা)', 'Exam Title (Bangla)')}
                </label>
                <input
                  value={routine.examNameBn}
                  onChange={(e) => setRoutine((p) => ({ ...p, examNameBn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  {tr('পরীক্ষার শিরোনাম (ইংরেজি)', 'Exam Title (English)')}
                </label>
                <input
                  value={routine.examNameEn}
                  onChange={(e) => setRoutine((p) => ({ ...p, examNameEn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  {t('sessionLabel')}
                </label>
                <select
                  value={routine.session}
                  onChange={(e) => setRoutine((p) => ({ ...p, session: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {Array.from(new Set([...lifetimeSessions, routine.session])).map((s) => (
                    <option key={s} value={s}>
                      {formatNumberByLang(s, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">
                  {tr('পরীক্ষার নির্ধারিত সময়', 'Exam Time / Shift')}
                </label>
                <input
                  value={lang === 'bn' ? routine.shiftLabelBn : routine.shiftLabelEn}
                  onChange={(e) =>
                    setRoutine((p) => ({
                      ...p,
                      ...(lang === 'bn'
                        ? { shiftLabelBn: e.target.value }
                        : { shiftLabelEn: e.target.value }),
                    }))
                  }
                  placeholder={tr('সকাল ১০:০০ – দুপুর ১:০০', '10:00 AM – 01:00 PM')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            {/* Class Picker */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {tr('রুটিনে অন্তর্ভুক্ত শ্রেণিসমূহ নির্বাচন করুন:', 'Select Classes Included in Routine:')} (
                  {formatNumberByLang(selectedClasses.length, lang)})
                </span>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => selectClassPreset('active')}
                    className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold border border-teal-200 dark:border-teal-800"
                  >
                    {tr('সক্রিয় সব শ্রেণি', 'Active Classes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectClassPreset('all')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    {tr('সব নির্বাচন', 'Select All')}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectClassPreset('clear')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-rose-600 font-semibold border border-slate-200 dark:border-slate-700"
                  >
                    {tr('পরিষ্কার', 'Clear')}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {settings.classes.map((cls) => {
                  const active = routine.selectedClassIds.includes(cls.id);
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleClassSelection(cls.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        active
                          ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                      }`}
                    >
                      <span>{tr(cls.nameBn, cls.nameEn)}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {formatNumberByLang(cls.subjects.length, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Auto-schedule & Row Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-xl p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-emerald-900 dark:text-emerald-200">
                  {tr('শুরুর তারিখ:', 'Exam Start Date:')}
                </span>
                <input
                  type="date"
                  value={autoStartDate}
                  onChange={(e) => setAutoStartDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAutoPopulateSchedule}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1.5"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  {tr('বিষয় অনুযায়ী অটো রুটিন সাজান', 'Auto-Populate Subjects by Date')}
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={showRowTimeCol}
                    onChange={(e) => setShowRowTimeCol(e.target.checked)}
                    className="rounded text-teal-600"
                  />
                  <span>{tr('প্রতি সারিতে সময়ের কলাম', 'Per-Row Time Column')}</span>
                </label>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr('নতুন তারিখ যোগ', 'Add Date Row')}
                </button>
              </div>
            </div>

            {/* Matrix Table Editor */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-left">
                    <th className="py-2.5 px-3 min-w-[165px] font-bold">
                      {tr('তারিখ ও বার', 'Date & Day')}
                    </th>
                    {showRowTimeCol && (
                      <th className="py-2.5 px-3 min-w-[155px] font-bold">{tr('সময়', 'Time Slot')}</th>
                    )}
                    {selectedClasses.map((cls) => (
                      <th key={cls.id} className="py-2.5 px-2.5 min-w-[165px] font-bold">
                        {tr(cls.nameBn, cls.nameEn)}
                      </th>
                    ))}
                    <th className="py-2.5 px-2 text-right font-bold w-[90px]">{tr('অ্যাকশন', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {routine.rows.map((row, rIdx) => {
                    const dParts = formatRoutineDateParts(row.examDate, lang);
                    const isFriday = row.examDate && new Date(`${row.examDate}T00:00:00`).getDay() === 5;
                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-slate-100 dark:border-slate-800 ${
                          isFriday ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                        }`}
                      >
                        <td className="p-2 align-top">
                          <input
                            type="date"
                            value={row.examDate}
                            onChange={(e) => updateRowField(row.id, { examDate: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                          <p
                            className={`text-[10.5px] font-semibold mt-1 px-1 ${
                              isFriday ? 'text-rose-600' : 'text-teal-700 dark:text-teal-400'
                            }`}
                          >
                            {dParts.weekday} {isFriday ? `(${tr('শুক্রবার!', 'Friday!')})` : ''}
                          </p>
                        </td>

                        {showRowTimeCol && (
                          <td className="p-2 align-top">
                            <input
                              value={lang === 'bn' ? row.timeSlotBn : row.timeSlotEn}
                              onChange={(e) =>
                                updateRowField(
                                  row.id,
                                  lang === 'bn' ? { timeSlotBn: e.target.value } : { timeSlotEn: e.target.value }
                                )
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                          </td>
                        )}

                        {selectedClasses.map((cls) => {
                          const cell = row.cells[cls.id];
                          const isCustom = cell?.subjectId === '__CUSTOM__';
                          const selectVal = cell?.subjectId || '';
                          return (
                            <td key={cls.id} className="p-2 align-top space-y-1">
                              <select
                                value={selectVal}
                                onChange={(e) => updateRowCellSubject(row.id, cls, e.target.value)}
                                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                              >
                                <option value="">{tr('— বিরতি / পরীক্ষা নেই —', '— Break / No Exam —')}</option>
                                {cls.subjects.map((sub) => (
                                  <option key={sub.id} value={sub.id}>
                                    {tr(sub.nameBn, sub.nameEn)}
                                  </option>
                                ))}
                                <option value="__CUSTOM__">
                                  {tr('✎ কাস্টম বিষয় লিখুন...', '✎ Custom Subject...')}
                                </option>
                              </select>
                              {isCustom && (
                                <input
                                  value={lang === 'bn' ? cell?.subjectBn || '' : cell?.subjectEn || ''}
                                  onChange={(e) => updateCustomCellText(row.id, cls.id, e.target.value)}
                                  placeholder={tr('বিষয়ের নাম লিখুন', 'Enter subject name')}
                                  className="w-full px-2 py-1 rounded border border-teal-400 bg-teal-50/40 dark:bg-slate-900 text-[11px]"
                                />
                              )}
                            </td>
                          );
                        })}

                        <td className="p-2 align-top text-right">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveRow(rIdx, -1)}
                              disabled={rIdx === 0}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                              title={tr('উপরে নিন', 'Move Up')}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveRow(rIdx, 1)}
                              disabled={rIdx === routine.rows.length - 1}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                              title={tr('নিচে নিন', 'Move Down')}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row.id)}
                              className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                              title={tr('সারি মুছুন', 'Delete Row')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {routine.rows.length === 0 && (
                    <tr>
                      <td colSpan={selectedClasses.length + 3} className="py-6 text-center text-slate-400">
                        {tr(
                          'কোনো তারিখ যোগ করা হয়নি। "নতুন তারিখ যোগ" অথবা "অটো রুটিন সাজান" বাটনে ক্লিক করুন।',
                          'No rows yet. Click "Add Date Row" or "Auto-Populate Subjects by Date".'
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Instructions Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {tr('পরীক্ষার্থীদের প্রতি জরুরি নির্দেশনাবলি:', 'Examination Instructions:')}
                </label>
              </div>
              <div className="space-y-1.5">
                {routine.instructionsBn.map((inst, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400 w-5 text-right tabular-nums">
                      {formatNumberByLang(idx + 1, lang)}.
                    </span>
                    <input
                      value={lang === 'bn' ? inst : routine.instructionsEn?.[idx] ?? inst}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRoutine((prev) => {
                          if (lang === 'bn') {
                            const nextBn = [...prev.instructionsBn];
                            nextBn[idx] = val;
                            return { ...prev, instructionsBn: nextBn };
                          }
                          const nextEn = [...(prev.instructionsEn || prev.instructionsBn)];
                          nextEn[idx] = val;
                          return { ...prev, instructionsEn: nextEn };
                        });
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRoutine((prev) => ({
                          ...prev,
                          instructionsBn: prev.instructionsBn.filter((_, i) => i !== idx),
                          instructionsEn: (prev.instructionsEn || []).filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    value={newInstruction}
                    onChange={(e) => setNewInstruction(e.target.value)}
                    placeholder={tr('নতুন নির্দেশনা যোগ করুন...', 'Add new instruction...')}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newInstruction.trim()) return;
                      setRoutine((prev) => ({
                        ...prev,
                        instructionsBn: [...prev.instructionsBn, newInstruction.trim()],
                        instructionsEn: [...(prev.instructionsEn || prev.instructionsBn), newInstruction.trim()],
                      }));
                      setNewInstruction('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {tr('যোগ করুন', 'Add')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PREMIUM INTERACTIVE DOCUMENT PREVIEW + VISUAL EDITOR STUDIO */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {/* Studio Toolbar */}
        <div className="no-print px-4 py-3 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
              {tr('২. প্রিমিয়াম রুটিন প্রিভিউ ও ভিজ্যুয়াল এডিটর', '2. Premium Routine Preview & Visual Editor')}
            </span>

            {/* Color vs Formal Mode */}
            <div className="flex p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() =>
                  updateDesign({
                    templateVariant: 'modern_color',
                    paperBg: '#FCFBF7',
                    primaryColor: undefined,
                    accentColor: undefined,
                    headerBg: undefined,
                  })
                }
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  !isFormalMode ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tr('রঙিন প্রিমিয়াম', 'Color Premium')}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateDesign({
                    templateVariant: 'formal_classic',
                    paperBg: '#FFFFFF',
                    primaryColor: undefined,
                    accentColor: undefined,
                    headerBg: undefined,
                  })
                }
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  isFormalMode ? 'bg-slate-900 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tr('ফরমাল অফিশিয়াল', 'Formal Official')}
              </button>
            </div>

            {/* Landscape vs Portrait */}
            <div className="flex p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2 py-1 rounded-md font-semibold ${
                  orientation === 'landscape' ? 'bg-sky-700 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tr('আড়াআড়ি (A4)', 'Landscape')}
              </button>
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2 py-1 rounded-md font-semibold ${
                  orientation === 'portrait' ? 'bg-sky-700 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tr('লম্বালম্বি (A4)', 'Portrait')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Zoom Controls */}
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(55, z - 10))}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700"
                title={tr('ছোট করুন', 'Zoom Out')}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 font-semibold tabular-nums">{previewZoom}%</span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(125, z + 10))}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700"
                title={tr('বড় করুন', 'Zoom In')}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {editorOpen && (
              <>
                <button
                  type="button"
                  disabled={!studio.canUndo}
                  onClick={studio.undo}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40"
                  title={tr('পূর্বাবস্থা (Undo)', 'Undo')}
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!studio.canRedo}
                  onClick={studio.redo}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40"
                  title={tr('পুনরায় করুন (Redo)', 'Redo')}
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setEditorOpen((v) => !v);
                if (editorOpen) studio.clearSelection();
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                editorOpen
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              {editorOpen
                ? tr('এডিটর বন্ধ করুন', 'Close Visual Editor')
                : tr('ক্লিক করে ডিজাইন ও লেখা এডিট করুন', 'Edit Text & Design')}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              {t('print')}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              className="px-2.5 py-1.5 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1 bg-white dark:bg-slate-900"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPdf}
              className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Editing Banner Hint */}
        {editorOpen && (
          <div className="no-print px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{tr('ভিজ্যুয়াল এডিট সক্রিয়:', 'Visual Edit Mode Active:')}</strong>{' '}
              {tr(
                'প্রিভিউয়ের যেকোনো শিরোনাম, তারিখ, বিষয়ের নাম, নির্দেশনা বা স্বাক্ষরের ওপর ক্লিক করে সরাসরি লেখা পরিবর্তন করুন এবং ডানপাশের ইনসপেক্টর থেকে ফন্ট, রঙ ও কাস্টম বক্স সাজান।',
                'Click any title, date, subject cell, instruction, or signature inside the preview to edit text directly or style from the right inspector.'
              )}
            </span>
            <button
              type="button"
              onClick={handleSaveRoutine}
              disabled={saving}
              className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-bold text-[11px]"
            >
              {tr('পরিবর্তন সংরক্ষণ করুন', 'Save Edits')}
            </button>
          </div>
        )}

        {/* Preview Stage + Optional Right Inspector */}
        <div className="flex flex-col lg:flex-row">
          {/* Canvas Stage */}
          <div className="flex-1 overflow-auto bg-slate-200/75 dark:bg-slate-950 p-4 sm:p-6 min-h-[540px]">
            <div
              style={{
                width: `${Math.round(pageWidthPx * effectiveZoom)}px`,
                margin: '0 auto',
              }}
            >
              <div
                ref={containerRef}
                onClick={studio.handlePreviewClick}
                onInput={studio.handlePreviewInput}
                onPaste={studio.handlePreviewPaste}
                className={`print-only-root ${editingActive ? 'erp-ve-editing' : ''}`}
                style={{
                  transform: effectiveZoom !== 1 ? `scale(${effectiveZoom})` : undefined,
                  transformOrigin: 'top left',
                  width: `${pageWidthPx}px`,
                }}
              >
                {/* ACTUAL PRINTABLE PREMIUM DOCUMENT PAGE */}
                <div
                  className="doc-page relative mx-auto overflow-hidden shadow-xl"
                  style={{
                    width: `${pageWidthPx}px`,
                    minHeight: orientation === 'landscape' ? '690px' : '1060px',
                    backgroundColor: paperBg,
                    color: '#0F172A',
                    fontFamily: 'var(--erp-font-family)',
                    fontSize: `${12.5 * fontScale}px`,
                    padding: showBorder ? '16px' : '22px',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* Ornamental Double Islamic Border */}
                  {showBorder && (
                    <div
                      className="pointer-events-none absolute inset-[10px] rounded-xl"
                      style={{
                        border: `3px solid ${primary}`,
                        boxShadow: `inset 0 0 0 2px ${paperBg}, inset 0 0 0 3.5px ${accent}`,
                      }}
                    />
                  )}

                  {/* Centered Logo Watermark */}
                  {showWatermark && (
                    <div
                      className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.055]"
                      aria-hidden="true"
                    >
                      <MadrasaLogoMark
                        logoDataUrl={institution.logoDataUrl}
                        size={design.watermarkSizePx || 320}
                      />
                    </div>
                  )}

                  {/* Inner Content Container */}
                  <div className="relative z-10 px-6 py-5 flex flex-col justify-between min-h-[640px]">
                    <div>
                      {/* Top Bismillah */}
                      <div className="text-center mb-2">
                        <p
                          className="font-bold tracking-wide"
                          style={{
                            color: accent,
                            fontSize: `${14 * fontScale}px`,
                          }}
                        >
                          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                        </p>
                      </div>

                      {/* Institution Masthead Banner */}
                      <div
                        className="rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 border-b-4"
                        style={{
                          background: isFormalMode
                            ? '#F8FAFC'
                            : `linear-gradient(125deg, ${primary} 0%, ${headerBg} 100%)`,
                          color: isFormalMode ? '#0F172A' : '#FFFFFF',
                          borderBottomColor: accent,
                          border: isFormalMode ? `1.5px solid ${primary}` : undefined,
                        }}
                      >
                        <div className="flex items-center gap-4">
                          <div
                            className="rounded-xl p-1.5 shrink-0"
                            style={{
                              backgroundColor: '#FFFFFF',
                              border: isFormalMode ? '1px solid #CBD5E1' : '2px solid rgba(255,255,255,0.4)',
                            }}
                          >
                            <MadrasaLogoMark
                              logoDataUrl={institution.logoDataUrl}
                              size={design.logoSizePx || 64}
                            />
                          </div>
                          <div>
                            <p
                              className="font-bold leading-snug"
                              style={{
                                color: isFormalMode ? accent : '#FDE68A',
                                fontSize: design.arabicNameFontPx
                                  ? `${design.arabicNameFontPx}px`
                                  : `${13.5 * fontScale}px`,
                              }}
                            >
                              {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
                            </p>
                            <h1
                              className="font-extrabold tracking-tight leading-tight"
                              style={{
                                fontSize: design.instNameFontPx
                                  ? `${design.instNameFontPx}px`
                                  : `${22 * fontScale}px`,
                              }}
                            >
                              {instName}
                            </h1>
                            <p
                              className="opacity-95 mt-0.5"
                              style={{
                                fontSize: design.addressFontPx
                                  ? `${design.addressFontPx}px`
                                  : `${11.5 * fontScale}px`,
                              }}
                            >
                              {instAddr}
                            </p>
                            <p
                              className="opacity-90 mt-0.5 tabular-nums"
                              style={{
                                fontSize: design.metaFontPx
                                  ? `${design.metaFontPx}px`
                                  : `${10.5 * fontScale}px`,
                              }}
                            >
                              {t('estYear')}: {formatNumberByLang(institution.estYear, lang)} · {t('regNo')}:{' '}
                              {institution.regNo} · {t('phoneLabel')}: {formatNumberByLang(phone, lang)}
                            </p>
                          </div>
                        </div>

                        <div
                          className="text-right shrink-0 px-3.5 py-2 rounded-xl"
                          style={{
                            backgroundColor: isFormalMode ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
                            border: isFormalMode ? `1px solid ${primary}` : '1px solid rgba(255,255,255,0.28)',
                          }}
                        >
                          <p
                            className="text-[10px] font-bold uppercase tracking-wider"
                            style={{ color: isFormalMode ? accent : '#FDE68A' }}
                          >
                            {tr('শিক্ষাবর্ষ / সেশন', 'Academic Session')}
                          </p>
                          <p className="text-xl font-extrabold tabular-nums leading-tight">
                            {formatNumberByLang(design.customSession || routine.session, lang)}
                          </p>
                          <p className="text-[10px] opacity-85 mt-0.5">
                            {tr('অফিশিয়াল সময়সূচী', 'Official Schedule')}
                          </p>
                        </div>
                      </div>

                      {/* Exam Title & Time Bar */}
                      <div className="mt-3.5 mb-3 text-center space-y-1.5">
                        <div
                          className="inline-block px-6 py-1.5 rounded-full font-extrabold shadow-2xs"
                          style={{
                            backgroundColor: isFormalMode ? '#F1F5F9' : `${primary}14`,
                            border: `1.5px solid ${primary}`,
                            color: primary,
                            fontSize: design.titleFontPx
                              ? `${design.titleFontPx}px`
                              : `${16.5 * fontScale}px`,
                          }}
                        >
                          {titleText}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
                          <span
                            className="px-3 py-0.5 rounded-md"
                            style={{
                              backgroundColor: isFormalMode ? '#FFFFFF' : `${accent}18`,
                              color: isFormalMode ? '#0F172A' : accent,
                              border: `1px solid ${isFormalMode ? '#CBD5E1' : `${accent}45`}`,
                              ...pxStyle(design.metaFontPx),
                            }}
                          >
                            {tr('পরীক্ষার সময়:', 'Exam Time:')} {shiftDisplay}
                          </span>
                          {design.customNote && (
                            <span
                              className="px-3 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300"
                              style={pxStyle(design.metaFontPx)}
                            >
                              {design.customNote}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Schedule Routine Table */}
                      <div className="overflow-hidden rounded-xl border-2" style={{ borderColor: primary }}>
                        <table
                          className="w-full border-collapse text-center"
                          style={{
                            fontSize: design.bodyFontPx
                              ? `${design.bodyFontPx}px`
                              : `${12 * fontScale}px`,
                          }}
                        >
                          <thead>
                            <tr
                              style={{
                                backgroundColor: isFormalMode ? '#E2E8F0' : primary,
                                color: isFormalMode ? '#0F172A' : '#FFFFFF',
                              }}
                            >
                              <th
                                className="py-2.5 px-3 font-extrabold border-r text-left"
                                style={{
                                  borderColor: isFormalMode ? '#94A3B8' : 'rgba(255,255,255,0.28)',
                                  width: showTrilingualDates ? '175px' : '145px',
                                }}
                              >
                                {tr('তারিখ ও বার', 'Date & Day')}
                              </th>
                              {showRowTimeCol && (
                                <th
                                  className="py-2.5 px-2.5 font-extrabold border-r"
                                  style={{
                                    borderColor: isFormalMode ? '#94A3B8' : 'rgba(255,255,255,0.28)',
                                    width: '125px',
                                  }}
                                >
                                  {tr('সময়', 'Time')}
                                </th>
                              )}
                              {selectedClasses.map((cls, cIdx) => (
                                <th
                                  key={cls.id}
                                  className={`py-2.5 px-2.5 font-extrabold ${
                                    cIdx < selectedClasses.length - 1 ? 'border-r' : ''
                                  }`}
                                  style={{
                                    borderColor: isFormalMode ? '#94A3B8' : 'rgba(255,255,255,0.28)',
                                  }}
                                >
                                  {tr(cls.nameBn, cls.nameEn)}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {routine.rows.map((row, rIdx) => {
                              const dParts = formatRoutineDateParts(row.examDate, lang);
                              const rowBg = isFormalMode
                                ? rIdx % 2 === 0
                                  ? '#FFFFFF'
                                  : '#F8FAFC'
                                : rIdx % 2 === 0
                                ? '#FFFFFF'
                                : '#F1F7F6';
                              return (
                                <tr
                                  key={row.id}
                                  style={{
                                    backgroundColor: rowBg,
                                    borderTop: `1px solid ${isFormalMode ? '#CBD5E1' : '#CBE2DE'}`,
                                  }}
                                >
                                  <td
                                    className="py-2.5 px-3 text-left border-r align-middle"
                                    style={{ borderColor: isFormalMode ? '#CBD5E1' : '#CBE2DE' }}
                                  >
                                    <p className="font-extrabold text-slate-900 tabular-nums leading-tight">
                                      {dParts.gregFormatted}
                                    </p>
                                    <p
                                      className="font-bold text-[11px] leading-tight mt-0.5"
                                      style={{ color: primary }}
                                    >
                                      {dParts.weekday}
                                    </p>
                                    {showTrilingualDates && dParts.hijriLine && (
                                      <p className="text-[9.5px] text-slate-500 leading-tight mt-0.5">
                                        {dParts.hijriLine}
                                      </p>
                                    )}
                                  </td>

                                  {showRowTimeCol && (
                                    <td
                                      className="py-2.5 px-2 border-r font-semibold text-[11px] text-slate-700 align-middle"
                                      style={{ borderColor: isFormalMode ? '#CBD5E1' : '#CBE2DE' }}
                                    >
                                      {tr(row.timeSlotBn, row.timeSlotEn)}
                                    </td>
                                  )}

                                  {selectedClasses.map((cls, cIdx) => {
                                    const cell = row.cells[cls.id];
                                    const subText = cell ? tr(cell.subjectBn, cell.subjectEn) : '';
                                    return (
                                      <td
                                        key={cls.id}
                                        className={`py-2.5 px-2.5 align-middle font-bold ${
                                          cIdx < selectedClasses.length - 1 ? 'border-r' : ''
                                        }`}
                                        style={{
                                          borderColor: isFormalMode ? '#CBD5E1' : '#CBE2DE',
                                          color: subText ? '#0F172A' : '#94A3B8',
                                        }}
                                      >
                                        {subText || '—'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Instructions Callout */}
                      {routine.instructionsBn.length > 0 && (
                        <div
                          className="mt-3.5 rounded-xl px-4 py-2.5 border"
                          style={{
                            backgroundColor: isFormalMode ? '#F8FAFC' : '#FFFBEB',
                            borderColor: isFormalMode ? '#CBD5E1' : '#FDE68A',
                          }}
                        >
                          <p
                            className="font-extrabold mb-1"
                            style={{
                              color: isFormalMode ? '#0F172A' : '#92400E',
                              fontSize: `${11.5 * fontScale}px`,
                            }}
                          >
                            {tr('পরীক্ষার্থীদের প্রতি জরুরি নির্দেশনাবলি:', 'Important Instructions for Examinees:')}
                          </p>
                          <ol
                            className="list-decimal list-inside space-y-0.5 text-slate-700"
                            style={{ fontSize: `${10.5 * fontScale}px` }}
                          >
                            {routine.instructionsBn.map((inst, idx) => (
                              <li key={idx}>
                                {lang === 'bn' ? inst : routine.instructionsEn?.[idx] || inst}
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>

                    {/* Official Signatures & Footer */}
                    <div
                      className="mt-6 pt-3 flex items-end justify-between gap-6 border-t"
                      style={{
                        borderColor: isFormalMode ? '#CBD5E1' : `${primary}35`,
                        fontSize: design.signatoryFontPx
                          ? `${design.signatoryFontPx}px`
                          : `${11 * fontScale}px`,
                      }}
                    >
                      <div className="text-center min-w-[160px]">
                        <div className="h-7" />
                        <div className="border-t border-slate-500 pt-1 font-bold text-slate-800">
                          {design.signatoryLeft || tr('পরীক্ষা নিয়ন্ত্রক', 'Controller of Examinations')}
                        </div>
                        <p className="text-[9.5px] text-slate-500">{instName}</p>
                      </div>

                      <div className="text-center text-[10px] text-slate-500">
                        <p className="font-semibold">
                          {tr('প্রকাশের তারিখ:', 'Published Date:')} {issueDateDisplay}
                        </p>
                        <p>{tr('সকল শিক্ষার্থী ও অভিভাবকদের অবগতির জন্য প্রকাশিত', 'Issued for notice of all students & guardians')}</p>
                      </div>

                      <div className="text-center min-w-[160px]">
                        <div className="h-7" />
                        <div className="border-t border-slate-500 pt-1 font-bold text-slate-800">
                          {design.signatoryRight || tr('মুহতামিম / অধ্যক্ষ', 'Muhtamim / Principal')}
                        </div>
                        <p className="text-[9.5px] text-slate-500">{instName}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <CustomDocBlocksLayer
              pages={studio.pages}
              blocks={design.customBlocks || []}
              editingActive={editingActive}
              selectedBlockId={studio.selectedBlockId}
              zoomFactor={effectiveZoom}
              onSelectBlock={(id) => studio.setSelectedBlockId(id)}
              onUpdateBlock={studio.updateCustomBlock}
              onDeleteBlock={studio.deleteCustomBlock}
            />
          </div>

          {/* Right-Hand Design & Edit Inspector */}
          {editorOpen && (
            <aside className="no-print w-full lg:w-[370px] max-h-[650px] shrink-0 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col text-xs">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Palette className="w-4 h-4 text-teal-600" />
                  <span>{t('customizeDesign')}</span>
                </div>
                <button
                  type="button"
                  onClick={resetDesign}
                  className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t('resetDesign')}
                </button>
              </div>

              <div className="p-2 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-1.5 bg-slate-50 dark:bg-slate-950/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectorTab('element')}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    inspectorTab === 'element'
                      ? 'bg-teal-700 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>{tr('নির্বাচিত অংশ', 'Selected Element')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('theme')}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    inspectorTab === 'theme'
                      ? 'bg-teal-700 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>{tr('মূল থিম ও ফন্ট', 'Theme & Global')}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {inspectorTab === 'element' ? (
                  <VisualElementInspector
                    tr={tr}
                    pageCount={Math.max(1, studio.pages.length)}
                    selectedInfo={studio.selectedInfo}
                    selectedEdit={studio.selectedEdit}
                    selectedCustomBlock={studio.selectedCustomBlock}
                    hiddenPaths={studio.hiddenPaths}
                    onUpdateElementEdit={studio.updateElementEdit}
                    onResetElementEdit={studio.resetElementEdit}
                    onSelectParentBox={studio.selectParentBox}
                    onDuplicateAsCustomBlock={studio.duplicateAsCustomBlock}
                    onAddCustomBlock={studio.addCustomBlock}
                    onUpdateCustomBlock={studio.updateCustomBlock}
                    onDeleteCustomBlock={studio.deleteCustomBlock}
                    onRestoreHidden={studio.restoreHidden}
                    onRestoreAllHidden={studio.restoreAllHidden}
                  />
                ) : (
                  <>
                    {/* Color Presets */}
                    <div className="space-y-2.5">
                      <label className="block font-bold text-slate-700 dark:text-slate-300">
                        {t('colorPalette')}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_PRESETS.map((p) => (
                          <button
                            key={p.labelEn}
                            type="button"
                            onClick={() =>
                              updateDesign({
                                templateVariant: 'modern_color',
                                primaryColor: p.primary,
                                accentColor: p.accent,
                                headerBg: p.headerBg,
                              })
                            }
                            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.primary }} />
                            <span>{tr(p.labelBn, p.labelEn)}</span>
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('প্রাথমিক রং', 'Primary Color')}
                          </label>
                          <input
                            type="color"
                            value={design.primaryColor || '#0F4C5C'}
                            onChange={(e) => updateDesign({ primaryColor: e.target.value })}
                            className="w-full h-8 rounded cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('দ্বিতীয় রং', 'Accent Color')}
                          </label>
                          <input
                            type="color"
                            value={design.accentColor || '#B45309'}
                            onChange={(e) => updateDesign({ accentColor: e.target.value })}
                            className="w-full h-8 rounded cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('পেপার ব্যাকগ্রাউন্ড', 'Paper Tint')}
                          </label>
                          <input
                            type="color"
                            value={design.paperBg && design.paperBg.startsWith('#') ? design.paperBg : '#FCFBF7'}
                            onChange={(e) => updateDesign({ paperBg: e.target.value })}
                            className="w-full h-8 rounded cursor-pointer border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('ফন্ট স্কেল', 'Font Scale')}
                          </label>
                          <select
                            value={design.fontScale || 1}
                            onChange={(e) => updateDesign({ fontScale: Number(e.target.value) })}
                            className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          >
                            <option value={0.9}>{tr('ছোট (৯০%)', 'Small (90%)')}</option>
                            <option value={1}>{tr('স্বাভাবিক (১০০%)', 'Normal (100%)')}</option>
                            <option value={1.08}>{tr('বড় (১০৮%)', 'Large (108%)')}</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Layout Switches */}
                    <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{tr('জলছাপ লোগো (Watermark)', 'Show Logo Watermark')}</span>
                        <input
                          type="checkbox"
                          checked={design.showWatermark !== false}
                          onChange={(e) => updateDesign({ showWatermark: e.target.checked })}
                          className="rounded text-teal-600"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{tr('অলংকৃত বর্ডার', 'Show Ornamental Border')}</span>
                        <input
                          type="checkbox"
                          checked={design.showBorder !== false}
                          onChange={(e) => updateDesign({ showBorder: e.target.checked })}
                          className="rounded text-teal-600"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{tr('সারিতে হিজরি তারিখ দেখান', 'Show Hijri Date on Rows')}</span>
                        <input
                          type="checkbox"
                          checked={showTrilingualDates}
                          onChange={(e) => setShowTrilingualDates(e.target.checked)}
                          className="rounded text-teal-600"
                        />
                      </label>
                    </div>

                    {/* Logo & Line Font Sizes */}
                    <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <span className="font-bold text-slate-700 dark:text-slate-300 block">
                        {tr('লোগো ও ফন্ট সাইজ নিয়ন্ত্রণ', 'Logo & Font Size Controls')}
                      </span>
                      {(
                        [
                          { key: 'logoSizePx', labelBn: 'লোগো সাইজ', labelEn: 'Logo Size', min: 32, max: 110, def: 64 },
                          { key: 'watermarkSizePx', labelBn: 'জলছাপ সাইজ', labelEn: 'Watermark Size', min: 140, max: 440, def: 320 },
                          { key: 'instNameFontPx', labelBn: 'মাদরাসার নাম', labelEn: 'Madrasa Name', min: 14, max: 36, def: 22 },
                          { key: 'titleFontPx', labelBn: 'রুটিন শিরোনাম', labelEn: 'Routine Title', min: 12, max: 28, def: 17 },
                          { key: 'bodyFontPx', labelBn: 'রুটিন টেবিল লেখা', labelEn: 'Table Text Size', min: 9, max: 20, def: 12 },
                          { key: 'signatoryFontPx', labelBn: 'স্বাক্ষর লাইন', labelEn: 'Signature Line', min: 8, max: 18, def: 11 },
                        ] as const
                      ).map((item) => {
                        const val = design[item.key];
                        return (
                          <div key={item.key}>
                            <div className="flex justify-between text-[11px] mb-0.5">
                              <span>{tr(item.labelBn, item.labelEn)}</span>
                              <span className="font-bold tabular-nums">
                                {val !== undefined ? `${val}px` : tr('অটো', 'Auto')}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={item.min}
                              max={item.max}
                              value={val ?? item.def}
                              onChange={(e) => updateDesign({ [item.key]: Number(e.target.value) })}
                              className="w-full accent-teal-700 h-1.5"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick Text Overrides */}
                    <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <label className="block text-[10.5px] text-slate-500">
                        {tr('রুটিন শিরোনাম (কাস্টম)', 'Routine Banner Title Override')}
                      </label>
                      <input
                        value={design.customTitle || ''}
                        onChange={(e) => updateDesign({ customTitle: e.target.value })}
                        placeholder={titleText}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />

                      <label className="block text-[10.5px] text-slate-500">
                        {tr('বিশেষ নোট / ব্যাজ (সময় লাইনের পাশে)', 'Highlight Note Badge')}
                      </label>
                      <input
                        value={design.customNote || ''}
                        onChange={(e) => updateDesign({ customNote: e.target.value })}
                        placeholder={tr('যেমন: সকল শ্রেণির জন্য প্রযোজ্য', 'e.g. Mandatory for all classes')}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('প্রকাশের তারিখ', 'Publish Date')}
                          </label>
                          <input
                            type="date"
                            value={design.customDate || ''}
                            onChange={(e) => updateDesign({ customDate: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] text-slate-500 mb-1">
                            {tr('বাম স্বাক্ষর', 'Left Signatory')}
                          </label>
                          <input
                            value={design.signatoryLeft || ''}
                            onChange={(e) => updateDesign({ signatoryLeft: e.target.value })}
                            placeholder={tr('পরীক্ষা নিয়ন্ত্রক', 'Controller of Exams')}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('ডান স্বাক্ষর', 'Right Signatory')}
                        </label>
                        <input
                          value={design.signatoryRight || ''}
                          onChange={(e) => updateDesign({ signatoryRight: e.target.value })}
                          placeholder={tr('মুহতামিম / অধ্যক্ষ', 'Muhtamim / Principal')}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
