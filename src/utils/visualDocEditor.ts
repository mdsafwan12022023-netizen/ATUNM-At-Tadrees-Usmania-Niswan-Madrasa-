import { VisualElementEdit } from '../types/erp';

export interface SelectedElementInfo {
  path: string;
  pageIndex: number;
  kind: 'text' | 'image' | 'box';
  canInlineText: boolean;
  labelBn: string;
  labelEn: string;
  currentText: string;
  computedFontSizePx: number;
  computedColor: string;
  computedBgColor: string;
  computedFontWeight: string;
  computedFontStyle: string;
  computedTextDecoration: string;
  computedTextAlign: 'left' | 'center' | 'right' | 'justify';
  computedLineHeight: number;
  computedImageWidthPx: number;
}

const INLINE_TEXT_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'SPAN',
  'LI',
  'TD',
  'TH',
  'STRONG',
  'EM',
  'B',
  'I',
  'U',
  'SMALL',
  'LABEL',
  'A',
]);

const INLINE_SAFE_CHILD_TAGS = new Set(['BR', 'SPAN', 'STRONG', 'EM', 'B', 'I', 'U', 'SMALL']);

interface OriginalElementSnapshot {
  hadTextSaved: boolean;
  originalHtml: string;
  originalSrc?: string;
  inlineStyles: Record<string, string>;
}

const originalSnapshots = new WeakMap<HTMLElement, OriginalElementSnapshot>();

const MANAGED_STYLE_PROPS = [
  'fontSize',
  'fontWeight',
  'fontStyle',
  'textDecoration',
  'textAlign',
  'lineHeight',
  'letterSpacing',
  'color',
  'backgroundColor',
  'background',
  'borderColor',
  'borderWidth',
  'borderStyle',
  'borderRadius',
  'padding',
  'width',
  'height',
  'transform',
  'display',
  'whiteSpace',
] as const;

function captureOriginalSnapshot(el: HTMLElement): OriginalElementSnapshot {
  const existing = originalSnapshots.get(el);
  if (existing) return existing;
  const inlineStyles: Record<string, string> = {};
  for (const prop of MANAGED_STYLE_PROPS) {
    inlineStyles[prop] = el.style[prop] || '';
  }
  const snap: OriginalElementSnapshot = {
    hadTextSaved: false,
    originalHtml: el.innerHTML,
    originalSrc: el.tagName === 'IMG' ? (el as HTMLImageElement).src : undefined,
    inlineStyles,
  };
  originalSnapshots.set(el, snap);
  return snap;
}

export function restoreElementSnapshot(el: HTMLElement): void {
  const snap = originalSnapshots.get(el);
  if (!snap) return;
  if (snap.hadTextSaved && el.innerHTML !== snap.originalHtml) {
    el.innerHTML = snap.originalHtml;
    snap.hadTextSaved = false;
  }
  if (el.tagName === 'IMG' && snap.originalSrc !== undefined) {
    const img = el as HTMLImageElement;
    if (img.src !== snap.originalSrc) img.src = snap.originalSrc;
  }
  for (const prop of MANAGED_STYLE_PROPS) {
    el.style[prop] = snap.inlineStyles[prop] || '';
  }
}

export function rgbToHex(cssColor: string): string {
  if (!cssColor || cssColor === 'transparent') return 'transparent';
  const match = cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!match) {
    if (cssColor.startsWith('#')) return cssColor;
    return '#000000';
  }
  const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;
  if (alpha === 0) return 'transparent';
  const r = Math.min(255, Math.max(0, Number(match[1]))).toString(16).padStart(2, '0');
  const g = Math.min(255, Math.max(0, Number(match[2]))).toString(16).padStart(2, '0');
  const b = Math.min(255, Math.max(0, Number(match[3]))).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

export function getPagesFromContainer(container: HTMLElement): HTMLElement[] {
  const docPages = Array.from(container.querySelectorAll('.doc-page')) as HTMLElement[];
  if (docPages.length > 0) return docPages;
  const first = container.firstElementChild as HTMLElement | null;
  return first ? [first] : [];
}

