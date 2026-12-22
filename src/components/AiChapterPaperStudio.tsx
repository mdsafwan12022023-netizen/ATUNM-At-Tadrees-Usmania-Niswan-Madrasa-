import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RotateCw,
  Save,
  Shuffle,
  Sliders,
  Sparkles,
  Trash2,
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
  QUESTION_TYPE_CATALOG,
  shuffleMcqOptions,
} from '../data/questionBankDefaults';
import {
  CurriculumBoardId,
  QuestionBankItem,
  QuestionPaperItem,
  QuestionType,
  SavedQuestionPaper,
  TextbookSource,
} from '../types/erp';
import { compressImageFile, formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';

interface UploadedChapterAsset {
  id: string;
  name: string;
  kind: 'image' | 'pdf';
  mimeType: string;
  base64: string;
  sizeBytes: number;
}

interface AiChapterPaperStudioProps {
  initialBoardId?: CurriculumBoardId;
  initialClassId?: string;
  initialSubjectId?: string;
  initialSession?: string;
  onOpenPreview: (paper: SavedQuestionPaper) => void;
}

export const AiChapterPaperStudio: React.FC<AiChapterPaperStudioProps> = ({
  initialBoardId,
  initialClassId,
  initialSubjectId,
  initialSession,
  onOpenPreview,
}) => {
  const {
    institution,
    settings,
    textbooks,
    saveTextbook,
    saveQuestionBankItems,
    saveQuestionPaper,
    tr,
    lang,
    notify,
  } = useErp();

  const defaultCurrentYear = initialSession || settings.currentSession || String(new Date().getFullYear());
  const lifetimeSessions = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);

  const [boardId, setBoardId] = useState<CurriculumBoardId>(initialBoardId || 'noorani_chattogram');
  const [session, setSession] = useState(defaultCurrentYear);
  const [examPresetId, setExamPresetId] = useState('first_term');
  const [customExamName, setCustomExamName] = useState('');
  const [classId, setClassId] = useState(initialClassId || settings.classes[0]?.id || 'class_1');

  const classObj = useMemo(
    () => settings.classes.find((c) => c.id === classId) || settings.classes[0],
    [settings.classes, classId]
  );

  const [subjectId, setSubjectId] = useState(initialSubjectId || classObj?.subjects[0]?.id || '');
  const resolvedSubjectId = useMemo(() => {
    if (classObj?.subjects.some((s) => s.id === subjectId)) return subjectId;
    return classObj?.subjects[0]?.id || '';
  }, [classObj, subjectId]);
  const subjectObj = classObj?.subjects.find((s) => s.id === resolvedSubjectId);

  const curriculumTypes = useMemo(
    () => getClassSubjectQuestionTypes(classObj?.nameBn || '', subjectObj?.nameBn || '', boardId),
    [classObj?.nameBn, subjectObj?.nameBn, boardId]
  );
  const curriculumBadge = useMemo(
    () => getClassSubjectCurriculumBadge(classObj?.nameBn || '', subjectObj?.nameBn || '', boardId),
    [classObj?.nameBn, subjectObj?.nameBn, boardId]
  );

  const [targetMarks, setTargetMarks] = useState<number>(100);
  const [durationText, setDurationText] = useState('২ ঘণ্টা ৩০ মিনিট');
  const [chapterLabel, setChapterLabel] = useState('');
  const [paperLanguage, setPaperLanguage] = useState<'bn' | 'en'>('bn');
  const [patternMode, setPatternMode] = useState<'auto' | 'custom'>('auto');
  const [showAllTypes, setShowAllTypes] = useState(false);
  const [extraInstruction, setExtraInstruction] = useState('');

  const [typeConfig, setTypeConfig] = useState<
    Record<QuestionType, { enabled: boolean; count: number; marksEach: number }>
  >(() => allocateCurriculumMarks(curriculumTypes, 100));

  // Uploaded chapter photos & PDFs
  const [assets, setAssets] = useState<UploadedChapterAsset[]>([]);
  const [readingFiles, setReadingFiles] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Generated draft state
  const [detectedChapterBn, setDetectedChapterBn] = useState('');
  const [detectedChapterEn, setDetectedChapterEn] = useState('');
  const [aiSummaryNote, setAiSummaryNote] = useState('');
  const [draftItems, setDraftItems] = useState<QuestionPaperItem[]>([]);
  const [alsoSaveToBank, setAlsoSaveToBank] = useState(true);
  const [savingPaper, setSavingPaper] = useState(false);

  const draftTotalMarks = useMemo(
    () => Math.round(draftItems.reduce((sum, it) => sum + (Number(it.marks) || 0), 0) * 100) / 100,
    [draftItems]
  );

  const customPlannedTotal = useMemo(
    () =>
      Object.values(typeConfig)
        .filter((cfg) => cfg.enabled)
        .reduce((sum, cfg) => sum + (Number(cfg.count) || 0) * (Number(cfg.marksEach) || 0), 0),
    [typeConfig]
  );

  const handleFitCustomDistribution = (nextTarget = targetMarks) => {
    setTypeConfig(allocateCurriculumMarks(curriculumTypes, nextTarget));
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;

    if (assets.length + picked.length > 25) {
      notify('error', tr('একসাথে সর্বোচ্চ ২৫টি ছবি বা পিডিএফ ফাইল আপলোড করা যাবে।', 'Maximum 25 chapter files can be attached at once.'));
      return;
    }

    setReadingFiles(true);
    try {
      const nextAssets: UploadedChapterAsset[] = [];
      for (const file of picked) {
        const lower = file.name.toLowerCase();
        const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
        if (isPdf) {
          if (file.size > 28 * 1024 * 1024) {
            notify('error', tr(`${file.name} ফাইলটি ২৮ মেগাবাইটের বেশি — শুধু কাঙ্ক্ষিত অধ্যায়ের অংশবিশেষ আপলোড করুন।`, `${file.name} exceeds 28 MB limit.`));
            continue;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
            reader.readAsDataURL(file);
          });
          nextAssets.push({
            id: `ast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind: 'pdf',
            mimeType: 'application/pdf',
            base64: dataUrl,
            sizeBytes: file.size,
          });
        } else if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|heic|bmp)$/i.test(lower)) {
          const compressed = await compressImageFile(file, 1600, 0.85);
          nextAssets.push({
            id: `ast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind: 'image',
            mimeType: 'image/jpeg',
            base64: compressed,
            sizeBytes: Math.round((compressed.length * 3) / 4),
          });
        } else {
          notify('error', tr(`${file.name} সমর্থিত ফরম্যাট নয় (ছবি বা পিডিএফ দিন)।`, `${file.name} is not a supported image or PDF.`));
        }
      }
      if (nextAssets.length > 0) {
        setAssets((prev) => [...prev, ...nextAssets]);
        notify('success', tr(`${nextAssets.length}টি অধ্যায়ের ফাইল যুক্ত হয়েছে!`, `Added ${nextAssets.length} chapter file(s)!`));
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : tr('ফাইল পড়তে সমস্যা হয়েছে।', 'Failed to read uploaded files.'));
    } finally {
      setReadingFiles(false);
    }
  };

  const handleRotateImage = async (assetId: string) => {
    const target = assets.find((a) => a.id === assetId && a.kind === 'image');
    if (!target) return;
    try {
      const res = await fetch(target.base64);
      const blob = await res.blob();
      const rotated = await compressImageFile(blob, 1600, 0.85, 90);
      setAssets((prev) => prev.map((a) => (a.id === assetId ? { ...a, base64: rotated } : a)));
    } catch {
      notify('error', tr('ছবি ঘোরাতে সমস্যা হয়েছে।', 'Could not rotate photo.'));
    }
  };

  const handleMoveAsset = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= assets.length) return;
    setAssets((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  const handleGeneratePaper = async () => {
    if (assets.length === 0) {
      notify('error', tr('প্রথমে কাঙ্ক্ষিত অধ্যায়ের ছবি অথবা পিডিএফ আপলোড করুন।', 'Upload at least one chapter photo or PDF first.'));
      return;
    }
    if (!auth.currentUser) {
      notify('error', tr('অ্যাডমিন অ্যাকাউন্ট লগইন থাকা আবশ্যক।', 'Administrator login is required.'));
      return;
    }

    const enabledCustomCount = Object.values(typeConfig).filter((c) => c.enabled).length;
    if (patternMode === 'custom' && enabledCustomCount === 0) {
      notify('error', tr('কাস্টম বণ্টনে অন্তত একটি প্রশ্নের ধরন সক্রিয় করুন।', 'Enable at least one question type in custom mode.'));
      return;
    }

    setGenerating(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const enrichedTypeConfig: Record<
        string,
        { enabled: boolean; count: number; marksEach: number; labelBn: string }
      > = {};
      if (patternMode === 'custom') {
        for (const qt of QUESTION_TYPE_CATALOG) {
          const cfg = typeConfig[qt.id];
          if (cfg?.enabled) {
            enrichedTypeConfig[qt.id] = {
              enabled: true,
              count: cfg.count,
              marksEach: cfg.marksEach,
              labelBn: qt.labelBn,
            };
          }
        }
      }

      const resp = await fetch('/api/question-bank/ai-generate-paper-from-chapters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          files: assets.map((a) => ({
            name: a.name,
            kind: a.kind,
            mimeType: a.mimeType,
            base64: a.base64,
          })),
          boardId,
          classNameBn: classObj?.nameBn || '',
          classNameEn: classObj?.nameEn || '',
          subjectNameBn: subjectObj?.nameBn || '',
          subjectNameEn: subjectObj?.nameEn || '',
          chapterLabel: chapterLabel.trim(),
          targetMarks: Math.max(5, Math.min(500, Math.round(targetMarks || 100))),
          patternMode,
          typeConfig: patternMode === 'custom' ? enrichedTypeConfig : undefined,
          extraInstruction: extraInstruction.trim(),
          paperLanguage,
        }),
      });

      const data = (await resp.json()) as {
        error?: string;
        chapterTitleBn?: string;
        chapterTitleEn?: string;
        summaryNote?: string;
        items?: Array<{
          type: QuestionType;
          chapterTitleBn?: string;
          prompt: string;
          stimulus?: string;
          options?: string[];
          correctOptionIndex?: number;
          answerText: string;
          marks: number;
        }>;
      };

      if (!resp.ok || !Array.isArray(data.items) || data.items.length === 0) {
        throw new Error(data.error || tr('এআই প্রশ্নপত্র তৈরি করতে পারেনি।', 'Failed to generate question paper.'));
      }

      const resolvedChapBn = (chapterLabel.trim() || data.chapterTitleBn || subjectObj?.nameBn || 'নির্বাচিত অধ্যায়').trim();
      const resolvedChapEn = data.chapterTitleEn || subjectObj?.nameEn || 'Selected Chapter';
      setDetectedChapterBn(resolvedChapBn);
      setDetectedChapterEn(resolvedChapEn);
      setAiSummaryNote(data.summaryNote || '');

      const nowTs = Date.now();
      const builtItems: QuestionPaperItem[] = data.items.map((it, idx) => {
        const base: QuestionPaperItem = {
          id: `ai_ch_${nowTs}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          type: it.type || 'short',
          chapterTitleBn: it.chapterTitleBn || resolvedChapBn,
          prompt: it.prompt,
          stimulus: it.stimulus,
          options: it.options,
          correctOptionIndex: it.correctOptionIndex,
          answerText: it.answerText || '',
          marks: Number(it.marks) || 1,
        };
        return base.type === 'mcq' ? shuffleMcqOptions(base) : base;
      });

      setDraftItems(builtItems);
      const builtTotal = builtItems.reduce((s, it) => s + (Number(it.marks) || 0), 0);
      notify(
        'success',
        tr(
          `অধ্যায়ের ছবি/পিডিএফ বিশ্লেষণ করে ${formatNumberByLang(builtItems.length, lang)}টি প্রশ্ন (${formatNumberByLang(builtTotal, lang)} মার্ক) তৈরি হয়েছে!`,
          `Generated ${builtItems.length} questions (${builtTotal} marks) from your chapter materials!`
        )
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : tr('এআই জেনারেশন ব্যর্থ হয়েছে।', 'AI generation failed.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleShuffleDraftMcqs = () => {
    setDraftItems((prev) => prev.map((it) => (it.type === 'mcq' ? shuffleMcqOptions(it) : it)));
    notify('success', tr('সকল MCQ প্রশ্নের অপশন এলোমেলো (ক/খ/গ/ঘ) করা হয়েছে!', 'Shuffled MCQ option positions!'));
  };

  const handleAddManualDraftItem = () => {
    setDraftItems((prev) => [
      ...prev,
      {
        id: `ai_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        type: 'short',
        chapterTitleBn: detectedChapterBn || chapterLabel.trim() || subjectObj?.nameBn || 'অধ্যায়',
        prompt: tr('নতুন প্রশ্ন এখানে লিখুন...', 'Enter question prompt here...'),
        answerText: '',
        marks: Math.max(1, targetMarks - draftTotalMarks > 0 ? Math.min(5, targetMarks - draftTotalMarks) : 2),
      },
    ]);
  };

  const handleSaveAndOpenPreview = async () => {
    if (draftItems.length === 0) {
      notify('error', tr('প্রথমে এআই দিয়ে প্রশ্নপত্র তৈরি করুন।', 'Generate questions first.'));
      return;
    }

    setSavingPaper(true);
    try {
      const now = new Date().toISOString();
      const safeIdPart = (val: string) => (val || 'x').replace(/[^a-zA-Z0-9_-]/g, '_');
      const finalChapterTitleBn = detectedChapterBn || chapterLabel.trim() || subjectObj?.nameBn || 'নির্বাচিত অধ্যায়';
      const finalChapterTitleEn = detectedChapterEn || subjectObj?.nameEn || 'Selected Chapter';
      const chapterId = `ch_ai_${Date.now()}`;

      // Optionally archive questions into Question Bank & Textbook source
      let finalItems = draftItems;
      if (alsoSaveToBank) {
        const existingBook = textbooks.find(
          (b) =>
            (b.boardId || 'noorani_chattogram') === boardId &&
            b.classId === classId &&
            b.subjectId === resolvedSubjectId
        );
        const bookId = existingBook?.id || `book_ai_${safeIdPart(classId)}_${safeIdPart(resolvedSubjectId)}_${Date.now()}`;
        const existingChapters = existingBook?.chapters || [];
        const matchedChapter = existingChapters.find(
          (c) => c.titleBn.trim().toLowerCase() === finalChapterTitleBn.trim().toLowerCase()
        );
        const savedChapterId = matchedChapter?.id || chapterId;

        if (!existingBook || !matchedChapter) {
          const updatedBook: TextbookSource = existingBook
            ? {
                ...existingBook,
                chapters: [
                  ...existingChapters,
                  {
                    id: savedChapterId,
                    chapterNo: existingChapters.length + 1,
                    titleBn: finalChapterTitleBn,
                    titleEn: finalChapterTitleEn,
                  },
                ],
                updatedAt: now,
              }
            : {
                id: bookId,
                boardId,
                classId,
                subjectId: resolvedSubjectId,
                subjectNameBn: subjectObj?.nameBn || '',
                subjectNameEn: subjectObj?.nameEn || '',
                titleBn: subjectObj?.nameBn || 'পাঠ্যবই',
                titleEn: subjectObj?.nameEn || 'Textbook',
                fileName: assets[0]?.name || 'Chapter-Upload',
                session: session.trim() || defaultCurrentYear,
                chapters: [
                  {
                    id: savedChapterId,
                    chapterNo: 1,
                    titleBn: finalChapterTitleBn,
                    titleEn: finalChapterTitleEn,
                  },
                ],
                createdAt: now,
                updatedAt: now,
              };
          await saveTextbook(updatedBook);
        }

        const bankItemsToSave: QuestionBankItem[] = draftItems.map((it, idx) => {
          const qBankId = it.sourceQuestionId || `qb_ai_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
          return {
            id: qBankId,
            boardId,
            bookId,
            classId,
            subjectId: resolvedSubjectId,
            chapterId: it.chapterId || savedChapterId,
            chapterTitleBn: it.chapterTitleBn || finalChapterTitleBn,
            session: session.trim() || defaultCurrentYear,
            type: it.type,
            prompt: it.prompt,
            ...(it.stimulus ? { stimulus: it.stimulus } : {}),
            ...(it.options ? { options: it.options } : {}),
            ...(typeof it.correctOptionIndex === 'number' ? { correctOptionIndex: it.correctOptionIndex } : {}),
            answerText: it.answerText || '',
            defaultMarks: Number(it.marks) || 1,
            difficulty: 'medium',
            usedInPaperIds: [],
            createdAt: now,
            updatedAt: now,
          };
        });

        await saveQuestionBankItems(bankItemsToSave);
        finalItems = draftItems.map((it, idx) => ({
          ...it,
          sourceQuestionId: bankItemsToSave[idx].id,
          chapterId: bankItemsToSave[idx].chapterId,
        }));
      }

      const preset = EXAM_NAME_PRESETS.find((e) => e.id === examPresetId);
      const examNameBn =
        examPresetId === 'custom' ? customExamName.trim() || 'বিশেষ পরীক্ষা' : preset?.bn || 'পরীক্ষা';
      const examNameEn =
        examPresetId === 'custom'
          ? transliterateBnToEn(customExamName.trim() || 'Custom Exam')
          : preset?.en || 'Examination';

      const totalMarks = Number(finalItems.reduce((s, it) => s + (Number(it.marks) || 0), 0).toFixed(2));
      const newPaper: SavedQuestionPaper = {
        id: `paper_${safeIdPart(session)}_${safeIdPart(classId)}_${safeIdPart(resolvedSubjectId)}_${Date.now()}`,
        session: session.trim() || defaultCurrentYear,
        boardId,
        examTypeId: examPresetId,
        examNameBn,
        examNameEn,
        classId,
        classNameBn: classObj?.nameBn || '',
        classNameEn: classObj?.nameEn || '',
        subjectId: resolvedSubjectId,
        subjectNameBn: subjectObj?.nameBn || '',
        subjectNameEn: subjectObj?.nameEn || '',
        chapterIds: Array.from(new Set(finalItems.map((it) => it.chapterId).filter(Boolean) as string[])),
        chapterSummaryText: finalChapterTitleBn,
        durationText,
        totalMarks,
        items: finalItems,
        controlConfig: {
          showWatermark: true,
          watermarkText: institution.nameBn,
          setCode: paperLanguage === 'en' ? 'A' : 'ক',
          numberingStyle: paperLanguage === 'en' ? 'en' : 'bn',
          paperLanguage,
          fontSizePx: 13,
          columns: 1,
          showTeacherAnswers: false,
        },
        publishedOnline: false,
        onlineTimeMinutes: 30,
        createdAt: now,
        updatedAt: now,
      };

      await saveQuestionPaper(newPaper);
      notify(
        'success',
        alsoSaveToBank
          ? tr('প্রশ্নপত্র সংরক্ষিত হয়েছে এবং প্রশ্নগুলো প্রশ্নব্যাংকেও যুক্ত হয়েছে!', 'Paper saved & questions archived to Question Bank!')
          : tr('প্রশ্নপত্র সফলভাবে সংরক্ষিত হয়েছে!', 'Question paper saved successfully!')
      );
      onOpenPreview(newPaper);
    } finally {
      setSavingPaper(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner Intro */}
      <div className="rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-gradient-to-br from-teal-50 via-white to-emerald-50/70 dark:from-teal-950/40 dark:via-slate-900 dark:to-emerald-950/30 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-teal-950 dark:text-teal-100">
                  {tr(
                    'অধ্যায়ের ছবি / পিডিএফ আপলোড করে এআই দিয়ে সরাসরি প্রশ্নপত্র তৈরি',
                    'Upload Chapter Photos or PDF → Instant AI Exam Paper'
                  )}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {tr(
                    'কোনো পুরো বই নয় — শুধু যে অধ্যায় থেকে পরীক্ষা নেবেন তার ছবি তুলে বা পিডিএফ আপলোড করুন, এআই আপনার নির্ধারিত মার্ক (যেমন ১০০/৫০) অনুযায়ী সম্পূর্ণ প্রশ্ন ও উত্তরপত্র বানিয়ে দেবে।',
                    'Upload photos or PDF of only the target textbook chapters. AI builds a complete balanced paper & answer key matching your exact target marks.'
                  )}
                </p>
              </div>
            </div>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200">
            {tr(curriculumBadge.labelBn, curriculumBadge.labelEn)}
          </span>
        </div>
      </div>

      {/* Step 1: Class, Subject, Exam Details & Target Marks */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            {tr('১. বোর্ড ও কারিকুলাম নির্বাচন', '1. Select Curriculum Board')}
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {CURRICULUM_BOARDS.map((b) => {
              const active = boardId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setBoardId(b.id);
                    const nextTypes = getClassSubjectQuestionTypes(classObj?.nameBn || '', subjectObj?.nameBn || '', b.id);
                    setTypeConfig(allocateCurriculumMarks(nextTypes, targetMarks));
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors flex items-start justify-between gap-2 ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{tr(b.labelBn, b.labelEn)}</div>
                    <div className={`text-[11px] mt-0.5 ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {tr(b.descriptionBn, b.descriptionEn)}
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
              list="ai-ch-sessions"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold tabular-nums"
            />
            <datalist id="ai-ch-sessions">
              {lifetimeSessions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('পরীক্ষার নাম', 'Exam Name')}</label>
            <select
              value={examPresetId}
              onChange={(e) => setExamPresetId(e.target.value)}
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
              value={classId}
              onChange={(e) => {
                const nextClassId = e.target.value;
                setClassId(nextClassId);
                const nextCls = settings.classes.find((c) => c.id === nextClassId);
                const nextSubj = nextCls?.subjects[0];
                if (nextSubj) setSubjectId(nextSubj.id);
                const nextTypes = getClassSubjectQuestionTypes(nextCls?.nameBn || '', nextSubj?.nameBn || '', boardId);
                setTypeConfig(allocateCurriculumMarks(nextTypes, targetMarks));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {settings.classes.map((c) => (
                <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('সাবজেক্টের নাম', 'Subject')}</label>
            <select
              value={resolvedSubjectId}
              onChange={(e) => {
                const nextSubjId = e.target.value;
                setSubjectId(nextSubjId);
                const nextSubj = classObj?.subjects.find((s) => s.id === nextSubjId);
                const nextTypes = getClassSubjectQuestionTypes(classObj?.nameBn || '', nextSubj?.nameBn || '', boardId);
                setTypeConfig(allocateCurriculumMarks(nextTypes, targetMarks));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {(classObj?.subjects || []).map((s) => (
                <option key={s.id} value={s.id}>{tr(s.nameBn, s.nameEn)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('পরীক্ষার সময়', 'Duration')}</label>
            <input
              value={durationText}
              onChange={(e) => setDurationText(e.target.value)}
              placeholder="২ ঘণ্টা ৩০ মিনিট"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('প্রশ্নপত্রের ভাষা', 'Language')}</label>
            <select
              value={paperLanguage}
              onChange={(e) => setPaperLanguage(e.target.value === 'en' ? 'en' : 'bn')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
            >
              <option value="bn">{tr('বাংলা মাধ্যম', 'Bengali (বাংলা)')}</option>
              <option value="en">{tr('ইংরেজি মাধ্যম', 'English')}</option>
            </select>
          </div>
        </div>

        {examPresetId === 'custom' && (
          <div>
            <label className="block text-xs font-semibold mb-1">{tr('কাস্টম পরীক্ষার নাম লিখুন', 'Custom Exam Name')}</label>
            <input
              value={customExamName}
              onChange={(e) => setCustomExamName(e.target.value)}
              placeholder={tr('যেমন: অধ্যায়ভিত্তিক সাপ্তাহিক মূল্যায়ন', 'e.g. Chapter Evaluation Test')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
        )}

        {/* Target Marks + Chapter Name + Quick Presets */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-bold text-teal-900 dark:text-teal-200">
              {tr('নির্ধারিত পূর্ণমান (কত মার্কের প্রশ্নপত্র হবে)', 'Target Full Marks (Total Marks)')}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={5}
                max={500}
                value={targetMarks}
                onChange={(e) => {
                  const val = Math.max(5, Math.min(500, Number(e.target.value) || 100));
                  setTargetMarks(val);
                  setTypeConfig(allocateCurriculumMarks(curriculumTypes, val));
                }}
                className="w-28 px-3 py-2 rounded-xl border-2 border-teal-500 bg-white dark:bg-slate-900 text-base font-extrabold tabular-nums text-teal-800 dark:text-teal-200"
              />
              {[25, 30, 50, 80, 100].map((presetVal) => (
                <button
                  key={presetVal}
                  type="button"
                  onClick={() => {
                    setTargetMarks(presetVal);
                    setTypeConfig(allocateCurriculumMarks(curriculumTypes, presetVal));
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border tabular-nums transition-colors ${
                    targetMarks === presetVal
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                  }`}
                >
                  {formatNumberByLang(presetVal, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-7">
            <label className="block text-xs font-semibold mb-1.5">
              {tr('অধ্যায়ের নাম / পাঠ শিরোনাম (ঐচ্ছিক — খালি রাখলে ছবি থেকেই এআই পড়ে নেবে)', 'Chapter Name / Topic (Optional — AI auto-detects from uploads)')}
            </label>
            <input
              value={chapterLabel}
              onChange={(e) => setChapterLabel(e.target.value)}
              placeholder={tr('যেমন: অধ্যায় ৩ - আমাদের পরিবেশ ও সমাজ, অধ্যায় ৪ - প্রাচীন ঐতিহ্য', 'e.g. Chapter 3 & 4')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Step 2: Chapter Photo & PDF Multi-Format Uploader */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {tr('২. কাঙ্ক্ষিত অধ্যায়ের ছবি (Photo) বা পিডিএফ (PDF) আপলোড করুন', '2. Upload Target Chapter Photos and/or PDF Files')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr(
                'বইয়ের কাঙ্ক্ষিত অধ্যায়ের পৃষ্ঠাগুলোর ছবি তুলে কিংবা শুধু সেই অধ্যায়গুলোর পিডিএফ একসাথে আপলোড করতে পারেন।',
                'Upload camera photos/screenshots of chapter pages or chapter PDFs (even both mixed together).'
              )}
            </p>
          </div>
          {assets.length > 0 && (
            <button
              type="button"
              onClick={() => setAssets([])}
              className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {tr('সব ফাইল মুছুন', 'Clear All Files')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Primary Dropzone for Photos + PDF */}
          <label className="md:col-span-2 border-2 border-dashed border-teal-400 dark:border-teal-700 rounded-2xl p-5 bg-teal-50/40 dark:bg-teal-950/20 hover:bg-teal-50/80 dark:hover:bg-teal-950/35 transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-2">
            <input
              type="file"
              accept="image/*,.pdf,application/pdf"
              multiple
              disabled={readingFiles || generating}
              onChange={handleFilesSelected}
              className="hidden"
            />
            {readingFiles ? (
              <Loader2 className="w-7 h-7 animate-spin text-teal-700" />
            ) : (
              <div className="flex items-center gap-2 text-teal-700 dark:text-teal-300">
                <Upload className="w-6 h-6" />
                <FilePlus2 className="w-6 h-6" />
              </div>
            )}
            <p className="font-bold text-sm text-teal-950 dark:text-teal-100">
              {tr(
                'একাধিক অধ্যায়ের ছবি (JPG/PNG) বা পিডিএফ (PDF) নির্বাচন করুন',
                'Select Chapter Photos (JPG/PNG) and/or PDF Files'
              )}
            </p>
            <p className="text-[11px] text-slate-500">
              {tr(
                'সর্বোচ্চ ২৫টি ফাইল একসাথে যোগ করা যাবে • ছবি স্বয়ংক্রিয়ভাবে পরিষ্কার ও কম্প্রেস হবে',
                'Up to 25 photos/PDFs per paper • Images are auto-optimized for sharp AI reading'
              )}
            </p>
          </label>

          {/* Direct Camera Capture Button (Mobile & Tablet Friendly) */}
          <label className="border-2 border-dashed border-sky-400 dark:border-sky-700 rounded-2xl p-5 bg-sky-50/40 dark:bg-sky-950/20 hover:bg-sky-50/80 dark:hover:bg-sky-950/35 transition-colors cursor-pointer flex flex-col items-center justify-center text-center gap-2">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={readingFiles || generating}
              onChange={handleFilesSelected}
              className="hidden"
            />
            <Camera className="w-7 h-7 text-sky-700 dark:text-sky-300" />
            <p className="font-bold text-xs text-sky-950 dark:text-sky-100">
              {tr('ক্যামেরা দিয়ে বইয়ের পৃষ্ঠা তুলুন', 'Capture Book Page with Camera')}
            </p>
            <p className="text-[11px] text-slate-500">
              {tr('সরাসরি মোবাইল/ট্যাব ক্যামেরা থেকে ছবি তুলুন', 'Snap directly from phone or tablet')}
            </p>
          </label>
        </div>

        {/* Uploaded Files Visual Preview Grid */}
        {assets.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pt-2">
            {assets.map((asset, idx) => (
              <div
                key={asset.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between shadow-sm"
              >
                {asset.kind === 'image' ? (
                  <div className="relative h-32 bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                    <img
                      src={asset.base64}
                      alt={asset.name}
                      className="w-full h-full object-contain"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-bold tabular-nums">
                      #{formatNumberByLang(idx + 1, lang)}
                    </span>
                  </div>
                ) : (
                  <div className="relative h-32 bg-rose-50/70 dark:bg-rose-950/30 flex flex-col items-center justify-center p-3 text-center">
                    <FileText className="w-9 h-9 text-rose-600 mb-1" />
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                      PDF
                    </span>
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-bold tabular-nums">
                      #{formatNumberByLang(idx + 1, lang)}
                    </span>
                  </div>
                )}

                <div className="p-2 space-y-1.5 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold truncate" title={asset.name}>
                    {asset.name}
                  </p>
                  <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                    <span className="tabular-nums">
                      {(asset.sizeBytes / 1024).toFixed(0)} KB
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveAsset(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        title={tr('আগে নিন', 'Move Left')}
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveAsset(idx, 1)}
                        disabled={idx === assets.length - 1}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                        title={tr('পরে নিন', 'Move Right')}
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      {asset.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => handleRotateImage(asset.id)}
                          className="p-1 rounded hover:bg-teal-50 text-teal-700 dark:text-teal-300"
                          title={tr('৯০° ঘোরান', 'Rotate 90°')}
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAssets((prev) => prev.filter((a) => a.id !== asset.id))}
                        className="p-1 rounded hover:bg-rose-50 text-rose-600"
                        title={tr('বাদ দিন', 'Remove')}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step 3: AI Question Distribution Mode & Special Prompt */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {tr('৩. প্রশ্নের ধরন ও নম্বর বণ্টন পদ্ধতি', '3. Question Pattern & Marks Distribution')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {tr(
                'এআই-কে স্বয়ংক্রিয়ভাবে সুষম প্রশ্ন বণ্টন করতে দিন অথবা নিজেই কোন ধরনের কয়টি প্রশ্ন থাকবে নির্ধারণ করুন।',
                'Let AI automatically balance sections or customize exact counts & marks per section.'
              )}
            </p>
          </div>
          <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setPatternMode('auto')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                patternMode === 'auto'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('অটো স্মার্ট বণ্টন (AI Auto)', 'AI Auto Balanced')}
            </button>
            <button
              type="button"
              onClick={() => setPatternMode('custom')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                patternMode === 'custom'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('কাস্টম ধরন ও নম্বর', 'Custom Blueprint')}
            </button>
          </div>
        </div>

        {patternMode === 'custom' && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/25 text-xs">
              <span className="font-bold tabular-nums">
                {tr(
                  `কাস্টম বণ্টনের মোট নম্বর: ${formatNumberByLang(customPlannedTotal, lang)} / নির্ধারিত পূর্ণমান: ${formatNumberByLang(targetMarks, lang)}`,
                  `Planned Total: ${customPlannedTotal} / Target Marks: ${targetMarks}`
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAllTypes((v) => !v)}
                  className="px-2.5 py-1 rounded-lg border border-teal-300 bg-white dark:bg-slate-900 font-bold text-teal-800 dark:text-teal-200"
                >
                  {showAllTypes
                    ? tr(`উপযোগী ধরন (${curriculumTypes.length}টি)`, `Recommended (${curriculumTypes.length})`)
                    : tr(`সব ধরন (${QUESTION_TYPE_CATALOG.length}টি)`, `All (${QUESTION_TYPE_CATALOG.length}) Types`)}
                </button>
                <button
                  type="button"
                  onClick={() => handleFitCustomDistribution(targetMarks)}
                  className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold"
                >
                  {tr(`অটো ${formatNumberByLang(targetMarks, lang)} মিলাও`, `Auto Fit ${targetMarks}`)}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {(showAllTypes ? QUESTION_TYPE_CATALOG : curriculumTypes).map((qt) => {
                const cfg = typeConfig[qt.id];
                return (
                  <div
                    key={qt.id}
                    className={`p-3 rounded-xl border transition-colors ${
                      cfg.enabled
                        ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) =>
                          setTypeConfig((prev) => ({
                            ...prev,
                            [qt.id]: { ...prev[qt.id], enabled: e.target.checked },
                          }))
                        }
                        className="accent-teal-700"
                      />
                      <span>{tr(qt.labelBn, qt.labelEn)}</span>
                    </label>
                    {cfg.enabled && (
                      <div className="mt-2 pt-2 border-t border-teal-200/70 dark:border-teal-800/50 grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <label className="block text-slate-500 mb-0.5">{tr('প্রশ্ন সংখ্যা', 'Count')}</label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={cfg.count}
                            onChange={(e) =>
                              setTypeConfig((prev) => ({
                                ...prev,
                                [qt.id]: { ...prev[qt.id], count: Math.max(1, Number(e.target.value) || 1) },
                              }))
                            }
                            className="w-full px-2 py-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-500 mb-0.5">{tr('প্রতিটি নম্বর', 'Marks')}</label>
                          <input
                            type="number"
                            min={0.5}
                            max={50}
                            step={0.5}
                            value={cfg.marksEach}
                            onChange={(e) =>
                              setTypeConfig((prev) => ({
                                ...prev,
                                [qt.id]: { ...prev[qt.id], marksEach: Math.max(0.5, Number(e.target.value) || 1) },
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
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">
            {tr('বিশেষ নির্দেশনা (ঐচ্ছিক)', 'Special Instructions for AI (Optional)')}
          </label>
          <textarea
            rows={2}
            value={extraInstruction}
            onChange={(e) => setExtraInstruction(e.target.value)}
            placeholder={tr(
              'যেমন: ১০টি শব্দার্থ, ৫টি শূন্যস্থান, ৫টি সংক্ষিপ্ত প্রশ্ন ও ২টি সৃজনশীল প্রশ্ন রাখবে অথবা অনুশীলনীর বাইরেও অধ্যায় থেকে অতিরিক্ত MCQ যুক্ত করবে।',
              'e.g. Include 10 MCQs, 5 fill-in-the-blanks, 5 short questions, and 2 creative questions strictly from these pages.'
            )}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-500">
            {assets.length > 0
              ? tr(
                  `মোট ${formatNumberByLang(assets.length, lang)}টি অধ্যায়ের ফাইল প্রস্তুত · পূর্ণমান ${formatNumberByLang(targetMarks, lang)} মার্ক`,
                  `${assets.length} chapter file(s) ready · Target ${targetMarks} marks`
                )
              : tr('অধ্যায়ের ছবি বা পিডিএফ আপলোড করলে বাটন সক্রিয় হবে', 'Upload chapter files above to generate paper')}
          </div>

          <button
            type="button"
            disabled={generating || readingFiles || assets.length === 0}
            onClick={handleGeneratePaper}
            className="erp-hover-btn px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-extrabold flex items-center gap-2 shadow-md"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating
              ? tr('এআই অধ্যায়ের পৃষ্ঠা পড়ে প্রশ্নপত্র তৈরি করছে...', 'AI is generating paper from chapters...')
              : tr(
                  `এআই দিয়ে ${formatNumberByLang(targetMarks, lang)} মার্কের প্রশ্নপত্র তৈরি করুন`,
                  `Generate ${targetMarks}-Mark Paper with AI`
                )}
          </button>
        </div>
      </div>

      {/* Step 4: Generated Question Paper Draft & Answer Key Editor */}
      {draftItems.length > 0 && (
        <div className="glass-surface border-2 border-teal-500/40 dark:border-teal-700 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-base flex items-center gap-2 text-teal-900 dark:text-teal-100">
                  <BookOpen className="w-5 h-5 text-teal-700" />
                  {tr('তৈরিকৃত প্রশ্নপত্র ও উত্তরপত্র প্রিভিউ এডিটর', 'Generated Question Paper & Answer Key Editor')}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 tabular-nums">
                  {formatNumberByLang(draftItems.length, lang)} {tr('টি প্রশ্ন', 'Questions')} ·{' '}
                  {formatNumberByLang(draftTotalMarks, lang)} / {formatNumberByLang(targetMarks, lang)} {tr('মার্ক', 'Marks')}
                </span>
              </div>
              {detectedChapterBn && (
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  {tr('শনাক্তকৃত অধ্যায়:', 'Detected Chapter:')} <strong>{detectedChapterBn}</strong>
                  {aiSummaryNote ? ` — ${aiSummaryNote}` : ''}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShuffleDraftMcqs}
                className="px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5" />
                {tr('MCQ অপশন শাফল', 'Shuffle MCQs')}
              </button>
              <button
                type="button"
                onClick={handleAddManualDraftItem}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr('প্রশ্ন যোগ করুন', 'Add Question')}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {draftItems.map((item, idx) => {
              const typeMeta = QUESTION_TYPE_CATALOG.find((t) => t.id === item.type);
              const optLabels = getOptionLabels(paperLanguage, item.options?.length || 4);
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-teal-700 text-white text-xs font-bold tabular-nums">
                        {tr(`প্রশ্ন ${formatNumberByLang(idx + 1, lang)}`, `Q${idx + 1}`)}
                      </span>
                      <select
                        value={item.type}
                        onChange={(e) => {
                          const nextType = e.target.value as QuestionType;
                          setDraftItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, type: nextType } : x))
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                      >
                        {QUESTION_TYPE_CATALOG.map((qt) => (
                          <option key={qt.id} value={qt.id}>{tr(qt.labelBn, qt.labelEn)}</option>
                        ))}
                      </select>
                      {typeMeta && (
                        <span className="text-[11px] text-slate-400 hidden sm:inline">
                          {item.chapterTitleBn || detectedChapterBn}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        {tr('নম্বর:', 'Marks:')}
                        <input
                          type="number"
                          min={0.5}
                          max={50}
                          step={0.5}
                          value={item.marks}
                          onChange={(e) => {
                            const val = Math.max(0.5, Number(e.target.value) || 1);
                            setDraftItems((prev) =>
                              prev.map((x) => (x.id === item.id ? { ...x, marks: val } : x))
                            );
                          }}
                          className="w-16 px-2 py-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-xs font-extrabold tabular-nums text-center"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setDraftItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        title={tr('প্রশ্ন মুছুন', 'Delete Question')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {item.stimulus !== undefined && item.stimulus !== '' && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        {tr('উদ্দীপক / শব্দ বক্স / অনুচ্ছেদ:', 'Stimulus / Word Box / Passage:')}
                      </label>
                      <textarea
                        rows={2}
                        value={item.stimulus || ''}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, stimulus: e.target.value } : x))
                          )
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                      {tr('প্রশ্ন:', 'Question Prompt:')}
                    </label>
                    <textarea
                      rows={2}
                      value={item.prompt}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, prompt: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                    />
                  </div>

                  {Array.isArray(item.options) && item.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.options.map((opt, optIdx) => {
                        const isCorrect = item.correctOptionIndex === optIdx;
                        return (
                          <div
                            key={optIdx}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                              isCorrect
                                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`ans_${item.id}`}
                              checked={isCorrect}
                              onChange={() =>
                                setDraftItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, correctOptionIndex: optIdx, answerText: opt }
                                      : x
                                  )
                                )
                              }
                              className="accent-emerald-600"
                            />
                            <span className="font-bold text-slate-500">{optLabels[optIdx] || optIdx + 1}.</span>
                            <input
                              value={opt}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                setDraftItems((prev) =>
                                  prev.map((x) => {
                                    if (x.id !== item.id) return x;
                                    const nextOpts = [...(x.options || [])];
                                    nextOpts[optIdx] = nextVal;
                                    return {
                                      ...x,
                                      options: nextOpts,
                                      ...(x.correctOptionIndex === optIdx ? { answerText: nextVal } : {}),
                                    };
                                  })
                                );
                              }}
                              className="flex-1 bg-transparent outline-none text-xs"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-emerald-700 dark:text-emerald-300 mb-0.5">
                      {tr('উত্তরপত্র (সঠিক উত্তর):', 'Teacher Answer Key:')}
                    </label>
                    <input
                      value={item.answerText || ''}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, answerText: e.target.value } : x))
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Save & Preview Bar */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={alsoSaveToBank}
                onChange={(e) => setAlsoSaveToBank(e.target.checked)}
                className="accent-teal-700"
              />
              <Layers className="w-4 h-4 text-teal-700" />
              <span>
                {tr(
                  'তৈরিকৃত প্রশ্নগুলো উত্তরসহ প্রশ্নব্যাংকেও (Question Bank) সংরক্ষণ করুন',
                  'Also archive generated questions & answers into Question Bank'
                )}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {Math.abs(draftTotalMarks - targetMarks) < 0.01 ? (
                <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200 text-xs font-bold flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  {tr(`পূর্ণমান ${formatNumberByLang(targetMarks, lang)} মার্ক সম্পূর্ণ`, `Exact ${targetMarks} Marks Ready`)}
                </span>
              ) : (
                <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200 text-xs font-bold tabular-nums">
                  {tr(
                    `বর্তমান মোট: ${formatNumberByLang(draftTotalMarks, lang)} / লক্ষ্য: ${formatNumberByLang(targetMarks, lang)}`,
                    `Current: ${draftTotalMarks} / Target: ${targetMarks}`
                  )}
                </span>
              )}

              <button
                type="button"
                disabled={savingPaper}
                onClick={handleSaveAndOpenPreview}
                className="erp-hover-btn px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-extrabold flex items-center gap-2 shadow-md"
              >
                {savingPaper ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {tr('সংরক্ষণ ও প্রশ্নপত্র প্রিভিউ / প্রিন্ট করুন', 'Save & Open Paper Preview / Print')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
