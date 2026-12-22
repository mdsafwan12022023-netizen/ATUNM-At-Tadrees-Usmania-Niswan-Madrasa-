import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import CryptoJS from 'crypto-js';

export async function compressImageFile(
  file: File | Blob,
  maxWidth = 600,
  quality = 0.75,
  rotationDeg = 0
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);

        const rad = (rotationDeg * Math.PI) / 180;
        const swap = rotationDeg % 180 !== 0;
        canvas.width = swap ? targetH : targetW;
        canvas.height = swap ? targetW : targetH;

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(rad);
        ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);

        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function rotateDataUrl(dataUrl: string, rotationDeg = 90): Promise<string> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return compressImageFile(blob, 700, 0.8, rotationDeg);
}

export async function extractDominantColorsFromImage(dataUrl: string): Promise<{
  primary: string;
  secondary: string;
  background: string;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 24;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ primary: '#0f766e', secondary: '#0369a1', background: '#f8fafc' });
        return;
      }
      ctx.drawImage(img, 0, 0, 24, 24);
      const data = ctx.getImageData(0, 0, 24, 24).data;
      let r1 = 0, g1 = 0, b1 = 0, c1 = 0;
      let r2 = 0, g2 = 0, b2 = 0, c2 = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < 160) {
          r1 += r; g1 += g; b1 += b; c1++;
        } else {
          r2 += r; g2 += g; b2 += b; c2++;
        }
      }
      const toHex = (r: number, g: number, b: number) =>
        '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

      const primary = c1 > 0 ? toHex(r1 / c1, g1 / c1, b1 / c1) : '#0f766e';
      const secondary = c2 > 0 ? toHex(r2 / c2, g2 / c2, b2 / c2) : '#0369a1';
      resolve({ primary, secondary, background: '#f8fafc' });
    };
    img.onerror = () => resolve({ primary: '#0f766e', secondary: '#0369a1', background: '#f8fafc' });
    img.src = dataUrl;
  });
}

const fontCssCache = new Map<string, string>();

function extractActiveFontFamilies(element?: HTMLElement): string[] {
  const names = new Set<string>([
    'hind siliguri',
    'noto sans bengali',
    'noto sans arabic',
    'plus jakarta sans',
  ]);
  if (typeof document !== 'undefined') {
    const varStack = getComputedStyle(document.documentElement).getPropertyValue('--erp-font-family') || '';
    const elStack = element ? getComputedStyle(element).fontFamily || '' : '';
    const combined = `${varStack},${elStack}`;
    combined.split(',').forEach((part) => {
      const cleaned = part.replace(/['"]/g, '').trim().toLowerCase();
      if (cleaned && !['sans-serif', 'serif', 'monospace', 'system-ui', 'ui-sans-serif'].includes(cleaned)) {
        names.add(cleaned);
      }
    });
  }
  return Array.from(names).sort();
}

function getResolvedFontStack(element?: HTMLElement): string {
  if (typeof document === 'undefined') {
    return "'Hind Siliguri', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif";
  }
  const varStack = getComputedStyle(document.documentElement).getPropertyValue('--erp-font-family').trim();
  const elStack = element ? getComputedStyle(element).fontFamily.trim() : '';
  if (elStack && !elStack.includes('var(')) return elStack;
  if (varStack) return varStack;
  return "'Hind Siliguri', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif";
}

async function fetchFontAsDataUrl(fontUrl: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(fontUrl, { mode: 'cors', signal: controller.signal });
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function getSafeFontEmbedCSS(element?: HTMLElement): Promise<string> {
  const resolvedFontStack = getResolvedFontStack(element);
  const rootVarRule = `:root, * { --erp-font-family: ${resolvedFontStack}; }`;

  try {
    if (typeof document === 'undefined' || !document.styleSheets) {
      return rootVarRule;
    }
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return rootVarRule;
    }

    const activeFamilies = extractActiveFontFamilies(element);
    const cacheKey = `${activeFamilies.join('|')}::${resolvedFontStack}`;
    const cached = fontCssCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const fontFaceChunks: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList | null = null;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        if (rule.type === CSSRule.FONT_FACE_RULE) {
          const text = rule.cssText;
          const famMatch = text.match(/font-family:\s*(['"]?)([^;'"]+)\1/i);
          const famName = famMatch?.[2]?.trim().toLowerCase() || '';
          if (!famName || activeFamilies.includes(famName)) {
            fontFaceChunks.push(text);
          }
        }
      }
    }

    if (fontFaceChunks.length === 0) {
      return rootVarRule;
    }

    const inlinedChunks: string[] = [];
    const batchSize = 8;
    for (let i = 0; i < fontFaceChunks.length; i += batchSize) {
      const batch = fontFaceChunks.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (cssRuleText) => {
          const urlMatches = Array.from(cssRuleText.matchAll(/url\((['"]?)(https?:\/\/[^'")]+)\1\)/g));
          if (urlMatches.length === 0) return cssRuleText;
          let nextCss = cssRuleText;
          for (const match of urlMatches) {
            const fullMatch = match[0];
            const fontUrl = match[2];
            const dataUrl = await fetchFontAsDataUrl(fontUrl);
            if (!dataUrl) return '';
            nextCss = nextCss.replace(fullMatch, `url("${dataUrl}")`);
          }
          return nextCss;
        })
      );
      inlinedChunks.push(...results.filter(Boolean));
    }

    const finalCss = [rootVarRule, ...inlinedChunks].join('\n');
    if (inlinedChunks.length > 0) {
      fontCssCache.set(cacheKey, finalCss);
    }
    return finalCss;
  } catch {
    return rootVarRule;
  }
}

async function waitForImagesReady(element: HTMLElement): Promise<void> {
  const imgs = Array.from(element.querySelectorAll('img'));
  if (!imgs.length) return;
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 3000);
        });
      }
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
    })
  );
}

