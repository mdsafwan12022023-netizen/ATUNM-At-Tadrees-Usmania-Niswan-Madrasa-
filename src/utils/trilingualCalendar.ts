import { LanguageCode } from '../types/erp';

export const BANGLA_MONTHS = [
  { bn: 'বৈশাখ', en: 'Boishakh' },
  { bn: 'জ্যৈষ্ঠ', en: 'Joishtho' },
  { bn: 'আষাঢ়', en: 'Asharh' },
  { bn: 'শ্রাবণ', en: 'Srabon' },
  { bn: 'ভাদ্র', en: 'Bhadro' },
  { bn: 'আশ্বিন', en: 'Ashwin' },
  { bn: 'কার্তিক', en: 'Kartik' },
  { bn: 'অগ্রহায়ণ', en: 'Agrahayan' },
  { bn: 'পৌষ', en: 'Poush' },
  { bn: 'মাঘ', en: 'Magh' },
  { bn: 'ফাল্গুন', en: 'Falgun' },
  { bn: 'চৈত্র', en: 'Chaitro' },
];

export const HIJRI_MONTHS = [
  { ar: 'محرم', bn: 'মহররম', en: 'Muharram' },
  { ar: 'صفر', bn: 'সফর', en: 'Safar' },
  { ar: 'ربيع الأول', bn: 'রবিউল আউয়াল', en: 'Rabi al-Awwal' },
  { ar: 'ربيع الآخر', bn: 'রবিউস সানি', en: 'Rabi al-Thani' },
  { ar: 'جمادى الأولى', bn: 'জমাদিউল আউয়াল', en: 'Jumada al-Awwal' },
  { ar: 'جمادى الآخرة', bn: 'জমাদিউস সানি', en: 'Jumada al-Thani' },
  { ar: 'رجب', bn: 'রজব', en: 'Rajab' },
  { ar: 'شعبان', bn: 'শাবান', en: 'Shaban' },
  { ar: 'رمضان', bn: 'রমজান', en: 'Ramadan' },
  { ar: 'شوال', bn: 'শাওয়াল', en: 'Shawwal' },
  { ar: 'ذو القعدة', bn: 'জিলকদ', en: 'Dhu al-Qadah' },
  { ar: 'ذو الحجة', bn: 'জিলহজ', en: 'Dhu al-Hijjah' },
];

export const GREGORIAN_MONTHS = [
  { bn: 'জানুয়ারি', en: 'January' },
  { bn: 'ফেব্রুয়ারি', en: 'February' },
  { bn: 'মার্চ', en: 'March' },
  { bn: 'এপ্রিল', en: 'April' },
  { bn: 'মে', en: 'May' },
  { bn: 'জুন', en: 'June' },
  { bn: 'জুলাই', en: 'July' },
  { bn: 'আগস্ট', en: 'August' },
  { bn: 'সেপ্টেম্বর', en: 'September' },
  { bn: 'অক্টোবর', en: 'October' },
  { bn: 'নভেম্বর', en: 'November' },
  { bn: 'ডিসেম্বর', en: 'December' },
];

export const WEEKDAYS_SHORT = {
  bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ar: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toBnDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)] || d);
}

export function toArDigits(val: string | number): string {
  return String(val).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)] || d);
}

function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export interface BanglaDateInfo {
  day: number;
  monthIndex: number; // 0..11
  monthBn: string;
  monthEn: string;
  year: number;
}

/**
 * Revised Bangladesh Bangla Calendar (বঙ্গাব্দ, 2019 official standard):
 * 1 Boishakh = 14 April.
 * Months 1-5 (Boishakh..Bhadro) = 31 days.
 * Months 6-10 (Ashwin..Magh) = 30 days.
 * Falgun (month 11) = 29 days (30 in Gregorian leap year of `gregYear`).
 * Chaitro (month 12) = 30 days.
 */
export function getBanglaDate(date: Date): BanglaDateInfo {
  const gYear = date.getFullYear();
  const utcCurrent = Date.UTC(gYear, date.getMonth(), date.getDate());
  const utcApr14ThisYear = Date.UTC(gYear, 3, 14);

  const isBeforeNewYear = utcCurrent < utcApr14ThisYear;
  const startGregYear = isBeforeNewYear ? gYear - 1 : gYear;
  const banglaYear = startGregYear - 593;
  const utcStart = Date.UTC(startGregYear, 3, 14);
  let dayOffset = Math.floor((utcCurrent - utcStart) / 86400000);

  // Falgun falls in Feb/Mar of `startGregYear + 1`
  const falgunYear = startGregYear + 1;
  const monthLengths = [
    31, 31, 31, 31, 31, // Boishakh .. Bhadro
    30, 30, 30, 30, 30, // Ashwin .. Magh
    isGregorianLeapYear(falgunYear) ? 30 : 29, // Falgun
    30, // Chaitro
  ];

  let monthIndex = 0;
  while (monthIndex < 11 && dayOffset >= monthLengths[monthIndex]) {
    dayOffset -= monthLengths[monthIndex];
    monthIndex++;
  }

  return {
    day: dayOffset + 1,
    monthIndex,
    monthBn: BANGLA_MONTHS[monthIndex].bn,
    monthEn: BANGLA_MONTHS[monthIndex].en,
    year: banglaYear,
  };
}

export interface HijriDateInfo {
  day: number;
  monthIndex: number; // 0..11
  monthAr: string;
  monthBn: string;
  monthEn: string;
  year: number;
}