function getStructuralChildren(parent: Element): HTMLElement[] {
  return Array.from(parent.children).filter(
    (ch): ch is HTMLElement =>
      ch instanceof HTMLElement &&
      !ch.classList.contains('ve-custom-block') &&
      !ch.classList.contains('ve-editor-chrome')
  );
}

export function computeElementPath(el: HTMLElement, pageEl: HTMLElement, pageIndex: number): string {
  if (el === pageEl) return `p${pageIndex}:root`;
  const indices: number[] = [];
  let cur: HTMLElement | null = el;
  while (cur && cur !== pageEl) {
    const parent: HTMLElement | null = cur.parentElement;
    if (!parent) break;
    const siblings = getStructuralChildren(parent);
    const idx = siblings.indexOf(cur);
    if (idx < 0) return '';
    indices.unshift(idx);
    cur = parent;
  }
  if (cur !== pageEl) return '';
  return `p${pageIndex}:${indices.join('.')}`;
}

export function resolveElementByPath(container: HTMLElement, path: string): HTMLElement | null {
  const m = path.match(/^p(\d+):(.+)$/);
  if (!m) return null;
  const pageIdx = Number(m[1]);
  const pages = getPagesFromContainer(container);
  const pageEl = pages[pageIdx];
  if (!pageEl) return null;
  if (m[2] === 'root') return pageEl;
  const parts = m[2].split('.').map(Number);
  let cur: HTMLElement = pageEl;
  for (const idx of parts) {
    const children = getStructuralChildren(cur);
    if (!children[idx]) return null;
    cur = children[idx];
  }
  return cur;
}

export function canElementInlineEditText(el: HTMLElement): boolean {
  if (el.tagName === 'IMG' || el.tagName === 'TABLE' || el.tagName === 'TBODY' || el.tagName === 'THEAD' || el.tagName === 'TR') {
    return false;
  }
  if (el.children.length === 0) {
    return true;
  }
  const childArr = Array.from(el.children);
  if (childArr.every((c) => INLINE_SAFE_CHILD_TAGS.has(c.tagName))) {
    return true;
  }
  return false;
}

export function classifyElementKind(el: HTMLElement): 'text' | 'image' | 'box' {
  if (el.tagName === 'IMG') return 'image';
  if (INLINE_TEXT_TAGS.has(el.tagName)) return 'text';
  if (el.children.length === 0 && (el.textContent || '').trim().length > 0) return 'text';
  return 'box';
}

export function getElementLabels(el: HTMLElement, kind: 'text' | 'image' | 'box'): { labelBn: string; labelEn: string } {
  if (kind === 'image') return { labelBn: 'ছবি / লোগো', labelEn: 'Image / Logo' };
  const tag = el.tagName;
  if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
    return { labelBn: 'শিরোনাম', labelEn: 'Heading' };
  }
  if (tag === 'LI') return { labelBn: 'তালিকা সারি', labelEn: 'List Item' };
  if (tag === 'TD' || tag === 'TH') return { labelBn: 'টেবিল ঘর', labelEn: 'Table Cell' };
  if (kind === 'text') return { labelBn: 'লেখা / অনুচ্ছেদ', labelEn: 'Text / Line' };
  return { labelBn: 'বক্স / কার্ড', labelEn: 'Box / Container' };
}

export function inspectElement(
  el: HTMLElement,
  path: string,
  pageIndex: number
): SelectedElementInfo {
  const kind = classifyElementKind(el);
  const { labelBn, labelEn } = getElementLabels(el, kind);
  const cs = window.getComputedStyle(el);
  const fontSizePx = Math.round(parseFloat(cs.fontSize) || 13);
  const lhRaw = parseFloat(cs.lineHeight);
  const computedLineHeight =
    Number.isFinite(lhRaw) && fontSizePx > 0
      ? Number((lhRaw / fontSizePx).toFixed(2))
      : 1.45;
  const alignRaw = cs.textAlign;
  const computedTextAlign: SelectedElementInfo['computedTextAlign'] =
    alignRaw === 'center' || alignRaw === 'right' || alignRaw === 'justify' ? alignRaw : 'left';

  return {
    path,
    pageIndex,
    kind,
    canInlineText: canElementInlineEditText(el),
    labelBn,
    labelEn,
    currentText: el.innerText || el.textContent || '',
    computedFontSizePx: fontSizePx,
    computedColor: rgbToHex(cs.color),
    computedBgColor: rgbToHex(cs.backgroundColor),
    computedFontWeight: cs.fontWeight || '400',
    computedFontStyle: cs.fontStyle || 'normal',
    computedTextDecoration: cs.textDecorationLine || 'none',
    computedTextAlign,
    computedLineHeight,
    computedImageWidthPx: Math.round(el.getBoundingClientRect().width || parseFloat(cs.width) || 64),
  };
}

