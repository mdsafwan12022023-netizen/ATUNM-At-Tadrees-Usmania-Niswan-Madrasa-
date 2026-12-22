import React from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  CopyPlus,
  Eye,
  EyeOff,
  ImagePlus,
  Italic,
  Layers,
  MousePointerClick,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
} from 'lucide-react';
import { CustomDocBlock, VisualElementEdit } from '../types/erp';
import { compressImageFile } from '../utils/imageAndExport';
import { SelectedElementInfo } from '../utils/visualDocEditor';

interface VisualElementInspectorProps {
  tr: (bn: string, en: string) => string;
  pageCount: number;
  selectedInfo: SelectedElementInfo | null;
  selectedEdit: VisualElementEdit | undefined;
  selectedCustomBlock: CustomDocBlock | null;
  hiddenPaths: string[];
  onUpdateElementEdit: (path: string, patch: Partial<VisualElementEdit>) => void;
  onResetElementEdit: (path: string) => void;
  onSelectParentBox: () => void;
  onDuplicateAsCustomBlock: () => void;
  onAddCustomBlock: (kind: CustomDocBlock['kind'], extraImageSrc?: string) => void;
  onUpdateCustomBlock: (id: string, patch: Partial<CustomDocBlock>) => void;
  onDeleteCustomBlock: (id: string) => void;
  onRestoreHidden: (path: string) => void;
  onRestoreAllHidden: () => void;
}

