import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  MonitorPlay,
  MousePointerClick,
  Palette,
  Play,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Sliders,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  formatQuestionNumber,
  getOptionLabels,
  QUESTION_TYPE_CATALOG,
  shuffleMcqOptions,
} from '../data/questionBankDefaults';
import { useVisualDocStudio } from '../hooks/useVisualDocStudio';
import { QuestionPaperControlConfig, QuestionPaperItem, SavedQuestionPaper } from '../types/erp';
import { exportElementAsPng, exportElementsAsPdf, formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import { applyVisualEditsToContainer, getPagesFromContainer } from '../utils/visualDocEditor';
import { CustomDocBlocksLayer } from './CustomDocBlocksLayer';
import { VisualElementInspector } from './VisualElementInspector';

interface QuestionPaperPreviewModalProps {
  paper: SavedQuestionPaper;
  onClose: () => void;
  onSaveUpdated: (updated: SavedQuestionPaper) => Promise<void>;
  onOpenSmartboard: (paper: SavedQuestionPaper) => void;
  onOpenOnlineExam: (paper: SavedQuestionPaper) => void;
}

export const QuestionPaperPreviewModal: React.FC<QuestionPaperPreviewModalProps> = ({
  paper,
  onClose,
  onSaveUpdated,
  onOpenSmartboard,
  onOpenOnlineExam,
}) => {
  const { institution, tr, notify } = useErp();

  const [draft, setDraft] = useState<SavedQuestionPaper>(paper);
  const [editMode, setEditMode] = useState(false);
  const [showControlPanel, setShowControlPanel] = useState(true);
  const [studioTab, setStudioTab] = useState<'element' | 'controls'>('element');
  const [paperZoom, setPaperZoom] = useState<number>(95);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  const paperRef = useRef<HTMLDivElement>(null);
  const paperStageRef = useRef<HTMLDivElement>(null);
  const printPortalRef = useRef<HTMLDivElement>(null);
  const [printPages, setPrintPages] = useState<HTMLElement[]>([]);

  useEffect(() => {
    setDraft(paper);
  }, [paper]);

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('erp-printing-active');
      setIsPrinting(false);
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      document.body.classList.remove('erp-printing-active');
    };
  }, []);

  const ctrl = draft.controlConfig;
  const setCtrl = (patch: Partial<QuestionPaperControlConfig>) => {
    setDraft((prev) => ({
      ...prev,
      controlConfig: { ...prev.controlConfig, ...patch },
    }));
  };

  const studioEditingActive = showControlPanel && !editMode && !exporting && !isPrinting;

  const studio = useVisualDocStudio({
    containerRef: paperStageRef,
    editingActive: studioEditingActive,
    elementEdits: ctrl.elementEdits,
    customBlocks: ctrl.customBlocks,
    onChange: (patch) => setCtrl(patch),
    tr,
    deps: [
      ctrl.paperLanguage,
      ctrl.numberingStyle,
      ctrl.columns,
      ctrl.showTeacherAnswers,
      ctrl.setCode,
      ctrl.showWatermark,
      draft.items,
      editMode,
    ],
    onElementSelected: () => setStudioTab('element'),
  });

  useLayoutEffect(() => {
    if (!isPrinting || !printPortalRef.current) {
      setPrintPages([]);
      return;
    }
    applyVisualEditsToContainer(printPortalRef.current, ctrl.elementEdits, null, false);
    setPrintPages(getPagesFromContainer(printPortalRef.current));
  }, [isPrinting, ctrl.elementEdits, ctrl.customBlocks]);

  const totalMarksComputed = useMemo(
    () => draft.items.reduce((sum, item) => sum + (Number(item.marks) || 0), 0),
    [draft.items]
  );

  // Group items by type in display order (each section restarts question numbering at 1)
  const groupedSections = useMemo(() => {
    const orderMap = new Map(QUESTION_TYPE_CATALOG.map((q, idx) => [q.id, idx]));
    const map = new Map<
      string,
      { typeId: string; meta: (typeof QUESTION_TYPE_CATALOG)[number]; items: Array<QuestionPaperItem & { sectionIdx: number }> }
    >();

    const sortedItems = [...draft.items].sort(
      (a, b) => (orderMap.get(a.type) ?? 99) - (orderMap.get(b.type) ?? 99)
    );

    sortedItems.forEach((it) => {
      const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === it.type) || QUESTION_TYPE_CATALOG[0];
      if (!map.has(it.type)) {
        map.set(it.type, { typeId: it.type, meta, items: [] });
      }
      const bucket = map.get(it.type)!.items;
      bucket.push({ ...it, sectionIdx: bucket.length + 1 });
    });

    return Array.from(map.values());
  }, [draft.items]);

  const handleShuffleAllMcqs = () => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.type === 'mcq' && Array.isArray(it.options) && it.options.length > 1
          ? shuffleMcqOptions(it)
          : it
      ),
    }));
    notify('success', tr('সকল MCQ প্রশ্নের অপশন এলোমেলো (ক/খ/গ/ঘ) করা হয়েছে!', 'Shuffled all MCQ options randomly!'));
  };

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      const updated: SavedQuestionPaper = {
        ...draft,
        totalMarks: Number(totalMarksComputed.toFixed(2)),
        updatedAt: new Date().toISOString(),
      };
      await onSaveUpdated(updated);
      setDraft(updated);
      setEditMode(false);
      notify('success', tr('প্রশ্নপত্র সংরক্ষিত হয়েছে!', 'Question paper saved!'));
    } finally {
      setSaving(false);
    }
  };

  const waitForCleanExportFrame = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  const handleDownloadPdf = async () => {
    if (!paperRef.current) return;
    setExporting(true);
    try {
      await waitForCleanExportFrame();
      const fileSlug = `${draft.examNameEn || 'Exam'}_${draft.subjectNameEn || 'Subject'}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
      await exportElementsAsPdf([paperRef.current], `${fileSlug}_Question_Paper.pdf`, 'portrait', false);
      notify('success', tr('পিডিএফ ডাউনলোড সম্পন্ন হয়েছে!', 'PDF downloaded!'));
    } catch (err) {
      console.error('Question paper PDF export failed:', err);
      notify('error', tr('পিডিএফ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Failed to export PDF. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!paperRef.current) return;
    setExporting(true);
    try {
      await waitForCleanExportFrame();
      const fileSlug = `${draft.examNameEn || 'Exam'}_${draft.subjectNameEn || 'Subject'}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
      await exportElementAsPng(paperRef.current, `${fileSlug}_Question_Paper.png`, 2.5);
      notify('success', tr('ছবি ডাউনলোড সম্পন্ন হয়েছে!', 'PNG downloaded!'));
    } catch (err) {
      console.error('Question paper PNG export failed:', err);
      notify('error', tr('ছবি তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Failed to export image. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    if (editMode) setEditMode(false);
    document.body.classList.add('erp-printing-active');
    setIsPrinting(true);
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        notify('error', tr('প্রিন্ট ডায়ালগ খোলা যায়নি, অনুগ্রহ করে PDF ডাউনলোড ব্যবহার করুন।', 'Print dialog blocked, please use PDF download.'));
      } finally {
        window.setTimeout(() => {
          document.body.classList.remove('erp-printing-active');
          setIsPrinting(false);
        }, 500);
      }
    }, 180);
  };

  const updateItem = (itemId: string, patch: Partial<QuestionPaperItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    }));
  };

  const moveItem = (itemId: string, dir: -1 | 1) => {
    setDraft((prev) => {
      const idx = prev.items.findIndex((x) => x.id === itemId);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [removed] = copy.splice(idx, 1);
      copy.splice(target, 0, removed);
      return { ...prev, items: copy };
    });
  };

  const removeItem = (itemId: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((x) => x.id !== itemId),
    }));
  };

  const paperIsEn = ctrl.paperLanguage === 'en';
  const instTitle = paperIsEn
    ? institution.nameEn || transliterateBnToEn(institution.nameBn)
    : institution.nameBn;
  const instAddr = paperIsEn
    ? institution.addressEn || transliterateBnToEn(institution.addressBn)
    : institution.addressBn;

  const subjectShown =
    ctrl.subjectDisplayOverride?.trim() ||
    (paperIsEn ? draft.subjectNameEn || transliterateBnToEn(draft.subjectNameBn) : draft.subjectNameBn);
  const classShown = paperIsEn
    ? draft.classNameEn || transliterateBnToEn(draft.classNameBn)
    : draft.classNameBn;
  const examShown =
    ctrl.paperTitle?.trim() ||
    (paperIsEn ? draft.examNameEn || transliterateBnToEn(draft.examNameBn) : draft.examNameBn);

  const pxStyle = (val?: number): React.CSSProperties | undefined =>
    val !== undefined ? { fontSize: `${val}px` } : undefined;

  const baseFontPx = ctrl.fontSizePx || 13;

  const effectiveZoom = exporting || isPrinting ? 1 : paperZoom / 100;

  const renderA4PaperContent = (attachRef: boolean) => (
    <div
      ref={attachRef ? paperRef : undefined}
      className="doc-page relative bg-white text-slate-950 shadow-2xl w-[794px] min-h-[1123px] p-9 print:shadow-none print:p-6 overflow-hidden box-border"
      style={{
        fontSize: `${baseFontPx}px`,
        lineHeight: 1.58,
        fontFamily: 'var(--erp-font-family)',
        margin: 0,
      }}
    >
      {/* Centered Madrasa Logo Watermark behind the questions */}
      {ctrl.showWatermark && (
        <div
          aria-hidden="true"
          data-no-edit="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none z-0"
        >
          {institution.logoDataUrl ? (
            <img
              src={institution.logoDataUrl}
              alt=""
              style={{
                width: `${ctrl.watermarkSizePx ?? 288}px`,
                height: `${ctrl.watermarkSizePx ?? 288}px`,
              }}
              className="object-contain opacity-[0.08]"
            />
          ) : (
            <span
              className="text-3xl font-extrabold text-slate-900/[0.06] tracking-wider text-center px-10"
              style={
                ctrl.watermarkSizePx
                  ? { fontSize: `${Math.max(18, Math.round(ctrl.watermarkSizePx * 0.12))}px` }
                  : undefined
              }
            >
              {ctrl.watermarkText || instTitle}
            </span>
          )}
        </div>
      )}

      {/* Clean A4 Question Paper Header (No Underlines) */}
      <div className="relative z-10 pb-3 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-16 shrink-0 flex justify-start pt-0.5">
            {institution.logoDataUrl && (
              <img
                src={institution.logoDataUrl}
                alt="Logo"
                style={{
                  width: `${ctrl.logoSizePx ?? 56}px`,
                  height: `${ctrl.logoSizePx ?? 56}px`,
                }}
                className="object-contain"
              />
            )}
          </div>
          <div className="flex-1 text-center">
            <h1 className="text-[1.35em] font-extrabold text-slate-950 leading-tight tracking-tight" style={pxStyle(ctrl.instNameFontPx)}>
              {instTitle}
            </h1>
            {instAddr && <p className="text-[0.82em] text-slate-600 mt-0.5" style={pxStyle(ctrl.addressFontPx)}>{instAddr}</p>}
            <div className="mt-1.5 inline-block bg-slate-100 rounded-md px-5 py-0.5">
              <p className="text-[1.06em] font-bold text-slate-900" style={pxStyle(ctrl.examTitleFontPx)}>
                {examShown} — {formatQuestionNumber(Number(draft.session) || 2026, ctrl.numberingStyle)}
              </p>
            </div>
            {ctrl.showTeacherAnswers && (
              <div className="mt-1">
                <span className="inline-block px-2.5 py-0.5 bg-emerald-700 text-white text-[11px] font-bold rounded">
                  {paperIsEn ? 'TEACHER ANSWER KEY COPY' : 'শিক্ষকের উত্তরপত্র কপি'}
                </span>
              </div>
            )}
          </div>
          <div className="min-w-16 shrink-0 flex justify-end pt-0.5">
            {ctrl.setCode && (
              <div className="border border-slate-400 rounded-md px-2.5 py-1 text-center font-bold bg-slate-50">
                <div className="text-[9px] uppercase tracking-wider text-slate-600">
                  {paperIsEn ? 'SET' : 'সেট'}
                </div>
                <div className="text-[1.15em] leading-tight">{ctrl.setCode}</div>
              </div>
            )}
          </div>
        </div>

        {/* Clean Exam Meta Strip (No Borders/Underlines) */}
        <div
          className="mt-3 px-3 py-1.5 rounded-md bg-slate-100/80 grid grid-cols-4 gap-2 text-[0.88em] font-bold text-slate-900"
          style={pxStyle(ctrl.metaFontPx)}
        >
          <div>
            {paperIsEn ? 'Class:' : 'শ্রেণি:'} <span className="font-semibold">{classShown}</span>
          </div>
          <div>
            {paperIsEn ? 'Subject:' : 'বিষয়:'} <span className="font-semibold">{subjectShown}</span>
          </div>
          <div>
            {paperIsEn ? 'Time:' : 'সময়:'} <span className="font-semibold">{draft.durationText}</span>
          </div>
          <div className="text-right tabular-nums">
            {paperIsEn ? 'Full Marks:' : 'পূর্ণমান:'}{' '}
            <span>{formatQuestionNumber(totalMarksComputed, ctrl.numberingStyle)}</span>
          </div>
        </div>

        {/* Instructions Strip */}
        <div
          className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[0.82em] text-slate-700"
          style={pxStyle(ctrl.instructionFontPx)}
        >
          <span>
            {ctrl.examInfoNote?.trim() ||
              (paperIsEn
                ? '[Answer all questions. Figures in the right margin indicate full marks.]'
                : '[সকল প্রশ্নের উত্তর দাও। ডান পাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।]')}
          </span>
          {(ctrl.chapterDisplayOverride || draft.chapterSummaryText) && (
            <span className="text-slate-600">
              <strong>{paperIsEn ? 'Syllabus:' : 'অধ্যায়:'}</strong>{' '}
              {ctrl.chapterDisplayOverride || draft.chapterSummaryText}
            </span>
          )}
        </div>
      </div>

      {/* Question Sections */}
      <div
        className={`relative z-10 ${
          ctrl.columns === 2
            ? 'columns-2 gap-7 [column-rule:1px_solid_#e2e8f0] space-y-4'
            : 'space-y-5'
        }`}
      >
        {groupedSections.map((section, sIdx) => {
          const sectionMarks = section.items.reduce((sum, x) => sum + (Number(x.marks) || 0), 0);
          const optLabels = getOptionLabels(paperIsEn ? 'en' : 'bn', 5);
          const countInSec = section.items.length;
          const uniformMarks =
            countInSec > 0 && section.items.every((x) => x.marks === section.items[0].marks)
              ? section.items[0].marks
              : null;

          return (
            <div key={section.typeId} className="break-inside-avoid-page space-y-2.5">
              {/* Clean Section Header without Underlines */}
              <div className="flex items-center justify-between gap-2 bg-slate-100/90 px-2.5 py-1 rounded">
                <h2 className="font-extrabold text-[1.0em] text-slate-950 leading-snug" style={pxStyle(ctrl.sectionTitleFontPx)}>
                  {formatQuestionNumber(sIdx + 1, ctrl.numberingStyle)}।{' '}
                  {paperIsEn ? section.meta.sectionTitleEn : section.meta.sectionTitleBn}
                </h2>
                <span
                  className="font-bold text-[0.86em] shrink-0 whitespace-nowrap tabular-nums text-slate-800"
                  style={
                    ctrl.sectionTitleFontPx
                      ? { fontSize: `${Math.max(9, ctrl.sectionTitleFontPx - 2)}px` }
                      : undefined
                  }
                >
                  {uniformMarks !== null
                    ? `${formatQuestionNumber(countInSec, ctrl.numberingStyle)} × ${formatQuestionNumber(uniformMarks, ctrl.numberingStyle)} = ${formatQuestionNumber(sectionMarks, ctrl.numberingStyle)}`
                    : formatQuestionNumber(sectionMarks, ctrl.numberingStyle)}
                </span>
              </div>

              <div className="space-y-2.5">
                {section.typeId === 'word_meaning' ? (
                  <div className="flex items-start justify-between gap-2 text-slate-950 leading-relaxed">
                    <div className="flex-1">
                      <span className="font-bold mr-1.5 tabular-nums">
                        {formatNumberByLang(1, ctrl.numberingStyle)}।
                      </span>
                      {section.items
                        .map((it) => {
                          const cleanWord = it.prompt
                            .replace(/^(?:শব্দার্থ[:ঃ]?|অর্থ[:ঃ]?|শব্দ[:ঃ]?)\s*/i, '')
                            .replace(/[:\-—=].*$/, '')
                            .trim();
                          return cleanWord;
                        })
                        .filter(Boolean)
                        .join(', ')}
                      {'.'}
                    </div>
                    <span className="text-[0.84em] font-bold text-slate-700 shrink-0 tabular-nums">
                      {formatNumberByLang(sectionMarks, ctrl.numberingStyle)}
                    </span>
                  </div>
                ) : (
                  section.items.map((item) => (
                    <div key={item.id} className="break-inside-avoid space-y-1">
                      {item.stimulus && (
                        <div className="p-2.5 bg-slate-50/90 border border-slate-200 rounded text-[0.92em] leading-relaxed text-slate-800">
                          {item.stimulus}
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 whitespace-pre-wrap text-slate-950">
                          <span className="font-bold mr-1.5 tabular-nums">
                            {formatQuestionNumber(item.sectionIdx, ctrl.numberingStyle)}।
                          </span>
                          {item.prompt}
                        </div>
                        <span className="text-[0.84em] font-bold text-slate-700 shrink-0 tabular-nums">
                          {formatQuestionNumber(item.marks, ctrl.numberingStyle)}
                        </span>
                      </div>

                      {Array.isArray(item.options) && item.options.length > 0 && (
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 pl-5 text-[0.93em]" style={pxStyle(ctrl.optionFontPx)}>
                          {item.options.map((opt, oIdx) => {
                            const isRight = ctrl.showTeacherAnswers && item.correctOptionIndex === oIdx;
                            return (
                              <div
                                key={oIdx}
                                className={
                                  isRight
                                    ? 'font-bold text-emerald-900 bg-emerald-50 px-1.5 rounded border border-emerald-200'
                                    : 'text-slate-800'
                                }
                              >
                                ({optLabels[oIdx] || oIdx + 1}) {opt} {isRight ? '✓' : ''}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {ctrl.showTeacherAnswers && item.answerText && (
                        <div
                          className="ml-5 mt-1 p-1.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[0.88em]"
                          style={pxStyle(ctrl.optionFontPx)}
                        >
                          <strong>{paperIsEn ? 'Ans:' : 'উত্তর:'}</strong> {item.answerText}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex flex-col overflow-hidden">
        {/* Top Action Bar */}
        <div className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-sm truncate">
                {draft.examNameBn} — {draft.subjectNameBn}
              </h3>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {tr('শিক্ষাবর্ষ:', 'Session:')} {formatQuestionNumber(Number(draft.session) || 2026, ctrl.numberingStyle)} ·{' '}
                {tr('মোট প্রশ্ন:', 'Questions:')} {draft.items.length} · {tr('পূর্ণমান:', 'Full Marks:')} {totalMarksComputed}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!editMode && (
              <>
                <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 px-1 py-0.5 gap-0.5">
                  <button
                    type="button"
                    disabled={!studio.canUndo}
                    onClick={studio.undo}
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
                    title={tr('আগের অবস্থায় ফিরুন (Undo)', 'Undo')}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!studio.canRedo}
                    onClick={studio.redo}
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
                    title={tr('পুনরায় করুন (Redo)', 'Redo')}
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 px-1 py-0.5 gap-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPaperZoom((z) => Math.max(50, z - 10))}
                    className="p-1 rounded hover:bg-white dark:hover:bg-slate-700"
                    title={tr('ছোট করুন', 'Zoom Out')}
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1 tabular-nums min-w-[38px] text-center">{paperZoom}%</span>
                  <button
                    type="button"
                    onClick={() => setPaperZoom((z) => Math.min(130, z + 10))}
                    className="p-1 rounded hover:bg-white dark:hover:bg-slate-700"
                    title={tr('বড় করুন', 'Zoom In')}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={handleShuffleAllMcqs}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              {tr('MCQ অপশন এলোমেলো', 'Shuffle MCQs')}
            </button>

            <button
              type="button"
              onClick={() => setCtrl({ showTeacherAnswers: !ctrl.showTeacherAnswers })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                ctrl.showTeacherAnswers
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {ctrl.showTeacherAnswers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {tr('শিক্ষকের উত্তরপত্র কপি', 'Teacher Answer Copy')}
            </button>

            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                editMode
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editMode ? tr('প্রিভিউ দেখুন', 'Exit Edit') : tr('প্রশ্ন এডিট করুন', 'Edit Questions')}
            </button>

            <button
              type="button"
              onClick={() => setShowControlPanel((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                showControlPanel
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              {tr('ডিজাইন ও এডিট', 'Design & Edit')}
            </button>

            <button
              type="button"
              onClick={() => onOpenSmartboard(draft)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-700 hover:bg-indigo-800 text-white flex items-center gap-1.5"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              {tr('স্মার্টবোর্ড', 'Smartboard')}
            </button>

            <button
              type="button"
              onClick={() => onOpenOnlineExam(draft)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              {tr('অনলাইনে পরীক্ষা নিন', 'Take Online Exam')}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveChanges}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? tr('সেভ হচ্ছে...', 'Saving...') : tr('সেভ করুন', 'Save')}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPdf}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {tr('পিডিএফ', 'PDF')}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              PNG
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('প্রিন্ট', 'Print')}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Split Workspace: Left/Center Live A4 Stage + Right-Hand Design & Edit Inspector */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          {/* Left / Center Scrollable Stage */}
          <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-200/80 dark:bg-slate-950 flex items-start">
            {editMode ? (
              <div className="w-full max-w-4xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <h4 className="font-bold text-base">
                    {tr('প্রশ্নপত্র সম্পাদনা মোড', 'Edit Question Paper Items')} ({draft.items.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {tr('পরিবর্তন সেভ করুন', 'Save Updates')}
                  </button>
                </div>
                {draft.items.map((it, idx) => (
                  <div
                    key={it.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-xs px-2 py-0.5 rounded bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200">
                        #{idx + 1} · {QUESTION_TYPE_CATALOG.find((m) => m.id === it.type)?.labelBn}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="text-xs font-semibold flex items-center gap-1">
                          {tr('নম্বর:', 'Marks:')}
                          <input
                            type="number"
                            min={0.5}
                            step={0.5}
                            value={it.marks}
                            onChange={(e) => updateItem(it.id, { marks: Math.max(0.5, Number(e.target.value)) })}
                            className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs tabular-nums"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => moveItem(it.id, -1)}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(it.id, 1)}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(it.id)}
                          className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {it.stimulus !== undefined && (
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">{tr('উদ্দীপক / অনুচ্ছেদ', 'Stimulus / Passage')}</label>
                        <textarea
                          rows={2}
                          value={it.stimulus}
                          onChange={(e) => updateItem(it.id, { stimulus: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">{tr('প্রশ্ন', 'Question Prompt')}</label>
                      <textarea
                        rows={2}
                        value={it.prompt}
                        onChange={(e) => updateItem(it.id, { prompt: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    {Array.isArray(it.options) && it.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {it.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`corr_${it.id}`}
                              checked={it.correctOptionIndex === oIdx}
                              onChange={() => updateItem(it.id, { correctOptionIndex: oIdx, answerText: opt })}
                            />
                            <input
                              value={opt}
                              onChange={(e) => {
                                const nextOpts = [...(it.options || [])];
                                nextOpts[oIdx] = e.target.value;
                                updateItem(it.id, { options: nextOpts });
                              }}
                              className="flex-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">{tr('সঠিক উত্তর (শিক্ষকের কপির জন্য)', 'Answer / Solution')}</label>
                      <textarea
                        rows={2}
                        value={it.answerText || ''}
                        onChange={(e) => updateItem(it.id, { answerText: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                className={`mx-auto shrink-0 ${studioEditingActive ? 'erp-ve-editing' : ''}`}
                style={
                  effectiveZoom !== 1
                    ? {
                        transform: `scale(${effectiveZoom})`,
                        transformOrigin: 'top center',
                      }
                    : undefined
                }
              >
                <div
                  ref={paperStageRef}
                  onClick={studio.handlePreviewClick}
                  onInput={studio.handlePreviewInput}
                  onPaste={studio.handlePreviewPaste}
                >
                  {renderA4PaperContent(true)}
                </div>
                <CustomDocBlocksLayer
                  pages={studio.pages}
                  blocks={ctrl.customBlocks || []}
                  editingActive={studioEditingActive}
                  selectedBlockId={studio.selectedBlockId}
                  zoomFactor={effectiveZoom}
                  onSelectBlock={(id) => studio.setSelectedBlockId(id)}
                  onUpdateBlock={studio.updateCustomBlock}
                  onDeleteBlock={studio.deleteCustomBlock}
                />
              </div>
            )}
          </div>

          {/* Right-Hand Design & Edit Inspector */}
          {showControlPanel && (
            <aside className="no-print w-full lg:w-[370px] max-h-[46vh] lg:max-h-none shrink-0 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col text-xs">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-teal-600" />
                  {tr('প্রশ্নপত্র ডিজাইন ও এডিট', 'Question Paper Studio')}
                </h4>
                {(Object.keys(ctrl.elementEdits || {}).length > 0 || (ctrl.customBlocks || []).length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCtrl({ elementEdits: undefined, customBlocks: undefined });
                      studio.clearSelection();
                      notify('info', tr('ভিজ্যুয়াল এডিট রিসেট করা হয়েছে।', 'Visual edits reset.'));
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {tr('রিসেট', 'Reset')}
                  </button>
                )}
              </div>

              {/* Studio Mode Tabs */}
              <div className="p-2 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-1.5 bg-slate-50 dark:bg-slate-950/50 shrink-0">
                <button
                  type="button"
                  onClick={() => setStudioTab('element')}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    studioTab === 'element'
                      ? 'bg-teal-700 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>{tr('নির্বাচিত অংশ', 'Selected Element')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudioTab('controls')}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    studioTab === 'controls'
                      ? 'bg-teal-700 text-white shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>{tr('মূল কন্ট্রোল ও ফন্ট', 'Paper Controls')}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {studioTab === 'element' ? (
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
                  <div className="space-y-4">

              <div>
                <label className="block font-semibold mb-1">{tr('বিষয়ের নাম (কাস্টম)', 'Subject Name')}</label>
                <input
                  value={ctrl.subjectDisplayOverride ?? ''}
                  onChange={(e) => setCtrl({ subjectDisplayOverride: e.target.value })}
                  placeholder={draft.subjectNameBn}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{tr('অধ্যায়ের নাম / সিলেবাস', 'Chapter Name / Syllabus')}</label>
                <input
                  value={ctrl.chapterDisplayOverride ?? ''}
                  onChange={(e) => setCtrl({ chapterDisplayOverride: e.target.value })}
                  placeholder={draft.chapterSummaryText}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{tr('প্রশ্নপত্রের শিরোনাম', 'Paper Title')}</label>
                <input
                  value={ctrl.paperTitle ?? ''}
                  onChange={(e) => setCtrl({ paperTitle: e.target.value })}
                  placeholder={draft.examNameBn}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{tr('পরীক্ষার নির্দেশনা / তথ্য', 'Exam Info & Instructions')}</label>
                <textarea
                  rows={2}
                  value={ctrl.examInfoNote ?? ''}
                  onChange={(e) => setCtrl({ examInfoNote: e.target.value })}
                  placeholder={tr('সকল প্রশ্নের উত্তর দাও। ডান পাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।', 'Answer all questions. Figures in right margin indicate marks.')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">{tr('সেট কোড', 'Set Code')}</label>
                  <select
                    value={ctrl.setCode}
                    onChange={(e) => setCtrl({ setCode: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">{tr('সেট ছাড়া', 'None')}</option>
                    {['ক', 'খ', 'গ', 'ঘ', 'A', 'B', 'C', 'D'].map((sc) => (
                      <option key={sc} value={sc}>{sc}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{tr('নম্বর ধরন', 'Numbering')}</label>
                  <select
                    value={ctrl.numberingStyle}
                    onChange={(e) => setCtrl({ numberingStyle: e.target.value as 'bn' | 'en' | 'ar' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="bn">বাংলা (১, ২, ৩)</option>
                    <option value="en">English (1, 2, 3)</option>
                    <option value="ar">العربية (١, ٢, ٣)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">{tr('প্রশ্নপত্রের ভাষা', 'Language')}</label>
                  <select
                    value={ctrl.paperLanguage}
                    onChange={(e) => setCtrl({ paperLanguage: e.target.value as 'bn' | 'en' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="bn">বাংলা</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{tr('কলাম লেআউট', 'Columns')}</label>
                  <select
                    value={ctrl.columns}
                    onChange={(e) => setCtrl({ columns: Number(e.target.value) as 1 | 2 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value={1}>{tr('১ কলাম (স্ট্যান্ডার্ড)', '1 Column')}</option>
                    <option value={2}>{tr('২ কলাম (বোর্ড স্টাইল)', '2 Columns')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between font-semibold mb-1">
                  <span>{tr('মূল ফন্ট সাইজ (প্রশ্নসমূহ)', 'Base Font Size (Questions)')}</span>
                  <span className="tabular-nums">{baseFontPx}px</span>
                </label>
                <input
                  type="range"
                  min={10}
                  max={20}
                  value={baseFontPx}
                  onChange={(e) => setCtrl({ fontSizePx: Number(e.target.value) })}
                  className="w-full accent-teal-700"
                />
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {tr('লোগো ও লাইন-ভিত্তিক ফন্ট সাইজ', 'Logo & Line Font Sizes')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCtrl({
                        logoSizePx: undefined,
                        watermarkSizePx: undefined,
                        instNameFontPx: undefined,
                        addressFontPx: undefined,
                        examTitleFontPx: undefined,
                        metaFontPx: undefined,
                        instructionFontPx: undefined,
                        sectionTitleFontPx: undefined,
                        optionFontPx: undefined,
                      })
                    }
                    className="text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
                  >
                    {tr('অটো রিসেট', 'Reset Auto')}
                  </button>
                </div>

                {[
                  { key: 'logoSizePx', label: tr('মাদরাসা লোগো সাইজ', 'Madrasa Logo Size'), min: 28, max: 110, def: 56 },
                  { key: 'watermarkSizePx', label: tr('জলছাপ লোগো সাইজ', 'Watermark Size'), min: 120, max: 480, def: 288 },
                  { key: 'instNameFontPx', label: tr('মাদরাসার নাম (লাইন)', 'Institution Name'), min: 12, max: 32, def: 18 },
                  { key: 'addressFontPx', label: tr('মাদরাসার ঠিকানা (লাইন)', 'Institution Address'), min: 8, max: 18, def: 11 },
                  { key: 'examTitleFontPx', label: tr('পরীক্ষার শিরোনাম (লাইন)', 'Exam Title'), min: 10, max: 24, def: 14 },
                  { key: 'metaFontPx', label: tr('শ্রেণি/বিষয়/সময়/পূর্ণমান', 'Meta Info Strip'), min: 9, max: 18, def: 11 },
                  { key: 'instructionFontPx', label: tr('নির্দেশনা ও অধ্যায়', 'Instructions & Syllabus'), min: 8, max: 16, def: 11 },
                  { key: 'sectionTitleFontPx', label: tr('বিভাগ / অংশ শিরোনাম', 'Section Titles'), min: 10, max: 22, def: 13 },
                  { key: 'optionFontPx', label: tr('MCQ অপশন ও উত্তর', 'Options & Answer Key'), min: 9, max: 18, def: 12 },
                ].map((s) => {
                  const val = (ctrl[s.key as keyof QuestionPaperControlConfig] as number | undefined) ?? s.def;
                  return (
                    <div key={s.key} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-700 dark:text-slate-300">{s.label}</span>
                        <span className="tabular-nums font-bold text-teal-700 dark:text-teal-400">
                          {val}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        value={val}
                        onChange={(e) => setCtrl({ [s.key]: Number(e.target.value) } as Partial<QuestionPaperControlConfig>)}
                        className="w-full h-1.5 accent-teal-700"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <label className="flex items-center justify-between cursor-pointer font-semibold">
                  <span>{tr('মাদরাসা লোগো জলছাপ (Watermark)', 'Center Logo Watermark')}</span>
                  <input
                    type="checkbox"
                    checked={ctrl.showWatermark}
                    onChange={(e) => setCtrl({ showWatermark: e.target.checked })}
                    className="rounded accent-teal-700"
                  />
                </label>
                {ctrl.showWatermark && !institution.logoDataUrl && (
                  <input
                    value={ctrl.watermarkText}
                    onChange={(e) => setCtrl({ watermarkText: e.target.value })}
                    placeholder={institution.nameBn}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                )}
              </div>

              <div className="p-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 space-y-2">
                <label className="flex items-center justify-between cursor-pointer font-semibold text-teal-900 dark:text-teal-200">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    {tr('অভিভাবক/শিক্ষার্থী অনলাইন পরীক্ষায় প্রকাশ করুন', 'Publish for Student Online Exam')}
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.publishedOnline}
                    onChange={(e) => setDraft((prev) => ({ ...prev, publishedOnline: e.target.checked }))}
                    className="rounded accent-teal-700"
                  />
                </label>
                {draft.publishedOnline && (
                  <div>
                    <label className="block text-[11px] font-medium mb-1">
                      {tr('অনলাইন পরীক্ষার সময় (মিনিট)', 'Online Exam Duration (Minutes)')}
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={240}
                      value={draft.onlineTimeMinutes ?? 30}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, onlineTimeMinutes: Math.max(5, Number(e.target.value)) }))
                      }
                      className="w-full px-2.5 py-1 rounded-lg border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                  </div>
                )}
              </div>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Dedicated Unclipped Body-Level Print Portal */}
      {isPrinting &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="erp-print-portal" ref={printPortalRef} className="hidden print:block bg-white">
            {renderA4PaperContent(false)}
            <CustomDocBlocksLayer
              pages={printPages}
              blocks={ctrl.customBlocks || []}
              editingActive={false}
              selectedBlockId={null}
              zoomFactor={1}
              onSelectBlock={() => {}}
              onUpdateBlock={() => {}}
              onDeleteBlock={() => {}}
            />
          </div>,
          document.body
        )}
    </>
  );
};
