import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Download,
  FileCheck2,
  FilePlus2,
  FileText,
  Layers,
  Loader2,
  MonitorPlay,
  MousePointerClick,
  Palette,
  Pencil,
  Play,
  Plus,
  Printer,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  ScanLine,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { auth } from '../lib/firebase';
import {
  allocateCurriculumMarks,
  CURRICULUM_BOARDS,
  EXAM_NAME_PRESETS,
  getClassSubjectCurriculumBadge,
  getClassSubjectQuestionTypes,
  getOptionLabels,
  OMR_COLOR_THEMES,
  parseAnswerKeyShortcut,
  QUESTION_TYPE_CATALOG,
  shuffleMcqOptions,
} from '../data/questionBankDefaults';
function getEbtedayiMergedClasses(settingsClasses: any[], _boardId: CurriculumBoardId) {
  return settingsClasses;
}

function doesClassSubjectMatchItem(
  itemClassId: string,
  itemSubjectId: string,
  targetClass: { id: string } | undefined,
  targetSubject: { id: string } | undefined,
  _boardId: CurriculumBoardId
): boolean {
  if (!targetClass || !targetSubject) return false;
  return itemClassId === targetClass.id && itemSubjectId === targetSubject.id;
}
import { useVisualDocStudio } from '../hooks/useVisualDocStudio';
import {
  CurriculumBoardId,
  OmrColorThemeId,
  OmrSheetConfig,
  QuestionBankItem,
  QuestionPaperItem,
  QuestionType,
  SavedQuestionPaper,
  SheetEvaluationBreakdown,
  SheetEvaluationRecord,
  TextbookChapter,
  TextbookSource,
} from '../types/erp';
import { exportElementAsPng, exportElementsAsPdf, formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { applyVisualEditsToContainer, getPagesFromContainer } from '../utils/visualDocEditor';
import { AiChapterPaperStudio } from './AiChapterPaperStudio';
import { CustomDocBlocksLayer } from './CustomDocBlocksLayer';
import { OmrSheetRenderer } from './OmrSheetRenderer';
import { QuestionPaperPreviewModal } from './QuestionPaperPreviewModal';
import { SmartboardModal } from './SmartboardModal';
import { OnlineExamView } from './OnlineExamView';
import { VisualElementInspector } from './VisualElementInspector';

type SubTab = 'paper_builder' | 'ai_chapter_paper' | 'textbook_bank' | 'omr_studio' | 'evaluate_sheets';
type OmrSubStage = 'setup' | 'preview';

export const QuestionBankView: React.FC = () => {
  const {
    institution,
    settings,
    students,
    textbooks,
    questionBank,
    questionPapers,
    omrSheets,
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
    saveSheetEvaluation,
    syncSubjectMarksToExamResult,
    tr,
    lang,
    notify,
  } = useErp();

  const [activeTab, setActiveTab] = useState<SubTab>('paper_builder');
  const lifetimeSessions = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);

  // Global modal previews
  const [previewPaper, setPreviewPaper] = useState<SavedQuestionPaper | null>(null);
  const [smartboardPaper, setSmartboardPaper] = useState<SavedQuestionPaper | null>(null);
  const [onlineExamPaper, setOnlineExamPaper] = useState<SavedQuestionPaper | null>(null);

  const [dismissedPresetIds, setDismissedPresetIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('atunm_dismissed_nctb2025_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [syncingPresetSubject, setSyncingPresetSubject] = useState(false);

  const dismissPresetIds = (ids: string[]) => {
    const presetOnly = ids.filter((id) => id.startsWith('nctb2025_'));
    if (presetOnly.length === 0) return;
    setDismissedPresetIds((prev) => {
      const next = Array.from(new Set([...prev, ...presetOnly]));
      try {
        localStorage.setItem('atunm_dismissed_nctb2025_ids', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const dismissedPresetSet = useMemo(() => new Set(dismissedPresetIds), [dismissedPresetIds]);
  const firestoreBookIds = useMemo(() => new Set(textbooks.map((b) => b.id)), [textbooks]);
  const firestoreQuestionIds = useMemo(() => new Set(questionBank.map((q) => q.id)), [questionBank]);

  const effectiveTextbooks = textbooks;
  const effectiveQuestionBank = questionBank;

  const bookBoardMap = useMemo(() => {
    const map = new Map<string, CurriculumBoardId>();
    effectiveTextbooks.forEach((b) => {
      if (b.boardId) map.set(b.id, b.boardId);
    });
    return map;
  }, [effectiveTextbooks]);

  const resolveItemBoard = (q: QuestionBankItem): CurriculumBoardId => {
    if (q.boardId) return q.boardId;
    if (q.bookId && bookBoardMap.has(q.bookId)) return bookBoardMap.get(q.bookId)!;
    return 'noorani_chattogram';
  };

  // =========================================================
  // TAB 1: QUESTION PAPER BUILDER STATE
  // =========================================================
  const defaultCurrentYear = settings.currentSession || String(new Date().getFullYear());
  const [pbBoardId, setPbBoardId] = useState<CurriculumBoardId>('noorani_chattogram');
  const pbClasses = useMemo(
    () => getEbtedayiMergedClasses(settings.classes, pbBoardId),
    [settings.classes, pbBoardId]
  );
  const [pbSession, setPbSession] = useState(defaultCurrentYear);
  const [pbExamPresetId, setPbExamPresetId] = useState('first_term');
  const [pbCustomExamName, setPbCustomExamName] = useState('');
  const [pbClassId, setPbClassId] = useState(settings.classes[0]?.id || 'class_1');
  const pbClassObj = useMemo(
    () => pbClasses.find((c) => c.id === pbClassId) || pbClasses[0],
    [pbClasses, pbClassId]
  );
  const [pbSubjectId, setPbSubjectId] = useState(pbClassObj?.subjects[0]?.id || '');
  const resolvedPbSubjectId = useMemo(() => {
    if (pbClassObj?.subjects.some((s: any) => s.id === pbSubjectId)) return pbSubjectId;
    return pbClassObj?.subjects[0]?.id || '';
  }, [pbClassObj, pbSubjectId]);
  const pbSubjectObj = pbClassObj?.subjects.find((s: any) => s.id === resolvedPbSubjectId);

  const [pbSelectedChapterIds, setPbSelectedChapterIds] = useState<string[]>([]);
  const [pbDurationText, setPbDurationText] = useState('২ ঘণ্টা ৩০ মিনিট');
  const [pbUniqueMode, setPbUniqueMode] = useState(true);
  const [pbOnlyWithAnswers, setPbOnlyWithAnswers] = useState(true);
  const [pbSelectionMode, setPbSelectionMode] = useState<'auto' | 'manual'>('auto');
  const [pbShowAllTypes, setPbShowAllTypes] = useState(false);
  const [pbTargetTotalMarks, setPbTargetTotalMarks] = useState<number>(100);

  const pbCurriculumTypes = useMemo(
    () => getClassSubjectQuestionTypes(pbClassObj?.nameBn || '', pbSubjectObj?.nameBn || '', pbBoardId),
    [pbClassObj?.nameBn, pbSubjectObj?.nameBn, pbBoardId]
  );
  const pbCurriculumBadge = useMemo(
    () => getClassSubjectCurriculumBadge(pbClassObj?.nameBn || '', pbSubjectObj?.nameBn || '', pbBoardId),
    [pbClassObj?.nameBn, pbSubjectObj?.nameBn, pbBoardId]
  );

  const [pbTypeConfig, setPbTypeConfig] = useState<
    Record<QuestionType, { enabled: boolean; count: number; marksEach: number }>
  >(() => {
    const rec = getClassSubjectQuestionTypes(
      settings.classes[0]?.nameBn || '',
      settings.classes[0]?.subjects[0]?.nameBn || '',
      'noorani_chattogram'
    );
    return allocateCurriculumMarks(rec, 100);
  });

  // Automatically adapt enabled question types & allocate exact target marks when Board, Class, Subject, or Target Marks changes
  useEffect(() => {
    const recommended = getClassSubjectQuestionTypes(
      pbClassObj?.nameBn || '',
      pbSubjectObj?.nameBn || '',
      pbBoardId
    );
    setPbTypeConfig(allocateCurriculumMarks(recommended, pbTargetTotalMarks));
  }, [pbBoardId, pbClassId, resolvedPbSubjectId, pbClassObj?.nameBn, pbSubjectObj?.nameBn, pbTargetTotalMarks]);

  const plannedTotalMarks = useMemo(
    () =>
      Number(
        QUESTION_TYPE_CATALOG.reduce(
          (sum, qt) =>
            pbTypeConfig[qt.id]?.enabled
              ? sum + (Number(pbTypeConfig[qt.id].count) || 0) * (Number(pbTypeConfig[qt.id].marksEach) || 0)
              : sum,
          0
        ).toFixed(2)
      ),
    [pbTypeConfig]
  );

  const handleResetToCurriculumDefaults = () => {
    const recommended = getClassSubjectQuestionTypes(
      pbClassObj?.nameBn || '',
      pbSubjectObj?.nameBn || '',
      pbBoardId
    );
    setPbTypeConfig(allocateCurriculumMarks(recommended, pbTargetTotalMarks));
    notify(
      'info',
      tr(
        `${pbClassObj?.nameBn || 'শ্রেণি'} - ${pbSubjectObj?.nameBn || 'বিষয়'}-এর কারিকুলাম প্রশ্নপদ্ধতি (${formatNumberByLang(pbTargetTotalMarks, lang)} মার্ক) সক্রিয় করা হয়েছে।`,
        `Reset to curriculum question types (${pbTargetTotalMarks} marks) for ${pbClassObj?.nameEn || 'Class'}.`
      )
    );
  };

  const [pbDraftItems, setPbDraftItems] = useState<QuestionPaperItem[]>([]);
  const [pbSaving, setPbSaving] = useState(false);
  // Scale currently enabled types cleanly so total marks equals pbTargetTotalMarks exactly (never exceeds)
  const handleScaleCountsToTargetMarks = (targetRaw: number) => {
    const target = Math.max(10, Math.round(Number(targetRaw) || 100));
    const enabledTypes = QUESTION_TYPE_CATALOG.filter((qt) => pbTypeConfig[qt.id]?.enabled);
    if (enabledTypes.length === 0) {
      const rec = getClassSubjectQuestionTypes(pbClassObj?.nameBn || '', pbSubjectObj?.nameBn || '', pbBoardId);
      setPbTypeConfig(allocateCurriculumMarks(rec, target));
      return;
    }

    const activeSubset = enabledTypes.slice(0, Math.min(enabledTypes.length, target));
    const weights = activeSubset.map((qt) => {
      const cfg = pbTypeConfig[qt.id];
      return Math.max(1, (cfg?.count || 1) * (cfg?.marksEach || 1));
    });
    const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;

    setPbTypeConfig((prev) => {
      const next = { ...prev };
      let remaining = target;

      activeSubset.forEach((qt, idx) => {
        const cfg = prev[qt.id];
        if (idx === activeSubset.length - 1) {
          // Ensure exact final remainder with clean integer marksEach & count
          const safeRem = Math.max(1, remaining);
          const preferredMarks = Math.max(1, Math.round(cfg.marksEach || 1));
          if (safeRem % preferredMarks === 0) {
            next[qt.id] = { ...cfg, count: Math.max(1, safeRem / preferredMarks), marksEach: preferredMarks };
          } else {
            next[qt.id] = { ...cfg, count: safeRem, marksEach: 1 };
          }
          remaining = 0;
        } else {
          const leftForRest = activeSubset.length - 1 - idx;
          const rawShare = Math.round((target * weights[idx]) / totalWeight);
          const cappedShare = Math.max(1, Math.min(rawShare, remaining - leftForRest));
          const m = Math.max(1, Math.round(cfg.marksEach || 1));
          let cnt = Math.max(1, Math.round(cappedShare / m));
          while (cnt > 1 && cnt * m > cappedShare) cnt -= 1;
          if (cnt * m > remaining - leftForRest) {
            cnt = cappedShare;
            next[qt.id] = { ...cfg, count: Math.max(1, cnt), marksEach: 1 };
            remaining -= Math.max(1, cnt);
          } else {
            next[qt.id] = { ...cfg, count: cnt, marksEach: m };
            remaining -= cnt * m;
          }
        }
      });

      return next;
    });

    notify(
      'success',
      tr(
        `মোট নম্বর ঠিক ${formatNumberByLang(target, lang)} মার্কে সমন্বয় করা হয়েছে!`,
        `Adjusted question distribution to exactly ${target} marks!`
      )
    );
  };

  // Chapters available for selected board + class + subject from textbooks
  const pbSubjectTextbooks = useMemo(
    () =>
      effectiveTextbooks.filter(
        (b) =>
          (b.boardId || 'noorani_chattogram') === pbBoardId &&
          doesClassSubjectMatchItem(b.classId, b.subjectId, pbClassObj, pbSubjectObj, pbBoardId)
      ),
    [effectiveTextbooks, pbBoardId, pbClassObj, pbSubjectObj]
  );

  const pbAvailableChapters = useMemo(() => {
    const list: TextbookChapter[] = [];
    pbSubjectTextbooks.forEach((b) => {
      b.chapters.forEach((ch) => list.push(ch));
    });
    return list;
  }, [pbSubjectTextbooks]);

  // Previously used question IDs in saved papers for Unique Mode
  const usedQuestionIdsSet = useMemo(() => {
    const set = new Set<string>();
    questionPapers
      .filter((p) => p.classId === pbClassId && p.subjectId === resolvedPbSubjectId && p.session === pbSession)
      .forEach((p) => {
        p.items.forEach((it) => {
          if (it.sourceQuestionId) set.add(it.sourceQuestionId);
        });
      });
    return set;
  }, [questionPapers, pbClassId, resolvedPbSubjectId, pbSession]);

  // Filtered Question Bank pool for Paper Builder (strictly isolated by boardId)
  const pbMatchingPool = useMemo(() => {
    return effectiveQuestionBank.filter((q) => {
      if (resolveItemBoard(q) !== pbBoardId) return false;
      if (!doesClassSubjectMatchItem(q.classId, q.subjectId, pbClassObj, pbSubjectObj, pbBoardId)) return false;
      if (pbSelectedChapterIds.length > 0 && !pbSelectedChapterIds.includes(q.chapterId)) return false;
      if (pbOnlyWithAnswers && (!q.answerText || !q.answerText.trim())) return false;
      if (pbUniqueMode && usedQuestionIdsSet.has(q.id)) return false;
      return true;
    });
  }, [effectiveQuestionBank, pbBoardId, pbClassObj, pbSubjectObj, pbSelectedChapterIds, pbOnlyWithAnswers, pbUniqueMode, usedQuestionIdsSet, bookBoardMap]);

  const handleOneClickRandomPick = () => {
    const enabledTypes = QUESTION_TYPE_CATALOG.filter((qt) => pbTypeConfig[qt.id]?.enabled);
    if (enabledTypes.length === 0) {
      notify('error', tr('অন্তত একটি প্রশ্নের ধরন নির্বাচন করুন।', 'Select at least one question type.'));
      return;
    }

    const targetMax = Math.max(1, Number(pbTargetTotalMarks) || 100);
    const picked: QuestionPaperItem[] = [];
    const shortages: string[] = [];
    let runningMarks = 0;

    enabledTypes.forEach((qt) => {
      const cfg = pbTypeConfig[qt.id];
      const marksEach = Number(cfg.marksEach) || 1;
      const candidates = pbMatchingPool.filter((q) => q.type === qt.id);
      const shuffled = [...candidates].sort(() => Math.random() - 0.5);
      const maxAllowedByMarks = Math.max(0, Math.floor((targetMax - runningMarks + 1e-6) / marksEach));
      const wantCount = Math.min(cfg.count, maxAllowedByMarks);
      const chosen = shuffled.slice(0, wantCount);

      chosen.forEach((q, idx) => {
        if (runningMarks + marksEach > targetMax + 1e-6) return;
        runningMarks = Number((runningMarks + marksEach).toFixed(2));
        const baseItem: QuestionPaperItem = {
          id: `pi_${q.id}_${Date.now()}_${idx}`,
          sourceQuestionId: q.id,
          type: q.type,
          chapterId: q.chapterId,
          chapterTitleBn: q.chapterTitleBn,
          prompt: q.prompt,
          stimulus: q.stimulus,
          options: q.options,
          correctOptionIndex: q.correctOptionIndex,
          answerText: q.answerText,
          marks: marksEach,
        };
        picked.push(q.type === 'mcq' ? shuffleMcqOptions(baseItem) : baseItem);
      });

      if (chosen.length < wantCount) {
        shortages.push(`${tr(qt.labelBn, qt.labelEn)} (${chosen.length}/${wantCount})`);
      }
    });

    setPbDraftItems(picked);
    if (picked.length === 0) {
      notify(
        'info',
        tr(
          'এই শ্রেণি ও বিষয়ে নির্বাচিত ধরনের কোনো প্রশ্ন ব্যাংকে নেই। ট্যাব ২ থেকে পাঠ্যবই পিডিএফ আপলোড করুন অথবা নিজে প্রশ্ন যোগ করুন।',
          'No matching questions found in the bank for this subject. Upload the textbook PDF in Tab 2 or add questions manually.'
        )
      );
    } else if (shortages.length > 0 || runningMarks < targetMax) {
      notify(
        'info',
        tr(
          `প্রশ্ন ব্যাংক থেকে ${picked.length}টি প্রশ্ন বাছাই হয়েছে (মোট ${formatNumberByLang(runningMarks, lang)}/${formatNumberByLang(targetMax, lang)} মার্ক)। ঘাটতি পূরণে ট্যাব ২ থেকে পাঠ্যবইয়ের প্রশ্ন যোগ করুন বা প্রশ্নের সংখ্যা/নম্বর সমন্বয় করুন।`,
          `Picked ${picked.length} questions from bank (${runningMarks}/${targetMax} marks). Add textbook questions in Tab 2 or adjust counts/marks.`
        )
      );
    } else {
      notify(
        'success',
        tr(
          `${picked.length}টি ইউনিক প্রশ্ন (পূর্ণমান ${formatNumberByLang(runningMarks, lang)} মার্ক) এক ক্লিকে বাছাই হয়েছে!`,
          `Selected ${picked.length} questions (${runningMarks} marks) in one click!`
        )
      );
    }
  };

  const handleAiComposePaperFromBank = async () => {
    if (pbMatchingPool.length === 0) {
      notify(
        'error',
        tr(
          'প্রশ্নব্যাংকে কোনো প্রশ্ন নেই! অনুগ্রহ করে ট্যাব ২ থেকে বই স্ক্যান বা কারিকুলাম প্রশ্ন যুক্ত করুন।',
          'No saved questions in the bank. Please upload or generate questions in Tab 2 first.'
        )
      );
      return;
    }

    const currentAdminUser = auth.currentUser;
    if (!currentAdminUser) {
      handleOneClickRandomPick();
      return;
    }

    setAiComposingPaper(true);
    try {
      const token = await currentAdminUser.getIdToken();
      const res = await fetch('/api/question-bank/ai-compose-paper', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          boardId: pbBoardId,
          classNameBn: pbClassObj?.nameBn || '',
          subjectNameBn: pbSubjectObj?.nameBn || '',
          targetMarks: pbTargetTotalMarks,
          typeConfig: pbTypeConfig,
          bankQuestions: pbMatchingPool,
        }),
      });

      if (!res.ok) {
        handleOneClickRandomPick();
        return;
      }

      const resJson = await res.json();
      const items = Array.isArray(resJson.items) ? resJson.items : [];
      if (items.length === 0) {
        handleOneClickRandomPick();
        return;
      }

      const composedDraft: QuestionPaperItem[] = items.map((it: any, idx: number) => {
        const orig = pbMatchingPool.find((q) => q.id === (it.sourceQuestionId || it.id)) || pbMatchingPool[0];
        return {
          id: `draft_${Date.now()}_${idx}`,
          sourceQuestionId: orig.id,
          chapterId: orig.chapterId,
          chapterTitleBn: orig.chapterTitleBn,
          type: orig.type,
          prompt: orig.prompt,
          stimulus: orig.stimulus,
          options: orig.options,
          correctOptionIndex: orig.correctOptionIndex,
          answerText: orig.answerText,
          marks: Number(it.marks) || Number(orig.defaultMarks) || 1,
          difficulty: orig.difficulty || 'medium',
          sectionIdx: idx + 1,
        };
      });

      const totalMarks = composedDraft.reduce((s, it) => s + (Number(it.marks) || 0), 0);
      setPbDraftItems(composedDraft);
      setPbSelectionMode('auto');
      notify(
        'success',
        tr(
          `সংরক্ষিত প্রশ্নব্যাংক থেকে ঠিক ${formatNumberByLang(totalMarks, lang)} নম্বরের ${formatNumberByLang(composedDraft.length, lang)}টি প্রশ্ন এআই দিয়ে নির্ভুলভাবে সাজানো হয়েছে!`,
          `Composed balanced exam paper of ${totalMarks} marks with ${composedDraft.length} questions exclusively from Question Bank!`
        )
      );
    } catch {
      handleOneClickRandomPick();
    } finally {
      setAiComposingPaper(false);
    }
  };

  const toggleManualBankQuestion = (q: QuestionBankItem) => {
    const existsIdx = pbDraftItems.findIndex((it) => it.sourceQuestionId === q.id);
    if (existsIdx >= 0) {
      setPbDraftItems((prev) => prev.filter((_, idx) => idx !== existsIdx));
    } else {
      const m = Number(pbTypeConfig[q.type]?.marksEach) || Number(q.defaultMarks) || 1;
      const currentTotal = pbDraftItems.reduce((s, it) => s + (Number(it.marks) || 0), 0);
      if (currentTotal + m > pbTargetTotalMarks + 1e-6) {
        notify(
          'error',
          tr(
            `নির্ধারিত পূর্ণমান (${formatNumberByLang(pbTargetTotalMarks, lang)} মার্ক) অতিক্রম করা যাবে না!`,
            `Cannot exceed target full marks (${pbTargetTotalMarks})!`
          )
        );
        return;
      }
      const baseItem: QuestionPaperItem = {
        id: `pi_${q.id}_${Date.now()}`,
        sourceQuestionId: q.id,
        type: q.type,
        chapterId: q.chapterId,
        chapterTitleBn: q.chapterTitleBn,
        prompt: q.prompt,
        stimulus: q.stimulus,
        options: q.options,
        correctOptionIndex: q.correctOptionIndex,
        answerText: q.answerText,
        marks: m,
      };
      setPbDraftItems((prev) => [...prev, q.type === 'mcq' ? shuffleMcqOptions(baseItem) : baseItem]);
    }
  };

  const handleShuffleDraftMcqs = () => {
    setPbDraftItems((prev) =>
      prev.map((it) => (it.type === 'mcq' ? shuffleMcqOptions(it) : it))
    );
    notify('success', tr('সকল MCQ প্রশ্নের অপশন এলোমেলো (ক/খ/গ/ঘ) করা হয়েছে!', 'Shuffled MCQ answer positions randomly!'));
  };

  const handleSaveAndOpenPaper = async () => {
    if (pbDraftItems.length === 0) {
      notify('error', tr('অন্তত ১টি প্রশ্ন বাছাই করুন।', 'Select at least 1 question first.'));
      return;
    }
    const totalMarks = Number(pbDraftItems.reduce((s, it) => s + (Number(it.marks) || 0), 0).toFixed(2));
    if (totalMarks > pbTargetTotalMarks + 0.01) {
      notify(
        'error',
        tr(
          `মোট নম্বর (${formatNumberByLang(totalMarks, lang)}) নির্ধারিত পূর্ণমান (${formatNumberByLang(pbTargetTotalMarks, lang)}) এর বেশি! অনুগ্রহ করে কমান।`,
          `Total marks (${totalMarks}) exceeds target (${pbTargetTotalMarks}). Please reduce marks or items.`
        )
      );
      return;
    }

    const preset = EXAM_NAME_PRESETS.find((e) => e.id === pbExamPresetId);
    const examNameBn =
      pbExamPresetId === 'custom' ? pbCustomExamName.trim() || 'বিশেষ পরীক্ষা' : preset?.bn || 'পরীক্ষা';
    const examNameEn =
      pbExamPresetId === 'custom'
        ? transliterateBnToEn(pbCustomExamName.trim() || 'Custom Exam')
        : preset?.en || 'Examination';

    const chapterSummaryText =
      pbSelectedChapterIds.length === 0
        ? tr('সব অধ্যায়', 'All Chapters')
        : pbAvailableChapters
            .filter((c) => pbSelectedChapterIds.includes(c.id))
            .map((c) => c.titleBn)
            .join(', ');

    const now = new Date().toISOString();
    const safeIdPart = (val: string) => (val || 'x').replace(/[^a-zA-Z0-9_-]/g, '_');
    const newPaper: SavedQuestionPaper = {
      id: `paper_${safeIdPart(pbSession)}_${safeIdPart(pbClassId)}_${safeIdPart(resolvedPbSubjectId)}_${Date.now()}`,
      session: pbSession.trim() || defaultCurrentYear,
      boardId: pbBoardId,
      examTypeId: pbExamPresetId,
      examNameBn,
      examNameEn,
      classId: pbClassId,
      classNameBn: pbClassObj?.nameBn || '',
      classNameEn: pbClassObj?.nameEn || '',
      subjectId: resolvedPbSubjectId,
      subjectNameBn: pbSubjectObj?.nameBn || '',
      subjectNameEn: pbSubjectObj?.nameEn || '',
      chapterIds: pbSelectedChapterIds,
      chapterSummaryText,
      durationText: pbDurationText,
      totalMarks,
      items: pbDraftItems,
      controlConfig: {
        showWatermark: true,
        watermarkText: institution.nameBn,
        setCode: 'ক',
        numberingStyle: 'bn',
        paperLanguage: 'bn',
        fontSizePx: 13,
        columns: 1,
        showTeacherAnswers: false,
      },
      publishedOnline: false,
      onlineTimeMinutes: 30,
      createdAt: now,
      updatedAt: now,
    };

    setPbSaving(true);
    try {
      await saveQuestionPaper(newPaper);
      setPreviewPaper(newPaper);
      notify('success', tr('প্রশ্নপত্র সেশন অনুযায়ী সংরক্ষিত হয়েছে!', 'Question paper saved under session!'));
    } finally {
      setPbSaving(false);
    }
  };

  // =========================================================
  // TAB 2: TEXTBOOK PDF UPLOAD & QUESTION BANK STATE
  // =========================================================
  const [tbBoardId, setTbBoardId] = useState<CurriculumBoardId>('noorani_chattogram');
  const tbClasses = useMemo(
    () => getEbtedayiMergedClasses(settings.classes, tbBoardId),
    [settings.classes, tbBoardId]
  );
  const [tbClassId, setTbClassId] = useState(settings.classes[0]?.id || 'class_1');
  const tbClassObj = useMemo(
    () => tbClasses.find((c) => c.id === tbClassId) || tbClasses[0],
    [tbClasses, tbClassId]
  );
  const [tbSubjectId, setTbSubjectId] = useState(tbClassObj?.subjects[0]?.id || '');
  const resolvedTbSubjectId = useMemo(() => {
    if (tbClassObj?.subjects.some((s: any) => s.id === tbSubjectId)) return tbSubjectId;
    return tbClassObj?.subjects[0]?.id || '';
  }, [tbClassObj, tbSubjectId]);
  const tbSubjectObj = tbClassObj?.subjects.find((s: any) => s.id === resolvedTbSubjectId);

  const tbCurriculumTypes = useMemo(
    () => getClassSubjectQuestionTypes(tbClassObj?.nameBn || '', tbSubjectObj?.nameBn || '', tbBoardId),
    [tbClassObj?.nameBn, tbSubjectObj?.nameBn, tbBoardId]
  );
  const tbCurriculumBadge = useMemo(
    () => getClassSubjectCurriculumBadge(tbClassObj?.nameBn || '', tbSubjectObj?.nameBn || '', tbBoardId),
    [tbClassObj?.nameBn, tbSubjectObj?.nameBn, tbBoardId]
  );

  const [tbSession, setTbSession] = useState(defaultCurrentYear);
  const [tbExtraHint, setTbExtraHint] = useState('');
  const [scanningPdf, setScanningPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{
    stage: 'uploading' | 'analyzing' | 'saving';
    percent: number;
    uploadedMb: string;
    totalMb: string;
    statusTextBn?: string;
    statusTextEn?: string;
  } | null>(null);
  const [showAllSavedBooks, setShowAllSavedBooks] = useState(false);
  const [addingChapterBookId, setAddingChapterBookId] = useState<string | null>(null);
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [editBookForm, setEditBookForm] = useState<{
    titleBn: string;
    titleEn: string;
    classId: string;
    subjectId: string;
    session: string;
  }>({ titleBn: '', titleEn: '', classId: '', subjectId: '', session: '2026' });
  const [savingBookEdit, setSavingBookEdit] = useState(false);
  const [replacingBookTarget, setReplacingBookTarget] = useState<TextbookSource | null>(null);
  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string | null>(null);
  const [confirmClearSubjectQs, setConfirmClearSubjectQs] = useState(false);
  const [clearingSubjectQs, setClearingSubjectQs] = useState(false);

  type IngestionMethod = 'compact_pdf' | 'text_format';
  const [tbIngestionMethod, setTbIngestionMethod] = useState<IngestionMethod>('compact_pdf');
  const [textFormatContent, setTextFormatContent] = useState('');
  const [uploadedTextFileName, setUploadedTextFileName] = useState('');
  const [extractingFromText, setExtractingFromText] = useState(false);
  const [aiComposingPaper, setAiComposingPaper] = useState(false);

  useEffect(() => {
    setConfirmDeleteBookId(null);
    setConfirmClearSubjectQs(false);
  }, [tbBoardId, tbClassId, resolvedTbSubjectId]);

  // Manual Question Creation Form
  const [showManualForm, setShowManualForm] = useState(false);
  const [mqChapterId, setMqChapterId] = useState('');
  const [mqType, setMqType] = useState<QuestionType>('mcq');
  const [mqPrompt, setMqPrompt] = useState('');
  const [mqStimulus, setMqStimulus] = useState('');
  const [mqOptions, setMqOptions] = useState(['', '', '', '']);
  const [mqCorrectIdx, setMqCorrectIdx] = useState(0);
  const [mqAnswerText, setMqAnswerText] = useState('');
  const [mqMarks, setMqMarks] = useState(1);

  // Bank filter
  const [bankFilterType, setBankFilterType] = useState<string>('all');
  const [bankFilterChapter, setBankFilterChapter] = useState<string>('all');

  const tbBoardTextbooks = useMemo(
    () => effectiveTextbooks.filter((b) => (b.boardId || 'noorani_chattogram') === tbBoardId),
    [effectiveTextbooks, tbBoardId]
  );

  const tbBooksFiltered = useMemo(
    () =>
      showAllSavedBooks
        ? tbBoardTextbooks
        : tbBoardTextbooks.filter((b) =>
            doesClassSubjectMatchItem(b.classId, b.subjectId, tbClassObj, tbSubjectObj, tbBoardId)
          ),
    [tbBoardTextbooks, tbClassObj, tbSubjectObj, tbBoardId, showAllSavedBooks]
  );

  const tbChaptersFiltered = useMemo(() => {
    const out: TextbookChapter[] = [];
    tbBoardTextbooks
      .filter((b) => doesClassSubjectMatchItem(b.classId, b.subjectId, tbClassObj, tbSubjectObj, tbBoardId))
      .forEach((b) => out.push(...b.chapters));
    return out;
  }, [tbBoardTextbooks, tbClassObj, tbSubjectObj, tbBoardId]);

  const tbAllSubjectQuestions = useMemo(
    () =>
      effectiveQuestionBank.filter(
        (q) =>
          resolveItemBoard(q) === tbBoardId &&
          doesClassSubjectMatchItem(q.classId, q.subjectId, tbClassObj, tbSubjectObj, tbBoardId)
      ),
    [effectiveQuestionBank, tbBoardId, tbClassObj, tbSubjectObj, bookBoardMap]
  );

  const tbUnsyncedPresetBooks = useMemo(
    () => tbBooksFiltered.filter((b) => b.id.startsWith('nctb2025_') && !firestoreBookIds.has(b.id)),
    [tbBooksFiltered, firestoreBookIds]
  );
  const tbUnsyncedPresetQuestions = useMemo(
    () => tbAllSubjectQuestions.filter((q) => q.id.startsWith('nctb2025_') && !firestoreQuestionIds.has(q.id)),
    [tbAllSubjectQuestions, firestoreQuestionIds]
  );

  const handleSyncSubjectPresetsToFirestore = async () => {
    if (tbUnsyncedPresetBooks.length === 0 && tbUnsyncedPresetQuestions.length === 0) return;
    setSyncingPresetSubject(true);
    try {
      for (const bk of tbUnsyncedPresetBooks) {
        await saveTextbook({
          ...bk,
          classId: tbClassId,
          subjectId: resolvedTbSubjectId || bk.subjectId,
        });
      }
      if (tbUnsyncedPresetQuestions.length > 0) {
        await saveQuestionBankItems(
          tbUnsyncedPresetQuestions.map((q) => ({
            ...q,
            classId: tbClassId,
            subjectId: resolvedTbSubjectId || q.subjectId,
          }))
        );
      }
      notify(
        'success',
        tr(
          `${formatNumberByLang(tbUnsyncedPresetQuestions.length, lang)}টি ২০২৫ পাঠ্যভিত্তিক প্রশ্ন স্থায়ীভাবে ডাটাবেজে সংরক্ষিত হয়েছে!`,
          `Saved ${tbUnsyncedPresetQuestions.length} 2025 textbook questions to Firestore!`
        )
      );
    } finally {
      setSyncingPresetSubject(false);
    }
  };

  const tbQuestionsFiltered = useMemo(() => {
    return tbAllSubjectQuestions.filter((q) => {
      if (bankFilterType !== 'all' && q.type !== bankFilterType) return false;
      if (bankFilterChapter !== 'all' && q.chapterId !== bankFilterChapter) return false;
      return true;
    });
  }, [tbAllSubjectQuestions, bankFilterType, bankFilterChapter]);

  const processAndSavePdfFile = async (
    file: File,
    opts?: {
      targetClassId?: string;
      targetSubjectId?: string;
      targetSession?: string;
      replaceBook?: TextbookSource | null;
    }
  ) => {
    const currentAdminUser = auth.currentUser;
    if (!currentAdminUser) {
      notify('error', tr('আগে অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।', 'Please sign in as admin first.'));
      return;
    }

    const useBoardId: CurriculumBoardId = opts?.replaceBook?.boardId || tbBoardId;
    const useClassId = opts?.targetClassId || tbClassId;
    const useClassObj = settings.classes.find((c) => c.id === useClassId) || tbClassObj;
    const useSubjectId = opts?.targetSubjectId || resolvedTbSubjectId;
    const useSubjectObj = useClassObj?.subjects.find((s: any) => s.id === useSubjectId) || tbSubjectObj;
    const useSession = opts?.targetSession || tbSession;

    const totalMb = (file.size / (1024 * 1024)).toFixed(1);
    setScanningPdf(true);
    setPdfProgress({
      stage: 'uploading',
      percent: 0,
      uploadedMb: '0.0',
      totalMb,
    });

    try {
      let activeToken = await currentAdminUser.getIdToken();

      const uint8ToBase64 = (bytes: Uint8Array): string => {
        let binary = '';
        const sliceLen = 8192;
        for (let i = 0; i < bytes.length; i += sliceLen) {
          const chunk = bytes.subarray(i, Math.min(i + sliceLen, bytes.length));
          binary += String.fromCharCode(...chunk);
        }
        return btoa(binary);
      };

      const fetchJsonWithRetry = async (
        url: string,
        buildInit: (token: string) => RequestInit,
        fallbackMsg: string,
        optsRetry?: { timeoutMs?: number; maxAttempts?: number }
      ): Promise<Record<string, unknown>> => {
        const timeoutMs = optsRetry?.timeoutMs ?? 35000;
        const maxAttempts = optsRetry?.maxAttempts ?? 4;
        let lastErr: Error | null = null;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          try {
            if (attempt > 1) {
              activeToken = await currentAdminUser.getIdToken(true);
            }
            const resp = await fetch(url, {
              ...buildInit(activeToken),
              signal: controller.signal,
            });
            clearTimeout(timer);

            if (resp.status === 401 && attempt < maxAttempts) {
              activeToken = await currentAdminUser.getIdToken(true);
              continue;
            }

            const contentType = (resp.headers.get('content-type') || '').toLowerCase();
            const rawText = await resp.text();
            const trimmed = rawText.trimStart();
            const looksLikeHtml =
              contentType.includes('text/html') ||
              trimmed.startsWith('<!doctype') ||
              trimmed.startsWith('<html') ||
              trimmed.startsWith('<');

            if (looksLikeHtml) {
              lastErr = new Error(fallbackMsg);
              if (attempt < maxAttempts) {
                await new Promise((r) => setTimeout(r, attempt * 900));
                continue;
              }
              throw lastErr;
            }

            let parsed: Record<string, unknown> = {};
            if (rawText) {
              try {
                parsed = JSON.parse(rawText) as Record<string, unknown>;
              } catch {
                lastErr = new Error(fallbackMsg);
                if (!resp.ok && attempt < maxAttempts) {
                  await new Promise((r) => setTimeout(r, attempt * 700));
                  continue;
                }
                throw lastErr;
              }
            }

            if (!resp.ok) {
              const serverMsg =
                typeof parsed.error === 'string' && parsed.error.trim() ? parsed.error : fallbackMsg;
              lastErr = new Error(serverMsg);
              if ((resp.status >= 500 || resp.status === 429 || resp.status === 408) && attempt < maxAttempts) {
                await new Promise((r) => setTimeout(r, attempt * 800));
                continue;
              }
              throw lastErr;
            }

            return parsed;
          } catch (err) {
            clearTimeout(timer);
            const msg = err instanceof Error ? err.message : fallbackMsg;
            lastErr = err instanceof Error && err.name === 'AbortError'
              ? new Error(`${fallbackMsg} (Timeout)`)
              : err instanceof Error
              ? err
              : new Error(fallbackMsg);
            const isNonRetryableClientErr =
              msg.includes('Unauthorized') || msg.includes('Missing uploadId') || msg.includes('required');
            if (!isNonRetryableClientErr && attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, attempt * 800));
              continue;
            }
            throw lastErr;
          }
        }
        throw lastErr || new Error(fallbackMsg);
      };

      const uploadFileDirectOrFast = async (): Promise<{ uploadId: string; totalChunks: number }> => {
        const uploadId = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        // Strategy A: Direct binary streaming up to 120MB (Single fast stream, native browser fetch, zero Base64 overhead!)
        if (file.size <= 120 * 1024 * 1024) {
          setPdfProgress({
            stage: 'uploading',
            percent: 30,
            uploadedMb: (file.size / (1024 * 1024) * 0.3).toFixed(1),
            totalMb,
            statusTextBn: 'উচ্চগতির ক্লাউড ড্রাইভে সরাসরি ফাইল আপলোড হচ্ছে...',
            statusTextEn: 'Direct streaming upload to cloud server...',
          });

          await fetchJsonWithRetry(
            '/api/question-bank/upload-pdf-direct',
            (token) => ({
              method: 'POST',
              headers: {
                'Content-Type': 'application/pdf',
                'x-upload-id': uploadId,
                Authorization: `Bearer ${token}`,
              },
              body: file,
            }),
            'Direct PDF upload failed. Please try again or use text paste.',
            { timeoutMs: 90000, maxAttempts: 3 }
          );

          setPdfProgress({
            stage: 'uploading',
            percent: 100,
            uploadedMb: totalMb,
            totalMb,
          });

          return { uploadId, totalChunks: 1 };
        }

        // Strategy B: 8MB raw binary chunks for large files > 120MB (Zero Base64 overhead)
        const CHUNK_SIZE = 8 * 1024 * 1024;
        const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
        let uploadedBytesTotal = 0;

        for (let idx = 0; idx < totalChunks; idx++) {
          const start = idx * CHUNK_SIZE;
          const end = Math.min(file.size, start + CHUNK_SIZE);
          const chunkBlob = file.slice(start, end);

          await fetchJsonWithRetry(
            '/api/question-bank/upload-pdf-chunk',
            (token) => ({
              method: 'POST',
              headers: {
                'Content-Type': 'application/octet-stream',
                'x-upload-id': uploadId,
                'x-chunk-index': String(idx),
                Authorization: `Bearer ${token}`,
              },
              body: chunkBlob,
            }),
            `Chunk ${idx + 1} upload failed.`,
            { timeoutMs: 45000, maxAttempts: 4 }
          );

          uploadedBytesTotal = Math.min(file.size, uploadedBytesTotal + (end - start));
          const pct = Math.min(99, Math.round((uploadedBytesTotal / Math.max(1, file.size)) * 100));
          setPdfProgress({
            stage: 'uploading',
            percent: pct,
            uploadedMb: (uploadedBytesTotal / (1024 * 1024)).toFixed(1),
            totalMb,
          });
        }

        return { uploadId, totalChunks };
      };

      type PdfQuestionRaw = {
        chapterNo: number;
        sourcePage?: number;
        type: QuestionType;
        prompt: string;
        stimulus?: string;
        options?: string[];
        correctOptionIndex?: number;
        answerText: string;
        defaultMarks?: number;
        difficulty?: 'easy' | 'medium' | 'hard';
      };

      type PdfScanResult = {
        bookTitleBn?: string;
        bookTitleEn?: string;
        chapters?: Array<{
          chapterNo?: number;
          titleBn?: string;
          titleEn?: string;
          pageRange?: string;
          topicsSummary?: string;
        }>;
        questions?: PdfQuestionRaw[];
        totalPages?: number;
        scannedPages?: number;
      };

      const { uploadId, totalChunks } = await uploadFileDirectOrFast();

      setPdfProgress({
        stage: 'analyzing',
        percent: 5,
        uploadedMb: totalMb,
        totalMb,
        statusTextBn: 'অনলাইন ক্লাউডে দ্রুত বিশ্লেষণ শুরু হচ্ছে...',
        statusTextEn: 'Starting fast cloud analysis...',
      });

      const startJson = (await fetchJsonWithRetry(
        '/api/question-bank/start-pdf-job',
        (token) => ({
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            uploadId,
            totalChunks,
            fileName: file.name,
            expectedBytes: file.size,
            boardType: useBoardId,
            classNameBn: useClassObj?.nameBn || '',
            classNameEn: useClassObj?.nameEn || '',
            subjectNameBn: useSubjectObj?.nameBn || '',
            subjectNameEn: useSubjectObj?.nameEn || '',
            session: useSession,
            extraHint: tbExtraHint,
          }),
        }),
        'Failed to start PDF scan.',
        { timeoutMs: 25000, maxAttempts: 4 }
      )) as { jobId?: string };

      if (!startJson.jobId) {
        throw new Error('Could not initialize background PDF analysis job.');
      }

      let data: PdfScanResult | null = null;
      const maxPolls = 240; // ~3.5 minutes max safety ceiling
      for (let pollCount = 1; pollCount <= maxPolls; pollCount++) {
        await new Promise((r) => setTimeout(r, 900));
        const pollJson = (await fetchJsonWithRetry(
          `/api/question-bank/pdf-job/${encodeURIComponent(startJson.jobId)}`,
          (token) => ({
            headers: { Authorization: `Bearer ${token}` },
          }),
          'Failed to check PDF scan progress.',
          { timeoutMs: 15000, maxAttempts: 4 }
        )) as {
          status?: 'processing' | 'done' | 'error';
          percent?: number;
          stageBn?: string;
          stageEn?: string;
          error?: string;
          result?: PdfScanResult;
        };

        if (pollJson.status === 'error') {
          throw new Error(pollJson.error || 'PDF scan failed.');
        }
        if (pollJson.status === 'done' && pollJson.result) {
          data = pollJson.result;
          break;
        }
        setPdfProgress({
          stage: 'analyzing',
          percent: Math.max(5, Math.min(99, Number(pollJson.percent) || 10)),
          uploadedMb: totalMb,
          totalMb,
          statusTextBn: pollJson.stageBn,
          statusTextEn: pollJson.stageEn,
        });
      }

      if (!data) {
        throw new Error('PDF analysis timed out. Please try again.');
      }

      setPdfProgress({
        stage: 'saving',
        percent: 100,
        uploadedMb: totalMb,
        totalMb,
      });

      const now = new Date().toISOString();
      const safeIdPart = (val: string) => (val || 'x').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
      const bookId = opts?.replaceBook?.id || `tb_${safeIdPart(useClassId)}_${safeIdPart(useSubjectId)}_${Date.now()}`;
      const rawChapters = Array.isArray(data.chapters) ? data.chapters : [];
      const chapters: TextbookChapter[] = rawChapters.map(
        (c: { chapterNo?: number; titleBn?: string; titleEn?: string; pageRange?: string; topicsSummary?: string }, idx: number) => ({
          id: `${bookId}_ch_${Number(c.chapterNo) || idx + 1}`,
          chapterNo: Number(c.chapterNo) || idx + 1,
          titleBn: (c.titleBn || `অধ্যায় ${idx + 1}`).trim(),
          titleEn: (c.titleEn || `Chapter ${idx + 1}`).trim(),
          ...(c.pageRange ? { pageRange: String(c.pageRange).slice(0, 40) } : {}),
          ...(c.topicsSummary ? { topicsSummary: String(c.topicsSummary).slice(0, 300) } : {}),
        })
      );

      if (chapters.length === 0) {
        chapters.push({
          id: `${bookId}_ch_1`,
          chapterNo: 1,
          titleBn: useSubjectObj?.nameBn || 'সম্পূর্ণ বই',
          titleEn: useSubjectObj?.nameEn || 'Full Book',
        });
      }

      const defaultTitleBn = useSubjectObj?.nameBn
        ? `${useClassObj?.nameBn ? `${useClassObj.nameBn} — ` : ''}${useSubjectObj.nameBn}`
        : data.bookTitleBn || file.name;
      const defaultTitleEn = useSubjectObj?.nameEn
        ? `${useClassObj?.nameEn ? `${useClassObj.nameEn} — ` : ''}${useSubjectObj.nameEn}`
        : data.bookTitleEn || file.name;

      const book: TextbookSource = {
        id: bookId,
        boardId: useBoardId,
        classId: useClassId,
        subjectId: useSubjectId || 'general',
        subjectNameBn: useSubjectObj?.nameBn || '',
        subjectNameEn: useSubjectObj?.nameEn || '',
        titleBn: defaultTitleBn,
        titleEn: defaultTitleEn,
        fileName: `${file.name} (${totalMb} MB)`,
        session: useSession,
        chapters,
        createdAt: opts?.replaceBook?.createdAt || now,
        updatedAt: now,
      };
      await saveTextbook(book);

      if (opts?.replaceBook) {
        const rep = opts.replaceBook;
        const oldChIds = new Set(rep.chapters.map((c) => c.id));
        const oldQIds = questionBank
          .filter((q) => q.bookId === rep.id || oldChIds.has(q.chapterId))
          .map((q) => q.id);
        if (oldQIds.length > 0) {
          await deleteQuestionBankItems(oldQIds);
        }
      }

      const rawQs = Array.isArray(data.questions) ? data.questions : [];
      const bankItems: QuestionBankItem[] = rawQs.map(
        (
          q: {
            chapterNo: number;
            sourcePage?: number;
            type: QuestionType;
            prompt: string;
            stimulus?: string;
            options?: string[];
            correctOptionIndex?: number;
            answerText: string;
            defaultMarks?: number;
            difficulty?: 'easy' | 'medium' | 'hard';
          },
          idx: number
        ) => {
          const ch = chapters.find((c) => c.chapterNo === Number(q.chapterNo)) || chapters[0];
          const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === q.type);
          return {
            id: `qb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            boardId: useBoardId,
            bookId,
            classId: useClassId,
            subjectId: useSubjectId || 'general',
            chapterId: ch.id,
            chapterTitleBn: ch.titleBn,
            session: useSession,
            type: q.type,
            prompt: q.prompt || '',
            ...(typeof q.sourcePage === 'number' && q.sourcePage > 0 ? { sourcePage: q.sourcePage } : {}),
            ...(q.stimulus ? { stimulus: q.stimulus } : {}),
            ...(Array.isArray(q.options) && q.options.length > 0 ? { options: q.options } : {}),
            ...(typeof q.correctOptionIndex === 'number' ? { correctOptionIndex: q.correctOptionIndex } : {}),
            answerText: q.answerText || '',
            defaultMarks: Number(q.defaultMarks) || meta?.defaultMarks || 1,
            difficulty: q.difficulty || 'medium',
            usedInPaperIds: [],
            createdAt: now,
            updatedAt: now,
          };
        }
      );

      if (bankItems.length > 0) {
        await saveQuestionBankItems(bankItems);
      }

      const pageSummaryBn =
        typeof data.totalPages === 'number' && data.totalPages > 0
          ? ` (${formatNumberByLang(data.scannedPages || data.totalPages, lang)}/${formatNumberByLang(data.totalPages, lang)} পৃষ্ঠা স্ক্যান)`
          : '';
      const pageSummaryEn =
        typeof data.totalPages === 'number' && data.totalPages > 0
          ? ` (${data.scannedPages || data.totalPages}/${data.totalPages} pages scanned)`
          : '';

      notify(
        bankItems.length > 0 ? 'success' : 'info',
        tr(
          `পাঠ্যবই সংরক্ষিত হয়েছে${pageSummaryBn}! ${formatNumberByLang(chapters.length, lang)}টি অধ্যায় ও ${formatNumberByLang(bankItems.length, lang)}টি হুবহু প্রশ্নোত্তর যুক্ত হয়েছে।`,
          `Textbook saved${pageSummaryEn}! Extracted ${chapters.length} chapters & ${bankItems.length} verbatim Q&As.`
        )
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'PDF scan failed.');
    } finally {
      setScanningPdf(false);
      setPdfProgress(null);
      setReplacingBookTarget(null);
    }
  };

  const handleUploadTextbookPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processAndSavePdfFile(file, {
      replaceBook: replacingBookTarget,
      targetClassId: replacingBookTarget?.classId,
      targetSubjectId: replacingBookTarget?.subjectId,
      targetSession: replacingBookTarget?.session,
    });
  };

  const autoMatchClassSubjectFromFilename = (rawName: string): { classId?: string; subjectId?: string; matchedLabel?: string } => {
    const clean = rawName
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .toLowerCase()
      .trim();
    if (!clean) return {};

    const classKeywords: Array<{ tokens: string[]; rank: number }> = [
      { tokens: ['১ম', 'প্রথম', '1st', 'class 1', 'class-1', 'শ্রেণি ১', 'শ্রেণি 1'], rank: 1 },
      { tokens: ['২য়', '২য়', 'দ্বিতীয়', 'দ্বিতীয়', '2nd', 'class 2', 'class-2', 'শ্রেণি ২', 'শ্রেণি 2'], rank: 2 },
      { tokens: ['৩য়', '৩য়', 'তৃতীয়', 'তৃতীয়', '3rd', 'class 3', 'class-3', 'শ্রেণি ৩', 'শ্রেণি 3'], rank: 3 },
      { tokens: ['৪র্থ', 'চতুর্থ', '4th', 'class 4', 'class-4', 'শ্রেণি ৪', 'শ্রেণি 4'], rank: 4 },
      { tokens: ['৫ম', 'পঞ্চম', '5th', 'class 5', 'class-5', 'শ্রেণি ৫', 'শ্রেণি 5'], rank: 5 },
      { tokens: ['নার্সারি', 'শিশু', 'প্রাক', 'nursery', 'play', 'kg'], rank: 0 },
    ];

    let matchedClass = tbClasses.find((c) => {
      const bn = String(c.nameBn || '').toLowerCase();
      const en = String(c.nameEn || '').toLowerCase();
      return (bn && clean.includes(bn)) || (en && clean.includes(en));
    });

    if (!matchedClass) {
      const hitRank = classKeywords.find((k) => k.tokens.some((t) => clean.includes(t)));
      if (hitRank) {
        matchedClass = tbClasses.find((c) => {
          const text = `${c.nameBn || ''} ${c.nameEn || ''}`.toLowerCase();
          return hitRank.tokens.some((t) => text.includes(t));
        });
      }
    }

    const targetClass = matchedClass || tbClassObj;
    const subjectsList: any[] = targetClass?.subjects || [];
    const subjectAliases: Array<{ keys: string[]; matches: string[] }> = [
      { keys: ['বাংলা', 'bangla', 'bengali'], matches: ['বাংলা', 'bangla'] },
      { keys: ['ইংরেজি', 'english', 'eng'], matches: ['ইংরেজি', 'english'] },
      { keys: ['গণিত', 'অংক', 'অঙ্ক', 'math'], matches: ['গণিত', 'math'] },
      { keys: ['আরবি', 'arabic'], matches: ['আরবি', 'arabic'] },
      { keys: ['কুরআন', 'কোরআন', 'quran', 'নূরানী', 'কায়দা', 'কায়দা', 'আমপারা'], matches: ['কুরআন', 'কোরআন', 'quran', 'কায়দা', 'কায়দা'] },
      { keys: ['ইসলাম', 'দ্বীনিয়াত', 'দ্বীনিয়াত', 'আকাইদ', 'ফিকহ', 'islam', 'deeni'], matches: ['ইসলাম', 'দ্বীনি', 'আকাইদ', 'ফিকহ', 'islam'] },
      { keys: ['বিজ্ঞান', 'science'], matches: ['বিজ্ঞান', 'science'] },
      { keys: ['সমাজ', 'বিশ্বপরিচয়', 'bgs', 'বাওবি'], matches: ['বাংলাদেশ', 'বিশ্বপরিচয়', 'সমাজ', 'bgs'] },
      { keys: ['হাদিস', 'hadith', 'মাসআলা', 'দোয়া'], matches: ['হাদিস', 'hadith', 'মাসআলা', 'দোয়া'] },
    ];

    let matchedSubject = subjectsList.find((s) => {
      const bn = String(s.nameBn || '').toLowerCase();
      const en = String(s.nameEn || '').toLowerCase();
      return (bn && clean.includes(bn)) || (en && clean.includes(en));
    });

    if (!matchedSubject) {
      for (const alias of subjectAliases) {
        if (alias.keys.some((k) => clean.includes(k))) {
          matchedSubject = subjectsList.find((s) => {
            const text = `${s.nameBn || ''} ${s.nameEn || ''}`.toLowerCase();
            return alias.matches.some((m) => text.includes(m));
          });
          if (matchedSubject) break;
        }
      }
    }

    if (matchedClass) setTbClassId(matchedClass.id);
    if (matchedSubject) setTbSubjectId(matchedSubject.id);

    const clsLabel = matchedClass ? tr(matchedClass.nameBn, matchedClass.nameEn) : '';
    const subLabel = matchedSubject ? tr(matchedSubject.nameBn, matchedSubject.nameEn) : '';
    const matchedLabel = [clsLabel, subLabel].filter(Boolean).join(' — ');
    return {
      classId: matchedClass?.id,
      subjectId: matchedSubject?.id,
      matchedLabel,
    };
  };

  const handleUploadTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const content = await file.text();
      if (!content.trim()) {
        notify('error', tr('আপলোড করা টেক্সট ফাইলটি খালি!', 'Uploaded text file is empty!'));
        return;
      }
      setUploadedTextFileName(file.name);
      setTextFormatContent(content);
      const detected = autoMatchClassSubjectFromFilename(file.name);
      if (detected.matchedLabel) {
        notify(
          'success',
          tr(
            `"${file.name}" লোড হয়েছে এবং স্বয়ংক্রিয়ভাবে "${detected.matchedLabel}" নির্বাচিত হয়েছে! এখন নিচের বাটনে ক্লিক করে সংরক্ষণ করুন।`,
            `Loaded "${file.name}" and auto-selected "${detected.matchedLabel}". Click Save below to extract!`
          )
        );
      } else {
        notify(
          'info',
          tr(
            `"${file.name}" লোড হয়েছে। শ্রেণি ও বিষয় যাচাই করে সংরক্ষণ বাটনে ক্লিক করুন।`,
            `Loaded "${file.name}". Verify class & subject and click Save.`
          )
        );
      }
    } catch {
      notify('error', tr('টেক্সট ফাইলটি পড়া যায়নি। UTF-8 ফরমেট ব্যবহার করুন।', 'Could not read text file. Use UTF-8 .txt format.'));
    }
  };

  const handleExtractFromText = async () => {
    const currentAdminUser = auth.currentUser;
    if (!currentAdminUser) {
      notify('error', tr('আগে অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।', 'Please sign in as admin first.'));
      return;
    }
    const cleanText = textFormatContent.trim();
    if (!cleanText) {
      notify('error', tr('অনুগ্রহ করে .txt ফাইল আপলোড করুন অথবা সূচিপত্র ও প্রশ্ন টেক্সট পেস্ট করুন।', 'Please upload a .txt file or paste TOC & exercise text.'));
      return;
    }

    setExtractingFromText(true);
    try {
      const token = await currentAdminUser.getIdToken();
      const res = await fetch('/api/question-bank/extract-from-text', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rawText: cleanText,
          fileName: uploadedTextFileName || undefined,
          boardType: tbBoardId,
          classNameBn: tbClassObj?.nameBn || '',
          classNameEn: tbClassObj?.nameEn || '',
          subjectNameBn: tbSubjectObj?.nameBn || '',
          subjectNameEn: tbSubjectObj?.nameEn || '',
          extraHint: tbExtraHint,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || 'Failed to extract questions from text.');
      }

      const resJson = (await res.json()) as {
        bookTitleBn?: string;
        bookTitleEn?: string;
        chapters?: Array<{ chapterNo?: number; titleBn?: string; titleEn?: string; pageRange?: string; topicsSummary?: string }>;
        questions?: any[];
      };
      const questionsRaw = Array.isArray(resJson.questions) ? resJson.questions : [];
      const chaptersRaw = Array.isArray(resJson.chapters) ? resJson.chapters : [];

      if (questionsRaw.length === 0 && chaptersRaw.length === 0) {
        notify('info', tr('এই টেক্সট থেকে কোনো অধ্যায় বা প্রশ্ন পাওয়া যায়নি।', 'No chapters or questions found in this text.'));
        return;
      }

      const now = new Date().toISOString();
      const safeIdPart = (val: string) => (val || 'x').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
      const bookId = replacingBookTarget?.id || `tb_${safeIdPart(tbClassId)}_${safeIdPart(resolvedTbSubjectId)}_${Date.now()}`;

      const chapters: TextbookChapter[] = chaptersRaw.map((c, idx) => ({
        id: `${bookId}_ch_${Number(c.chapterNo) || idx + 1}`,
        chapterNo: Number(c.chapterNo) || idx + 1,
        titleBn: (c.titleBn || `অধ্যায় ${idx + 1}`).trim(),
        titleEn: (c.titleEn || `Chapter ${idx + 1}`).trim(),
        ...(c.pageRange ? { pageRange: String(c.pageRange).slice(0, 40) } : {}),
        ...(c.topicsSummary ? { topicsSummary: String(c.topicsSummary).slice(0, 300) } : {}),
      }));

      if (chapters.length === 0) {
        chapters.push({
          id: `${bookId}_ch_1`,
          chapterNo: 1,
          titleBn: tbSubjectObj?.nameBn || 'প্রথম অধ্যায়',
          titleEn: tbSubjectObj?.nameEn || 'Chapter 1',
        });
      }

      const defaultTitleBn = tbSubjectObj?.nameBn
        ? `${tbClassObj?.nameBn ? `${tbClassObj.nameBn} — ` : ''}${tbSubjectObj.nameBn}`
        : resJson.bookTitleBn || uploadedTextFileName || 'পাঠ্যবই (টেক্সট)';
      const defaultTitleEn = tbSubjectObj?.nameEn
        ? `${tbClassObj?.nameEn ? `${tbClassObj.nameEn} — ` : ''}${tbSubjectObj.nameEn}`
        : resJson.bookTitleEn || uploadedTextFileName || 'Textbook (Text)';

      const bookToSave: TextbookSource = {
        id: bookId,
        boardId: tbBoardId,
        classId: tbClassId,
        subjectId: resolvedTbSubjectId || 'general',
        subjectNameBn: tbSubjectObj?.nameBn || '',
        subjectNameEn: tbSubjectObj?.nameEn || '',
        titleBn: defaultTitleBn,
        titleEn: defaultTitleEn,
        fileName: uploadedTextFileName || tr('সরাসরি টেক্সট পেস্ট', 'Direct Text Paste'),
        session: tbSession,
        chapters,
        createdAt: replacingBookTarget?.createdAt || now,
        updatedAt: now,
      };

      await saveTextbook(bookToSave);

      if (replacingBookTarget) {
        const oldChIds = new Set(replacingBookTarget.chapters.map((c) => c.id));
        const oldQIds = questionBank
          .filter((q) => q.bookId === replacingBookTarget.id || oldChIds.has(q.chapterId))
          .map((q) => q.id);
        if (oldQIds.length > 0) {
          await deleteQuestionBankItems(oldQIds);
        }
      }

      const itemsToSave: QuestionBankItem[] = questionsRaw.map((q: any, idx: number) => {
        const ch = chapters.find((c) => c.chapterNo === Number(q.chapterNo)) || chapters[0];
        const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === q.type);
        return {
          id: `qb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          boardId: tbBoardId,
          bookId: bookToSave.id,
          classId: tbClassId,
          subjectId: resolvedTbSubjectId || 'general',
          chapterId: ch.id,
          chapterTitleBn: ch.titleBn,
          session: tbSession,
          type: q.type,
          prompt: q.prompt || '',
          ...(q.stimulus ? { stimulus: q.stimulus } : {}),
          ...(Array.isArray(q.options) && q.options.length > 0 ? { options: q.options } : {}),
          ...(typeof q.correctOptionIndex === 'number' ? { correctOptionIndex: q.correctOptionIndex } : {}),
          answerText: q.answerText || '',
          defaultMarks: Number(q.defaultMarks) || meta?.defaultMarks || 1,
          difficulty: q.difficulty || 'medium',
          usedInPaperIds: [],
          createdAt: now,
          updatedAt: now,
        };
      });

      if (itemsToSave.length > 0) {
        await saveQuestionBankItems(itemsToSave);
      }

      setTextFormatContent('');
      setUploadedTextFileName('');
      setReplacingBookTarget(null);
      notify(
        itemsToSave.length > 0 ? 'success' : 'info',
        tr(
          `টেক্সট থেকে ${formatNumberByLang(chapters.length, lang)}টি অধ্যায় ও ${formatNumberByLang(itemsToSave.length, lang)}টি প্রশ্ন এবং উত্তরপত্র প্রশ্নব্যাংকে সংরক্ষিত হয়েছে!`,
          `Saved ${chapters.length} chapters & ${itemsToSave.length} Q&As with answers from text!`
        )
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to extract from text.');
    } finally {
      setExtractingFromText(false);
    }
  };

  const startEditTextbook = (bk: TextbookSource) => {
    setEditingBookId(bk.id);
    setEditBookForm({
      titleBn: bk.titleBn,
      titleEn: bk.titleEn,
      classId: bk.classId,
      subjectId: bk.subjectId,
      session: bk.session,
    });
  };

  const handleSaveTextbookSettings = async (bk: TextbookSource) => {
    const targetCls = tbClasses.find((c) => c.id === editBookForm.classId) || tbClasses[0];
    const targetSub =
      targetCls?.subjects.find((s: any) => s.id === editBookForm.subjectId) || targetCls?.subjects[0];
    if (!targetCls) return;

    setSavingBookEdit(true);
    try {
      const now = new Date().toISOString();
      const updatedBook: TextbookSource = {
        ...bk,
        titleBn: editBookForm.titleBn.trim() || bk.titleBn,
        titleEn: editBookForm.titleEn.trim() || bk.titleEn,
        classId: targetCls.id,
        subjectId: targetSub?.id || editBookForm.subjectId || bk.subjectId,
        subjectNameBn: targetSub?.nameBn || bk.subjectNameBn,
        subjectNameEn: targetSub?.nameEn || bk.subjectNameEn,
        session: editBookForm.session || bk.session,
        updatedAt: now,
      };
      await saveTextbook(updatedBook);

      const chapterIdsSet = new Set(bk.chapters.map((c) => c.id));
      const linkedQs = questionBank.filter(
        (q) =>
          chapterIdsSet.has(q.chapterId) ||
          (q.classId === bk.classId && q.subjectId === bk.subjectId && q.session === bk.session)
      );
      if (
        linkedQs.length > 0 &&
        (bk.classId !== updatedBook.classId ||
          bk.subjectId !== updatedBook.subjectId ||
          bk.session !== updatedBook.session)
      ) {
        await saveQuestionBankItems(
          linkedQs.map((q) => ({
            ...q,
            classId: updatedBook.classId,
            subjectId: updatedBook.subjectId,
            session: updatedBook.session,
            updatedAt: now,
          }))
        );
      }

      setEditingBookId(null);
      notify('success', tr('পাঠ্যবইয়ের তথ্য ও শ্রেণি/বিষয় আপডেট হয়েছে!', 'Textbook settings updated & mapped cleanly!'));
    } finally {
      setSavingBookEdit(false);
    }
  };

  const handleAddChapterToBook = async (book: TextbookSource) => {
    const title = newChapterTitle.trim();
    if (!title) return;
    const nextNo = (book.chapters[book.chapters.length - 1]?.chapterNo || book.chapters.length) + 1;
    const updated: TextbookSource = {
      ...book,
      chapters: [
        ...book.chapters,
        {
          id: `${book.id}_ch_${nextNo}_${Date.now().toString().slice(-4)}`,
          chapterNo: nextNo,
          titleBn: title,
          titleEn: title,
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    await saveTextbook(updated);
    setNewChapterTitle('');
    setAddingChapterBookId(null);
    notify('success', tr('নতুন অধ্যায় যুক্ত হয়েছে!', 'Chapter added!'));
  };

  const handleSaveManualQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mqPrompt.trim() || !mqAnswerText.trim()) {
      notify('error', tr('প্রশ্ন এবং সঠিক উত্তর লিখুন।', 'Enter both question and answer.'));
      return;
    }
    const ch = tbChaptersFiltered.find((c) => c.id === mqChapterId) || tbChaptersFiltered[0];
    const now = new Date().toISOString();
    const hasOpts = mqType === 'mcq' || mqType === 'true_false';
    const opts =
      mqType === 'true_false'
        ? [tr('সত্য', 'True'), tr('মিথ্যা', 'False')]
        : hasOpts
        ? mqOptions.map((o) => o.trim()).filter(Boolean)
        : undefined;

    const item: QuestionBankItem = {
      id: `qb_m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      boardId: tbBoardId,
      classId: tbClassId,
      subjectId: resolvedTbSubjectId,
      chapterId: ch?.id || 'ch_general',
      chapterTitleBn: ch?.titleBn || tr('সাধারণ অধ্যায়', 'General Chapter'),
      session: tbSession,
      type: mqType,
      prompt: mqPrompt.trim(),
      ...(mqStimulus.trim() ? { stimulus: mqStimulus.trim() } : {}),
      ...(opts && opts.length > 0 ? { options: opts, correctOptionIndex: mqCorrectIdx } : {}),
      answerText: mqAnswerText.trim(),
      defaultMarks: Number(mqMarks) || 1,
      difficulty: 'medium',
      usedInPaperIds: [],
      createdAt: now,
      updatedAt: now,
    };

    await saveQuestionBankItems([item]);
    setMqPrompt('');
    setMqStimulus('');
    setMqAnswerText('');
    setShowManualForm(false);
    notify('success', tr('নতুন প্রশ্ন ব্যাংকে সংরক্ষিত হয়েছে!', 'Question saved to bank!'));
  };

  // =========================================================
  // TAB 3: OMR SHEET STUDIO STATE
  // =========================================================
  const [omrSubStage, setOmrSubStage] = useState<OmrSubStage>('setup');
  const [omrConfig, setOmrConfig] = useState<OmrSheetConfig>(() => ({
    id: `omr_${Date.now()}`,
    session: settings.currentSession || '2026',
    examName: 'প্রথম বার্ষিক পরীক্ষা',
    classId: settings.classes[0]?.id || 'class_1',
    subjectId: settings.classes[0]?.subjects[0]?.id || '',
    examDate: new Date().toISOString().slice(0, 10),
    questionCount: 30,
    optionsCount: 4,
    setCodeType: 'bn_letters',
    rollDigits: 6,
    sheetLang: 'bn',
    marksPerCorrect: 1,
    negativeMarks: 0,
    colorTheme: 'pink',
    answerKey: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  const [omrShortcutInput, setOmrShortcutInput] = useState('');
  const [omrZoom, setOmrZoom] = useState<number>(75);
  const [omrCopies, setOmrCopies] = useState<number>(1);
  const [omrExporting, setOmrExporting] = useState(false);
  const [printingOmr, setPrintingOmr] = useState(false);
  const [showOmrFontControls, setShowOmrFontControls] = useState(false);
  const [omrStudioTab, setOmrStudioTab] = useState<'element' | 'sizes'>('element');
  const omrSingleRef = useRef<HTMLDivElement>(null);
  const omrStageRef = useRef<HTMLDivElement>(null);
  const omrPrintPortalRef = useRef<HTMLDivElement>(null);
  const [omrPrintCopyPages, setOmrPrintCopyPages] = useState<HTMLElement[]>([]);

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('erp-printing-active');
      setPrintingOmr(false);
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      document.body.classList.remove('erp-printing-active');
    };
  }, []);

  const omrClassObj = settings.classes.find((c) => c.id === omrConfig.classId) || settings.classes[0];
  const resolvedOmrSubjectId = omrClassObj?.subjects.some((s) => s.id === omrConfig.subjectId)
    ? omrConfig.subjectId
    : omrClassObj?.subjects[0]?.id || '';
  const omrSubjectObj = omrClassObj?.subjects.find((s) => s.id === resolvedOmrSubjectId);
  const omrOptionLabels = getOptionLabels(omrConfig.sheetLang, omrConfig.optionsCount);

  const omrEditingActive =
    activeTab === 'omr_studio' && omrSubStage === 'preview' && showOmrFontControls && !omrExporting && !printingOmr;

  const omrStudio = useVisualDocStudio({
    containerRef: omrStageRef,
    editingActive: omrEditingActive,
    elementEdits: omrConfig.elementEdits,
    customBlocks: omrConfig.customBlocks,
    onChange: (patch) => setOmrConfig((p) => ({ ...p, ...patch })),
    tr,
    deps: [
      activeTab,
      omrSubStage,
      omrConfig.colorTheme,
      omrConfig.sheetLang,
      omrConfig.questionCount,
      omrConfig.optionsCount,
      omrConfig.rollDigits,
      omrConfig.setCodeType,
      resolvedOmrSubjectId,
    ],
    onElementSelected: () => setOmrStudioTab('element'),
  });

  useLayoutEffect(() => {
    if (!printingOmr || !omrPrintPortalRef.current) {
      setOmrPrintCopyPages([]);
      return;
    }
    const copyWrappers = Array.from(
      omrPrintPortalRef.current.querySelectorAll('[data-omr-print-copy="true"]')
    ) as HTMLElement[];
    const pages: HTMLElement[] = [];
    copyWrappers.forEach((wrapper) => {
      applyVisualEditsToContainer(wrapper, omrConfig.elementEdits, null, false);
      pages.push(...getPagesFromContainer(wrapper));
    });
    setOmrPrintCopyPages(pages);
  }, [printingOmr, omrConfig.elementEdits, omrConfig.customBlocks, omrCopies]);

  const handleApplyOmrShortcut = () => {
    const parsed = parseAnswerKeyShortcut(omrShortcutInput, omrConfig.questionCount, omrConfig.optionsCount);
    const count = Object.keys(parsed).length;
    if (count === 0) {
      notify('error', tr('সঠিক ফরম্যাটে উত্তর লিখুন, যেমন: ক খ গ ঘ বা 1:A 2:B', 'Enter valid answers e.g. A B C D or 1:A 2:B'));
      return;
    }
    setOmrConfig((prev) => ({
      ...prev,
      answerKey: { ...prev.answerKey, ...parsed },
    }));
    notify('success', tr(`${count}টি প্রশ্নের উত্তরমালা সেট করা হয়েছে!`, `Applied ${count} answers to key!`));
  };

  const handleImportMcqKeyFromPaper = (paperId: string) => {
    const p = questionPapers.find((x) => x.id === paperId);
    if (!p) return;
    const mcqItems = p.items.filter((it) => Array.isArray(it.options) && it.options.length > 0);
    if (mcqItems.length === 0) {
      notify('error', tr('এই প্রশ্নপত্রে কোনো বহুনির্বাচনী প্রশ্ন নেই।', 'No MCQ questions found in that paper.'));
      return;
    }
    const keyMap: Record<string, number> = {};
    mcqItems.forEach((it, idx) => {
      if (typeof it.correctOptionIndex === 'number') {
        keyMap[String(idx + 1)] = it.correctOptionIndex;
      }
    });
    setOmrConfig((prev) => ({
      ...prev,
      classId: p.classId,
      subjectId: p.subjectId,
      examName: p.examNameBn,
      session: p.session,
      questionCount: mcqItems.length,
      answerKey: keyMap,
      linkedPaperId: p.id,
    }));
    notify('success', tr(`${mcqItems.length}টি প্রশ্নের উত্তরমালা প্রশ্নপত্র থেকে আমদানি হয়েছে!`, `Imported ${mcqItems.length} answers!`));
  };

  const handleGenerateAndSaveOmr = async () => {
    const saved: OmrSheetConfig = {
      ...omrConfig,
      subjectId: resolvedOmrSubjectId,
      updatedAt: new Date().toISOString(),
    };
    await saveOmrSheet(saved);
    setOmrConfig(saved);
    setOmrSubStage('preview');
    notify('success', tr('ওএমআর শিট সংরক্ষিত হয়েছে ও প্রিভিউ প্রস্তুত!', 'OMR Sheet saved and preview ready!'));
  };

  const waitForCleanOmrFrame = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  const handleDownloadOmrPdf = async () => {
    if (!omrSingleRef.current) return;
    setOmrExporting(true);
    try {
      await waitForCleanOmrFrame();
      const copies = Math.min(50, Math.max(1, Number(omrCopies) || 1));
      const nodes = Array.from({ length: copies }, () => omrSingleRef.current!);
      await exportElementsAsPdf(nodes, `OMR_${omrConfig.examName.replace(/\W+/g, '_')}.pdf`, 'portrait', true);
      notify('success', tr(`${copies} কপি ওএমআর শিট পিডিএফ ডাউনলোড হয়েছে!`, `Downloaded ${copies} OMR page(s) PDF!`));
    } catch (err) {
      console.error('OMR PDF export failed:', err);
      notify('error', tr('ওএমআর পিডিএফ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Failed to export OMR PDF. Please try again.'));
    } finally {
      setOmrExporting(false);
    }
  };

  const handleDownloadOmrPng = async () => {
    if (!omrSingleRef.current) return;
    setOmrExporting(true);
    try {
      await waitForCleanOmrFrame();
      await exportElementAsPng(omrSingleRef.current, `OMR_${omrConfig.examName.replace(/\W+/g, '_')}.png`, 3);
      notify('success', tr('ওএমআর শিট ছবি (PNG) ডাউনলোড হয়েছে!', 'OMR Sheet PNG downloaded!'));
    } catch (err) {
      console.error('OMR PNG export failed:', err);
      notify('error', tr('ওএমআর ছবি তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Failed to export OMR PNG. Please try again.'));
    } finally {
      setOmrExporting(false);
    }
  };

  const handlePrintOmr = () => {
    document.body.classList.add('erp-printing-active');
    setPrintingOmr(true);
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        notify('error', tr('প্রিন্ট ডায়ালগ খোলা যায়নি, অনুগ্রহ করে পিডিএফ ডাউনলোড ব্যবহার করুন।', 'Print blocked, please use PDF download.'));
      } finally {
        window.setTimeout(() => {
          document.body.classList.remove('erp-printing-active');
          setPrintingOmr(false);
        }, 500);
      }
    }, 180);
  };

  // =========================================================
  // TAB 4: BATCH OMR & MCQ/CQ SHEET EVALUATION STATE
  // =========================================================
  const [evMode, setEvMode] = useState<'omr' | 'written_mcq_cq'>('omr');
  const [evSession, setEvSession] = useState(settings.currentSession || '2026');
  const [evClassId, setEvClassId] = useState(settings.classes[0]?.id || 'class_1');
  const evClassObj = settings.classes.find((c) => c.id === evClassId) || settings.classes[0];
  const [evSubjectId, setEvSubjectId] = useState(evClassObj?.subjects[0]?.id || '');
  const resolvedEvSubjectId = evClassObj?.subjects.some((s) => s.id === evSubjectId)
    ? evSubjectId
    : evClassObj?.subjects[0]?.id || '';

  const [evExamTypeId, setEvExamTypeId] = useState('first_term');
  const [evOmrId, setEvOmrId] = useState(omrSheets[0]?.id || '');
  const [evPaperId, setEvPaperId] = useState(questionPapers[0]?.id || '');
  const [evQueuedFiles, setEvQueuedFiles] = useState<Array<{ id: string; fileName: string; dataUrl: string }>>([]);
  const [evaluatingBatch, setEvaluatingBatch] = useState(false);
  const [evalProgressText, setEvalProgressText] = useState('');
  const [expandedEvalId, setExpandedEvalId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);

  const evClassStudents = useMemo(
    () => students.filter((s) => !s.isDeleted && s.classId === evClassId),
    [students, evClassId]
  );

  const handleBatchImagesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const loaded: Array<{ id: string; fileName: string; dataUrl: string }> = [];
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      loaded.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        dataUrl,
      });
    }
    setEvQueuedFiles((prev) => [...prev, ...loaded]);
  };

  const handleRunBatchEvaluation = async () => {
    if (!auth.currentUser) return;
    if (evQueuedFiles.length === 0) {
      notify('error', tr('প্রথমে শিক্ষার্থীর উত্তরপত্রের ছবি (PNG/JPEG) আপলোড করুন।', 'Upload student answer sheet images first.'));
      return;
    }

    const activeOmr = omrSheets.find((o) => o.id === evOmrId) || omrConfig;
    const activePaper = questionPapers.find((p) => p.id === evPaperId);

    if (evMode === 'omr' && Object.keys(activeOmr.answerKey || {}).length === 0) {
      notify('error', tr('নির্বাচিত ওএমআর শিটে উত্তরমালা (Answer Key) সেট করা নেই।', 'Selected OMR Sheet has no Answer Key set.'));
      return;
    }
    if (evMode === 'written_mcq_cq' && (!activePaper || activePaper.items.length === 0)) {
      notify('error', tr('লিখিত/CQ মূল্যায়নের জন্য একটি সংরক্ষিত প্রশ্নপত্র নির্বাচন করুন।', 'Select a saved Question Paper for written/CQ evaluation.'));
      return;
    }

    setEvaluatingBatch(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const preset = EXAM_NAME_PRESETS.find((x) => x.id === evExamTypeId);
      const roster = evClassStudents.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        rollNumber: s.rollNumber,
        nameBn: s.nameBn,
        nameEn: s.nameEn,
      }));

      for (let i = 0; i < evQueuedFiles.length; i++) {
        const fileItem = evQueuedFiles[i];
        setEvalProgressText(
          tr(
            `মূল্যায়ন চলছে: ${i + 1} / ${evQueuedFiles.length} (${fileItem.fileName})`,
            `Evaluating: ${i + 1} / ${evQueuedFiles.length} (${fileItem.fileName})`
          )
        );

        const resp = await fetch('/api/question-bank/evaluate-sheet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            mode: evMode,
            imageBase64: fileItem.dataUrl,
            studentsRoster: roster,
            omrConfig:
              evMode === 'omr'
                ? {
                    questionCount: activeOmr.questionCount,
                    optionsCount: activeOmr.optionsCount,
                    rollDigits: activeOmr.rollDigits,
                    sheetLang: activeOmr.sheetLang,
                    marksPerCorrect: activeOmr.marksPerCorrect,
                    negativeMarks: activeOmr.negativeMarks,
                    answerKey: activeOmr.answerKey,
                  }
                : undefined,
            questionPaper:
              evMode === 'written_mcq_cq' && activePaper
                ? {
                    items: activePaper.items.map((it, idx) => ({
                      qNo: idx + 1,
                      type: it.type,
                      prompt: it.prompt,
                      options: it.options,
                      correctOptionIndex: it.correctOptionIndex,
                      answerText: it.answerText,
                      marks: it.marks,
                    })),
                  }
                : undefined,
          }),
        });

        const resData = await resp.json();
        if (!resp.ok) {
          notify('error', `${fileItem.fileName}: ${resData.error || 'Failed'}`);
          continue;
        }

        const evalRec: SheetEvaluationRecord = {
          id: `eval_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          mode: evMode,
          session: evSession,
          examTypeId: evExamTypeId,
          examNameBn: preset?.bn || 'পরীক্ষা',
          classId: evClassId,
          subjectId: resolvedEvSubjectId,
          omrSheetId: evMode === 'omr' ? activeOmr.id : undefined,
          paperId: evMode === 'written_mcq_cq' ? activePaper?.id : undefined,
          fileName: fileItem.fileName,
          extractedRoll: resData.extractedRoll || '',
          extractedStudentId: resData.extractedStudentId || '',
          extractedSetCode: resData.extractedSetCode || '',
          matchedStudentDocId: resData.matchedStudentDocId || '',
          matchedStudentId: resData.matchedStudentId || '',
          matchedStudentNameBn: resData.matchedStudentNameBn || '',
          correctCount: Number(resData.correctCount) || 0,
          wrongCount: Number(resData.wrongCount) || 0,
          unansweredCount: Number(resData.unansweredCount) || 0,
          obtainedMarks: Number(resData.obtainedMarks) || 0,
          fullMarks: Number(resData.fullMarks) || 100,
          questionBreakdown: (resData.questionBreakdown || []) as SheetEvaluationBreakdown[],
          remarks: resData.remarks || '',
          syncedToExamResult: false,
          evaluatedAt: new Date().toISOString(),
        };

        await saveSheetEvaluation(evalRec);
      }

      setEvQueuedFiles([]);
      notify('success', tr('সবগুলো উত্তরপত্র স্ক্যান ও মূল্যায়ন সম্পন্ন হয়েছে!', 'All uploaded sheets evaluated!'));
    } finally {
      setEvaluatingBatch(false);
      setEvalProgressText('');
    }
  };

  const handleSyncSingleEvaluation = async (ev: SheetEvaluationRecord) => {
    if (!ev.matchedStudentDocId) {
      notify('error', tr('প্রথমে ড্রপডাউন থেকে সঠিক শিক্ষার্থী নির্বাচন করুন।', 'Select the matching student first.'));
      return;
    }
    const preset = EXAM_NAME_PRESETS.find((x) => x.id === ev.examTypeId);
    await syncSubjectMarksToExamResult({
      studentDocId: ev.matchedStudentDocId,
      examTypeId: ev.examTypeId,
      examNameBn: ev.examNameBn || preset?.bn || 'পরীক্ষা',
      examNameEn: preset?.en || transliterateBnToEn(ev.examNameBn || 'Exam'),
      session: ev.session,
      classId: ev.classId,
      subjectId: ev.subjectId,
      obtainedMarks: ev.obtainedMarks,
      fullMarks: ev.fullMarks,
      evaluationId: ev.id,
    });
    notify('success', tr(`${ev.matchedStudentNameBn} — রেজাল্টে নম্বর বসানো হয়েছে!`, 'Marks synced to Exam Results!'));
  };

  const handleSyncAllEvaluations = async () => {
    const ready = sheetEvaluations.filter(
      (ev) => ev.classId === evClassId && ev.subjectId === resolvedEvSubjectId && ev.matchedStudentDocId && !ev.syncedToExamResult
    );
    if (ready.length === 0) {
      notify('info', tr('সিঙ্ক করার মতো কোনো নতুন মূল্যায়ন নেই।', 'No unsynced evaluations found.'));
      return;
    }
    setSyncingAll(true);
    try {
      for (const ev of ready) {
        await handleSyncSingleEvaluation(ev);
      }
      notify('success', tr(`${ready.length} জন শিক্ষার্থীর নম্বর রেজাল্টে স্বয়ংক্রিয়ভাবে বসানো হয়েছে!`, `Synced ${ready.length} student marks!`));
    } finally {
      setSyncingAll(false);
    }
  };

  // Computed draft summary for Paper Builder
  const draftTotalMarks = useMemo(
    () => pbDraftItems.reduce((s, it) => s + (Number(it.marks) || 0), 0),
    [pbDraftItems]
  );

  return (
    <div className="space-y-6">
      {/* Page Title & Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-teal-700 dark:text-teal-400" />
            {tr('প্রশ্ন ব্যাংক, ওএমআর শিট ও উত্তরপত্র মূল্যায়ন', 'Question Bank, OMR & Answer Sheet Studio')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {tr(
              'পাঠ্যবই পিডিএফ থেকে প্রশ্ন সংগ্রহ, প্রশ্নপত্র ও ওএমআর শিট তৈরি এবং স্বয়ংক্রিয় উত্তরপত্র মূল্যায়ন',
              'Extract textbook questions, design papers and OMR sheets, and auto-grade scripts'
            )}
          </p>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
        {[
          {
            id: 'paper_builder' as SubTab,
            label: tr('১. প্রশ্নপত্র তৈরি ও সংরক্ষণ', '1. Question Paper Builder'),
            icon: FileText,
            count: questionPapers.length,
          },
          {
            id: 'ai_chapter_paper' as SubTab,
            label: tr('২. অধ্যায়ের ছবি/পিডিএফ → এআই প্রশ্ন', '2. Chapter Photo/PDF → AI'),
            icon: Sparkles,
            count: undefined,
          },
          {
            id: 'textbook_bank' as SubTab,
            label: tr('৩. পাঠ্যবই পিডিএফ ও প্রশ্ন ব্যাংক', '3. Textbook & Bank'),
            icon: Layers,
            count: effectiveQuestionBank.filter(
              (q) => resolveItemBoard(q) === (activeTab === 'paper_builder' ? pbBoardId : tbBoardId)
            ).length,
          },
          {
            id: 'omr_studio' as SubTab,
            label: tr('৪. ওএমআর শিট তৈরি ও প্রিন্ট', '4. OMR Sheet Studio'),
            icon: CircleDot,
            count: omrSheets.length,
          },
          {
            id: 'evaluate_sheets' as SubTab,
            label: tr('৫. উত্তরপত্র স্ক্যান ও অটো নম্বর', '5. Scan & Auto-Grade'),
            icon: ScanLine,
            count: sheetEvaluations.length,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                active
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </span>
              {tab.count !== undefined ? (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {formatNumberByLang(tab.count, lang)}
                </span>
              ) : (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200'
                  }`}
                >
                  AI
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: QUESTION PAPER BUILDER & SAVED PAPERS              */}
      {/* ========================================================= */}
      {activeTab === 'paper_builder' && (
        <div className="space-y-6">
          {/* Exam Metadata & Board/Class/Subject/Chapters Selector */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
            {/* Step 0: Curriculum Board Selector First */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                {tr('১. বোর্ড ও কারিকুলাম নির্বাচন করুন (প্রথমে নির্ধারণ করুন)', '1. Select Curriculum Board First')}
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CURRICULUM_BOARDS.map((board) => {
                  const active = pbBoardId === board.id;
                  return (
                    <button
                      key={board.id}
                      type="button"
                      onClick={() => {
                        setPbBoardId(board.id);
                        setPbDraftItems([]);
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold">{tr(board.labelBn, board.labelEn)}</div>
                        <div className={`text-[11px] ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {tr(board.descriptionBn, board.descriptionEn)}
                        </div>
                      </div>
                      {active && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('সেশন (শিক্ষাবর্ষ)', 'Session')}</label>
                <input
                  type="text"
                  list="pb-session-options"
                  value={pbSession}
                  onChange={(e) => setPbSession(e.target.value)}
                  placeholder={defaultCurrentYear}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold tabular-nums"
                />
                <datalist id="pb-session-options">
                  {lifetimeSessions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('পরীক্ষার নাম', 'Exam Name')}</label>
                <select
                  value={pbExamPresetId}
                  onChange={(e) => setPbExamPresetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {EXAM_NAME_PRESETS.map((ex) => (
                    <option key={ex.id} value={ex.id}>{tr(ex.bn, ex.en)}</option>
                  ))}
                  <option value="custom">{tr('+ কাস্টম পরীক্ষার নাম', '+ Custom Exam Name')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('শ্রেণি নির্বাচন', 'Class')}</label>
                <select
                  value={pbClassId}
                  onChange={(e) => {
                    setPbClassId(e.target.value);
                    setPbSelectedChapterIds([]);
                    setPbDraftItems([]);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {pbClasses.map((c) => (
                    <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('সাবজেক্টের নাম', 'Subject')}</label>
                <select
                  value={resolvedPbSubjectId}
                  onChange={(e) => {
                    setPbSubjectId(e.target.value);
                    setPbSelectedChapterIds([]);
                    setPbDraftItems([]);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {(pbClassObj?.subjects || []).map((s: any) => (
                    <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('পরীক্ষার সময়', 'Duration')}</label>
                <input
                  value={pbDurationText}
                  onChange={(e) => setPbDurationText(e.target.value)}
                  placeholder="২ ঘণ্টা ৩০ মিনিট"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('পূর্ণমান (কত মার্ক)', 'Target Full Marks')}</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={10}
                    max={500}
                    step={5}
                    value={pbTargetTotalMarks}
                    onChange={(e) => {
                      const nextTarget = Math.max(10, Math.min(500, Number(e.target.value) || 100));
                      setPbTargetTotalMarks(nextTarget);
                      setPbDraftItems([]);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => handleScaleCountsToTargetMarks(pbTargetTotalMarks)}
                    className="px-2.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold shrink-0 hover:bg-teal-800"
                    title={tr('এই পূর্ণমানে প্রশ্ন সংখ্যা সেট করুন', 'Adjust Counts to Target')}
                  >
                    {tr('সমন্বয়', 'Fit')}
                  </button>
                </div>
              </div>
            </div>

            {pbExamPresetId === 'custom' && (
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('কাস্টম পরীক্ষার নাম লিখুন', 'Custom Exam Name')}</label>
                <input
                  value={pbCustomExamName}
                  onChange={(e) => setPbCustomExamName(e.target.value)}
                  placeholder={tr('যেমন: অর্ধ-বার্ষিক মূল্যায়ন পরীক্ষা', 'e.g. Mid-Term Evaluation')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            )}

            {/* Dynamic Textbook Chapters Selection */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-xs flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-600" />
                    {tr('অধ্যায় নির্বাচন (পাঠ্যবইয়ের সূচিপত্র থেকে)', 'Select Chapters (From Textbook TOC)')}
                  </h4>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">
                    {tr(
                      'কোনো অধ্যায়ে টিক না দিলে সব অধ্যায় থেকে প্রশ্ন আসবে',
                      'If no chapter is checked, questions will come from all chapters'
                    )}
                  </p>
                </div>
                {pbAvailableChapters.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTbBoardId(pbBoardId);
                      setTbClassId(pbClassId);
                      setTbSubjectId(resolvedPbSubjectId);
                      setActiveTab('textbook_bank');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {tr('পাঠ্যবই পিডিএফ আপলোড করুন', 'Upload Textbook PDF')}
                  </button>
                )}
              </div>

              {pbAvailableChapters.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {pbAvailableChapters.map((ch) => {
                    const checked = pbSelectedChapterIds.includes(ch.id);
                    return (
                      <label
                        key={ch.id}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors ${
                          checked
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setPbSelectedChapterIds((prev) =>
                              prev.includes(ch.id) ? prev.filter((id) => id !== ch.id) : [...prev, ch.id]
                            )
                          }
                          className="accent-teal-600"
                        />
                        <span>
                          {formatNumberByLang(ch.chapterNo, lang)}. {ch.titleBn}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Question Types + Customizable Count & Marks Grid */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm">
                      {tr('প্রশ্নপত্রের শিরোনাম (ধরন), প্রশ্ন সংখ্যা ও নম্বর নির্ধারণ', 'Section Headings (Question Types), Counts & Custom Marks')}
                    </h4>
                    <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                      — {tr(pbCurriculumBadge.labelBn, pbCurriculumBadge.labelEn)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {tr(
                      'এই ধরনগুলো প্রশ্নপত্রে শুধু শিরোনাম (Heading) হিসেবে ব্যবহৃত হবে। কোনো অটো বা বানানো প্রশ্ন তৈরি হবে না — কেবল ট্যাব ২-এ আপলোড করা পাঠ্যবইয়ের প্রশ্ন ব্যাংক থেকেই প্রশ্ন বাছাই করা হবে।',
                      'These types act strictly as section headings on the paper. No synthetic questions are ever auto-generated — questions are picked solely from your uploaded textbook bank in Tab 2.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPbShowAllTypes((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold hover:bg-teal-100 transition-colors"
                  >
                    {pbShowAllTypes
                      ? tr(`শুধু কারিকুলাম উপযোগী ধরন (${pbCurriculumTypes.length}টি)`, `Recommended Types (${pbCurriculumTypes.length})`)
                      : tr(`সব ধরনের প্রশ্ন দেখান (${QUESTION_TYPE_CATALOG.length}টি)`, `Show All (${QUESTION_TYPE_CATALOG.length}) Types`)}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetToCurriculumDefaults}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold hover:bg-slate-50 transition-colors"
                    title={tr('ডিফল্ট কারিকুলাম অনুযায়ী সক্রিয় করুন', 'Reset to Curriculum Defaults')}
                  >
                    {tr('কারিকুলাম রিসেট', 'Reset Types')}
                  </button>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <input
                      type="checkbox"
                      checked={pbUniqueMode}
                      onChange={(e) => setPbUniqueMode(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>{tr('ইউনিক মোড', 'Unique Mode')}</span>
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <input
                      type="checkbox"
                      checked={pbOnlyWithAnswers}
                      onChange={(e) => setPbOnlyWithAnswers(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>{tr('উত্তরসহ প্রশ্ন', 'With Answers Only')}</span>
                  </label>
                </div>
              </div>

              {/* Live Planned Marks Reconciliation Strip */}
              <div
                className={`px-3.5 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  Math.abs(plannedTotalMarks - pbTargetTotalMarks) < 0.01
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                }`}
              >
                <span className="font-bold tabular-nums">
                  {tr(
                    `বণ্টনকৃত প্রশ্ন-নম্বর: ${formatNumberByLang(plannedTotalMarks, lang)} / নির্ধারিত পূর্ণমান: ${formatNumberByLang(pbTargetTotalMarks, lang)} মার্ক`,
                    `Planned Distribution: ${plannedTotalMarks} / Target Full Marks: ${pbTargetTotalMarks}`
                  )}
                </span>
                {Math.abs(plannedTotalMarks - pbTargetTotalMarks) >= 0.01 ? (
                  <button
                    type="button"
                    onClick={() => handleScaleCountsToTargetMarks(pbTargetTotalMarks)}
                    className="px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-[11px]"
                  >
                    {tr(`অটো ${formatNumberByLang(pbTargetTotalMarks, lang)} মার্ক মিলাও`, `Auto Fit to ${pbTargetTotalMarks}`)}
                  </button>
                ) : (
                  <span className="font-semibold flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <Check className="w-3.5 h-3.5" />
                    {tr('পূর্ণমান ঠিক আছে', 'Exact Marks Matched')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {(pbShowAllTypes ? QUESTION_TYPE_CATALOG : pbCurriculumTypes).map((qt) => {
                  const cfg = pbTypeConfig[qt.id];
                  const poolCount = pbMatchingPool.filter((q) => q.type === qt.id).length;
                  return (
                    <div
                      key={qt.id}
                      className={`p-3 rounded-xl border transition-colors ${
                        cfg.enabled
                          ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="flex items-center gap-2 text-xs font-bold">
                          <input
                            type="checkbox"
                            checked={cfg.enabled}
                            onChange={(e) =>
                              setPbTypeConfig((prev) => ({
                                ...prev,
                                [qt.id]: { ...prev[qt.id], enabled: e.target.checked },
                              }))
                            }
                            className="accent-teal-700"
                          />
                          <span>{tr(qt.labelBn, qt.labelEn)}</span>
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                            cfg.enabled && poolCount < cfg.count
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                          title={tr('প্রশ্ন ব্যাংকে মজুদ প্রশ্ন সংখ্যা', 'Available in Question Bank')}
                        >
                          {tr(`ব্যাংকে: ${formatNumberByLang(poolCount, lang)}টি`, `Bank: ${poolCount}`)}
                        </span>
                      </label>

                      {cfg.enabled && (
                        <div className="mt-2.5 pt-2 border-t border-teal-200/70 dark:border-teal-800/50 grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <label className="block text-slate-500 mb-0.5">{tr('কয়টি প্রশ্ন', 'Count')}</label>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={cfg.count}
                              onChange={(e) =>
                                setPbTypeConfig((prev) => ({
                                  ...prev,
                                  [qt.id]: { ...prev[qt.id], count: Math.max(1, Number(e.target.value)) },
                                }))
                              }
                              className="w-full px-2 py-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">{tr('প্রতিটি নম্বর', 'Marks Each')}</label>
                            <input
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={cfg.marksEach}
                              onChange={(e) =>
                                setPbTypeConfig((prev) => ({
                                  ...prev,
                                  [qt.id]: { ...prev[qt.id], marksEach: Math.max(0.5, Number(e.target.value)) },
                                }))
                              }
                              className="w-full px-2 py-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Action Bar: One-Click Auto Select vs Manual Pick + AI Fill */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPbSelectionMode('auto');
                    handleOneClickRandomPick();
                  }}
                  className="erp-hover-btn px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Shuffle className="w-4 h-4" />
                  {tr('এক ক্লিকে প্রশ্ন বাছাই (র‍্যান্ডম)', 'One-Click Auto Pick')}
                </button>

                <button
                  type="button"
                  disabled={aiComposingPaper}
                  onClick={handleAiComposePaperFromBank}
                  className="erp-hover-btn px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                  title={tr('সংরক্ষিত প্রশ্নব্যাংক থেকে ১০০% ঠিক রেখে এআই দিয়ে প্রশ্ন বাছাই', 'AI Exam Paper Composer strictly from Question Bank')}
                >
                  {aiComposingPaper ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  )}
                  {aiComposingPaper
                    ? tr('এআই বাছাই করছে...', 'AI Selecting...')
                    : tr('এআই দিয়ে প্রশ্ন বাছাই (১০০% সংরক্ষিত)', 'AI Compose from Bank')}
                </button>

                <button
                  type="button"
                  onClick={() => setPbSelectionMode((m) => (m === 'manual' ? 'auto' : 'manual'))}
                  className={`erp-hover-btn px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                    pbSelectionMode === 'manual'
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {tr('নিজে প্রশ্ন বাছাই করুন', 'Manual Pick from Bank')}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('ai_chapter_paper')}
                  className="erp-hover-btn px-4 py-2.5 rounded-xl border border-teal-500 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 text-teal-800 dark:text-teal-200 text-xs font-bold flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  {tr('অধ্যায়ের ছবি/পিডিএফ থেকে এআই প্রশ্নপত্র', 'AI Paper from Chapter Photo/PDF')}
                </button>

                {pbMatchingPool.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTbBoardId(pbBoardId);
                      setTbClassId(pbClassId);
                      setTbSubjectId(resolvedPbSubjectId);
                      setActiveTab('textbook_bank');
                    }}
                    className="erp-hover-btn px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    {tr('পাঠ্যবই পিডিএফ আপলোড করুন', 'Upload Textbook PDF')}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right text-xs tabular-nums">
                  <span className="text-slate-500">{tr('নির্বাচিত:', 'Selected:')}</span>{' '}
                  <strong>{formatNumberByLang(pbDraftItems.length, lang)}</strong> ·{' '}
                  <span className="text-slate-500">{tr('মোট নম্বর:', 'Total Marks:')}</span>{' '}
                  <strong
                    className={
                      draftTotalMarks > pbTargetTotalMarks + 0.01
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-teal-700 dark:text-teal-400'
                    }
                  >
                    {formatNumberByLang(draftTotalMarks, lang)} / {formatNumberByLang(pbTargetTotalMarks, lang)}
                  </strong>
                </div>

                <button
                  type="button"
                  disabled={pbSaving || pbDraftItems.length === 0}
                  onClick={handleSaveAndOpenPaper}
                  className="erp-hover-btn px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2"
                >
                  <FileCheck2 className="w-4 h-4" />
                  {pbSaving ? tr('সেভ হচ্ছে...', 'Saving...') : tr('সেভ করে প্রশ্নপত্র দেখুন', 'Save & Preview Paper')}
                </button>
              </div>
            </div>
          </div>

          {/* Manual Bank Picker Panel (when Manual Mode active) */}
          {pbSelectionMode === 'manual' && (
            <div className="glass-surface border border-sky-200 dark:border-sky-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-sky-900 dark:text-sky-200">
                  {tr('প্রশ্ন ব্যাংকে ক্লিক করে প্রশ্ন যুক্ত/বাতিল করুন', 'Click Any Question to Add / Remove')} ({pbMatchingPool.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setPbDraftItems([])}
                  className="text-xs text-rose-600 font-semibold hover:underline"
                >
                  {tr('সব মুছুন', 'Clear Selection')}
                </button>
              </div>
              {pbMatchingPool.length === 0 ? (
                <div className="py-4 text-center space-y-2">
                  <p className="text-xs text-slate-500">
                    {tr(
                      'এই শ্রেণি ও বিষয়ে প্রশ্ন ব্যাংকে এখনো কোনো প্রশ্ন নেই। ট্যাব ২ থেকে পাঠ্যবইয়ের পিডিএফ আপলোড করুন অথবা নিজে প্রশ্ন যুক্ত করুন।',
                      'No questions in the bank for this class & subject yet. Upload the textbook PDF in Tab 2 or add questions manually.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTbBoardId(pbBoardId);
                      setTbClassId(pbClassId);
                      setTbSubjectId(resolvedPbSubjectId);
                      setActiveTab('textbook_bank');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {tr('ট্যাব ২-এ যান', 'Go to Tab 2')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
                  {pbMatchingPool.map((q) => {
                    const isPicked = pbDraftItems.some((it) => it.sourceQuestionId === q.id);
                    const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === q.type);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => toggleManualBankQuestion(q)}
                        className={`p-3 rounded-xl border text-left text-xs transition-all space-y-1 ${
                          isPicked
                            ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 ring-1 ring-teal-500'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {tr(meta?.labelBn || '', meta?.labelEn || '')}
                          </span>
                          <span className={`font-bold text-[11px] ${isPicked ? 'text-teal-700 dark:text-teal-300' : 'text-slate-400'}`}>
                            {isPicked ? tr('✓ যুক্ত হয়েছে', '✓ Added') : tr('+ যুক্ত করুন', '+ Add')}
                          </span>
                        </div>
                        <p className="font-semibold line-clamp-2">{q.prompt}</p>
                        {q.answerText && (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 line-clamp-1">
                            {tr('উত্তর:', 'Ans:')} {q.answerText}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Selected Paper Draft Summary Preview */}
          {pbDraftItems.length > 0 && (
            <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-sm">
                  {tr('বর্তমান বাছাইকৃত প্রশ্ন তালিকা', 'Current Draft Questions')} ({formatNumberByLang(pbDraftItems.length, lang)})
                </h4>
                <div className="flex items-center gap-3">
                  {pbDraftItems.some((it) => it.type === 'mcq') && (
                    <button
                      type="button"
                      onClick={handleShuffleDraftMcqs}
                      className="px-3 py-1 rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 text-xs font-bold flex items-center gap-1"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      {tr('MCQ অপশন এলোমেলো করুন', 'Shuffle MCQ Options')}
                    </button>
                  )}
                  <span className="text-xs font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                    {tr('সর্বমোট নম্বর:', 'Total Marks:')} {formatNumberByLang(draftTotalMarks, lang)}
                  </span>
                </div>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {pbDraftItems.map((it, idx) => (
                  <div
                    key={it.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="flex-1 space-y-1">
                      <span className="font-bold text-[10px] text-teal-700 dark:text-teal-400">
                        #{idx + 1} · {QUESTION_TYPE_CATALOG.find((m) => m.id === it.type)?.labelBn}
                      </span>
                      <p className="font-medium whitespace-pre-wrap">{it.prompt}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={it.marks}
                        onChange={(e) =>
                          setPbDraftItems((prev) =>
                            prev.map((x) =>
                              x.id === it.id ? { ...x, marks: Math.max(0.5, Number(e.target.value)) } : x
                            )
                          )
                        }
                        className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setPbDraftItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved Papers Library (Saved by Session) */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-base">
              {tr('সেশন অনুযায়ী সংরক্ষিত প্রশ্নপত্রসমূহ', 'Saved Question Papers (By Session)')}
            </h3>
            {questionPapers.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                {tr('এখনো কোনো প্রশ্নপত্র সংরক্ষিত হয়নি।', 'No saved question papers yet.')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {questionPapers.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-teal-700 dark:text-teal-400">
                        <span>{formatNumberByLang(p.session, lang)}</span>
                        <span className="tabular-nums">
                          {formatNumberByLang(p.items.length, lang)} {tr('প্রশ্ন', 'Qs')} · {formatNumberByLang(p.totalMarks, lang)} {tr('নম্বর', 'Marks')}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm mt-1">{p.examNameBn}</h4>
                      <p className="text-xs text-slate-500">
                        {p.classNameBn} · {p.subjectNameBn}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setPreviewPaper(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        {tr('দেখুন / প্রিন্ট', 'Preview')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSmartboardPaper(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <MonitorPlay className="w-3 h-3" />
                        {tr('স্মার্টবোর্ড', 'Smartboard')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOnlineExamPaper(p)}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-700 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Play className="w-3 h-3" />
                        {tr('অনলাইন পরীক্ষা', 'Online')}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteQuestionPaper(p.id)}
                        className="ml-auto p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        title={tr('মুছুন', 'Delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: AI CHAPTER PHOTO / PDF -> DIRECT QUESTION PAPER    */}
      {/* ========================================================= */}
      {activeTab === 'ai_chapter_paper' && (
        <AiChapterPaperStudio
          initialBoardId={pbBoardId}
          initialClassId={pbClassId}
          initialSubjectId={resolvedPbSubjectId}
          initialSession={pbSession}
          onOpenPreview={(paper) => setPreviewPaper(paper)}
        />
      )}

      {/* ========================================================= */}
      {/* TAB 3: TEXTBOOK PDF UPLOAD & QUESTION BANK REPOSITORY     */}
      {/* ========================================================= */}
      {activeTab === 'textbook_bank' && (
        <div className="space-y-6">
          {/* PDF Textbook Scanner Card */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    {tr('পাঠ্যবইয়ের সূচিপত্র ও অনুশীলনী প্রশ্ন ব্যাংক তৈরি (২টি পদ্ধতি)', 'Upload Textbook TOC & Questions (2 Fast Formats)')}
                  </h3>
                  <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                    — {tr(tbCurriculumBadge.labelBn, tbCurriculumBadge.labelEn)}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tr(
                    'পুরো বই নয়—কেবল সূচিপত্র ও যে পৃষ্ঠাগুলোতে প্রশ্ন/অনুশীলনী আছে সেগুলোর সংক্ষিপ্ত পিডিএফ অথবা রূপান্তরিত টেক্সট ফাইল (.txt) / কপি-পেস্ট দিয়ে নির্ভুল প্রশ্ন ও উত্তরপত্র সংরক্ষণ করুন।',
                    'Upload a compact PDF of only TOC + exercise pages, or upload/paste a .txt file with TOC & exercises for ultra-fast, 100% accurate extraction.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualForm((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {tr('ম্যানুয়াল প্রশ্ন যোগ করুন', 'Add Manual Question')}
              </button>
            </div>

            {/* Curriculum Board Selector First in Textbook Bank */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {CURRICULUM_BOARDS.map((board) => {
                const active = tbBoardId === board.id;
                return (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => setTbBoardId(board.id)}
                    className={`p-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold">{tr(board.labelBn, board.labelEn)}</div>
                      <div className={`text-[11px] ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {tr(board.descriptionBn, board.descriptionEn)}
                      </div>
                    </div>
                    {active && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('শ্রেণি', 'Class')}</label>
                <select
                  value={tbClassId}
                  onChange={(e) => setTbClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {tbClasses.map((c) => (
                    <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('বিষয় (সাবজেক্ট)', 'Subject')}</label>
                <select
                  value={resolvedTbSubjectId}
                  onChange={(e) => setTbSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                >
                  {(tbClassObj?.subjects || []).map((s: any) => (
                    <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('সেশন', 'Session')}</label>
                <input
                  type="text"
                  list="tb-session-options"
                  value={tbSession}
                  onChange={(e) => setTbSession(e.target.value)}
                  placeholder={defaultCurrentYear}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold tabular-nums"
                />
                <datalist id="tb-session-options">
                  {lifetimeSessions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr('নির্দেশনা (ঐচ্ছিক)', 'Extra Hint (Optional)')}</label>
                <input
                  value={tbExtraHint}
                  onChange={(e) => setTbExtraHint(e.target.value)}
                  placeholder={tr('যেমন: সূচিপত্রসহ সব অনুশীলনী নিন', 'e.g. Map all exercises to TOC chapters')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            </div>

            {/* 2 Clean Upload Formats as Requested */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTbIngestionMethod('compact_pdf')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    tbIngestionMethod === 'compact_pdf'
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-600 dark:border-teal-500 ring-1 ring-teal-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 ${tbIngestionMethod === 'compact_pdf' ? 'bg-teal-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                    <Upload className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tr('পদ্ধতি ১: সংক্ষিপ্ত পিডিএফ (সূচিপত্র + প্রশ্নপৃষ্ঠা)', 'Format 1: Compact PDF (TOC + Question Pages)')}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {tr('পুরো বই নয়—শুধু সূচিপত্র ও যে পৃষ্ঠায় প্রশ্ন আছে তা একত্রিত করে ছোট PDF আপলোড করুন।', 'Merge only TOC & exercise pages into a small PDF for ultra-fast scanning.')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTbIngestionMethod('text_format')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 ${
                    tbIngestionMethod === 'text_format'
                      ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-600 dark:border-teal-500 ring-1 ring-teal-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 ${tbIngestionMethod === 'text_format' ? 'bg-teal-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {tr('পদ্ধতি ২: টেক্সট ফরমেট (.txt ফাইল / কপি-পেস্ট)', 'Format 2: Text Format (.txt File / Paste)')}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[9px] font-bold">
                        {tr('সবচেয়ে নির্ভুল', 'Most Accurate')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {tr('সূচিপত্র ও প্রশ্নগুলো টেক্সট (.txt) ফাইল করে অথবা সরাসরি পেস্ট করে ১-ক্লিকে সংরক্ষণ করুন।', 'Upload a .txt file named after class & subject, or paste text directly.')}
                    </p>
                  </div>
                </button>
              </div>

              {/* FORMAT 1: Compact PDF (Table of Contents + Exercise Pages) */}
              {tbIngestionMethod === 'compact_pdf' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800/60 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong className="text-teal-900 dark:text-teal-200">
                      {tr('দ্রুত ও নির্ভুল PDF স্ক্যানিং নির্দেশিকা:', 'Compact PDF Scanning Guide:')}
                    </strong>{' '}
                    {tr(
                      'বই থেকে কেবল সূচিপত্র এবং অনুশীলনী/প্রশ্ন থাকা পৃষ্ঠাগুলো একত্রিত করে ছোট PDF তৈরি করে এখানে আপলোড করুন। প্রতিটি পৃষ্ঠার সব প্রশ্ন ও শব্দার্থ, শূন্যস্থান, মিলকরণ অধ্যায় অনুযায়ী উত্তরপত্রসহ সংরক্ষিত হবে।',
                      'Upload a merged PDF containing only TOC + question pages. Every printed question and exercise across all pages will be extracted and mapped to chapters with verified answers.'
                    )}
                  </div>

                  <label className="block border-2 border-dashed border-teal-400 dark:border-teal-700 rounded-2xl p-6 text-center bg-teal-50/40 dark:bg-teal-950/20 cursor-pointer hover:bg-teal-50/70 transition-colors">
                    <input
                      type="file"
                      accept="application/pdf"
                      disabled={scanningPdf}
                      onChange={handleUploadTextbookPdf}
                      className="hidden"
                    />
                    {scanningPdf ? (
                      <div className="flex flex-col items-center gap-2.5 text-teal-800 dark:text-teal-300 max-w-md mx-auto">
                        <Loader2 className="w-8 h-8 animate-spin" />
                        <p className="font-bold text-sm">
                          {pdfProgress?.stage === 'uploading'
                            ? tr(
                                `সংক্ষিপ্ত পিডিএফ আপলোড হচ্ছে... ${formatNumberByLang(pdfProgress.percent, lang)}% (${pdfProgress.uploadedMb} / ${pdfProgress.totalMb} MB)`,
                                `Uploading Compact PDF... ${pdfProgress.percent}% (${pdfProgress.uploadedMb} / ${pdfProgress.totalMb} MB)`
                              )
                            : pdfProgress?.stage === 'saving'
                            ? tr('সূচিপত্র, অধ্যায় ও প্রশ্নব্যাংক ডাটাবেজে সংরক্ষণ হচ্ছে...', 'Saving Chapters & Questions to Database...')
                            : tr(
                                `${pdfProgress?.statusTextBn || 'সূচিপত্র ও প্রশ্ন-অনুশীলনী পৃষ্ঠা বিশ্লেষণ চলছে...'} (${formatNumberByLang(pdfProgress?.percent ?? 10, lang)}%)`,
                                `${pdfProgress?.statusTextEn || 'Extracting TOC & Exercise Pages...'} (${pdfProgress?.percent ?? 10}%)`
                              )}
                        </p>
                        {pdfProgress && (
                          <div className="w-full h-2.5 rounded-full bg-teal-100 dark:bg-teal-950 overflow-hidden">
                            <div
                              className="h-full bg-teal-600 transition-all duration-300"
                              style={{ width: `${pdfProgress.percent}%` }}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-teal-800 dark:text-teal-300">
                        <Upload className="w-8 h-8" />
                        <p className="font-bold text-sm">
                          {tr('সূচিপত্র ও প্রশ্নপৃষ্ঠার সংক্ষিপ্ত পিডিএফ (PDF) আপলোড করতে ক্লিক করুন', 'Click to Upload Compact PDF (TOC + Question Pages)')}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {tr(
                            'ফাইল সাইজ ছোট হওয়ায় মাত্র কয়েক সেকেন্ডেই সূচিপত্র ও সব অধ্যায়ভিত্তিক প্রশ্নোত্তর সংরক্ষিত হবে',
                            'Fast upload & processing — extracts TOC chapters and all printed questions with verified answers'
                          )}
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              )}

              {/* FORMAT 2: Text Format (.txt File Upload OR Direct Paste with Full TOC + Multi-Chapter Parsing) */}
              {tbIngestionMethod === 'text_format' && (
                <div className="p-4 rounded-2xl bg-teal-50/40 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/60 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-bold text-teal-950 dark:text-teal-200">
                        {tr('টেক্সট ফরমেট আপলোড (.txt ফাইল বা সরাসরি কপি-পেস্ট)', 'Text Format Importer (.txt File Upload or Direct Paste)')}
                      </h5>
                      <p className="text-[11px] text-slate-500">
                        {tr(
                          'বইয়ের সূচিপত্র ও প্রশ্নগুলোর .txt ফাইল (যেমন: ৪র্থ শ্রেণি বাংলা.txt) আপলোড করুন—অথবা নিচে সরাসরি পেস্ট করুন। স্বয়ংক্রিয়ভাবে অধ্যায় ও প্রশ্নোত্তর আলাদা হবে।',
                          'Upload a .txt file (e.g. Class 4 Bangla.txt) or paste TOC + chapter questions below. Chapters and answer keys are parsed automatically.'
                        )}
                      </p>
                    </div>
                    {uploadedTextFileName && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        {uploadedTextFileName}
                      </span>
                    )}
                  </div>

                  {/* .txt File Upload Dropzone */}
                  <label className="block border-2 border-dashed border-teal-400 dark:border-teal-700 rounded-xl p-4 text-center bg-white/80 dark:bg-slate-900/70 cursor-pointer hover:bg-teal-50/60 dark:hover:bg-teal-950/40 transition-colors">
                    <input
                      type="file"
                      accept=".txt,.text,.md,text/plain"
                      disabled={extractingFromText}
                      onChange={handleUploadTextFile}
                      className="hidden"
                    />
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 text-teal-800 dark:text-teal-300">
                      <FilePlus2 className="w-6 h-6 shrink-0" />
                      <div className="text-left">
                        <p className="font-bold text-xs">
                          {uploadedTextFileName
                            ? tr(`নির্বাচিত ফাইল: ${uploadedTextFileName} (পরিবর্তন করতে ক্লিক করুন)`, `Selected: ${uploadedTextFileName} (Click to change)`)
                            : tr('শ্রেণি ও বিষয়ের নামযুক্ত .txt ফাইল আপলোড করতে ক্লিক করুন', 'Click to Upload .txt File (Class & Subject Named)')}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {tr(
                            'উদাহরণ: "৪র্থ শ্রেণি বাংলা.txt" আপলোড করলে ফাইলের নাম থেকে শ্রেণি ও বিষয় স্বয়ংক্রিয়ভাবে শনাক্ত হবে',
                            'Tip: Naming the file like "Class 4 Bangla.txt" auto-selects the class & subject'
                          )}
                        </p>
                      </div>
                    </div>
                  </label>

                  {/* Direct Paste / Preview Textarea */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {tr('সূচিপত্র ও প্রশ্ন-অনুশীলনীর সম্পূর্ণ টেক্সট (সরাসরি পেস্ট করুন বা ফাইল থেকে দেখুন) *', 'Full TOC & Chapter Questions Text (Paste Directly or Preview File) *')}
                      </label>
                      {textFormatContent.trim() && (
                        <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                          {formatNumberByLang(textFormatContent.length, lang)} {tr('অক্ষর', 'chars')}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={7}
                      value={textFormatContent}
                      onChange={(e) => setTextFormatContent(e.target.value)}
                      placeholder={tr(
                        'এখানে বইয়ের সূচিপত্র ও অধ্যায়ভিত্তিক প্রশ্নগুলো পেস্ট করুন (অথবা উপরে .txt ফাইল আপলোড করুন)। উদাহরণ:\n\nসূচিপত্র:\n১. বাংলাদেশের প্রকৃতি\n২. পালকির গান\n\nঅধ্যায় ১: বাংলাদেশের প্রকৃতি\n১. শব্দার্থ: ইলশেগুঁড়ি, মৌসুম, বৈচিত্র্য...\n২. শূন্যস্থান পূরণ: (ক) আমাদের দেশ ছয় ____ দেশ।\n৩. সংক্ষিপ্ত প্রশ্ন: বাংলাদেশে বছরে কয়টি ঋতু আসে-যায়?',
                        'Paste TOC and chapter exercises here (or upload a .txt file above)...'
                      )}
                      className="w-full px-3 py-2.5 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-xs leading-relaxed font-mono"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">
                      {tr('নির্বাচিত শ্রেণি ও বিষয়:', 'Target Class & Subject:')}{' '}
                      <strong className="text-teal-800 dark:text-teal-300">
                        {tbClassObj?.nameBn || ''} — {tbSubjectObj?.nameBn || ''}
                      </strong>
                    </span>
                    <div className="flex items-center gap-2">
                      {textFormatContent.trim() && (
                        <button
                          type="button"
                          disabled={extractingFromText}
                          onClick={() => {
                            setTextFormatContent('');
                            setUploadedTextFileName('');
                          }}
                          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {tr('মুছুন', 'Clear')}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={extractingFromText || !textFormatContent.trim()}
                        onClick={handleExtractFromText}
                        className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                      >
                        {extractingFromText ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-amber-300" />
                        )}
                        {extractingFromText
                          ? tr('সূচিপত্র ও প্রশ্ন-উত্তর সংরক্ষণ হচ্ছে...', 'Extracting TOC & Saving Q&As...')
                          : tr('বিশ্লেষণ করে প্রশ্নব্যাংকে সংরক্ষণ করুন', 'Extract TOC & Save Q&As with Answers')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Manual Question Creation Form */}
          {showManualForm && (
            <form
              onSubmit={handleSaveManualQuestion}
              className="glass-surface border border-teal-300 dark:border-teal-700 rounded-2xl p-5 space-y-4"
            >
              <h4 className="font-bold text-sm">{tr('ম্যানুয়াল প্রশ্ন ও উত্তর যুক্ত করুন', 'Add Manual Question & Answer')}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">{tr('অধ্যায়', 'Chapter')}</label>
                  <select
                    value={mqChapterId}
                    onChange={(e) => setMqChapterId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">{tr('সাধারণ অধ্যায়', 'General Chapter')}</option>
                    {tbChaptersFiltered.map((c) => (
                      <option key={c.id} value={c.id}>{c.chapterNo}. {c.titleBn}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{tr('প্রশ্নের ধরন', 'Question Type')}</label>
                  <select
                    value={mqType}
                    onChange={(e) => {
                      const nextType = e.target.value as QuestionType;
                      setMqType(nextType);
                      const m = QUESTION_TYPE_CATALOG.find((x) => x.id === nextType);
                      if (m) setMqMarks(m.defaultMarks);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <optgroup label={tr('পাঠ্যবই ও কারিকুলাম উপযোগী ধরন', 'Curriculum-Aligned Types')}>
                      {tbCurriculumTypes.map((q) => (
                        <option key={q.id} value={q.id}>{tr(q.labelBn, q.labelEn)}</option>
                      ))}
                    </optgroup>
                    <optgroup label={tr('অন্যান্য সকল ধরন', 'Other Question Types')}>
                      {QUESTION_TYPE_CATALOG.filter((q) => !tbCurriculumTypes.some((c) => c.id === q.id)).map((q) => (
                        <option key={q.id} value={q.id}>{tr(q.labelBn, q.labelEn)}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{tr('ডিফল্ট নম্বর', 'Default Marks')}</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={mqMarks}
                    onChange={(e) => setMqMarks(Math.max(0.5, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                  />
                </div>
              </div>

              {(mqType === 'creative' || mqType === 'cloze' || mqType === 'comprehension') && (
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('উদ্দীপক / অনুচ্ছেদ (ঐচ্ছিক)', 'Stimulus / Passage')}</label>
                  <textarea
                    rows={2}
                    value={mqStimulus}
                    onChange={(e) => setMqStimulus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('প্রশ্ন *', 'Question Prompt *')}</label>
                <textarea
                  required
                  rows={2}
                  value={mqPrompt}
                  onChange={(e) => setMqPrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              {mqType === 'mcq' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {mqOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="mq_corr"
                        checked={mqCorrectIdx === idx}
                        onChange={() => setMqCorrectIdx(idx)}
                      />
                      <input
                        value={opt}
                        onChange={(e) => {
                          const next = [...mqOptions];
                          next[idx] = e.target.value;
                          setMqOptions(next);
                        }}
                        placeholder={`${tr('বিকল্প', 'Option')} ${idx + 1}`}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">{tr('সঠিক উত্তর / সমাধান *', 'Correct Answer / Solution *')}</label>
                <textarea
                  required
                  rows={2}
                  value={mqAnswerText}
                  onChange={(e) => setMqAnswerText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/30 dark:bg-emerald-950/20 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {tr('বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
                >
                  {tr('সংরক্ষণ করুন', 'Save Question')}
                </button>
              </div>
            </form>
          )}

          {/* Extracted Textbooks & Chapters List */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-bold text-sm">
                  {tr('সংরক্ষিত পাঠ্যবই ও সূচিপত্র অধ্যায়সমূহ', 'Saved Textbooks & Extracted Chapters')} ({formatNumberByLang(tbBooksFiltered.length, lang)})
                </h4>
                {tbBoardId === 'nctb_primary' && (
                  <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-[10px] font-bold">
                    {tr('২০২৫ শিক্ষাবর্ষ · ইবতেদায়ী ১ম–৫ম শ্রেণি', '2025 Session · Ebtedayi Class 1–5')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(tbUnsyncedPresetBooks.length > 0 || tbUnsyncedPresetQuestions.length > 0) && (
                  <button
                    type="button"
                    disabled={syncingPresetSubject}
                    onClick={handleSyncSubjectPresetsToFirestore}
                    className="px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    <Save className="w-3 h-3" />
                    {syncingPresetSubject
                      ? tr('ডাটাবেজে সংরক্ষণ হচ্ছে...', 'Syncing...')
                      : tr('ডাটাবেজে স্থায়ী সংরক্ষণ করুন', 'Save Subject to Cloud DB')}
                  </button>
                )}
                {tbBoardTextbooks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSavedBooks((v) => !v)}
                    className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {showAllSavedBooks
                      ? tr('শুধু নির্বাচিত শ্রেণি ও বিষয় দেখান', 'Show Selected Class & Subject Only')
                      : tr(`সব শ্রেণির সংরক্ষিত বই দেখান (${formatNumberByLang(tbBoardTextbooks.length, lang)})`, `Show All Saved Books (${tbBoardTextbooks.length})`)}
                  </button>
                )}
              </div>
            </div>

            {tbBooksFiltered.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                {tr(
                  'এই শ্রেণি ও বিষয়ে এখনো কোনো পাঠ্যবই আপলোড করা হয়নি। উপরে পিডিএফ আপলোড করুন।',
                  'No textbook uploaded for this class & subject yet. Upload a PDF above.'
                )}
              </p>
            ) : (
              tbBooksFiltered.map((bk) => {
                const isEditingBook = editingBookId === bk.id;
                const editBookClassObj = tbClasses.find((c) => c.id === editBookForm.classId) || tbClasses[0];
                const bookClassObj = tbClasses.find((c) => c.id === bk.classId);

                return (
                  <div key={bk.id} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h5 className="font-bold text-sm">{bk.titleBn}</h5>
                        <p className="text-[11px] text-slate-500">
                          {bookClassObj ? `${tr(bookClassObj.nameBn, bookClassObj.nameEn)} · ` : ''}
                          {bk.subjectNameBn ? `${bk.subjectNameBn} · ` : ''}
                          {formatNumberByLang(bk.session, lang)} · {bk.fileName} · {formatNumberByLang(bk.chapters.length, lang)} {tr('টি অধ্যায়', 'Chapters')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPbBoardId(bk.boardId || tbBoardId);
                            setPbClassId(bk.classId);
                            setPbSubjectId(bk.subjectId);
                            setPbSession(bk.session);
                            setPbSelectedChapterIds([]);
                            setActiveTab('paper_builder');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-teal-700 text-white text-[11px] font-bold hover:bg-teal-800"
                        >
                          {tr('প্রশ্নপত্র তৈরি করুন →', 'Build Paper →')}
                        </button>
                        <button
                          type="button"
                          onClick={() => (isEditingBook ? setEditingBookId(null) : startEditTextbook(bk))}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 ${
                            isEditingBook
                              ? 'bg-sky-700 text-white border-sky-700'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                          {tr('রিনেম / শ্রেণি পরিবর্তন', 'Rename / Convert')}
                        </button>
                        <label className="px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[11px] font-semibold cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-1">
                          <RefreshCw className="w-3 h-3" />
                          {tr('বই পরিবর্তন (PDF)', 'Replace PDF')}
                          <input
                            type="file"
                            accept="application/pdf"
                            disabled={scanningPdf}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              await processAndSavePdfFile(file, {
                                replaceBook: bk,
                                targetClassId: bk.classId,
                                targetSubjectId: bk.subjectId,
                                targetSession: bk.session,
                              });
                            }}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingChapterBookId(addingChapterBookId === bk.id ? null : bk.id);
                            setNewChapterTitle('');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                        >
                          + {tr('অধ্যায় যোগ', 'Add Chapter')}
                        </button>
                        {confirmDeleteBookId === bk.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                const chIds = new Set(bk.chapters.map((c) => c.id));
                                const linkedIds = effectiveQuestionBank
                                  .filter((q) => q.bookId === bk.id || chIds.has(q.chapterId))
                                  .map((q) => q.id);
                                dismissPresetIds([bk.id, ...linkedIds]);
                                if (firestoreBookIds.has(bk.id)) {
                                  await deleteTextbook(bk.id);
                                }
                                const fsQIds = linkedIds.filter((id) => firestoreQuestionIds.has(id));
                                if (fsQIds.length > 0) {
                                  await deleteQuestionBankItems(fsQIds);
                                }
                                setConfirmDeleteBookId(null);
                                notify(
                                  'success',
                                  tr(
                                    `পাঠ্যবই ও সংশ্লিষ্ট ${formatNumberByLang(linkedIds.length, lang)}টি প্রশ্ন মুছে ফেলা হয়েছে।`,
                                    `Deleted textbook and ${linkedIds.length} linked questions.`
                                  )
                                );
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700"
                            >
                              {tr('নিশ্চিত মুছুন', 'Confirm')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBookId(null)}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]"
                            >
                              {tr('বাতিল', 'Cancel')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBookId(bk.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                            title={tr('পাঠ্যবই ও এর প্রশ্নসমূহ মুছুন', 'Delete Textbook & Its Questions')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditingBook && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-sky-200 dark:border-sky-800 space-y-2.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {tr('পাঠ্যবইয়ের নাম (বাংলা)', 'Textbook Name (Bangla)')}
                            </label>
                            <input
                              value={editBookForm.titleBn}
                              onChange={(e) => setEditBookForm((p) => ({ ...p, titleBn: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {tr('পাঠ্যবইয়ের নাম (ইংরেজি)', 'Textbook Name (English)')}
                            </label>
                            <input
                              value={editBookForm.titleEn}
                              onChange={(e) => setEditBookForm((p) => ({ ...p, titleEn: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {tr('শ্রেণি রূপান্তর', 'Target Class')}
                            </label>
                            <select
                              value={editBookForm.classId}
                              onChange={(e) => {
                                const nextCls = tbClasses.find((c) => c.id === e.target.value);
                                setEditBookForm((p) => ({
                                  ...p,
                                  classId: e.target.value,
                                  subjectId: nextCls?.subjects[0]?.id || '',
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              {tbClasses.map((c) => (
                                <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {tr('বিষয় / সাবজেক্ট', 'Target Subject')}
                            </label>
                            <select
                              value={editBookForm.subjectId}
                              onChange={(e) => setEditBookForm((p) => ({ ...p, subjectId: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              {(editBookClassObj?.subjects || []).map((s: any) => (
                                <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              {tr('সেশন', 'Session')}
                            </label>
                            <select
                              value={editBookForm.session}
                              onChange={(e) => setEditBookForm((p) => ({ ...p, session: e.target.value }))}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              {lifetimeSessions.map((s) => (
                                <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingBookId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                          >
                            {tr('বাতিল', 'Cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={savingBookEdit}
                            onClick={() => handleSaveTextbookSettings(bk)}
                            className="px-3.5 py-1.5 rounded-lg bg-teal-700 text-white font-bold flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {savingBookEdit ? tr('সেভ হচ্ছে...', 'Saving...') : tr('সেটিংস সেভ করুন', 'Save & Migrate')}
                          </button>
                        </div>
                      </div>
                    )}

                    {addingChapterBookId === bk.id && (
                      <div className="flex gap-2">
                        <input
                          value={newChapterTitle}
                          onChange={(e) => setNewChapterTitle(e.target.value)}
                          placeholder={tr('নতুন অধ্যায়ের নাম লিখুন...', 'Enter new chapter title...')}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-950 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddChapterToBook(bk)}
                          className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold"
                        >
                          {tr('সংরক্ষণ', 'Save')}
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {bk.chapters.map((ch) => (
                        <span
                          key={ch.id}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium"
                        >
                          {formatNumberByLang(ch.chapterNo, lang)}. {ch.titleBn}
                          {ch.pageRange ? ` (${ch.pageRange})` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bank Questions List */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-bold text-sm">
                  {tr('সংরক্ষিত প্রশ্ন ব্যাংক', 'Question Bank Repository')} ({formatNumberByLang(tbQuestionsFiltered.length, lang)})
                </h4>
                {tbAllSubjectQuestions.length > 0 && (
                  confirmClearSubjectQs ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={clearingSubjectQs}
                        onClick={async () => {
                          setClearingSubjectQs(true);
                          try {
                            const allIds = tbAllSubjectQuestions.map((q) => q.id);
                            const count = allIds.length;
                            dismissPresetIds(allIds);
                            const fsIds = allIds.filter((id) => firestoreQuestionIds.has(id));
                            if (fsIds.length > 0) {
                              await deleteQuestionBankItems(fsIds);
                            }
                            setConfirmClearSubjectQs(false);
                            notify(
                              'success',
                              tr(
                                `এই বিষয়ের ${formatNumberByLang(count, lang)}টি প্রশ্ন মুছে ফেলা হয়েছে।`,
                                `Cleared ${count} questions for this subject.`
                              )
                            );
                          } finally {
                            setClearingSubjectQs(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                      >
                        {clearingSubjectQs
                          ? tr('মুছে ফেলা হচ্ছে...', 'Clearing...')
                          : tr(`নিশ্চিত ${formatNumberByLang(tbAllSubjectQuestions.length, lang)}টি মুছুন`, `Confirm Clear (${tbAllSubjectQuestions.length})`)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearSubjectQs(false)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        {tr('বাতিল', 'Cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearSubjectQs(true)}
                      className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {tr(
                        `এই বিষয়ের সব প্রশ্ন মুছুন (${formatNumberByLang(tbAllSubjectQuestions.length, lang)}টি)`,
                        `Clear Subject Questions (${tbAllSubjectQuestions.length})`
                      )}
                    </button>
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={bankFilterChapter}
                  onChange={(e) => setBankFilterChapter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="all">{tr('সব অধ্যায়', 'All Chapters')}</option>
                  {tbChaptersFiltered.map((c) => (
                    <option key={c.id} value={c.id}>{c.chapterNo}. {c.titleBn}</option>
                  ))}
                </select>
                <select
                  value={bankFilterType}
                  onChange={(e) => setBankFilterType(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="all">{tr('সব ধরনের প্রশ্ন', 'All Question Types')}</option>
                  <optgroup label={tr('পাঠ্যবই ও কারিকুলাম উপযোগী ধরন', 'Curriculum-Aligned Types')}>
                    {tbCurriculumTypes.map((qt) => (
                      <option key={qt.id} value={qt.id}>{tr(qt.labelBn, qt.labelEn)}</option>
                    ))}
                  </optgroup>
                  <optgroup label={tr('অন্যান্য সকল ধরন', 'Other Question Types')}>
                    {QUESTION_TYPE_CATALOG.filter((q) => !tbCurriculumTypes.some((c) => c.id === q.id)).map((qt) => (
                      <option key={qt.id} value={qt.id}>{tr(qt.labelBn, qt.labelEn)}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            {tbQuestionsFiltered.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                {tr('এই বিষয়ে এখনো প্রশ্ন যুক্ত করা হয়নি।', 'No questions in this subject yet.')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
                {tbQuestionsFiltered.map((q) => {
                  const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === q.type);
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200 font-bold text-[10px]">
                            {tr(meta?.labelBn || '', meta?.labelEn || '')}
                          </span>
                          {q.chapterTitleBn && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]">
                              {q.chapterTitleBn}
                            </span>
                          )}
                          {typeof q.sourcePage === 'number' && q.sourcePage > 0 && (
                            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 font-semibold text-[10px] tabular-nums">
                              {tr(`পৃষ্ঠা ${formatNumberByLang(q.sourcePage, lang)}`, `p. ${q.sourcePage}`)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            dismissPresetIds([q.id]);
                            if (firestoreQuestionIds.has(q.id)) {
                              await deleteQuestionBankItem(q.id);
                            }
                          }}
                          className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {q.stimulus && <p className="italic text-slate-500">{q.stimulus}</p>}
                      <p className="font-semibold whitespace-pre-wrap">{q.prompt}</p>
                      {q.options && q.options.length > 0 && (
                        <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {q.options.map((o, idx) => (
                            <span key={idx} className={q.correctOptionIndex === idx ? 'font-bold text-emerald-600' : ''}>
                              {idx + 1}. {o} {q.correctOptionIndex === idx ? '✓' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                      {q.answerText && (
                        <p className="p-2 rounded bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 text-[11px]">
                          <strong>{tr('উত্তর:', 'Ans:')}</strong> {q.answerText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: OMR SHEET STUDIO (SETUP & ANSWER KEY + PREVIEW)    */}
      {/* ========================================================= */}
      {activeTab === 'omr_studio' && (
        <div className="space-y-6">
          {/* OMR Sub-Stages Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOmrSubStage('setup')}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  omrSubStage === 'setup'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {tr('ক. সেটআপ ও উত্তরমালা (Answer Key)', 'A. Setup & Answer Key')}
              </button>
              <button
                type="button"
                onClick={() => setOmrSubStage('preview')}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  omrSubStage === 'preview'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {tr('খ. ওএমআর প্রিভিউ, প্রিন্ট ও ডাউনলোড', 'B. Preview, Print & Download')}
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold">
                {tr('মোড: প্রিন্ট করা শিট ও স্ক্যানার উপযোগী', 'Mode: Scanner-Aligned Printable Sheet')}
              </span>
            </div>
          </div>

          {omrSubStage === 'setup' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 5 Cols: OMR Sheet Setup */}
              <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
                <h3 className="font-bold text-sm border-b border-slate-200 dark:border-slate-800 pb-2">
                  {tr('ওএমআর শিট সেটআপ', 'OMR Sheet Setup')}
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">{tr('পরীক্ষার নাম', 'Exam Name')}</label>
                    <input
                      value={omrConfig.examName}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, examName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('সেশন', 'Session')}</label>
                    <select
                      value={omrConfig.session}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, session: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {lifetimeSessions.map((s) => (
                        <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('পরীক্ষার তারিখ', 'Exam Date')}</label>
                    <input
                      type="date"
                      value={omrConfig.examDate}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, examDate: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('শ্রেণি', 'Class')}</label>
                    <select
                      value={omrConfig.classId}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, classId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {settings.classes.map((c) => (
                        <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('বিষয়', 'Subject')}</label>
                    <select
                      value={resolvedOmrSubjectId}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, subjectId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {(omrClassObj?.subjects || []).map((s) => (
                        <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Question Count Presets + Custom */}
                <div>
                  <label className="block font-semibold mb-1.5">{tr('প্রশ্নের সংখ্যা', 'Question Count')}</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[20, 25, 30, 40, 50, 60, 80].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setOmrConfig((p) => ({ ...p, questionCount: cnt }))}
                        className={`px-2.5 py-1 rounded-lg font-bold tabular-nums border ${
                          omrConfig.questionCount === cnt
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {formatNumberByLang(cnt, lang)}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={omrConfig.questionCount}
                      onChange={(e) =>
                        setOmrConfig((p) => ({ ...p, questionCount: Math.min(200, Math.max(1, Number(e.target.value))) }))
                      }
                      className="w-20 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold tabular-nums"
                    />
                  </div>
                </div>

                {/* Options Count, Set Code, Roll Digits, Language */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">{tr('বিকল্পের সংখ্যা', 'Options per Question')}</label>
                    <select
                      value={omrConfig.optionsCount}
                      onChange={(e) =>
                        setOmrConfig((p) => ({ ...p, optionsCount: Number(e.target.value) as 3 | 4 | 5 }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value={3}>৩টি ({omrConfig.sheetLang === 'bn' ? 'ক খ গ' : 'A B C'})</option>
                      <option value={4}>৪টি ({omrConfig.sheetLang === 'bn' ? 'ক খ গ ঘ' : 'A B C D'})</option>
                      <option value={5}>৫টি ({omrConfig.sheetLang === 'bn' ? 'ক খ গ ঘ ঙ' : 'A B C D E'})</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('শিটের ভাষা', 'Sheet Language')}</label>
                    <select
                      value={omrConfig.sheetLang}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, sheetLang: e.target.value as 'bn' | 'en' }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="bn">বাংলা (ক খ গ ঘ)</option>
                      <option value="en">English (A B C D)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('সেট কোড', 'Set Code')}</label>
                    <select
                      value={omrConfig.setCodeType}
                      onChange={(e) =>
                        setOmrConfig((p) => ({
                          ...p,
                          setCodeType: e.target.value as OmrSheetConfig['setCodeType'],
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="none">{tr('সেট ছাড়া', 'No Set Code')}</option>
                      <option value="digits">১ ২ ৩ ৪</option>
                      <option value="bn_letters">ক খ গ ঘ</option>
                      <option value="en_letters">A B C D</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">{tr('রোল নম্বর ডিজিট (৪–১০)', 'Roll Digits (4–10)')}</label>
                    <select
                      value={omrConfig.rollDigits}
                      onChange={(e) => setOmrConfig((p) => ({ ...p, rollDigits: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {[4, 5, 6, 7, 8, 9, 10].map((d) => (
                        <option key={d} value={d}>{formatNumberByLang(d, lang)} {tr('ডিজিট', 'Digits')}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Correct Marks & Negative Marks with explicit Up/Down Arrows */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">{tr('প্রতি সঠিক উত্তরের নম্বর', 'Marks / Correct')}</label>
                    <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={omrConfig.marksPerCorrect}
                        onChange={(e) =>
                          setOmrConfig((p) => ({ ...p, marksPerCorrect: Math.max(0.5, Number(e.target.value)) }))
                        }
                        className="w-full px-2.5 py-2 font-bold tabular-nums bg-transparent outline-none"
                      />
                      <div className="flex flex-col border-l border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setOmrConfig((p) => ({ ...p, marksPerCorrect: Number((p.marksPerCorrect + 0.5).toFixed(2)) }))}
                          className="px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOmrConfig((p) => ({ ...p, marksPerCorrect: Math.max(0.5, Number((p.marksPerCorrect - 0.5).toFixed(2))) }))
                          }
                          className="px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 border-t border-slate-200 dark:border-slate-700"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">{tr('ভুল উত্তরে কাটা নম্বর', 'Negative Marks')}</label>
                    <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                      <input
                        type="number"
                        min={0}
                        step={0.25}
                        value={omrConfig.negativeMarks}
                        onChange={(e) =>
                          setOmrConfig((p) => ({ ...p, negativeMarks: Math.max(0, Number(e.target.value)) }))
                        }
                        className="w-full px-2.5 py-2 font-bold tabular-nums bg-transparent outline-none"
                      />
                      <div className="flex flex-col border-l border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setOmrConfig((p) => ({ ...p, negativeMarks: Number((p.negativeMarks + 0.25).toFixed(2)) }))}
                          className="px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOmrConfig((p) => ({ ...p, negativeMarks: Math.max(0, Number((p.negativeMarks - 0.25).toFixed(2))) }))
                          }
                          className="px-2 py-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 border-t border-slate-200 dark:border-slate-700"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="flex gap-1 mt-1">
                      {[
                        { val: 0, lbl: tr('কাটা যাবে না', '0') },
                        { val: 0.25, lbl: '-0.25' },
                        { val: 0.5, lbl: '-0.5' },
                      ].map((neg) => (
                        <button
                          key={neg.val}
                          type="button"
                          onClick={() => setOmrConfig((p) => ({ ...p, negativeMarks: neg.val }))}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            omrConfig.negativeMarks === neg.val
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {neg.lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 8 Color Themes Selector */}
                <div>
                  <label className="block font-semibold mb-1.5">
                    {tr('শিটের রঙ (কোণার কালো মার্কার অপরিবর্তিত থাকবে)', 'Sheet Color Theme (Corner markers stay Black)')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {OMR_COLOR_THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setOmrConfig((p) => ({ ...p, colorTheme: th.id }))}
                        className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                          omrConfig.colorTheme === th.id
                            ? 'ring-2 ring-teal-600 border-teal-600 font-bold'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: th.accentHex }} />
                        <span className="text-[11px] truncate">{tr(th.labelBn, th.labelEn)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Logo & Line-by-Line Font Sizes */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {tr('লোগো ও লাইন-ভিত্তিক ফন্ট সাইজ', 'Logo & Line Font Sizes')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOmrConfig((p) => ({
                          ...p,
                          logoSizePx: undefined,
                          instNameFontPx: undefined,
                          addressFontPx: undefined,
                          examTitleFontPx: undefined,
                          instructionFontPx: undefined,
                          labelFontPx: undefined,
                          questionNumFontPx: undefined,
                          optionBubbleFontPx: undefined,
                        }))
                      }
                      className="text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
                    >
                      {tr('অটো রিসেট', 'Reset Auto')}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
                    {[
                      { key: 'logoSizePx', label: tr('লোগো সাইজ', 'Logo Size'), min: 24, max: 80, def: 40 },
                      { key: 'instNameFontPx', label: tr('মাদরাসার নাম', 'Institution Name'), min: 13, max: 28, def: 19 },
                      { key: 'addressFontPx', label: tr('মাদরাসার ঠিকানা', 'Address Line'), min: 7, max: 15, def: 10 },
                      { key: 'examTitleFontPx', label: tr('পরীক্ষার শিরোনাম', 'Exam Title'), min: 9, max: 20, def: 13 },
                      { key: 'instructionFontPx', label: tr('নির্দেশনা লাইন', 'Instructions'), min: 7, max: 14, def: 9 },
                      { key: 'labelFontPx', label: tr('লেবেল ও শ্রেণি/বিষয়', 'Field Labels'), min: 8, max: 15, def: 11 },
                      { key: 'questionNumFontPx', label: tr('প্রশ্ন নম্বর (১,২...)', 'Question Numbers'), min: 7, max: 15, def: 11 },
                      { key: 'optionBubbleFontPx', label: tr('বৃত্তের অক্ষর (ক/খ)', 'Bubble Letters'), min: 7, max: 14, def: 10 },
                    ].map((s) => {
                      const val = (omrConfig[s.key as keyof OmrSheetConfig] as number | undefined) ?? s.def;
                      return (
                        <div key={s.key} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{s.label}</span>
                            <span className="tabular-nums font-bold text-teal-700 dark:text-teal-400">{val}px</span>
                          </div>
                          <input
                            type="range"
                            min={s.min}
                            max={s.max}
                            value={val}
                            onChange={(e) =>
                              setOmrConfig((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                            }
                            className="w-full h-1.5 accent-teal-700"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateAndSaveOmr}
                  className="erp-hover-btn w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {tr('ওএমআর শিট তৈরি করুন ও প্রিভিউ দেখুন', 'Generate & Save OMR Sheet')}
                </button>
              </div>

              {/* Right 7 Cols: Interactive Answer Key ("উত্তরমালা") + Shortcut */}
              <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="font-bold text-sm">{tr('উত্তরমালা (Answer Key) সেট করুন', 'Configure OMR Answer Key')}</h3>
                    <p className="text-[11px] text-slate-500">
                      {tr(
                        'সঠিক অপশনে ক্লিক করুন (পুনরায় ক্লিক করলে বাতিল হবে; উত্তর না দেওয়া প্রশ্ন গণনায় বাদ যাবে)',
                        'Click option to mark answer (click again to clear; blank items are skipped during scoring)'
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {questionPapers.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleImportMcqKeyFromPaper(e.target.value);
                          e.target.value = '';
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        <option value="">{tr('প্রশ্নপত্র থেকে উত্তর আনুন...', 'Import from Saved Paper...')}</option>
                        {questionPapers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.examNameBn} - {p.subjectNameBn}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => setOmrConfig((p) => ({ ...p, answerKey: {} }))}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-rose-600 border border-rose-200 hover:bg-rose-50"
                    >
                      {tr('রিসেট', 'Clear Key')}
                    </button>
                  </div>
                </div>

                {/* One-line Shortcut Answer Key Input */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-2">
                  <input
                    value={omrShortcutInput}
                    onChange={(e) => setOmrShortcutInput(e.target.value)}
                    placeholder={tr(
                      'এক লাইনে শর্টকাট: যেমন ক খ গ ঘ ক খ গ ঘ অথবা 1:A 2:B 3:C...',
                      'One-line shortcut: e.g. A B C D A B C or 1:A 2:B 3:C'
                    )}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleApplyOmrShortcut}
                    className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold shrink-0"
                  >
                    {tr('শর্টকাট প্রয়োগ করুন', 'Apply Shortcut')}
                  </button>
                </div>

                {/* Interactive Pill Grid for 1..N */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[540px] overflow-y-auto pr-1">
                  {Array.from({ length: omrConfig.questionCount }).map((_, idx) => {
                    const qNo = idx + 1;
                    const selectedIdx = omrConfig.answerKey[String(qNo)];
                    return (
                      <div
                        key={qNo}
                        className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          selectedIdx !== undefined
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <span className="font-bold w-8 tabular-nums">
                          {formatNumberByLang(qNo, lang)}.
                        </span>
                        <div className="flex items-center gap-1">
                          {omrOptionLabels.map((lbl, oIdx) => {
                            const active = selectedIdx === oIdx;
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() =>
                                  setOmrConfig((prev) => {
                                    const nextKey = { ...prev.answerKey };
                                    if (nextKey[String(qNo)] === oIdx) {
                                      delete nextKey[String(qNo)];
                                    } else {
                                      nextKey[String(qNo)] = oIdx;
                                    }
                                    return { ...prev, answerKey: nextKey };
                                  })
                                }
                                className={`w-7 h-7 rounded-full font-bold text-xs transition-colors ${
                                  active
                                    ? 'bg-teal-700 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-teal-100'
                                }`}
                              >
                                {lbl}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Sub-stage B: OMR Preview, Zoom, Multi-Copy, Theme Switcher, Print & Download */
            <div className="space-y-4">
              <div className="no-print glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold">{tr('জুম:', 'Zoom:')}</span>
                    {[50, 75, 100].map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setOmrZoom(z)}
                        className={`px-2.5 py-1 rounded-lg font-bold border ${
                          omrZoom === z
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {formatNumberByLang(z, lang)}%
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold">{tr('কত কপি:', 'Copies:')}</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={omrCopies}
                      onChange={(e) => setOmrCopies(Math.min(50, Math.max(1, Number(e.target.value))))}
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    {OMR_COLOR_THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        title={tr(th.labelBn, th.labelEn)}
                        onClick={() => setOmrConfig((p) => ({ ...p, colorTheme: th.id }))}
                        className={`w-5 h-5 rounded-full border-2 ${
                          omrConfig.colorTheme === th.id ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: th.accentHex }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 px-1 py-0.5 gap-0.5">
                    <button
                      type="button"
                      disabled={!omrStudio.canUndo}
                      onClick={omrStudio.undo}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                      title={tr('আগের অবস্থায় ফিরুন (Undo)', 'Undo')}
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!omrStudio.canRedo}
                      onClick={omrStudio.redo}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                      title={tr('পুনরায় করুন (Redo)', 'Redo')}
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowOmrFontControls((v) => !v)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      showOmrFontControls
                        ? 'bg-teal-700 border-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    {tr('ডিজাইন ও এডিট', 'Design & Edit')}
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateAndSaveOmr}
                    className="px-3.5 py-2 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 text-xs font-bold flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {tr('সংরক্ষণ করুন', 'Save')}
                  </button>
                  <button
                    type="button"
                    disabled={omrExporting}
                    onClick={handleDownloadOmrPdf}
                    className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    {omrExporting ? tr('তৈরি হচ্ছে...', 'Exporting...') : tr('পিডিএফ ডাউনলোড', 'Download PDF')}
                  </button>
                  <button
                    type="button"
                    disabled={omrExporting}
                    onClick={handleDownloadOmrPng}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintOmr}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" />
                    {tr('প্রিন্ট করুন', 'Print')}
                  </button>
                </div>
              </div>

              <div className="flex flex-col lg:flex-row gap-4 items-stretch">
                {/* Left/Center Live OMR Preview */}
                <div
                  className="flex-1 min-w-0 overflow-auto bg-slate-200/80 dark:bg-slate-950 rounded-2xl p-4 sm:p-6 flex flex-col items-center print:bg-white print:p-0 print:overflow-visible"
                  onDoubleClick={() => {
                    if (!showOmrFontControls) setShowOmrFontControls(true);
                  }}
                >
                  {omrEditingActive && (
                    <div
                      className="no-print mb-3 px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-teal-500/40 shadow-sm text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MousePointerClick className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>
                        {tr(
                          'শিরোনাম, ঠিকানা, নির্দেশনা বা লেবেলে ক্লিক করে সরাসরি এডিট করুন (স্ক্যানিং কোড ও বৃত্ত নিরাপদ থাকবে)',
                          'Click titles, instructions, or labels to edit live (scanner tracks & bubbles remain protected)'
                        )}
                      </span>
                    </div>
                  )}

                  <div
                    className={`mx-auto shrink-0 shadow-xl omr-print-reset ${omrEditingActive ? 'erp-ve-editing' : ''}`}
                    style={{
                      width: `${Math.round(794 * ((omrExporting || printingOmr ? 100 : omrZoom) / 100))}px`,
                      minHeight: `${Math.round(1123 * ((omrExporting || printingOmr ? 100 : omrZoom) / 100))}px`,
                    }}
                  >
                    <div
                      className="omr-print-reset"
                      style={{
                        width: '794px',
                        minHeight: '1123px',
                        transform: `scale(${(omrExporting || printingOmr ? 100 : omrZoom) / 100})`,
                        transformOrigin: 'top left',
                      }}
                    >
                      <div
                        ref={omrStageRef}
                        onClick={omrStudio.handlePreviewClick}
                        onInput={omrStudio.handlePreviewInput}
                        onPaste={omrStudio.handlePreviewPaste}
                      >
                        <OmrSheetRenderer
                          sheetRef={omrSingleRef}
                          config={{ ...omrConfig, subjectId: resolvedOmrSubjectId }}
                          institution={institution}
                          classNameLabel={tr(omrClassObj?.nameBn || '', omrClassObj?.nameEn || '')}
                          subjectNameLabel={tr(omrSubjectObj?.nameBn || '', omrSubjectObj?.nameEn || '')}
                        />
                      </div>
                      <CustomDocBlocksLayer
                        pages={omrStudio.pages}
                        blocks={omrConfig.customBlocks || []}
                        editingActive={omrEditingActive}
                        selectedBlockId={omrStudio.selectedBlockId}
                        zoomFactor={(omrExporting || printingOmr ? 100 : omrZoom) / 100}
                        onSelectBlock={(id) => omrStudio.setSelectedBlockId(id)}
                        onUpdateBlock={omrStudio.updateCustomBlock}
                        onDeleteBlock={omrStudio.deleteCustomBlock}
                      />
                    </div>
                  </div>
                </div>

                {/* Right-Hand OMR Design & Edit Inspector */}
                {showOmrFontControls && (
                  <aside className="no-print w-full lg:w-[370px] shrink-0 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col max-h-[82vh] text-xs overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
                      <h4 className="font-bold text-sm flex items-center gap-1.5">
                        <Palette className="w-4 h-4 text-teal-600" />
                        {tr('ওএমআর ডিজাইন ও এডিট', 'OMR Design & Edit')}
                      </h4>
                      {(Object.keys(omrConfig.elementEdits || {}).length > 0 || (omrConfig.customBlocks || []).length > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setOmrConfig((p) => ({ ...p, elementEdits: undefined, customBlocks: undefined }));
                            omrStudio.clearSelection();
                            notify('info', tr('ওএমআর ভিজ্যুয়াল এডিট রিসেট হয়েছে।', 'OMR visual edits reset.'));
                          }}
                          className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {tr('রিসেট', 'Reset')}
                        </button>
                      )}
                    </div>

                    <div className="p-2 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-1.5 bg-slate-50 dark:bg-slate-950/50 shrink-0">
                      <button
                        type="button"
                        onClick={() => setOmrStudioTab('element')}
                        className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                          omrStudioTab === 'element'
                            ? 'bg-teal-700 text-white shadow-2xs'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <MousePointerClick className="w-3.5 h-3.5" />
                        <span>{tr('নির্বাচিত অংশ', 'Selected Element')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOmrStudioTab('sizes')}
                        className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                          omrStudioTab === 'sizes'
                            ? 'bg-teal-700 text-white shadow-2xs'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>{tr('লোগো ও ফন্ট সাইজ', 'Logo & Font Sizes')}</span>
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-white/80 dark:bg-slate-900/60">
                      {omrStudioTab === 'element' ? (
                        <VisualElementInspector
                          tr={tr}
                          pageCount={Math.max(1, omrStudio.pages.length)}
                          selectedInfo={omrStudio.selectedInfo}
                          selectedEdit={omrStudio.selectedEdit}
                          selectedCustomBlock={omrStudio.selectedCustomBlock}
                          hiddenPaths={omrStudio.hiddenPaths}
                          onUpdateElementEdit={omrStudio.updateElementEdit}
                          onResetElementEdit={omrStudio.resetElementEdit}
                          onSelectParentBox={omrStudio.selectParentBox}
                          onDuplicateAsCustomBlock={omrStudio.duplicateAsCustomBlock}
                          onAddCustomBlock={omrStudio.addCustomBlock}
                          onUpdateCustomBlock={omrStudio.updateCustomBlock}
                          onDeleteCustomBlock={omrStudio.deleteCustomBlock}
                          onRestoreHidden={omrStudio.restoreHidden}
                          onRestoreAllHidden={omrStudio.restoreAllHidden}
                        />
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800 dark:text-slate-100">
                              {tr('লাইন-ভিত্তিক ফন্ট ও লোগো সাইজ', 'Line Font & Logo Sizes')}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setOmrConfig((p) => ({
                                  ...p,
                                  logoSizePx: undefined,
                                  instNameFontPx: undefined,
                                  addressFontPx: undefined,
                                  examTitleFontPx: undefined,
                                  instructionFontPx: undefined,
                                  labelFontPx: undefined,
                                  questionNumFontPx: undefined,
                                  optionBubbleFontPx: undefined,
                                }))
                              }
                              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {tr('অটো রিসেট', 'Reset Auto')}
                            </button>
                          </div>
                          <div className="space-y-2.5">
                            {[
                              { key: 'logoSizePx', label: tr('লোগো সাইজ', 'Logo Size'), min: 24, max: 80, def: 40 },
                              { key: 'instNameFontPx', label: tr('মাদরাসার নাম', 'Institution Name'), min: 13, max: 28, def: 19 },
                              { key: 'addressFontPx', label: tr('মাদরাসার ঠিকানা', 'Address Line'), min: 7, max: 15, def: 10 },
                              { key: 'examTitleFontPx', label: tr('পরীক্ষার শিরোনাম', 'Exam Title'), min: 9, max: 20, def: 13 },
                              { key: 'instructionFontPx', label: tr('নির্দেশনা লাইন', 'Instructions'), min: 7, max: 14, def: 9 },
                              { key: 'labelFontPx', label: tr('লেবেল ও শ্রেণি/বিষয়', 'Field Labels'), min: 8, max: 15, def: 11 },
                              { key: 'questionNumFontPx', label: tr('প্রশ্ন নম্বর (১,২...)', 'Question Numbers'), min: 7, max: 15, def: 11 },
                              { key: 'optionBubbleFontPx', label: tr('বৃত্তের অক্ষর (ক/খ)', 'Bubble Letters'), min: 7, max: 14, def: 10 },
                            ].map((s) => {
                              const val = (omrConfig[s.key as keyof OmrSheetConfig] as number | undefined) ?? s.def;
                              return (
                                <div key={s.key} className="space-y-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">{s.label}</span>
                                    <span className="tabular-nums font-bold text-teal-700 dark:text-teal-400">{val}px</span>
                                  </div>
                                  <input
                                    type="range"
                                    min={s.min}
                                    max={s.max}
                                    value={val}
                                    onChange={(e) =>
                                      setOmrConfig((p) => ({ ...p, [s.key]: Number(e.target.value) }))
                                    }
                                    className="w-full h-1.5 accent-teal-700"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </aside>
                )}
              </div>
            </div>
          )}

          {/* Saved OMR Sheets Archive */}
          {omrSheets.length > 0 && (
            <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="font-bold text-sm">{tr('সংরক্ষিত ওএমআর শিট তালিকা', 'Saved OMR Sheets')}</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {omrSheets.map((omr) => (
                  <div
                    key={omr.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{omr.examName}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatNumberByLang(omr.session, lang)} · {formatNumberByLang(omr.questionCount, lang)} {tr('প্রশ্ন', 'Qs')} ·{' '}
                        {Object.keys(omr.answerKey || {}).length} {tr('উত্তর সেট', 'Keys')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setOmrConfig(omr);
                          setOmrSubStage('preview');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white font-semibold"
                      >
                        {tr('লোড', 'Load')}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteOmrSheet(omr.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: BATCH OMR & MCQ/CQ SHEET EVALUATION + AUTO RESULT  */}
      {/* ========================================================= */}
      {activeTab === 'evaluate_sheets' && (
        <div className="space-y-6">
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <ScanLine className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  {tr('উত্তরপত্র স্ক্যান ও স্বয়ংক্রিয় নম্বর বসানো (ওএমআর / লিখিত / সৃজনশীল)', 'Scan Answer Sheets & Auto-Assign Marks')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tr(
                    'একটি শ্রেণির একাধিক শিক্ষার্থীর ওএমআর শিট বা লিখিত/CQ খাতার ছবি (PNG/JPEG) একসাথে আপলোড করে স্বয়ংক্রিয়ভাবে ফলাফল তৈরি করুন।',
                    'Batch upload student OMR sheets or written MCQ/CQ answer sheet images for instant AI scoring and 1-click Exam Result sync.'
                  )}
                </p>
              </div>
              <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setEvMode('omr')}
                  className={`px-3 py-1.5 rounded-lg ${
                    evMode === 'omr' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tr('ওএমআর শিট স্ক্যান', 'OMR Sheet Scan')}
                </button>
                <button
                  type="button"
                  onClick={() => setEvMode('written_mcq_cq')}
                  className={`px-3 py-1.5 rounded-lg ${
                    evMode === 'written_mcq_cq' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tr('লিখিত / MCQ + সৃজনশীল (CQ)', 'Written / MCQ + CQ')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">{tr('সেশন', 'Session')}</label>
                <select
                  value={evSession}
                  onChange={(e) => setEvSession(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {lifetimeSessions.map((s) => (
                    <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{tr('পরীক্ষা', 'Exam')}</label>
                <select
                  value={evExamTypeId}
                  onChange={(e) => setEvExamTypeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {EXAM_NAME_PRESETS.map((ex) => (
                    <option key={ex.id} value={ex.id}>{tr(ex.bn, ex.en)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{tr('শ্রেণি', 'Class')}</label>
                <select
                  value={evClassId}
                  onChange={(e) => setEvClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {settings.classes.map((c) => (
                    <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{tr('বিষয়', 'Subject')}</label>
                <select
                  value={resolvedEvSubjectId}
                  onChange={(e) => setEvSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {(evClassObj?.subjects || []).map((s) => (
                    <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {evMode === 'omr'
                    ? tr('ওএমআর উত্তরমালা', 'OMR Answer Key')
                    : tr('প্রশ্নপত্র নির্বাচন', 'Reference Question Paper')}
                </label>
                {evMode === 'omr' ? (
                  <select
                    value={evOmrId}
                    onChange={(e) => setEvOmrId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">{tr('বর্তমান ওএমআর স্টুডিও কী', 'Current OMR Studio Key')}</option>
                    {omrSheets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.examName} ({o.questionCount} Qs)
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={evPaperId}
                    onChange={(e) => setEvPaperId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {questionPapers.length === 0 && <option value="">{tr('সংরক্ষিত প্রশ্নপত্র নেই', 'No Saved Papers')}</option>}
                    {questionPapers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.examNameBn} - {p.subjectNameBn}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Batch Image Upload Area */}
            <label className="block border-2 border-dashed border-sky-400 dark:border-sky-700 rounded-2xl p-6 text-center bg-sky-50/40 dark:bg-sky-950/20 cursor-pointer hover:bg-sky-50/70 transition-colors">
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                multiple
                disabled={evaluatingBatch}
                onChange={handleBatchImagesSelect}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-2 text-sky-900 dark:text-sky-200">
                <FilePlus2 className="w-8 h-8" />
                <p className="font-bold text-sm">
                  {tr('একসাথে একাধিক উত্তরপত্রের ছবি (PNG / JPEG) সিলেক্ট করতে ক্লিক করুন', 'Click to Select Multiple Answer Sheet Images (PNG / JPEG)')}
                </p>
                <p className="text-[11px] text-slate-500">
                  {evQueuedFiles.length > 0
                    ? tr(`${evQueuedFiles.length}টি ছবি মূল্যায়নের জন্য প্রস্তুত`, `${evQueuedFiles.length} sheet(s) queued for evaluation`)
                    : tr('স্ক্যান বা মোবাইলে তোলা স্পষ্ট ছবি আপলোড করুন', 'Upload clear scans or photos')}
                </p>
              </div>
            </label>

            {evQueuedFiles.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <div className="flex flex-wrap gap-1.5">
                  {evQueuedFiles.map((f) => (
                    <span
                      key={f.id}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5"
                    >
                      {f.fileName}
                      <button
                        type="button"
                        onClick={() => setEvQueuedFiles((p) => p.filter((x) => x.id !== f.id))}
                        className="text-rose-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={evaluatingBatch}
                  onClick={handleRunBatchEvaluation}
                  className="erp-hover-btn px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2"
                >
                  {evaluatingBatch ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
                  {evaluatingBatch ? evalProgressText || tr('মূল্যায়ন চলছে...', 'Evaluating...') : tr('শিট মূল্যায়ন করুন', 'Evaluate Sheets')}
                </button>
              </div>
            )}
          </div>

          {/* Results Table & 1-Click Auto Sync to Exam Results */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-base">{tr('মূল্যায়িত ফলাফল তালিকা (ফলাফল সেটআপ)', 'Evaluated Answer Sheets & Auto Marks Sync')}</h4>
                <p className="text-xs text-slate-500">
                  {tr(
                    'রোল ও শিক্ষার্থী যাচাই করে সরাসরি ফলাফল প্যানেলে নম্বর বসান।',
                    'Verify student match & obtained marks, then push directly into official Exam Results.'
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={syncingAll}
                onClick={handleSyncAllEvaluations}
                className="erp-hover-btn px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-4 h-4 ${syncingAll ? 'animate-spin' : ''}`} />
                {tr('সবগুলো রেজাল্টে স্বয়ংক্রিয়ভাবে বসান', 'Sync All to Exam Results')}
              </button>
            </div>

            {sheetEvaluations.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                {tr('এখনো কোনো উত্তরপত্র মূল্যায়ন করা হয়নি।', 'No evaluated sheets yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                      <th className="py-2 pr-3">{tr('ফাইল / ধরন', 'Sheet')}</th>
                      <th className="py-2 pr-3">{tr('স্ক্যানড রোল', 'Roll')}</th>
                      <th className="py-2 pr-3">{tr('শনাক্তকৃত শিক্ষার্থী', 'Matched Student')}</th>
                      <th className="py-2 pr-3 text-center">{tr('সঠিক/ভুল/ফাঁকা', 'R / W / B')}</th>
                      <th className="py-2 pr-3 text-right">{tr('প্রাপ্ত নম্বর', 'Marks')}</th>
                      <th className="py-2 text-right">{tr('কার্যক্রম', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheetEvaluations.map((ev) => (
                      <React.Fragment key={ev.id}>
                        <tr className="border-b border-slate-100 dark:border-slate-800/60">
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold">{ev.fileName || ev.id}</p>
                            <span className="text-[10px] text-slate-500">
                              {ev.mode === 'omr' ? 'OMR' : 'MCQ+CQ'} · {ev.examNameBn}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold tabular-nums">
                            {ev.extractedStudentId ? (
                              <span className="block text-teal-700 dark:text-teal-300 text-[11px]">
                                ID: {ev.extractedStudentId}
                              </span>
                            ) : null}
                            <span>
                              {tr('রোল:', 'Roll:')} {ev.extractedRoll || '-'}
                              {ev.extractedSetCode ? ` (${ev.extractedSetCode})` : ''}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={ev.matchedStudentDocId || ''}
                              onChange={(e) => {
                                const st = students.find((s) => s.id === e.target.value);
                                saveSheetEvaluation({
                                  ...ev,
                                  matchedStudentDocId: st?.id || '',
                                  matchedStudentId: st?.studentId || '',
                                  matchedStudentNameBn: st?.nameBn || '',
                                });
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[230px]"
                            >
                              <option value="">{tr('শিক্ষার্থী নির্বাচন করুন...', 'Select Student...')}</option>
                              {students
                                .filter((s) => !s.isDeleted && s.classId === ev.classId)
                                .map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {st.nameBn} — {st.studentId} (রোল {st.rollNumber})
                                  </option>
                                ))}
                            </select>
                          </td>
                          <td className="py-2.5 pr-3 text-center tabular-nums">
                            <span className="text-emerald-600 font-bold">{ev.correctCount}</span> /{' '}
                            <span className="text-rose-600 font-bold">{ev.wrongCount}</span> /{' '}
                            <span className="text-slate-500">{ev.unansweredCount}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-bold tabular-nums">
                            <input
                              type="number"
                              step={0.5}
                              min={0}
                              max={ev.fullMarks}
                              value={ev.obtainedMarks}
                              onChange={(e) =>
                                saveSheetEvaluation({
                                  ...ev,
                                  obtainedMarks: Math.min(ev.fullMarks, Math.max(0, Number(e.target.value))),
                                })
                              }
                              className="w-16 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-right font-bold"
                            />{' '}
                            / {ev.fullMarks}
                          </td>
                          <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setExpandedEvalId((id) => (id === ev.id ? null : ev.id))}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {tr('বিস্তারিত', 'Details')}
                            </button>
                            <button
                              type="button"
                              disabled={!ev.matchedStudentDocId || ev.syncedToExamResult}
                              onClick={() => handleSyncSingleEvaluation(ev)}
                              className={`px-2.5 py-1 rounded font-bold text-white ${
                                ev.syncedToExamResult
                                  ? 'bg-emerald-600/70'
                                  : 'bg-teal-700 hover:bg-teal-800 disabled:opacity-40'
                              }`}
                            >
                              {ev.syncedToExamResult ? tr('বসানো হয়েছে ✓', 'Synced ✓') : tr('রেজাল্টে বসান', 'Sync Marks')}
                            </button>
                          </td>
                        </tr>
                        {expandedEvalId === ev.id && (
                          <tr className="bg-slate-50 dark:bg-slate-800/40">
                            <td colSpan={6} className="p-3">
                              <div className="flex flex-wrap gap-1.5">
                                {ev.questionBreakdown.map((b) => (
                                  <div
                                    key={b.qNo}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] tabular-nums ${
                                      b.isCorrect
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                        : 'border-rose-300 bg-rose-50 text-rose-900'
                                    }`}
                                  >
                                    <strong>Q{b.qNo}:</strong> {b.detected} ({b.awardedMarks}/{b.maxMarks})
                                    {b.note ? ` — ${b.note}` : ''}
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Question Paper A4 Preview + Control Panel Modal */}
      {previewPaper && (
        <QuestionPaperPreviewModal
          paper={previewPaper}
          onClose={() => setPreviewPaper(null)}
          onSaveUpdated={async (updated) => {
            await saveQuestionPaper(updated);
            setPreviewPaper(updated);
          }}
          onOpenSmartboard={(p) => setSmartboardPaper(p)}
          onOpenOnlineExam={(p) => setOnlineExamPaper(p)}
        />
      )}

      {/* Fullscreen Smartboard Presentation Overlay */}
      {smartboardPaper && (
        <SmartboardModal
          paper={smartboardPaper}
          onClose={() => setSmartboardPaper(null)}
        />
      )}

      {/* Online Exam Runner Modal */}
      {onlineExamPaper && (
        <OnlineExamView
          paper={onlineExamPaper}
          studentsList={students}
          isModal={true}
          onClose={() => setOnlineExamPaper(null)}
        />
      )}

      {/* Body-level Print Portal for OMR Sheets (Supports 1..50 Copies Unclipped with Visual Edits & Custom Blocks) */}
      {printingOmr &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="erp-print-portal" ref={omrPrintPortalRef} className="hidden print:block bg-white">
            {Array.from({ length: Math.min(50, Math.max(1, Number(omrCopies) || 1)) }).map((_, cIdx, arr) => (
              <div
                key={cIdx}
                data-omr-print-copy="true"
                className={cIdx < arr.length - 1 ? 'break-after-page' : ''}
              >
                <OmrSheetRenderer
                  config={{ ...omrConfig, subjectId: resolvedOmrSubjectId }}
                  institution={institution}
                  classNameLabel={tr(omrClassObj?.nameBn || '', omrClassObj?.nameEn || '')}
                  subjectNameLabel={tr(omrSubjectObj?.nameBn || '', omrSubjectObj?.nameEn || '')}
                />
                {omrPrintCopyPages[cIdx] && (
                  <CustomDocBlocksLayer
                    pages={[omrPrintCopyPages[cIdx]]}
                    blocks={(omrConfig.customBlocks || []).map((b) => ({ ...b, pageIndex: 0 }))}
                    editingActive={false}
                    selectedBlockId={null}
                    zoomFactor={1}
                    onSelectBlock={() => {}}
                    onUpdateBlock={() => {}}
                    onDeleteBlock={() => {}}
                  />
                )}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};