export async function exportElementAsPng(element: HTMLElement, fileName: string, pixelRatio = 3): Promise<void> {
  await waitForImagesReady(element);
  const fontEmbedCSS = await getSafeFontEmbedCSS(element);
  const resolvedFontFamily = getResolvedFontStack(element);
  const captureWidth = Math.max(element.scrollWidth, element.offsetWidth);
  const captureHeight = Math.max(element.scrollHeight, element.offsetHeight);
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio,
    backgroundColor: '#ffffff',
    width: captureWidth || undefined,
    height: captureHeight || undefined,
    style: {
      margin: '0',
      marginLeft: '0',
      marginRight: '0',
      marginInline: '0',
      position: 'relative',
      left: '0',
      top: '0',
      boxSizing: 'border-box',
      transform: 'none',
      fontFamily: resolvedFontFamily,
    },
    cacheBust: false,
    skipFonts: true,
    fontEmbedCSS,
  });
  const link = document.createElement('a');
  link.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  link.href = dataUrl;
  link.click();
}

export async function exportElementsAsPdf(
  elements: HTMLElement[],
  fileName: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
  fullBleed = false
): Promise<void> {
  if (!elements.length) return;
  await Promise.all(elements.map((el) => waitForImagesReady(el)));
  const fontEmbedCSS = await getSafeFontEmbedCSS(elements[0]);
  const resolvedFontFamily = getResolvedFontStack(elements[0]);
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = fullBleed ? 0 : 8;

  for (let i = 0; i < elements.length; i++) {
    if (i > 0) pdf.addPage();
    const el = elements[i];
    const captureWidth = Math.max(el.scrollWidth, el.offsetWidth);
    const captureHeight = Math.max(el.scrollHeight, el.offsetHeight);
    const dataUrl = await toPng(el, {
      quality: 1,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      width: captureWidth || undefined,
      height: captureHeight || undefined,
      style: {
        margin: '0',
        marginLeft: '0',
        marginRight: '0',
        marginInline: '0',
        position: 'relative',
        left: '0',
        top: '0',
        boxSizing: 'border-box',
        transform: 'none',
        fontFamily: resolvedFontFamily,
      },
      cacheBust: false,
      skipFonts: true,
      fontEmbedCSS,
    });
    const imgProps = pdf.getImageProperties(dataUrl);
    const ratio = Math.min((pageWidth - margin) / imgProps.width, (pageHeight - margin) / imgProps.height);
    const w = imgProps.width * ratio;
    const h = imgProps.height * ratio;
    const x = (pageWidth - w) / 2;
    const y = (pageHeight - h) / 2;
    pdf.addImage(dataUrl, 'PNG', x, y, w, h, undefined, 'FAST');
  }

  pdf.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

export function encryptBackupPayload(payload: unknown, passphrase: string): string {
  const json = JSON.stringify({
    version: '1.0.0',
    app: 'AT_TADREES_ERP',
    exportedAt: new Date().toISOString(),
    data: payload,
  });
  const checksum = CryptoJS.SHA256(json).toString();
  const encrypted = CryptoJS.AES.encrypt(json, passphrase).toString();
  return JSON.stringify({
    format: 'ATUNM_ENCRYPTED_BACKUP',
    version: '1.0.0',
    checksum,
    ciphertext: encrypted,
  });
}

export function decryptBackupPayload(
  rawFileText: string,
  passphrase: string
): { valid: boolean; data?: Record<string, unknown>; exportedAt?: string; error?: string } {
  try {
    const outer = JSON.parse(rawFileText) as {
      format?: string;
      version?: string;
      checksum?: string;
      ciphertext?: string;
    };
    if (outer.format !== 'ATUNM_ENCRYPTED_BACKUP' || !outer.ciphertext || !outer.checksum) {
      return { valid: false, error: 'Invalid backup file format.' };
    }
    const bytes = CryptoJS.AES.decrypt(outer.ciphertext, passphrase);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    if (!decrypted) {
      return { valid: false, error: 'Incorrect decryption passphrase or corrupted file.' };
    }
    const computed = CryptoJS.SHA256(decrypted).toString();
    if (computed !== outer.checksum) {
      return { valid: false, error: 'Integrity checksum mismatch.' };
    }
    const parsed = JSON.parse(decrypted) as { exportedAt?: string; data?: Record<string, unknown> };
    return { valid: true, data: parsed.data, exportedAt: parsed.exportedAt };
  } catch {
    return { valid: false, error: 'Failed to parse or decrypt backup package.' };
  }
}

export function encryptBiometricSignature(signatureVector: number[], secretKey: string): string {
  return CryptoJS.AES.encrypt(JSON.stringify(signatureVector), secretKey).toString();
}

export function decryptBiometricSignature(cipher: string, secretKey: string): number[] | null {
  try {
    const bytes = CryptoJS.AES.decrypt(cipher, secretKey);
    const text = bytes.toString(CryptoJS.enc.Utf8);
    if (!text) return null;
    return JSON.parse(text) as number[];
  } catch {
    return null;
  }
}

function resolveLocaleForLang(lang: string): string {
  const clean = (lang || 'bn').toLowerCase();
  if (clean === 'bn') return 'bn-BD';
  if (clean === 'en') return 'en-US';
  if (clean === 'ar') return 'ar-SA';
  if (clean === 'ur') return 'ur-PK';
  if (clean === 'hi') return 'hi-IN';
  if (clean === 'fa') return 'fa-IR';
  return clean;
}

export function formatCurrency(amount: number, lang: string = 'bn'): string {
  const num = Number.isFinite(amount) ? amount : 0;
  if (lang === 'bn') {
    return `৳ ${num.toLocaleString('bn-BD')}`;
  }
  if (lang === 'en' || lang === 'en-GB') {
    return `BDT ${num.toLocaleString('en-US')}`;
  }
  try {
    return `৳ ${new Intl.NumberFormat(resolveLocaleForLang(lang)).format(num)}`;
  } catch {
    return `BDT ${num.toLocaleString('en-US')}`;
  }
}

export function toBanglaDigits(input: string | number): string {
  const map: Record<string, string> = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  };
  return String(input).replace(/[0-9]/g, (d) => map[d] || d);
}