export const VisualElementInspector: React.FC<VisualElementInspectorProps> = ({
  tr,
  pageCount,
  selectedInfo,
  selectedEdit,
  selectedCustomBlock,
  hiddenPaths,
  onUpdateElementEdit,
  onResetElementEdit,
  onSelectParentBox,
  onDuplicateAsCustomBlock,
  onAddCustomBlock,
  onUpdateCustomBlock,
  onDeleteCustomBlock,
  onRestoreHidden,
  onRestoreAllHidden,
}) => {
  const handleUploadNewImageBlock = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 520, 0.85);
    onAddCustomBlock('image', dataUrl);
    e.target.value = '';
  };

  const handleReplaceSelectedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 520, 0.85);
    if (selectedCustomBlock) {
      onUpdateCustomBlock(selectedCustomBlock.id, { imageSrc: dataUrl });
    } else if (selectedInfo) {
      onUpdateElementEdit(selectedInfo.path, { imageSrc: dataUrl });
    }
    e.target.value = '';
  };

  const renderAddButtonsBar = () => (
    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 text-xs">
          <Plus className="w-3.5 h-3.5 text-teal-600" />
          {tr('নতুন লেখা বা বক্স যোগ করুন', 'Add New Text / Box')}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onAddCustomBlock('text')}
          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600 font-semibold text-[11px] flex items-center gap-1.5 transition-colors"
        >
          <Type className="w-3.5 h-3.5 text-teal-600 shrink-0" />
          <span>{tr('+ নতুন লেখা', '+ Text Line')}</span>
        </button>
        <button
          type="button"
          onClick={() => onAddCustomBlock('badge')}
          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600 font-semibold text-[11px] flex items-center gap-1.5 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{tr('+ ব্যাজ / ব্যানার', '+ Banner Badge')}</span>
        </button>
        <button
          type="button"
          onClick={() => onAddCustomBlock('box')}
          className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600 font-semibold text-[11px] flex items-center gap-1.5 transition-colors"
        >
          <Square className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>{tr('+ তথ্যের বক্স', '+ Info Box')}</span>
        </button>
        <label className="cursor-pointer px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600 font-semibold text-[11px] flex items-center gap-1.5 transition-colors">
          <ImagePlus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{tr('+ ছবি / সিল', '+ Image / Seal')}</span>
          <input type="file" accept="image/*" onChange={handleUploadNewImageBlock} className="hidden" />
        </label>
      </div>
    </div>
  );

  // Selected Custom Block Inspector
  if (selectedCustomBlock) {
    const b = selectedCustomBlock;
    const isBold = b.fontWeight === '700' || b.fontWeight === '800' || b.fontWeight === 'bold';
    const isItalic = b.fontStyle === 'italic';
    const isUnder = b.textDecoration === 'underline';

    return (
      <div className="space-y-4">
        <div className="p-3 rounded-xl border border-teal-500/40 bg-teal-50/70 dark:bg-teal-950/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-xs text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {tr('কাস্টম উপাদান এডিট', 'Edit Added Element')}
            </span>
            <button
              type="button"
              onClick={() => onDeleteCustomBlock(b.id)}
              className="px-2 py-1 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-[10.5px] flex items-center gap-1 hover:bg-rose-200"
            >
              <Trash2 className="w-3 h-3" />
              {tr('মুছুন', 'Delete')}
            </button>
          </div>

          {b.kind === 'image' ? (
            <div className="space-y-2.5">
              <label className="cursor-pointer w-full py-2 px-3 rounded-lg border border-teal-600/40 bg-white dark:bg-slate-900 text-center font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-teal-50">
                <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                {tr('ছবি পরিবর্তন করুন', 'Replace Image')}
                <input type="file" accept="image/*" onChange={handleReplaceSelectedImage} className="hidden" />
              </label>
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <span className="font-semibold">{tr('ছবির প্রস্থ (Width)', 'Image Width')}</span>
                  <span className="font-bold tabular-nums">{b.width || 110}px</span>
                </div>
                <input
                  type="range"
                  min={28}
                  max={500}
                  value={b.width || 110}
                  onChange={(e) => onUpdateCustomBlock(b.id, { width: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-700"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {tr('লেখা লিখুন (বাড়ান বা কমান)', 'Edit Text Content')}
                </label>
                <textarea
                  rows={3}
                  value={b.text || ''}
                  onChange={(e) => onUpdateCustomBlock(b.id, { text: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                />
              </div>

              {/* Font Size + Quick +/- */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold">{tr('ফন্ট সাইজ', 'Font Size')}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateCustomBlock(b.id, { fontSizePx: Math.max(8, b.fontSizePx - 1) })}
                      className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold"
                    >
                      −
                    </button>
                    <span className="font-bold tabular-nums w-10 text-center">{b.fontSizePx}px</span>
                    <button
                      type="button"
                      onClick={() => onUpdateCustomBlock(b.id, { fontSizePx: Math.min(72, b.fontSizePx + 1) })}
                      className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={8}
                  max={72}
                  value={b.fontSizePx}
                  onChange={(e) => onUpdateCustomBlock(b.id, { fontSizePx: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-700"
                />
              </div>

              {/* Style & Align Toolbar */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateCustomBlock(b.id, { fontWeight: isBold ? '400' : '800' })}
                    className={`p-1.5 rounded border ${isBold ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCustomBlock(b.id, { fontStyle: isItalic ? 'normal' : 'italic' })}
                    className={`p-1.5 rounded border ${isItalic ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCustomBlock(b.id, { textDecoration: isUnder ? 'none' : 'underline' })}
                    className={`p-1.5 rounded border ${isUnder ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {(
                    [
                      ['left', AlignLeft],
                      ['center', AlignCenter],
                      ['right', AlignRight],
                      ['justify', AlignJustify],
                    ] as const
                  ).map(([al, Icon]) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() => onUpdateCustomBlock(b.id, { textAlign: al })}
                      className={`p-1.5 rounded border ${(b.textAlign || 'left') === al ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Box Width */}
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <span className="font-semibold">{tr('বক্সের প্রস্থ', 'Box Width')}</span>
                  <span className="font-bold tabular-nums">{b.width || tr('অটো', 'Auto')}{b.width ? 'px' : ''}</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={740}
                  value={b.width || 280}
                  onChange={(e) => onUpdateCustomBlock(b.id, { width: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-700"
                />
              </div>
            </>
          )}

          {/* Colors, Border & Padding */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {b.kind !== 'image' && (
              <div>
                <label className="block text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">{tr('লেখার রঙ', 'Text')}</label>
                <input
                  type="color"
                  value={b.color}
                  onChange={(e) => onUpdateCustomBlock(b.id, { color: e.target.value })}
                  className="w-full h-7 rounded cursor-pointer border border-slate-300"
                />
              </div>
            )}
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">
                <span>{tr('ব্যাকগ্রাউন্ড', 'Fill')}</span>
                <button
                  type="button"
                  onClick={() => onUpdateCustomBlock(b.id, { bgColor: 'transparent' })}
                  className="text-[9px] text-teal-700 underline"
                >
                  {tr('স্বচ্ছ', 'None')}
                </button>
              </div>
              <input
                type="color"
                value={b.bgColor && b.bgColor !== 'transparent' ? b.bgColor : '#ffffff'}
                onChange={(e) => onUpdateCustomBlock(b.id, { bgColor: e.target.value })}
                className="w-full h-7 rounded cursor-pointer border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">{tr('বর্ডার রঙ', 'Border')}</label>
              <input
                type="color"
                value={b.borderColor || '#0f766e'}
                onChange={(e) =>
                  onUpdateCustomBlock(b.id, {
                    borderColor: e.target.value,
                    borderWidthPx: b.borderWidthPx || 2,
                  })
                }
                className="w-full h-7 rounded cursor-pointer border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[10px]">
                <span>{tr('প্যাডিং', 'Padding')}</span>
                <span className="tabular-nums font-bold">{b.paddingPx ?? 6}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                value={b.paddingPx ?? 6}
                onChange={(e) => onUpdateCustomBlock(b.id, { paddingPx: Number(e.target.value) })}
                className="w-full h-1.5 accent-teal-700"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px]">
                <span>{tr('গোল কোণা', 'Radius')}</span>
                <span className="tabular-nums font-bold">{b.borderRadiusPx ?? 8}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={b.borderRadiusPx ?? 8}
                onChange={(e) => onUpdateCustomBlock(b.id, { borderRadiusPx: Number(e.target.value) })}
                className="w-full h-1.5 accent-teal-700"
              />
            </div>
          </div>

          {/* Position Nudge & Page Selector */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-teal-200 dark:border-teal-800/50">
            <span className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
              {tr('ড্র্যাগ করুন অথবা সরান:', 'Drag or nudge:')}
            </span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => onUpdateCustomBlock(b.id, { x: Math.max(0, b.x - 8) })} className="p-1 rounded border bg-white dark:bg-slate-900">
                <ArrowLeft className="w-3 h-3" />
              </button>
              <button type="button" onClick={() => onUpdateCustomBlock(b.id, { y: Math.max(0, b.y - 8) })} className="p-1 rounded border bg-white dark:bg-slate-900">
                <ArrowUp className="w-3 h-3" />
              </button>
              <button type="button" onClick={() => onUpdateCustomBlock(b.id, { y: b.y + 8 })} className="p-1 rounded border bg-white dark:bg-slate-900">
                <ArrowDown className="w-3 h-3" />
              </button>
              <button type="button" onClick={() => onUpdateCustomBlock(b.id, { x: b.x + 8 })} className="p-1 rounded border bg-white dark:bg-slate-900">
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {pageCount > 1 && (
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold">{tr('পৃষ্ঠা নির্বাচন', 'Target Page')}</span>
              <select
                value={b.pageIndex}
                onChange={(e) => onUpdateCustomBlock(b.id, { pageIndex: Number(e.target.value) })}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {Array.from({ length: pageCount }).map((_, pIdx) => (
                  <option key={pIdx} value={pIdx}>
                    {tr(`পৃষ্ঠা ${pIdx + 1}`, `Page ${pIdx + 1}`)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {renderAddButtonsBar()}
      </div>
    );
  }

  // Selected Built-In Document Element Inspector
  if (selectedInfo) {
    const ed = selectedEdit || {};
    const fontSize = ed.fontSizePx ?? selectedInfo.computedFontSizePx;
    const textVal = ed.text ?? selectedInfo.currentText;
    const activeWeight = ed.fontWeight ?? selectedInfo.computedFontWeight;
    const isBold = Number(activeWeight) >= 600 || activeWeight === 'bold';
    const isItalic = (ed.fontStyle ?? selectedInfo.computedFontStyle) === 'italic';
    const isUnder = (ed.textDecoration ?? selectedInfo.computedTextDecoration).includes('underline');
    const activeAlign = ed.textAlign ?? selectedInfo.computedTextAlign;
    const activeLineHeight = ed.lineHeight ?? selectedInfo.computedLineHeight;
    const activeColor = ed.color || (selectedInfo.computedColor.startsWith('#') ? selectedInfo.computedColor : '#0f172a');
    const activeBg =
      ed.bgColor && ed.bgColor !== 'transparent'
        ? ed.bgColor
        : selectedInfo.computedBgColor.startsWith('#')
        ? selectedInfo.computedBgColor
        : '#ffffff';

    return (
      <div className="space-y-4">
        <div className="p-3 rounded-xl border border-teal-500/40 bg-teal-50/60 dark:bg-teal-950/30 space-y-3">
          {/* Header with type badge + actions */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-extrabold text-xs text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5" />
              {tr(selectedInfo.labelBn, selectedInfo.labelEn)}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onSelectParentBox}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[10px] font-bold hover:border-teal-600 flex items-center gap-1"
                title={tr('বাইরের বক্স বা কার্ড ধরুন', 'Select enclosing box')}
              >
                <Layers className="w-3 h-3 text-teal-600" />
                {tr('বক্স ধরুন', 'Parent Box')}
              </button>
              <button
                type="button"
                onClick={() => onResetElementEdit(selectedInfo.path)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[10px] font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1"
                title={tr('আগের অবস্থায় ফেরান', 'Revert changes')}
              >
                <RotateCcw className="w-3 h-3" />
                {tr('রিসেট', 'Reset')}
              </button>
            </div>
          </div>

          {/* Image replacement & resizing OR Editable Text Area */}
          {selectedInfo.kind === 'image' ? (
            <div className="space-y-2.5">
              <label className="cursor-pointer w-full py-2 px-3 rounded-lg border border-teal-600/40 bg-white dark:bg-slate-900 text-center font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-teal-50">
                <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                {tr('ছবি / লোগো পরিবর্তন করুন', 'Replace Image / Logo')}
                <input type="file" accept="image/*" onChange={handleReplaceSelectedImage} className="hidden" />
              </label>
              <div>
                <div className="flex justify-between text-[11px] mb-0.5">
                  <span className="font-semibold">{tr('ছবির প্রস্থ', 'Image Width')}</span>
                  <span className="font-bold tabular-nums">{ed.imageWidthPx ?? selectedInfo.computedImageWidthPx}px</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={460}
                  value={ed.imageWidthPx ?? selectedInfo.computedImageWidthPx}
                  onChange={(e) => onUpdateElementEdit(selectedInfo.path, { imageWidthPx: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-700"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {tr('নির্বাচিত লেখা (সরাসরি প্রিভিউতেও লিখতে পারবেন)', 'Edit Text (Or type directly on preview)')}
                </label>
                <textarea
                  rows={Math.min(6, Math.max(2, textVal.split('\n').length + 1))}
                  value={textVal}
                  onChange={(e) => onUpdateElementEdit(selectedInfo.path, { text: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                />
              </div>

              {/* Font Size Slider + +/- */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold">{tr('লেখার সাইজ', 'Font Size')}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateElementEdit(selectedInfo.path, { fontSizePx: Math.max(8, fontSize - 1) })}
                      className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold"
                    >
                      −
                    </button>
                    <span className="font-bold tabular-nums w-10 text-center">{fontSize}px</span>
                    <button
                      type="button"
                      onClick={() => onUpdateElementEdit(selectedInfo.path, { fontSizePx: Math.min(72, fontSize + 1) })}
                      className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={8}
                  max={72}
                  value={fontSize}
                  onChange={(e) => onUpdateElementEdit(selectedInfo.path, { fontSizePx: Number(e.target.value) })}
                  className="w-full h-1.5 accent-teal-700"
                />
              </div>

              {/* Bold / Italic / Underline & Align */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateElementEdit(selectedInfo.path, { fontWeight: isBold ? '400' : '800' })}
                    className={`p-1.5 rounded border ${isBold ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateElementEdit(selectedInfo.path, { fontStyle: isItalic ? 'normal' : 'italic' })}
                    className={`p-1.5 rounded border ${isItalic ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateElementEdit(selectedInfo.path, { textDecoration: isUnder ? 'none' : 'underline' })}
                    className={`p-1.5 rounded border ${isUnder ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {(
                    [
                      ['left', AlignLeft],
                      ['center', AlignCenter],
                      ['right', AlignRight],
                      ['justify', AlignJustify],
                    ] as const
                  ).map(([al, Icon]) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() => onUpdateElementEdit(selectedInfo.path, { textAlign: al })}
                      className={`p-1.5 rounded border ${activeAlign === al ? 'bg-teal-700 text-white border-teal-700' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Line height & Letter spacing */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span>{tr('লাইনের ফাঁক', 'Line Height')}</span>
                    <span className="tabular-nums font-bold">{activeLineHeight}</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={2.6}
                    step={0.05}
                    value={activeLineHeight}
                    onChange={(e) => onUpdateElementEdit(selectedInfo.path, { lineHeight: Number(e.target.value) })}
                    className="w-full h-1.5 accent-teal-700"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px]">
                    <span>{tr('অক্ষরের ফাঁক', 'Spacing')}</span>
                    <span className="tabular-nums font-bold">{ed.letterSpacingPx ?? 0}px</span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={8}
                    step={0.5}
                    value={ed.letterSpacingPx ?? 0}
                    onChange={(e) => onUpdateElementEdit(selectedInfo.path, { letterSpacingPx: Number(e.target.value) })}
                    className="w-full h-1.5 accent-teal-700"
                  />
                </div>
              </div>
            </>
          )}

          {/* Color & Box Styling */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {selectedInfo.kind !== 'image' && (
              <div>
                <label className="block text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">{tr('লেখার রঙ', 'Text')}</label>
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => onUpdateElementEdit(selectedInfo.path, { color: e.target.value })}
                  className="w-full h-7 rounded cursor-pointer border border-slate-300"
                />
              </div>
            )}
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">
                <span>{tr('বক্সের রঙ', 'Fill')}</span>
                <button
                  type="button"
                  onClick={() => onUpdateElementEdit(selectedInfo.path, { bgColor: 'transparent' })}
                  className="text-[9px] text-teal-700 underline"
                >
                  {tr('স্বচ্ছ', 'Clear')}
                </button>
              </div>
              <input
                type="color"
                value={activeBg}
                onChange={(e) => onUpdateElementEdit(selectedInfo.path, { bgColor: e.target.value })}
                className="w-full h-7 rounded cursor-pointer border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-600 dark:text-slate-300 mb-0.5">{tr('বর্ডার রঙ', 'Border')}</label>
              <input
                type="color"
                value={ed.borderColor || '#0f766e'}
                onChange={(e) =>
                  onUpdateElementEdit(selectedInfo.path, {
                    borderColor: e.target.value,
                    borderWidthPx: ed.borderWidthPx ?? 1,
                  })
                }
                className="w-full h-7 rounded cursor-pointer border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="flex justify-between text-[10px]">
                <span>{tr('বর্ডার', 'Border')}</span>
                <span className="tabular-nums font-bold">{ed.borderWidthPx ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                value={ed.borderWidthPx ?? 0}
                onChange={(e) => onUpdateElementEdit(selectedInfo.path, { borderWidthPx: Number(e.target.value) })}
                className="w-full h-1.5 accent-teal-700"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px]">
                <span>{tr('প্যাডিং', 'Padding')}</span>
                <span className="tabular-nums font-bold">{ed.paddingPx ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={28}
                value={ed.paddingPx ?? 0}
                onChange={(e) => onUpdateElementEdit(selectedInfo.path, { paddingPx: Number(e.target.value) })}
                className="w-full h-1.5 accent-teal-700"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px]">
                <span>{tr('গোল কোণা', 'Radius')}</span>
                <span className="tabular-nums font-bold">{ed.borderRadiusPx ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                value={ed.borderRadiusPx ?? 0}
                onChange={(e) => onUpdateElementEdit(selectedInfo.path, { borderRadiusPx: Number(e.target.value) })}
                className="w-full h-1.5 accent-teal-700"
              />
            </div>
          </div>

          {/* Position Nudge + Duplicate + Hide */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-teal-200 dark:border-teal-800/50">
            <span className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
              {tr('অবস্থান সরান:', 'Nudge Position:')}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateElementEdit(selectedInfo.path, { offsetX: (ed.offsetX || 0) - 4 })}
                className="p-1 rounded border bg-white dark:bg-slate-900"
              >
                <ArrowLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateElementEdit(selectedInfo.path, { offsetY: (ed.offsetY || 0) - 4 })}
                className="p-1 rounded border bg-white dark:bg-slate-900"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateElementEdit(selectedInfo.path, { offsetY: (ed.offsetY || 0) + 4 })}
                className="p-1 rounded border bg-white dark:bg-slate-900"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateElementEdit(selectedInfo.path, { offsetX: (ed.offsetX || 0) + 4 })}
                className="p-1 rounded border bg-white dark:bg-slate-900"
              >
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            {selectedInfo.kind !== 'image' && (
              <button
                type="button"
                onClick={onDuplicateAsCustomBlock}
                className="px-2.5 py-1.5 rounded-lg border border-teal-600/40 bg-white dark:bg-slate-900 hover:bg-teal-50 font-bold text-[11px] flex items-center justify-center gap-1 text-teal-800 dark:text-teal-300"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                {tr('কপি তৈরি করুন', 'Duplicate Copy')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onUpdateElementEdit(selectedInfo.path, { hidden: true })}
              className={`px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 hover:bg-rose-50 font-bold text-[11px] flex items-center justify-center gap-1 text-rose-700 dark:text-rose-300 ${selectedInfo.kind === 'image' ? 'col-span-2' : ''}`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              {tr('এই অংশ লুকান', 'Hide Element')}
            </button>
          </div>
        </div>

        {renderAddButtonsBar()}
      </div>
    );
  }

  // Nothing clicked yet — helpful guided prompt + Add Buttons
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-dashed border-teal-500/60 bg-teal-50/50 dark:bg-teal-950/25 text-center space-y-2">
        <div className="w-9 h-9 rounded-full bg-teal-700 text-white flex items-center justify-center mx-auto shadow-xs">
          <MousePointerClick className="w-4 h-4" />
        </div>
        <p className="font-extrabold text-xs text-slate-800 dark:text-slate-100">
          {tr('প্রিভিউ-এর যেকোনো লেখা, বক্স বা ছবিতে ক্লিক করুন', 'Click any text, box, or logo on the preview')}
        </p>
        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          {tr(
            'যে অংশে ক্লিক করবেন সেটি সাথে সাথে এডিট করার জন্য প্রস্তুত হবে — সরাসরি টাইপ করতে পারবেন এবং সাইজ, রঙ ও বক্স সাজাতে পারবেন।',
            'Any clicked element becomes immediately ready to edit inline or via typography, color, spacing, and box controls here.'
          )}
        </p>
      </div>

      {renderAddButtonsBar()}

      {hiddenPaths.length > 0 && (
        <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
              {tr(`লুকানো অংশ (${hiddenPaths.length})`, `Hidden Elements (${hiddenPaths.length})`)}
            </span>
            <button
              type="button"
              onClick={onRestoreAllHidden}
              className="text-[10.5px] font-bold text-teal-700 dark:text-teal-300 hover:underline flex items-center gap-1"
            >
              <Eye className="w-3 h-3" />
              {tr('সব দেখান', 'Show All')}
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {hiddenPaths.map((p, idx) => (
              <button
                key={p}
                type="button"
                onClick={() => onRestoreHidden(p)}
                className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-amber-300 text-[10px] font-semibold"
              >
                {tr(`অংশ ${idx + 1} ফিরান`, `Restore #${idx + 1}`)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
