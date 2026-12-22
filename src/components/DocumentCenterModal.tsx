import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileCheck,
  MousePointerClick,
  Palette,
  Printer,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DocPreviewType, DocumentCustomConfig, ExamResult, FeeTransaction, StudentRecord } from '../types/erp';
import { exportElementAsPng, exportElementsAsPdf } from '../utils/imageAndExport';
import {
  AdmissionFormTemplate,
  AdmitCardTemplate,
  CertificateTemplate,
  IdCardTemplate,
  MarksheetTemplate,
  ReceiptTemplate,
} from './DocumentTemplates';
import {
  AdmissionBrochureTemplate,
  StudyCertificateTemplate,
  TestimonialTemplate,
  TransferCertificateTemplate,
} from './InstitutionalDocTemplates';
import { useVisualDocStudio } from '../hooks/useVisualDocStudio';
import { CustomDocBlocksLayer } from './CustomDocBlocksLayer';
import { VisualElementInspector } from './VisualElementInspector';

export type { DocPreviewType } from '../types/erp';

interface DocumentCenterModalProps {
  docType: DocPreviewType;
  payload: Record<string, unknown>;
  onClose: () => void;
}

const COLOR_PRESETS: Array<{ labelBn: string; labelEn: string; primary: string; accent: string; headerBg: string }> = [
  { labelBn: 'এমেরাল্ড টিল', labelEn: 'Emerald Teal', primary: '#0F4C5C', accent: '#0B6B53', headerBg: '#B91C1C' },
  { labelBn: 'রয়্যাল নেভি', labelEn: 'Royal Navy', primary: '#0D3B8E', accent: '#D97706', headerBg: '#B91C1C' },
  { labelBn: 'মেরুন গোল্ড', labelEn: 'Maroon Gold', primary: '#580830', accent: '#B45309', headerBg: '#7F1D1D' },
  { labelBn: 'গাঢ় সবুজ', labelEn: 'Deep Green', primary: '#065F46', accent: '#CA8A04', headerBg: '#0F766E' },
  { labelBn: 'ক্লাসিক চারকোল', labelEn: 'Classic Charcoal', primary: '#1E293B', accent: '#0F766E', headerBg: '#334155' },
];

const DEFAULT_DESIGN: DocumentCustomConfig = {
  showWatermark: true,
  showBorder: true,
  showBleedGuides: true,
  showStudentQr: true,
  fontScale: 1,
};