export function toEnglishDigits(input: string | number): string {
  const map: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  };
  return String(input).replace(/[০-৯٠-٩]/g, (d) => map[d] || d);
}

export function toArabicDigits(input: string | number): string {
  const map: Record<string, string> = {
    '0': '٠', '1': '١', '2': '٢', '3': '٣', '4': '٤',
    '5': '٥', '6': '٦', '7': '٧', '8': '٨', '9': '٩',
  };
  return toEnglishDigits(input).replace(/[0-9]/g, (d) => map[d] || d);
}

export function normalizeStudentId(input: string | undefined | null): string {
  return toEnglishDigits(String(input || ''))
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();
}

export function canonicalStudentIdKey(input: string | undefined | null): string {
  return normalizeStudentId(input).replace(/[^A-Z0-9]/g, '');
}

export function matchStudentById<T extends { studentId: string; isDeleted?: boolean }>(
  students: T[],
  rawInputId: string | undefined | null
): T | undefined {
  const active = students.filter((s) => !s.isDeleted);
  const norm = normalizeStudentId(rawInputId);
  const canon = canonicalStudentIdKey(rawInputId);
  if (!norm && !canon) return undefined;

  const exact = active.find((s) => normalizeStudentId(s.studentId) === norm);
  if (exact) return exact;

  const stripped = active.find((s) => canonicalStudentIdKey(s.studentId) === canon);
  if (stripped) return stripped;

  if (canon.length >= 4) {
    const suffixMatches = active.filter((s) => canonicalStudentIdKey(s.studentId).endsWith(canon));
    if (suffixMatches.length === 1) return suffixMatches[0];
  }
  return undefined;
}