export function findEditableTarget(
  rawTarget: EventTarget | null,
  container: HTMLElement
): { el: HTMLElement; path: string; pageIndex: number } | null {
  if (!(rawTarget instanceof Element)) return null;
  if (rawTarget.closest('.ve-editor-chrome') || rawTarget.closest('.ve-custom-block') || rawTarget.closest('[data-no-edit="true"]')) {
    return null;
  }

  let cur: Element | null = rawTarget;
  // Walk out of SVG internals to find a selectable HTML container (avoid picking invisible background SVGs)
  while (cur && cur instanceof SVGElement) {
    cur = cur.parentElement;
  }
  if (!(cur instanceof HTMLElement) || !container.contains(cur)) return null;

  const pages = getPagesFromContainer(container);
  let matchedPageIdx = -1;
  let matchedPageEl: HTMLElement | null = null;
  for (let i = 0; i < pages.length; i++) {
    if (pages[i].contains(cur)) {
      matchedPageIdx = i;
      matchedPageEl = pages[i];
      break;
    }
  }
  if (!matchedPageEl || matchedPageIdx < 0) return null;

  // Avoid selecting the outer .doc-page root on accidental background click if there's an inner card
  if (cur === matchedPageEl) return null;

  const path = computeElementPath(cur, matchedPageEl, matchedPageIdx);
  if (!path) return null;
  return { el: cur, path, pageIndex: matchedPageIdx };
}

export function findParentBoxTarget(
  el: HTMLElement,
  container: HTMLElement
): { el: HTMLElement; path: string; pageIndex: number } | null {
  const pages = getPagesFromContainer(container);
  let pageIdx = -1;
  let pageEl: HTMLElement | null = null;
  for (let i = 0; i < pages.length; i++) {
    if (pages[i].contains(el)) {
      pageIdx = i;
      pageEl = pages[i];
      break;
    }
  }
  if (!pageEl || pageIdx < 0) return null;

  const parent = el.parentElement;
  if (!parent || parent === pageEl || !pageEl.contains(parent)) return null;
  const path = computeElementPath(parent, pageEl, pageIdx);
  if (!path) return null;
  return { el: parent, path, pageIndex: pageIdx };
}