function loadSavedDocDesign(docType: DocPreviewType): DocumentCustomConfig {
  try {
    const raw = localStorage.getItem(`madrasa_doc_studio_v1_${docType}`);
    if (raw) {
      return { ...DEFAULT_DESIGN, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_DESIGN };
}

export const DocumentCenterModal: React.FC<DocumentCenterModalProps> = ({
  docType,
  payload,
  onClose,
}) => {
  const { institution, settings, t, tr, lang, notify } = useErp();
  const [compactThermal, setCompactThermal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'element' | 'theme'>('element');
  const [previewZoom, setPreviewZoom] = useState<number>(
    docType === 'admission_brochure' || docType === 'certificate' || docType === 'testimonial' ? 75 : 100
  );
  const [design, setDesign] = useState<DocumentCustomConfig>(() => loadSavedDocDesign(docType));

  const containerRef = useRef<HTMLDivElement | null>(null);

  const student = payload.student as StudentRecord | undefined;
  const tx = payload.tx as FeeTransaction | undefined;
  const result = payload.result as ExamResult | undefined;

  useEffect(() => {
    setDesign(loadSavedDocDesign(docType));
    setPreviewZoom(
      docType === 'admission_brochure' || docType === 'certificate' || docType === 'testimonial' ? 75 : 100
    );
  }, [docType]);

  useEffect(() => {
    try {
      localStorage.setItem(`madrasa_doc_studio_v1_${docType}`, JSON.stringify(design));
    } catch {
      // ignore quota errors
    }
  }, [docType, design]);

  const updateDesign = (patch: Partial<DocumentCustomConfig>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const editingActive = editorOpen && !exporting;

  const studio = useVisualDocStudio({
    containerRef,
    editingActive,
    elementEdits: design.elementEdits,
    customBlocks: design.customBlocks,
    onChange: (patch) => updateDesign(patch),
    tr,
    deps: [docType, design.templateVariant, compactThermal, lang],
    onElementSelected: () => setInspectorTab('element'),
  });

  const resetDesign = () => {
    setDesign({ ...DEFAULT_DESIGN });
    studio.clearSelection();
    try {
      localStorage.removeItem(`madrasa_doc_studio_v1_${docType}`);
    } catch {
      // ignore
    }
    notify('info', tr('মূল ডিজাইন ও লেখা ফিরিয়ে আনা হয়েছে।', 'Restored default template design.'));
  };

  const isFormalMode = design.templateVariant === 'formal_classic' || design.templateVariant === 'formal';

  const getDefaultColorVariant = (): string => {
    if (docType === 'admission_form') return 'premium_arch';
    if (docType === 'id_card') return 'classic_maroon';
    if (docType === 'certificate' || docType === 'testimonial') return 'ornate';
    return 'modern_color';
  };

  const toggleMode = (mode: 'color' | 'formal') => {
    if (mode === 'formal') {
      setDesign((prev) => ({
        ...prev,
        templateVariant: 'formal_classic',
        primaryColor: undefined,
        accentColor: undefined,
        headerBg: undefined,
        paperBg: '#FFFFFF',
      }));
    } else {
      setDesign((prev) => ({
        ...prev,
        templateVariant: getDefaultColorVariant(),
        primaryColor: undefined,
        accentColor: undefined,
        headerBg: undefined,
        paperBg: undefined,
      }));
    }
  };

  const getTitleKey = (): string => {
    switch (docType) {
      case 'admission_form':
        return 'admissionForm';
      case 'id_card':
        return 'idCard';
      case 'admit_card':
        return 'admitCard';
      case 'receipt':
        return 'feeReceipt';
      case 'transfer_certificate':
        return 'transferCertificate';
      case 'study_certificate':
        return 'studyCertificate';
      case 'testimonial':
        return 'testimonialCert';
      case 'admission_brochure':
        return 'admissionBrochure';
      default:
        return docType;
    }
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
      const orientation =
        docType === 'certificate' ||
        docType === 'testimonial' ||
        docType === 'id_card' ||
        docType === 'admit_card' ||
        docType === 'admission_brochure' ||
        (docType === 'receipt' && !compactThermal)
          ? 'landscape'
          : 'portrait';
      const fullBleed = docType === 'admission_brochure';
      const modeSuffix = isFormalMode ? '_formal' : '';
      await exportElementsAsPdf(
        targetEls,
        `${docType}${modeSuffix}_${student?.studentId || 'institution'}.pdf`,
        orientation,
        fullBleed
      );
      notify('success', tr('পিডিএফ ডাউনলোড সম্পন্ন হয়েছে।', 'PDF downloaded successfully.'));
    } catch {
      notify('error', tr('পিডিএফ ডাউনলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 'Failed to download PDF. Please try again.'));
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
      const targetEls = pages.length > 0 ? pages : [containerRef.current.firstElementChild as HTMLElement];
      const modeSuffix = isFormalMode ? '_formal' : '';
      for (let i = 0; i < targetEls.length; i++) {
        const suffix = targetEls.length > 1 ? `_page${i + 1}` : '';
        await exportElementAsPng(
          targetEls[i],
          `${docType}${modeSuffix}_${student?.studentId || 'institution'}${suffix}.png`,
          3
        );
      }
      notify(
        'success',
        targetEls.length > 1
          ? `${tr('মোট', 'Total')} ${targetEls.length} ${tr('টি উচ্চ-রেজোলিউশন পিএনজি ডাউনলোড হয়েছে।', 'high-resolution PNG pages exported.')}`
          : tr('পিএনজি ডাউনলোড সম্পন্ন হয়েছে।', 'PNG downloaded successfully.')
      );
    } catch {
      notify('error', tr('পিএনজি ডাউনলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 'Failed to download PNG. Please try again.'));
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = async () => {
    setExporting(true);
    await waitForCleanExportFrame();
    try {
      window.print();
    } finally {
      setTimeout(() => setExporting(false), 300);
    }
  };

  const classItem = student ? settings.classes.find((c) => c.id === student.classId) : undefined;

  const getVariantOptions = (): Array<{ id: string; labelBn: string; labelEn: string }> => {
    if (docType === 'admission_form') {
      return [
        { id: 'premium_arch', labelBn: 'রঙিন প্রিমিয়াম আর্চ', labelEn: 'Color Premium Arch' },
        { id: 'formal_classic', labelBn: 'ফরমাল অফিশিয়াল (সাদা)', labelEn: 'Formal Official (White)' },
      ];
    }
    if (docType === 'id_card') {
      return [
        { id: 'classic_maroon', labelBn: '১. ক্লাসিক মেরুন ও গোল্ড', labelEn: '1. Classic Maroon & Gold' },
        { id: 'royal_navy', labelBn: '২. রয়্যাল নেভি ব্লু', labelEn: '2. Royal Navy Blue' },
        { id: 'sunburst_gold', labelBn: '৩. সানবার্স্ট গোল্ড ও ব্লু', labelEn: '3. Sunburst Gold & Blue' },
        { id: 'modern_exec', labelBn: '৪. মডার্ন এক্সিকিউটিভ', labelEn: '4. Modern Executive' },
        { id: 'emerald_crest', labelBn: '৫. এমেরাল্ড ক্রেস্ট', labelEn: '5. Emerald Crest' },
        { id: 'formal_classic', labelBn: '৬. ফরমাল অফিশিয়াল (সাদা)', labelEn: '6. Formal Official (White)' },
      ];
    }
    if (docType === 'certificate' || docType === 'testimonial') {
      return [
        { id: 'ornate', labelBn: 'অলংকৃত ইসলামী বর্ডার', labelEn: 'Ornate Islamic Border' },
        { id: 'royal', labelBn: 'রয়্যাল ক্রিমসন থিম', labelEn: 'Royal Crimson Theme' },
        { id: 'formal_classic', labelBn: 'ফরমাল অফিশিয়াল (সাদা)', labelEn: 'Formal Official (White)' },
      ];
    }
    if (docType === 'transfer_certificate' || docType === 'study_certificate') {
      return [
        { id: 'modern_color', labelBn: 'রঙিন আধুনিক ডিজাইন', labelEn: 'Modern Color Design' },
        { id: 'ornate', labelBn: 'অলংকৃত বর্ডার', labelEn: 'Ornate Border' },
        { id: 'formal_classic', labelBn: 'ফরমাল অফিশিয়াল (সাদা)', labelEn: 'Formal Official (White)' },
      ];
    }
    return [
      { id: 'modern_color', labelBn: 'রঙিন আধুনিক ডিজাইন', labelEn: 'Modern Color Design' },
      { id: 'formal_classic', labelBn: 'ফরমাল অফিশিয়াল (সাদা)', labelEn: 'Formal Official (White)' },
    ];
  };

  const variantOptions = getVariantOptions();
  const effectiveZoom = exporting ? 1 : previewZoom / 100;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col">
      {/* Top Toolbar */}
      <div className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 h-16 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <h2 className="font-bold text-xs sm:text-base truncate">{t(getTitleKey())}</h2>

          {/* Instant Global Switcher: Color Modern vs Formal Official */}
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => toggleMode('color')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors ${
                !isFormalMode
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{tr('রঙিন', 'Color')}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleMode('formal')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 transition-colors ${
                isFormalMode
                  ? 'bg-slate-900 text-white shadow-2xs dark:bg-slate-200 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <FileCheck className="w-3 h-3" />
              <span>{tr('ফরমাল', 'Formal')}</span>
            </button>
          </div>

          {docType === 'receipt' && (
            <button
              onClick={() => setCompactThermal((v) => !v)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold shrink-0"
            >
              {compactThermal
                ? tr('সাধারণ রশিদ', 'Standard')
                : tr('থার্মাল ৮০মিমি', 'Thermal 80mm')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Preview Zoom Controls */}
          <div className="hidden xl:flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-1 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.max(45, z - 10))}
              className="p-0.5 hover:text-teal-700"
              title={tr('ছোট দেখুন', 'Zoom Out')}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-9 text-center tabular-nums">{previewZoom}%</span>
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.min(130, z + 10))}
              className="p-0.5 hover:text-teal-700"
              title={tr('বড় দেখুন', 'Zoom In')}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {editorOpen && (
            <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                disabled={!studio.canUndo}
                onClick={studio.undo}
                className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
                title={tr('পূর্বাবস্থায় ফিরুন', 'Undo')}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!studio.canRedo}
                onClick={studio.redo}
                className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35"
                title={tr('পুনরায় করুন', 'Redo')}
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setEditorOpen((v) => !v);
              if (editorOpen) studio.clearSelection();
            }}
            className={`erp-hover-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              editorOpen
                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                : 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t('customizeDesign')}</span>
          </button>

          <button
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="erp-hover-btn px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{exporting ? t('loading') : t('downloadPdf')}</span>
            <span className="sm:hidden">PDF</span>
          </button>
          <button
            disabled={exporting}
            onClick={handleDownloadPng}
            className="erp-hover-btn px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t('downloadPng')}</span>
            <span className="lg:hidden">PNG</span>
          </button>
          <button
            onClick={handlePrint}
            className="erp-hover-btn px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hidden sm:flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('print')}
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area: Preview Canvas (Left/Center) + Design & Edit Studio (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Document Preview Canvas */}
        <div
          className={`flex-1 overflow-auto p-4 sm:p-8 flex flex-col items-center bg-slate-200/80 dark:bg-slate-950 ${
            editingActive ? 'erp-ve-editing' : ''
          }`}
          onClick={() => {
            if (editingActive) studio.clearSelection();
          }}
        >
          {/* Compact Interactive Hint Strip */}
          {editingActive && (
            <div
              className="no-print mb-4 px-3.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 border border-teal-500/40 shadow-sm text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <MousePointerClick className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span>
                {tr(
                  'প্রিভিউ-এর যেকোনো লেখা, বক্স বা ছবিতে ক্লিক করে সরাসরি এডিট করুন এবং ডান পাশ থেকে ডিজাইন সাজান',
                  'Click any text, box, or image in the preview to edit directly and style from the right panel'
                )}
              </span>
            </div>
          )}

          {/* Outer scaled stage so zoomed pages center cleanly without horizontal clipping */}
          <div
            className="mx-auto shrink-0 transition-transform duration-150"
            style={{
              transform: effectiveZoom !== 1 ? `scale(${effectiveZoom})` : undefined,
              transformOrigin: 'top center',
            }}
            onDoubleClick={() => {
              if (!editorOpen) setEditorOpen(true);
            }}
          >
            <div
              ref={containerRef}
              onClick={studio.handlePreviewClick}
              onInput={studio.handlePreviewInput}
              onPaste={studio.handlePreviewPaste}
              className="print-only-root shadow-2xl mx-auto shrink-0 w-max"
            >
              {docType === 'admission_form' && student && (
                <AdmissionFormTemplate institution={institution} student={student} lang={lang} design={design} />
              )}
              {docType === 'id_card' && student && (
                <IdCardTemplate institution={institution} student={student} lang={lang} design={design} />
              )}
              {docType === 'admit_card' && student && (
                <AdmitCardTemplate
                  institution={institution}
                  student={student}
                  classItem={classItem}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'marksheet' && result && (
                <MarksheetTemplate
                  institution={institution}
                  student={student}
                  result={result}
                  gradingScale={settings.gradingScale}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'certificate' && student && (
                <CertificateTemplate
                  institution={institution}
                  student={student}
                  result={result}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'receipt' && tx && (
                <ReceiptTemplate
                  institution={institution}
                  student={student}
                  tx={tx}
                  compactThermal={compactThermal}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'transfer_certificate' && student && (
                <TransferCertificateTemplate
                  institution={institution}
                  student={student}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'study_certificate' && student && (
                <StudyCertificateTemplate
                  institution={institution}
                  student={student}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'testimonial' && student && (
                <TestimonialTemplate
                  institution={institution}
                  student={student}
                  result={result}
                  lang={lang}
                  design={design}
                />
              )}
              {docType === 'admission_brochure' && (
                <AdmissionBrochureTemplate institution={institution} lang={lang} design={design} />
              )}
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
          <aside className="no-print w-full lg:w-[370px] max-h-[48vh] lg:max-h-none shrink-0 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col text-xs">
            {/* Inspector Header + Reset */}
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

            {/* Two Clean Tabs: Selected Element vs Page Theme & Global */}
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
                  {/* 1. Template Variant */}
                  <div className="space-y-2">
                    <label className="block font-bold text-slate-700 dark:text-slate-300">
                      {t('designPreset')}
                    </label>
                    <div className="grid grid-cols-1 gap-1.5">
                      {variantOptions.map((v) => {
                        const active = (design.templateVariant || variantOptions[0].id) === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              updateDesign({
                                templateVariant: v.id,
                                paperBg: v.id === 'formal_classic' ? '#FFFFFF' : undefined,
                                primaryColor: undefined,
                                accentColor: undefined,
                              })
                            }
                            className={`px-3 py-2 rounded-lg border text-left font-semibold transition-colors ${
                              active
                                ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {tr(v.labelBn, v.labelEn)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Quick Color Palettes & Pickers */}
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
                          value={design.paperBg && design.paperBg.startsWith('#') ? design.paperBg : '#FFFFFF'}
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

                  {/* 3. Layout Switches */}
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
                    {docType === 'id_card' && (
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{tr('শিক্ষার্থী যাচাই QR কোড', 'Student Verification QR')}</span>
                        <input
                          type="checkbox"
                          checked={design.showStudentQr !== false}
                          onChange={(e) => updateDesign({ showStudentQr: e.target.checked })}
                          className="rounded text-teal-600"
                        />
                      </label>
                    )}
                    {docType === 'admission_brochure' && (
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>{tr('ব্লিড ও ফোল্ড গাইড (প্রিন্ট)', 'Show Fold & Bleed Guides')}</span>
                        <input
                          type="checkbox"
                          checked={design.showBleedGuides !== false}
                          onChange={(e) => updateDesign({ showBleedGuides: e.target.checked })}
                          className="rounded text-teal-600"
                        />
                      </label>
                    )}
                  </div>

                  {/* 3.5 Line-by-Line Font Sizes & Logo Size */}
                  <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {tr('লোগো ও লাইন-ভিত্তিক ফন্ট সাইজ', 'Logo & Line Font Sizes')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateDesign({
                            logoSizePx: undefined,
                            watermarkSizePx: undefined,
                            arabicNameFontPx: undefined,
                            instNameFontPx: undefined,
                            addressFontPx: undefined,
                            titleFontPx: undefined,
                            metaFontPx: undefined,
                            bodyFontPx: undefined,
                            signatoryFontPx: undefined,
                          })
                        }
                        className="text-[10.5px] font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        {tr('অটো রিসেট', 'Reset Auto')}
                      </button>
                    </div>
                    <div className="space-y-2">
                      {(
                        [
                          { key: 'logoSizePx', labelBn: 'লোগো সাইজ', labelEn: 'Logo Size', min: 28, max: 130, def: 62 },
                          { key: 'watermarkSizePx', labelBn: 'জলছাপ লোগো সাইজ', labelEn: 'Watermark Size', min: 150, max: 450, def: 320 },
                          { key: 'arabicNameFontPx', labelBn: 'আরবি নাম লাইন', labelEn: 'Arabic Name Line', min: 9, max: 26, def: 13 },
                          { key: 'instNameFontPx', labelBn: 'মাদরাসার নাম লাইন', labelEn: 'Madrasa Name Line', min: 12, max: 42, def: 22 },
                          { key: 'addressFontPx', labelBn: 'ঠিকানা ও ফোন লাইন', labelEn: 'Address & Phone Line', min: 8, max: 22, def: 12 },
                          { key: 'titleFontPx', labelBn: 'শিরোনাম / ব্যাজ লাইন', labelEn: 'Document Title Line', min: 10, max: 38, def: 16 },
                          { key: 'metaFontPx', labelBn: 'তারিখ ও মেটা লাইন', labelEn: 'Date / Serial Meta Line', min: 8, max: 20, def: 11 },
                          { key: 'bodyFontPx', labelBn: 'মূল লেখা ও টেবিল সারি', labelEn: 'Body & Table Text', min: 9, max: 24, def: 12 },
                          { key: 'signatoryFontPx', labelBn: 'স্বাক্ষর ও নিচের লাইন', labelEn: 'Signature & Footer Line', min: 8, max: 20, def: 11 },
                        ] as const
                      ).map((item) => {
                        const val = design[item.key];
                        return (
                          <div key={item.key}>
                            <div className="flex items-center justify-between text-[11px] mb-0.5">
                              <span className="font-medium text-slate-600 dark:text-slate-300">
                                {tr(item.labelBn, item.labelEn)}
                              </span>
                              <span className="tabular-nums font-bold text-slate-800 dark:text-slate-200">
                                {val !== undefined ? `${val}px` : tr('অটো', 'Auto')}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={item.min}
                              max={item.max}
                              step={1}
                              value={val ?? item.def}
                              onChange={(e) => updateDesign({ [item.key]: Number(e.target.value) })}
                              className="w-full accent-teal-700 h-1.5"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Quick Header & Metadata Fields */}
                  <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                      <Type className="w-3.5 h-3.5 text-teal-600" />
                      <span>{t('editTextContent')}</span>
                    </div>

                    <div>
                      <label className="block text-[10.5px] text-slate-500 mb-1">
                        {tr('ডকুমেন্ট শিরোনাম', 'Document Title')}
                      </label>
                      <input
                        type="text"
                        value={design.customTitle || ''}
                        onChange={(e) => updateDesign({ customTitle: e.target.value })}
                        placeholder={t(getTitleKey())}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] text-slate-500 mb-1">
                        {tr('প্রতিষ্ঠানের নাম', 'Institution Name')}
                      </label>
                      <input
                        type="text"
                        value={design.customInstName || ''}
                        onChange={(e) => updateDesign({ customInstName: e.target.value })}
                        placeholder={tr(institution.nameBn, institution.nameEn)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] text-slate-500 mb-1">
                        {tr('ঠিকানা', 'Address')}
                      </label>
                      <input
                        type="text"
                        value={design.customInstAddr || ''}
                        onChange={(e) => updateDesign({ customInstAddr: e.target.value })}
                        placeholder={tr(institution.addressBn, institution.addressEn)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('মোবাইল নম্বর', 'Phone')}
                        </label>
                        <input
                          type="text"
                          value={design.customPhone || ''}
                          onChange={(e) => updateDesign({ customPhone: e.target.value })}
                          placeholder={institution.phone}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('শিক্ষাবর্ষ', 'Session / Year')}
                        </label>
                        <input
                          type="text"
                          value={design.customSession || ''}
                          onChange={(e) => updateDesign({ customSession: e.target.value })}
                          placeholder={student?.session || tr('২০২৭', '2027')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('সিরিয়াল/স্মারক নং', 'Serial / Memo No.')}
                        </label>
                        <input
                          type="text"
                          value={design.customSerialNo || ''}
                          onChange={(e) => updateDesign({ customSerialNo: e.target.value })}
                          placeholder={student?.studentId || '001'}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('তারিখ', 'Issue Date')}
                        </label>
                        <input
                          type="date"
                          value={design.customDate || ''}
                          onChange={(e) => updateDesign({ customDate: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>

                    {(docType === 'admit_card' || docType === 'marksheet' || docType === 'certificate') && (
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('পরীক্ষার নাম', 'Exam Name')}
                        </label>
                        <input
                          type="text"
                          value={design.customExamName || ''}
                          onChange={(e) => updateDesign({ customExamName: e.target.value })}
                          placeholder={tr('বার্ষিক পরীক্ষা', 'Annual Examination')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    )}

                    {docType === 'transfer_certificate' && (
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('ছাড়পত্রের কারণ', 'Reason for Leaving')}
                        </label>
                        <input
                          type="text"
                          value={design.customReason || ''}
                          onChange={(e) => updateDesign({ customReason: e.target.value })}
                          placeholder={tr('অভিভাবকের আবেদনের প্রেক্ষিতে', "Upon guardian's request")}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[10.5px] text-slate-500 mb-1">
                        {docType === 'admission_brochure' || docType === 'admission_form'
                          ? tr('ট্যাগলাইন / বিশেষ নোট', 'Tagline / Highlight Note')
                          : tr('অতিরিক্ত মন্তব্য / নোট', 'Additional Custom Note')}
                      </label>
                      <textarea
                        rows={2}
                        value={design.customNote || design.customTagline || ''}
                        onChange={(e) =>
                          updateDesign({
                            customNote: e.target.value,
                            customTagline: e.target.value,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('বাম স্বাক্ষর শিরোনাম', 'Left Signatory')}
                        </label>
                        <input
                          type="text"
                          value={design.signatoryLeft || ''}
                          onChange={(e) => updateDesign({ signatoryLeft: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] text-slate-500 mb-1">
                          {tr('ডান স্বাক্ষর শিরোনাম', 'Right Signatory')}
                        </label>
                        <input
                          type="text"
                          value={design.signatoryRight || ''}
                          onChange={(e) => updateDesign({ signatoryRight: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