export function formatNumberByLang(input: string | number, lang: string = 'bn'): string {
  if (lang === 'bn') return toBanglaDigits(input);
  const base = (lang || '').toLowerCase().split('-')[0];
  if (base === 'ar' || base === 'fa') return toArabicDigits(input);
  return toEnglishDigits(input);
}

export function localizeDateStr(dateStr: string | undefined, lang: string = 'bn'): string {
  if (!dateStr) return '-';
  const raw = String(dateStr).slice(0, 10);
  if (lang === 'bn') {
    const parts = raw.split('-');
    if (parts.length === 3) {
      return toBanglaDigits(`${parts[2]}-${parts[1]}-${parts[0]}`);
    }
    return toBanglaDigits(raw);
  }
  const parts = raw.split('-');
  if (parts.length === 3) {
    return formatNumberByLang(`${parts[2]}-${parts[1]}-${parts[0]}`, lang);
  }
  return formatNumberByLang(raw, lang);
}

export function formatPaymentMethodLabel(method: string | undefined, lang: string = 'bn'): string {
  const val = (method || '').trim();
  if (!val) return lang === 'bn' ? 'নগদ' : 'Cash';
  const normalized = val.toLowerCase();
  if (normalized === 'cash' || normalized === 'নগদ') return lang === 'bn' ? 'নগদ' : 'Cash';
  if (normalized === 'bkash' || normalized === 'বিকাশ') return lang === 'bn' ? 'বিকাশ' : 'bKash';
  if (normalized === 'nagad' || normalized === 'নগদ (মোবাইল)') return lang === 'bn' ? 'নগদ (মোবাইল)' : 'Nagad';
  if (normalized === 'rocket' || normalized === 'রকেট') return lang === 'bn' ? 'রকেট' : 'Rocket';
  if (normalized === 'bank transfer' || normalized === 'ব্যাংক ট্রান্সফার')
    return lang === 'bn' ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer';
  if (normalized === 'other' || normalized === 'অন্যান্য') return lang === 'bn' ? 'অন্যান্য' : 'Other';
  return val;
}

const MONTH_NAME_MAP: Record<string, { index: number; bn: string; en: string }> = {
  january: { index: 0, bn: 'জানুয়ারি', en: 'January' },
  february: { index: 1, bn: 'ফেব্রুয়ারি', en: 'February' },
  march: { index: 2, bn: 'মার্চ', en: 'March' },
  april: { index: 3, bn: 'এপ্রিল', en: 'April' },
  may: { index: 4, bn: 'মে', en: 'May' },
  june: { index: 5, bn: 'জুন', en: 'June' },
  july: { index: 6, bn: 'জুলাই', en: 'July' },
  august: { index: 7, bn: 'আগস্ট', en: 'August' },
  september: { index: 8, bn: 'সেপ্টেম্বর', en: 'September' },
  october: { index: 9, bn: 'অক্টোবর', en: 'October' },
  november: { index: 10, bn: 'নভেম্বর', en: 'November' },
  december: { index: 11, bn: 'ডিসেম্বর', en: 'December' },
};

