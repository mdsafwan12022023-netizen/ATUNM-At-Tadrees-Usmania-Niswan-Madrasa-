import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CustomDocBlock, VisualElementEdit } from '../types/erp';
import {
  applyVisualEditsToContainer,
  findEditableTarget,
  findParentBoxTarget,
  getPagesFromContainer,
  inspectElement,
  resolveElementByPath,
  SelectedElementInfo,
} from '../utils/visualDocEditor';

interface StudioSnapshot {
  elementEdits?: Record<string, VisualElementEdit>;
  customBlocks?: CustomDocBlock[];
}

interface UseVisualDocStudioOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  editingActive: boolean;
  elementEdits?: Record<string, VisualElementEdit>;
  customBlocks?: CustomDocBlock[];
  onChange: (patch: StudioSnapshot) => void;
  tr: (bn: string, en: string) => string;
  deps?: unknown[];
  onElementSelected?: () => void;
}

export function useVisualDocStudio({
  containerRef,
  editingActive,
  elementEdits,
  customBlocks,
  onChange,
  tr,
  deps = [],
  onElementSelected,
}: UseVisualDocStudioOptions) {
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<SelectedElementInfo | null>(null);
  const [pages, setPages] = useState<HTMLElement[]>([]);
  const [past, setPast] = useState<StudioSnapshot[]>([]);
  const [future, setFuture] = useState<StudioSnapshot[]>([]);

  const lastEditKeyRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const shouldFocusCanvasPathRef = useRef<string | null>(null);

  const pushHistory = useCallback(
    (coalesceKey?: string) => {
      const now = Date.now();
      if (
        coalesceKey &&
        lastEditKeyRef.current.key === coalesceKey &&
        now - lastEditKeyRef.current.ts < 800
      ) {
        lastEditKeyRef.current.ts = now;
        return;
      }
      lastEditKeyRef.current = { key: coalesceKey || '', ts: now };
      setPast((prev) => [
        ...prev.slice(-39),
        {
          elementEdits: elementEdits ? { ...elementEdits } : undefined,
          customBlocks: customBlocks ? [...customBlocks] : undefined,
        },
      ]);
      setFuture([]);
    },
    [elementEdits, customBlocks]
  );

  const undo = useCallback(() => {
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setFuture((f) => [
        ...f,
        {
          elementEdits: elementEdits ? { ...elementEdits } : undefined,
          customBlocks: customBlocks ? [...customBlocks] : undefined,
        },
      ]);
      onChange({
        elementEdits: last.elementEdits,
        customBlocks: last.customBlocks,
      });
      return prev.slice(0, -1);
    });
  }, [elementEdits, customBlocks, onChange]);

  const redo = useCallback(() => {
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setPast((p) => [
        ...p,
        {
          elementEdits: elementEdits ? { ...elementEdits } : undefined,
          customBlocks: customBlocks ? [...customBlocks] : undefined,
        },
      ]);
      onChange({
        elementEdits: next.elementEdits,
        customBlocks: next.customBlocks,
      });
      return prev.slice(0, -1);
    });
  }, [elementEdits, customBlocks, onChange]);

  // Apply edits synchronously to DOM after React commit and before paint
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const currentPages = getPagesFromContainer(container);
    setPages((prev) => {
      if (
        prev.length === currentPages.length &&
        prev.every((p, idx) => p === currentPages[idx])
      ) {
        return prev;
      }
      return currentPages;
    });

    applyVisualEditsToContainer(
      container,
      elementEdits,
      editingActive ? selectedPath : null,
      editingActive
    );

    if (editingActive && selectedPath) {
      const selEl = resolveElementByPath(container, selectedPath);
      if (selEl) {
        if (shouldFocusCanvasPathRef.current === selectedPath && selEl.isContentEditable) {
          shouldFocusCanvasPathRef.current = null;
          try {
            selEl.focus({ preventScroll: true });
          } catch {
            selEl.focus();
          }
        }
        const m = selectedPath.match(/^p(\d+):/);
        const pageIdx = m ? Number(m[1]) : 0;
        const freshInfo = inspectElement(selEl, selectedPath, pageIdx);
        setSelectedInfo((prev) => {
          if (
            prev &&
            prev.path === freshInfo.path &&
            prev.currentText === freshInfo.currentText &&
            prev.computedFontSizePx === freshInfo.computedFontSizePx &&
            prev.computedColor === freshInfo.computedColor &&
            prev.computedBgColor === freshInfo.computedBgColor &&
            prev.computedTextAlign === freshInfo.computedTextAlign
          ) {
            return prev;
          }
          return freshInfo;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, editingActive, elementEdits, customBlocks, selectedPath, ...deps]);

  const handlePreviewClick = useCallback(
    (e: React.MouseEvent) => {
      if (!editingActive || !containerRef.current) return;
      const target = e.target as Element | null;
      if (target?.closest('.ve-custom-block')) return;

      const hit = findEditableTarget(e.target, containerRef.current);
      if (!hit) {
        setSelectedPath(null);
        setSelectedBlockId(null);
        setSelectedInfo(null);
        return;
      }

      e.stopPropagation();
      setSelectedBlockId(null);
      shouldFocusCanvasPathRef.current = hit.path;
      setSelectedPath(hit.path);
      setSelectedInfo(inspectElement(hit.el, hit.path, hit.pageIndex));
      onElementSelected?.();
    },
    [editingActive, containerRef, onElementSelected]
  );

  const handlePreviewInput = useCallback(
    (e: React.FormEvent) => {
      if (!editingActive || !containerRef.current) return;
      const target = e.target;
      if (!(target instanceof HTMLElement) || target.closest('.ve-custom-block')) return;

      let path = target.getAttribute('data-ve-path') || selectedPath;
      if (!path) {
        const hit = findEditableTarget(target, containerRef.current);
        path = hit?.path || null;
      }
      if (!path) return;

      const nextText = (target.innerText ?? target.textContent ?? '').replace(/\r\n/g, '\n');
      pushHistory(`text_${path}`);
      onChange({
        elementEdits: {
          ...(elementEdits || {}),
          [path]: {
            ...(elementEdits?.[path] || {}),
            text: nextText,
          },
        },
      });
    },
    [editingActive, containerRef, selectedPath, pushHistory, onChange, elementEdits]
  );

  const handlePreviewPaste = useCallback((e: React.ClipboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target || !target.isContentEditable) return;
    e.preventDefault();
    const plain = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, plain);
  }, []);

  const updateElementEdit = useCallback(
    (path: string, patch: Partial<VisualElementEdit>) => {
      const isTextOnly = Object.keys(patch).length === 1 && 'text' in patch;
      pushHistory(isTextOnly ? `text_${path}` : undefined);
      const next = {
        ...(elementEdits || {}),
        [path]: {
          ...(elementEdits?.[path] || {}),
          ...patch,
        },
      };
      onChange({ elementEdits: next });
      if (patch.hidden) {
        setSelectedPath(null);
        setSelectedInfo(null);
      }
    },
    [elementEdits, onChange, pushHistory]
  );

  const resetElementEdit = useCallback(
    (path: string) => {
      if (!elementEdits || !elementEdits[path]) return;
      pushHistory();
      const copy = { ...elementEdits };
      delete copy[path];
      onChange({ elementEdits: copy });
    },
    [elementEdits, onChange, pushHistory]
  );

  const selectParentBox = useCallback(() => {
    if (!containerRef.current || !selectedPath) return;
    const curEl = resolveElementByPath(containerRef.current, selectedPath);
    if (!curEl) return;
    const parentHit = findParentBoxTarget(curEl, containerRef.current);
    if (!parentHit) return;
    setSelectedBlockId(null);
    setSelectedPath(parentHit.path);
    setSelectedInfo(inspectElement(parentHit.el, parentHit.path, parentHit.pageIndex));
  }, [containerRef, selectedPath]);

  const addCustomBlock = useCallback(
    (kind: CustomDocBlock['kind'], extraImageSrc?: string) => {
      pushHistory();
      const pageIdx = selectedInfo?.pageIndex ?? 0;
      const newId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const block: CustomDocBlock =
        kind === 'image'
          ? {
              id: newId,
              pageIndex: pageIdx,
              kind: 'image',
              x: 90,
              y: 120,
              width: 110,
              imageSrc: extraImageSrc || '',
              fontSizePx: 14,
              color: '#0f172a',
              bgColor: 'transparent',
              paddingPx: 0,
              borderRadiusPx: 6,
            }
          : kind === 'badge'
          ? {
              id: newId,
              pageIndex: pageIdx,
              kind: 'badge',
              x: 110,
              y: 110,
              text: tr('ভর্তি চলছে!', 'ADMISSION OPEN!'),
              fontSizePx: 18,
              fontWeight: '800',
              textAlign: 'center',
              color: '#ffffff',
              bgColor: '#b91c1c',
              borderColor: '#f59e0b',
              borderWidthPx: 2,
              borderRadiusPx: 99,
              paddingPx: 10,
            }
          : kind === 'box'
          ? {
              id: newId,
              pageIndex: pageIdx,
              kind: 'box',
              x: 80,
              y: 140,
              width: 280,
              text: tr('বিশেষ বিজ্ঞপ্তি:\nনতুন তথ্য এখানে লিখুন', 'Notice:\nWrite custom details here'),
              fontSizePx: 13,
              fontWeight: '600',
              textAlign: 'left',
              color: '#0f172a',
              bgColor: '#fef3c7',
              borderColor: '#d97706',
              borderWidthPx: 2,
              borderRadiusPx: 10,
              paddingPx: 12,
            }
          : {
              id: newId,
              pageIndex: pageIdx,
              kind: 'text',
              x: 100,
              y: 100,
              width: 260,
              text: tr('নতুন লেখা লিখুন', 'Enter custom text'),
              fontSizePx: 16,
              fontWeight: '700',
              textAlign: 'center',
              color: '#0f172a',
              bgColor: 'transparent',
              paddingPx: 4,
              borderRadiusPx: 4,
            };

      onChange({ customBlocks: [...(customBlocks || []), block] });
      setSelectedPath(null);
      setSelectedInfo(null);
      setSelectedBlockId(newId);
      onElementSelected?.();
    },
    [pushHistory, selectedInfo, customBlocks, onChange, tr, onElementSelected]
  );

  const duplicateAsCustomBlock = useCallback(() => {
    if (!selectedInfo) return;
    pushHistory();
    const newId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ed = elementEdits?.[selectedInfo.path];
    const block: CustomDocBlock = {
      id: newId,
      pageIndex: selectedInfo.pageIndex,
      kind: 'text',
      x: 80,
      y: 120,
      width: 280,
      text: ed?.text ?? selectedInfo.currentText,
      fontSizePx: ed?.fontSizePx ?? selectedInfo.computedFontSizePx,
      fontWeight: ed?.fontWeight ?? selectedInfo.computedFontWeight,
      fontStyle: ed?.fontStyle ?? selectedInfo.computedFontStyle,
      textAlign: ed?.textAlign ?? selectedInfo.computedTextAlign,
      lineHeight: ed?.lineHeight ?? selectedInfo.computedLineHeight,
      color: ed?.color || (selectedInfo.computedColor.startsWith('#') ? selectedInfo.computedColor : '#0f172a'),
      bgColor: ed?.bgColor || selectedInfo.computedBgColor,
      borderColor: ed?.borderColor,
      borderWidthPx: ed?.borderWidthPx,
      borderRadiusPx: ed?.borderRadiusPx ?? 6,
      paddingPx: ed?.paddingPx ?? 6,
    };
    onChange({ customBlocks: [...(customBlocks || []), block] });
    setSelectedPath(null);
    setSelectedInfo(null);
    setSelectedBlockId(newId);
  }, [selectedInfo, elementEdits, customBlocks, onChange, pushHistory]);

  const updateCustomBlock = useCallback(
    (id: string, patch: Partial<CustomDocBlock>) => {
      const isMove = 'x' in patch || 'y' in patch;
      const isText = 'text' in patch;
      pushHistory(isMove ? `move_${id}` : isText ? `cbtext_${id}` : undefined);
      onChange({
        customBlocks: (customBlocks || []).map((b) => (b.id === id ? { ...b, ...patch } : b)),
      });
    },
    [customBlocks, onChange, pushHistory]
  );

  const deleteCustomBlock = useCallback(
    (id: string) => {
      pushHistory();
      onChange({
        customBlocks: (customBlocks || []).filter((b) => b.id !== id),
      });
      if (selectedBlockId === id) setSelectedBlockId(null);
    },
    [customBlocks, onChange, selectedBlockId, pushHistory]
  );

  const restoreHidden = useCallback(
    (path: string) => {
      if (!elementEdits || !elementEdits[path]) return;
      pushHistory();
      const { hidden: _hidden, ...rest } = elementEdits[path];
      const next = { ...elementEdits };
      if (Object.keys(rest).length === 0) {
        delete next[path];
      } else {
        next[path] = rest;
      }
      onChange({ elementEdits: next });
    },
    [elementEdits, onChange, pushHistory]
  );

  const restoreAllHidden = useCallback(() => {
    if (!elementEdits) return;
    pushHistory();
    const next: Record<string, VisualElementEdit> = {};
    for (const [k, v] of Object.entries(elementEdits)) {
      const { hidden: _h, ...rest } = v;
      if (Object.keys(rest).length > 0) next[k] = rest;
    }
    onChange({ elementEdits: next });
  }, [elementEdits, onChange, pushHistory]);

  const hiddenPaths = useMemo(
    () =>
      Object.entries(elementEdits || {})
        .filter(([, v]) => Boolean(v?.hidden))
        .map(([k]) => k),
    [elementEdits]
  );

  const selectedCustomBlock = useMemo(
    () => (customBlocks || []).find((b) => b.id === selectedBlockId) || null,
    [customBlocks, selectedBlockId]
  );

  const clearSelection = useCallback(() => {
    setSelectedPath(null);
    setSelectedBlockId(null);
    setSelectedInfo(null);
  }, []);

  return {
    pages,
    selectedPath,
    selectedInfo,
    selectedEdit: selectedPath ? elementEdits?.[selectedPath] : undefined,
    selectedBlockId,
    selectedCustomBlock,
    hiddenPaths,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo,
    redo,
    clearSelection,
    setSelectedBlockId: (id: string | null) => {
      setSelectedBlockId(id);
      if (id) {
        setSelectedPath(null);
        setSelectedInfo(null);
        onElementSelected?.();
      }
    },
    handlePreviewClick,
    handlePreviewInput,
    handlePreviewPaste,
    updateElementEdit,
    resetElementEdit,
    selectParentBox,
    addCustomBlock,
    duplicateAsCustomBlock,
    updateCustomBlock,
    deleteCustomBlock,
    restoreHidden,
    restoreAllHidden,
  };
}