export function applyVisualEditsToContainer(
  container: HTMLElement,
  edits: Record<string, VisualElementEdit> | undefined,
  selectedPath: string | null,
  editingActive: boolean
): void {
  const pages = getPagesFromContainer(container);
  pages.forEach((p) => {
    if (window.getComputedStyle(p).position === 'static') {
      p.style.position = 'relative';
    }
  });

  // Clear previous selection & contentEditable attributes cleanly
  const prevSelected = container.querySelectorAll('[data-ve-selected="true"]');
  prevSelected.forEach((node) => {
    node.removeAttribute('data-ve-selected');
    if (node instanceof HTMLElement && node.isContentEditable) {
      node.removeAttribute('contenteditable');
    }
  });
  const prevEditable = container.querySelectorAll('[contenteditable="true"]');
  prevEditable.forEach((node) => {
    if (node instanceof HTMLElement && !node.closest('.ve-custom-block')) {
      node.removeAttribute('contenteditable');
    }
  });

  // Track elements touched earlier so removed edits restore cleanly
  const prevModified = container.querySelectorAll('[data-ve-edited="true"]');
  const safeEdits = edits || {};
  prevModified.forEach((node) => {
    if (node instanceof HTMLElement) {
      const p = node.getAttribute('data-ve-path');
      if (!p || !safeEdits[p]) {
        restoreElementSnapshot(node);
        node.removeAttribute('data-ve-edited');
        node.removeAttribute('data-ve-path');
      }
    }
  });

  // Apply all active edits
  for (const [path, edit] of Object.entries(safeEdits)) {
    const el = resolveElementByPath(container, path);
    if (!el) continue;

    const snap = captureOriginalSnapshot(el);
    el.setAttribute('data-ve-edited', 'true');
    el.setAttribute('data-ve-path', path);

    // Restore baseline before re-applying specific fields so clearing a single property reverts cleanly
    for (const prop of MANAGED_STYLE_PROPS) {
      el.style[prop] = snap.inlineStyles[prop] || '';
    }

    if (edit.text !== undefined) {
      snap.hadTextSaved = true;
      if (document.activeElement !== el) {
        const current = el.innerText ?? el.textContent ?? '';
        if (current !== edit.text) {
          el.textContent = edit.text;
        }
      }
      if (edit.text.includes('\n')) {
        el.style.whiteSpace = 'pre-wrap';
      }
    } else if (snap.hadTextSaved) {
      el.innerHTML = snap.originalHtml;
      snap.hadTextSaved = false;
    }

    if (el.tagName === 'IMG') {
      const img = el as HTMLImageElement;
      if (edit.imageSrc) {
        img.src = edit.imageSrc;
      } else if (snap.originalSrc && img.src !== snap.originalSrc) {
        img.src = snap.originalSrc;
      }
      if (edit.imageWidthPx !== undefined) {
        img.style.width = `${edit.imageWidthPx}px`;
        img.style.height = 'auto';
      }
    }

    if (edit.fontSizePx !== undefined) el.style.fontSize = `${edit.fontSizePx}px`;
    if (edit.fontWeight !== undefined) el.style.fontWeight = edit.fontWeight;
    if (edit.fontStyle !== undefined) el.style.fontStyle = edit.fontStyle;
    if (edit.textDecoration !== undefined) el.style.textDecoration = edit.textDecoration;
    if (edit.textAlign !== undefined) el.style.textAlign = edit.textAlign;
    if (edit.lineHeight !== undefined) el.style.lineHeight = String(edit.lineHeight);
    if (edit.letterSpacingPx !== undefined) el.style.letterSpacing = `${edit.letterSpacingPx}px`;
    if (edit.color) el.style.color = edit.color;
    if (edit.bgColor) {
      el.style.background = edit.bgColor === 'transparent' ? 'transparent' : edit.bgColor;
      el.style.backgroundColor = edit.bgColor === 'transparent' ? 'transparent' : edit.bgColor;
    }
    if (edit.borderColor) el.style.borderColor = edit.borderColor;
    if (edit.borderWidthPx !== undefined) {
      el.style.borderWidth = `${edit.borderWidthPx}px`;
      if (edit.borderWidthPx > 0 && window.getComputedStyle(el).borderStyle === 'none') {
        el.style.borderStyle = 'solid';
      }
    }
    if (edit.borderRadiusPx !== undefined) el.style.borderRadius = `${edit.borderRadiusPx}px`;
    if (edit.paddingPx !== undefined) el.style.padding = `${edit.paddingPx}px`;
    if (edit.offsetX || edit.offsetY) {
      el.style.transform = `translate(${edit.offsetX || 0}px, ${edit.offsetY || 0}px)`;
    }
    if (edit.hidden) {
      el.style.display = 'none';
    }
  }

  // Mark currently selected element for interactive editing
  if (editingActive && selectedPath) {
    const selEl = resolveElementByPath(container, selectedPath);
    if (selEl) {
      selEl.setAttribute('data-ve-selected', 'true');
      if (canElementInlineEditText(selEl)) {
        selEl.contentEditable = 'true';
        selEl.style.whiteSpace = selEl.style.whiteSpace || 'pre-wrap';
      }
    }
  }
}