export function localizeMonthLabel(monthVal: string | undefined, lang: string = 'bn'): string {
  const raw = (monthVal || '').trim();
  if (!raw) return '-';
  const match = MONTH_NAME_MAP[raw.toLowerCase()];
  if (match) {
    if (lang === 'bn') return match.bn;
    if (lang === 'en' || lang === 'en-GB') return match.en;
    try {
      return new Intl.DateTimeFormat(resolveLocaleForLang(lang), { month: 'long' }).format(
        new Date(2026, match.index, 1)
      );
    } catch {
      return match.en;
    }
  }
  return raw;
}

const BN_TO_EN_CHAR_MAP: Record<string, string> = {
  'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'ee', 'উ': 'u', 'ঊ': 'oo', 'ঋ': 'ri',
  'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'া': 'a', 'ি': 'i', 'ী': 'ee', 'ু': 'u', 'ূ': 'oo', 'ৃ': 'ri',
  'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
  'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
  'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
  'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y',
  'ৎ': 't', 'ং': 'ng', 'ঃ': 'h', 'ঁ': '', '্': '',
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  '।': '.',
};

export function transliterateBnToEn(text: string): string {
  if (!text) return '';
  let out = '';
  for (const ch of text) {
    out += BN_TO_EN_CHAR_MAP[ch] ?? ch;
  }
  return out
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export function displayGeoName(raw: string, lang: string = 'bn'): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const parenMatch = s.match(/^(.+?)\s*\(([^)]+)\)$/);
  if (parenMatch) {
    return lang === 'bn' ? parenMatch[1].trim() : parenMatch[2].trim();
  }
  if (lang === 'bn') return s;
  return /[\u0980-\u09FF]/.test(s) ? transliterateBnToEn(s) : s;
}

export function numberToWordsEn(num: number): string {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'Zero Taka Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const helper = (val: number): string => {
    if (val < 20) return ones[val];
    if (val < 100) return tens[Math.floor(val / 10)] + (val % 10 ? ' ' + ones[val % 10] : '');
    if (val < 1000) return ones[Math.floor(val / 100)] + ' Hundred' + (val % 100 ? ' ' + helper(val % 100) : '');
    if (val < 100000) return helper(Math.floor(val / 1000)) + ' Thousand' + (val % 1000 ? ' ' + helper(val % 1000) : '');
    if (val < 10000000) return helper(Math.floor(val / 100000)) + ' Lakh' + (val % 100000 ? ' ' + helper(val % 100000) : '');
    return helper(Math.floor(val / 10000000)) + ' Crore' + (val % 10000000 ? ' ' + helper(val % 10000000) : '');
  };
  return `${helper(n)} Taka Only`;
}

export function numberToWordsBn(num: number): string {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'শূন্য টাকা মাত্র';
  const wordsUnder100 = [
    'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
    'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
    'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ',
    'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ',
    'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ',
    'পঞ্চাশ', 'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট',
    'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর',
    'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি',
    'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই',
    'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
  ];
  const helper = (val: number): string => {
    if (val === 0) return '';
    if (val < 100) return wordsUnder100[val];
    if (val < 1000) {
      const h = Math.floor(val / 100);
      const r = val % 100;
      return `${wordsUnder100[h]} শত${r ? ' ' + helper(r) : ''}`;
    }
    if (val < 100000) {
      const k = Math.floor(val / 1000);
      const r = val % 1000;
      return `${helper(k)} হাজার${r ? ' ' + helper(r) : ''}`;
    }
    if (val < 10000000) {
      const l = Math.floor(val / 100000);
      const r = val % 100000;
      return `${helper(l)} লক্ষ${r ? ' ' + helper(r) : ''}`;
    }
    const c = Math.floor(val / 10000000);
    const r = val % 10000000;
    return `${helper(c)} কোটি${r ? ' ' + helper(r) : ''}`;
  };
  return `${helper(n)} টাকা মাত্র`;
}