let cachedHijriFormatter: Intl.DateTimeFormat | null = null;
function getHijriFormatter(): Intl.DateTimeFormat {
  if (cachedHijriFormatter) return cachedHijriFormatter;
  try {
    cachedHijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  } catch {
    cachedHijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  }
  return cachedHijriFormatter;
}

export function getHijriDate(date: Date): HijriDateInfo {
  try {
    const parts = getHijriFormatter().formatToParts(date);
    const day = Number(parts.find((p) => p.type === 'day')?.value || 1);
    const monthNum = Number(parts.find((p) => p.type === 'month')?.value || 1);
    const yearStr = parts.find((p) => p.type === 'year')?.value || '1447';
    const year = Number(yearStr.replace(/[^0-9]/g, '')) || 1447;
    const monthIndex = Math.max(0, Math.min(11, monthNum - 1));
    const m = HIJRI_MONTHS[monthIndex];
    return {
      day,
      monthIndex,
      monthAr: m.ar,
      monthBn: m.bn,
      monthEn: m.en,
      year,
    };
  } catch {
    const m = HIJRI_MONTHS[0];
    return { day: 1, monthIndex: 0, monthAr: m.ar, monthBn: m.bn, monthEn: m.en, year: 1447 };
  }
}

export interface TrilingualDayInfo {
  isoDate: string;
  gregDay: number;
  gregMonthIndex: number;
  gregYear: number;
  weekdayIndex: number;
  bangla: BanglaDateInfo;
  hijri: HijriDateInfo;
}

export function getTrilingualMonthDays(year: number, monthIndex: number): TrilingualDayInfo[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const result: TrilingualDayInfo[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    const isoDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    result.push({
      isoDate,
      gregDay: d,
      gregMonthIndex: monthIndex,
      gregYear: year,
      weekdayIndex: dt.getDay(),
      bangla: getBanglaDate(dt),
      hijri: getHijriDate(dt),
    });
  }
  return result;
}

export function getTrilingualMonthHeaderSpan(days: TrilingualDayInfo[], lang: LanguageCode): {
  gregorianTitle: string;
  banglaSpan: string;
  hijriSpan: string;
  hijriArabicSpan: string;
} {
  if (!days.length) {
    return { gregorianTitle: '', banglaSpan: '', hijriSpan: '', hijriArabicSpan: '' };
  }
  const first = days[0];
  const last = days[days.length - 1];
  const gMonth = GREGORIAN_MONTHS[first.gregMonthIndex];
  let gregorianTitle =
    lang === 'bn'
      ? `${gMonth.bn} ${toBnDigits(first.gregYear)}`
      : `${gMonth.en} ${first.gregYear}`;
  if (lang !== 'bn' && lang !== 'en') {
    try {
      gregorianTitle = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(
        new Date(first.gregYear, first.gregMonthIndex, 1)
      );
    } catch {
      // keep English fallback
    }
  }

  const b1 = first.bangla;
  const b2 = last.bangla;
  const bMonth1 = lang === 'bn' ? b1.monthBn : b1.monthEn;
  const bMonth2 = lang === 'bn' ? b2.monthBn : b2.monthEn;
  const bYr1 = lang === 'bn' ? toBnDigits(b1.year) : String(b1.year);
  const bYr2 = lang === 'bn' ? toBnDigits(b2.year) : String(b2.year);
  const banglaSpan =
    b1.monthIndex === b2.monthIndex
      ? `${bMonth1} ${bYr1}`
      : b1.year === b2.year
      ? `${bMonth1}–${bMonth2} ${bYr1}`
      : `${bMonth1} ${bYr1}–${bMonth2} ${bYr2}`;

  const h1 = first.hijri;
  const h2 = last.hijri;
  const hMonth1 = lang === 'bn' ? h1.monthBn : h1.monthEn;
  const hMonth2 = lang === 'bn' ? h2.monthBn : h2.monthEn;
  const hYr1 = lang === 'bn' ? toBnDigits(h1.year) : String(h1.year);
  const hYr2 = lang === 'bn' ? toBnDigits(h2.year) : String(h2.year);
  const hijriSpan =
    h1.monthIndex === h2.monthIndex
      ? `${hMonth1} ${hYr1}`
      : h1.year === h2.year
      ? `${hMonth1}–${hMonth2} ${hYr1}`
      : `${hMonth1} ${hYr1}–${hMonth2} ${hYr2}`;

  const hijriArabicSpan =
    h1.monthIndex === h2.monthIndex
      ? `${h1.monthAr} ${toArDigits(h1.year)}`
      : h1.year === h2.year
      ? `${h1.monthAr}–${h2.monthAr} ${toArDigits(h1.year)}`
      : `${h1.monthAr} ${toArDigits(h1.year)}–${h2.monthAr} ${toArDigits(h2.year)}`;

  return { gregorianTitle, banglaSpan, hijriSpan, hijriArabicSpan };
}

/**
 * Generates an expanding lifetime range of academic sessions/years (never capped at 2027).
 */
export function generateLifetimeSessions(existing: string[] = [], startYear = 2022, yearsAhead = 15): string[] {
  const currentYear = new Date().getFullYear();
  const endYear = Math.max(currentYear + yearsAhead, 2040);
  const set = new Set<string>();
  for (let y = startYear; y <= endYear; y++) {
    set.add(String(y));
  }
  existing.forEach((s) => {
    if (s && s.trim()) set.add(s.trim());
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
