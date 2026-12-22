import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ClassItem,
  DocumentCustomConfig,
  ExamResult,
  FeeTransaction,
  GradeRule,
  InstitutionInfo,
  LanguageCode,
  StudentRecord,
} from '../types/erp';
import { MONTHS_LIST } from '../data/curriculumDefaults';
import { MadrasaLogoMark } from './SplashScreen';
import { useErp } from '../context/ErpContext';
import {
  displayGeoName,
  formatNumberByLang,
  formatPaymentMethodLabel,
  localizeDateStr,
  numberToWordsBn,
  numberToWordsEn,
} from '../utils/imageAndExport';
import { getBanglaDate, getHijriDate } from '../utils/trilingualCalendar';

function computeAgeLabel(
  dobStr: string | undefined,
  tr: (bnText: string, enText: string) => string,
  lang: LanguageCode,
): string {
  if (!dobStr) return tr('...... বছর', '...... yrs');
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return tr('...... বছর', '...... yrs');
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  if (age < 0 || age > 100) return tr('...... বছর', '...... yrs');
  return `${formatNumberByLang(age, lang)} ${tr('বছর', 'Years')}`;
}

function pxStyle(customPx?: number): React.CSSProperties | undefined {
  return customPx !== undefined ? { fontSize: `${customPx}px` } : undefined;
}

function scaleLogoSize(defaultSize: number, customLogoPx?: number): number {
  if (customLogoPx === undefined) return defaultSize;
  return Math.max(18, Math.round(defaultSize * (customLogoPx / 62)));
}

/* ============================================================================
   1. ADMISSION FORM TEMPLATE (2-Page A4 — Refined Arch & Formal Classic)
   ============================================================================ */
export const AdmissionFormTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'premium_arch'; // 'premium_arch' | 'formal_classic'
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0E2F56');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#0B6B53');
  const paperBg = design?.paperBg || (isFormal ? '#FFFFFF' : '#F8F5E6');
  const bandBg = isFormal ? '#F8FAFC' : '#E3DBB8';
  const bandBorder = isFormal ? '#CBD5E1' : '#C9BE8F';
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const tagline =
    design?.customTagline ||
    tr(
      'দ্বীনি ও আধুনিক শিক্ষায় সমন্বিত ব্যতিক্রমধর্মী যুগোপযোগী শিক্ষাপ্রতিষ্ঠান',
      'An Exemplary Blend of Islamic & Modern Education',
    );

  const stNameBn = student.nameBn || '-';
  const stNameEn = student.nameEn || student.nameBn || '-';
  const fNameBn = student.fatherNameBn || '-';
  const fNameEn = student.fatherNameEn || student.fatherNameBn || '-';
  const mNameBn = student.motherNameBn || '-';
  const mNameEn = student.motherNameEn || student.motherNameBn || '-';
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);

  // Trilingual session calculation
  const refDate = student.admissionDate ? new Date(student.admissionDate) : new Date();
  const safeDate = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const hijriYear = getHijriDate(safeDate).year;
  const banglaYear = getBanglaDate(safeDate).year;
  const gregSession = design?.customSession || student.session || String(safeDate.getFullYear());

  const formatGeoAddr = (addr?: StudentRecord['presentAddress']) => {
    if (!addr) return '';
    return [
      displayGeoName(addr.village || '', lang),
      displayGeoName(addr.union || '', lang),
      displayGeoName(addr.upazila || '', lang),
      displayGeoName(addr.district || '', lang),
    ]
      .filter(Boolean)
      .join(', ');
  };

  const presentAddrText = formatGeoAddr(student.presentAddress);
  const permAddrText = formatGeoAddr(student.permanentAddress);
  const birthPlaceText = displayGeoName(student.birthPlace || student.permanentAddress?.district || '', lang) || '-';
  const resLabel =
    student.residenceType === 'residential'
      ? tr('আবাসিক', 'Residential')
      : tr('অনাবাসিক', 'Non-Residential');

  const studentPledges: Array<[string, string]> = [
    [
      'আমি স্বেচ্ছায় ও পূর্ণ আন্তরিকতার সাথে আত-তাদরিস উসমানিয়া নিসওয়ান মাদরাসার দ্বীনি ও আদর্শ শিক্ষাব্যবস্থার অধীনে অধ্যয়ন করার অঙ্গীকার করছি।',
      'I willingly and sincerely pledge to pursue Islamic and academic education under At-Tadrees Usmania Niswan Madrasa.',
    ],
    [
      'আমি মহান আল্লাহ তায়ালার সন্তুষ্টি অর্জন এবং ইলমে দ্বীন শেখার পবিত্র নিয়তে পড়াশোনায় সম্পূর্ণ মনোযোগী থাকবো।',
      'I will study attentively with the pure intention of seeking the pleasure of Almighty Allah and sacred knowledge.',
    ],
    [
      'মাদরাসার অধ্যক্ষ, সকল উস্তাজা, শিক্ষিকা ও কর্তৃপক্ষের প্রতি সর্বদা পূর্ণ শ্রদ্ধা, আদব ও আনুগত্য প্রদর্শন করবো।',
      'I will always show full respect, etiquette, and obedience to the Principal, teachers, and administration.',
    ],
    [
      'প্রতিদিন নির্ধারিত সময়ে ক্লাসে উপস্থিত থাকবো এবং বিনা অনুমতিতে বা বিনা ওজরে ক্লাস থেকে অনুপস্থিত থাকবো না।',
      'I will attend classes punctually every day and never remain absent without prior written permission or valid reason.',
    ],
    [
      'সকল দৈনিক সবক, হিফজ/নাযেরা/কিতাবের পাঠ ও বাড়ির কাজ নিয়মিত প্রস্তুত করে ক্লাসে হাজির হবো।',
      'I will regularly prepare all daily lessons, Hifz/Nazera/Kitab assignments, and homework before entering class.',
    ],
    [
      'পাঁচ ওয়াক্ত নামাজ যথাযথ সময়ে একাগ্রতার সাথে আদায় করবো এবং কুরআন ও সুন্নাহ অনুযায়ী জীবন পরিচালনার চেষ্টা করবো।',
      'I will perform all five daily prayers on time with devotion and strive to live according to the Quran and Sunnah.',
    ],
    [
      'শরীয়তের পূর্ণ পর্দা, মাদরাসা নির্ধারিত পোশাকবিধি এবং ইসলামী শালীনতা সর্বদা বজায় রাখবো।',
      'I will strictly maintain full Islamic Hijab, the prescribed Madrasa dress code, and noble modesty at all times.',
    ],
    [
      'সহপাঠিনীদের সাথে ভদ্রতা, ভালোবাসা ও শালীন আচরণ করবো; কারও সাথে ঝগড়া, গীবত বা অশালীন আচরণ করবো না।',
      'I will treat classmates with kindness and courtesy, avoiding quarrels, backbiting, or inappropriate conduct.',
    ],
    [
      'মাদরাসা কর্তৃপক্ষের পূর্বানুমতি ব্যতীত কোনো মোবাইল ফোন, স্মার্টওয়াচ বা নিষিদ্ধ ইলেকট্রনিক সামগ্রী মাদরাসায় নিয়ে আসবো না এবং গেটের বাইরে যাবো না।',
      'I will not bring any mobile phone, smartwatch, or prohibited electronics without approval, nor leave campus unauthorized.',
    ],
    [
      'মাদরাসার আসবাবপত্র, কিতাব, পানীয় ও অন্যান্য সম্পদ যত্নসহকারে ব্যবহার করবো; কোনো ক্ষয়ক্ষতি হলে কর্তৃপক্ষের সিদ্ধান্ত মেনে নেবো।',
      'I will handle Madrasa furniture, books, water, and campus property responsibly and accept liability for damages.',
    ],
    [
      'মাদরাসার অভ্যন্তরে বা বাইরে এমন কোনো দল, সংগঠন বা অনৈতিক কর্মকাণ্ডে জড়িত হবো না যা প্রতিষ্ঠানের সুনাম বা শৃঙ্খলার পরিপন্থী।',
      'I will not join any group or unethical activity inside or outside the Madrasa contrary to institutional reputation.',
    ],
    [
      'মাদরাসার সার্বিক নিয়ম-শৃঙ্খলা ভঙ্গ করলে কর্তৃপক্ষের গৃহীত যেকোনো সংশোধনমূলক ও শাস্তিমূলক সিদ্ধান্ত বিনা আপত্তিতে মেনে নেবো।',
      'I will accept any corrective or disciplinary action taken by the administration in case of rule violations.',
    ],
  ];

  const guardianPledges: Array<[string, string]> = [
    [
      'আমি আমার সন্তানের ভর্তি ফরমে প্রদত্ত সকল ব্যক্তিগত ও পারিবারিক তথ্য সম্পূর্ণ সত্য এবং সঠিক বলে প্রত্যয়ন করছি। কোনো তথ্য গোপন বা মিথ্যা প্রমাণিত হলে ভর্তি বাতিলযোগ্য হবে।',
      'I certify that all personal and family details provided in this form are true and accurate; false information may cancel admission.',
    ],
    [
      'আমি আমার সন্তানকে মাদরাসার সকল নিয়ম-কানুন, পর্দা, পোশাকবিধি ও শৃঙ্খলা মেনে চলতে সর্বাত্মক উৎসাহ ও সহযোগিতা প্রদান করবো।',
      'I will wholeheartedly support and encourage my child to uphold all Madrasa rules, Hijab, dress code, and discipline.',
    ],
    [
      'প্রতি মাসের নির্ধারিত বেতন ও আনুষঙ্গিক ফি নিয়মিত মাসের ১ থেকে ১০ তারিখের মধ্যে পরিশোধ করবো।',
      'I will pay all monthly tuition and applicable fees regularly between the 1st and 10th of every month.',
    ],
    [
      'মাদরাসার নির্ধারিত সময়ের মধ্যে শিক্ষার্থীকে উপস্থিত করবো এবং ছুটির পর যথাসময়ে নিজ দায়িত্বে নিয়ে যাবো (অনাবাসিক ক্ষেত্রে)।',
      'I will ensure timely drop-off and prompt pick-up after dismissal (for non-residential students).',
    ],
    [
      'মাদরাসার পূর্বানুমতি ব্যতীত ছুটির সময় ছাড়া অন্য কোনো সময়ে শিক্ষার্থীকে মাদরাসা থেকে নিয়ে যাবো না এবং অভিভাবকের নির্ধারিত সাক্ষাৎ সময়সূচি মেনে চলবো।',
      'I will not take the student out during school hours without prior permission and will follow designated visiting hours.',
    ],
    [
      'শিক্ষার্থীর অসুস্থতা বা জরুরি প্রয়োজনে লিখিত/মৌখিক আবেদনের মাধ্যমে কর্তৃপক্ষের নিকট থেকে ছুটি গ্রহণ করবো।',
      'In case of illness or urgent necessity, I will apply for formal leave from the administration.',
    ],
    [
      'মাদরাসার অভিভাবক সমাবেশ ও শিক্ষকদের সাথে মতবিনিময় সভায় নিয়মিত উপস্থিত থাকবো এবং সন্তানের পড়াশোনার অগ্রগতি সম্পর্কে খোঁজখবর নেবো।',
      'I will regularly attend guardian meetings and monitor my child’s academic progress with teachers.',
    ],
    [
      'শিক্ষার্থীর হাতে কোনো নিষিদ্ধ সামগ্রী, দামি অলংকার, মোবাইল ফোন বা অতিরিক্ত নগদ অর্থ দেবো না।',
      'I will not give my child any prohibited gadgets, expensive jewelry, mobile phones, or excessive cash.',
    ],
    [
      'মাদরাসার কোনো শিক্ষক, কর্মচারী বা কর্তৃপক্ষের সাথে মতভেদ হলে তা প্রকাশ্যে বা অশালীনভাবে না বলে সরাসরি মুহতামিম/প্রিন্সিপালের নিকট শালীনভাবে উপস্থাপন করবো।',
      'Any concern regarding staff or administration will be conveyed respectfully and directly to the Principal, never publicly.',
    ],
    [
      'শিক্ষার্থীর কোনো আচরণগত বা শৃঙ্খলাজনিত সমস্যার ক্ষেত্রে মাদরাসা কর্তৃপক্ষের গৃহীত পরামর্শ ও সংশোধনমূলক পদক্ষেপের প্রতি পূর্ণ আস্থা রাখবো।',
      'I place full trust in the administration’s guidance and corrective steps regarding behavioral or disciplinary matters.',
    ],
    [
      'আবাসিক শিক্ষার্থীর ক্ষেত্রে নির্ধারিত বোর্ডিং নিয়ম, খাদ্যতালিকা ও হোস্টেল শৃঙ্খলা মেনে চলতে সর্বাত্মক সহযোগিতা করবো।',
      'For residential students, I will cooperate fully with hostel rules, meal plans, and boarding discipline.',
    ],
    [
      'কোনোরূপ জরুরি প্রয়োজনে বা শিক্ষার্থীর শারীরিক অসুস্থতায় মাদরাসা কর্তৃপক্ষের যোগাযোগের সাথে সাথে অভিভাবক উপস্থিত হতে বাধ্য থাকবেন।',
      'In medical emergencies or urgent summons, the guardian shall be bound to report to the Madrasa promptly.',
    ],
    [
      'মাদরাসা ত্যাগ করতে চাইলে অন্তত এক মাস পূর্বে লিখিত আবেদন করবো এবং সকল বকেয়া পরিশোধ সাপেক্ষে ছাড়পত্র গ্রহণ করবো।',
      'If withdrawing the student, I will submit written notice at least one month prior and obtain clearance after clearing all dues.',
    ],
    [
      'প্রতিষ্ঠানের সুনাম, পরিবেশ ও শিক্ষার মান অক্ষুণ্ণ রাখতে সর্বদা ইতিবাচক ও দায়িত্বশীল ভূমিকা পালন করবো।',
      'I will always play a constructive and responsible role in preserving the Madrasa’s reputation and academic standard.',
    ],
  ];

  const generalRules: Array<[string, string]> = [
    [
      'মাদরাসায় প্রদত্ত ভর্তি ফি ও একবার পরিশোধিত কোনো ফি সাধারণ অবস্থায় অফেরতযোগ্য।',
      'Admission fees and once-paid fees are non-refundable under normal circumstances.',
    ],
    [
      'টানা তিন মাস বেতন বকেয়া থাকলে বা বিনা অনুমতিতে দীর্ঘদিন অনুপস্থিত থাকলে মাদরাসা কর্তৃপক্ষ শিক্ষার্থীর ভর্তি স্থগিত বা বাতিল করার অধিকার সংরক্ষণ করে।',
      'If tuition remains unpaid for 3 consecutive months or the student is absent long-term without leave, admission may be suspended/cancelled.',
    ],
    [
      'মাদরাসার পাঠ্যক্রম, পরীক্ষার সময়সূচি ও ছুটি সংক্রান্ত সকল সিদ্ধান্ত একাডেমিক ক্যালেন্ডার অনুযায়ী পরিচালিত হবে।',
      'All curriculum, examination schedules, and holidays shall follow the official Madrasa Academic Calendar.',
    ],
    [
      'কোনো শিক্ষার্থী গুরুতর শৃঙ্খলা ভঙ্গ, নৈতিক স্খলন বা প্রতিষ্ঠানের পরিবেশ বিনষ্টকারী কাজে লিপ্ত হলে তাকে অবিলম্বে বহিষ্কার করা হতে পারে।',
      'Serious disciplinary violations, moral misconduct, or campus disruption may lead to immediate expulsion.',
    ],
    [
      'কেবলমাত্র ফরমে উল্লিখিত অনুমোদিত ব্যক্তিবর্গই শিক্ষার্থীর সাথে সাক্ষাৎ ও ছুটি নেওয়ার অধিকার রাখবেন।',
      'Only authorized individuals listed on the form are permitted to visit or pick up the student.',
    ],
    [
      'শিক্ষার্থীর সার্বিক নিরাপত্তা ও হেফাজতের স্বার্থে মাদরাসার সিসিটিভি ও নিরাপত্তা প্রোটোকল প্রযোজ্য থাকবে।',
      'Campus CCTV surveillance and security protocols apply continuously for student safety.',
    ],
    [
      'প্রয়োজন অনুযায়ী মাদরাসা কর্তৃপক্ষ যেকোনো সময় প্রতিষ্ঠানের নিয়ম-কানুন সংশোধন, পরিমার্জন ও বাস্তবায়নের পূর্ণ অধিকার সংরক্ষণ করে।',
      'The Madrasa administration reserves the right to amend, update, and enforce regulations as needed.',
    ],
  ];

  return (
    <div className="space-y-6">
      {/* ==================== PAGE 1: APPLICATION FORM ==================== */}
      <div
        className="doc-page text-slate-900 relative mx-auto overflow-hidden flex flex-col justify-between"
        style={{
          width: '794px',
          minHeight: '1123px',
          backgroundColor: paperBg,
          boxSizing: 'border-box',
          border: showBorder ? (isFormal ? `3px double ${primary}` : `1.5px solid ${bandBorder}`) : undefined,
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        {showWatermark && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]">
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 360} />
          </div>
        )}

        <div className="relative z-10 flex-1 flex flex-col justify-between">
          <div>
            {/* Top Header */}
            <div
              className={`px-6 pt-4 pb-2.5 flex items-start justify-between gap-3 ${
                isFormal ? 'border-b-2 bg-slate-50/70' : ''
              }`}
              style={{ borderColor: primary }}
            >
              {(() => {
                const admLogoSz = scaleLogoSize(68, design?.logoSizePx);
                return (
                  <div
                    className="rounded-full bg-white border-2 p-1 shadow-xs flex items-center justify-center shrink-0"
                    style={{ borderColor: primary, width: `${admLogoSz + 14}px`, height: `${admLogoSz + 14}px` }}
                  >
                    <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={admLogoSz} />
                  </div>
                );
              })()}

              <div className="flex-1 text-center pt-0.5">
                <p
                  className="text-[14px] font-bold leading-tight text-slate-800"
                  style={pxStyle(design?.arabicNameFontPx)}
                >
                  {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
                </p>
                <h2
                  className="text-[24px] font-extrabold tracking-tight leading-tight mt-0.5"
                  style={{ color: isFormal ? primary : '#991B1B', ...pxStyle(design?.instNameFontPx) }}
                >
                  {instName}
                </h2>
                <div
                  className="inline-block text-white text-[10.5px] font-bold px-4 py-0.5 rounded-sm mt-1 shadow-2xs"
                  style={{ backgroundColor: primary, ...pxStyle(design?.addressFontPx) }}
                >
                  {tagline}
                </div>
                <p
                  className="text-[11px] font-extrabold mt-1 uppercase tracking-wider"
                  style={{ color: accent, ...pxStyle(design?.titleFontPx) }}
                >
                  {design?.customTitle || tr('শিক্ষার্থী ভর্তি আবেদন ফরম', 'STUDENT ADMISSION APPLICATION FORM')}
                </p>
              </div>

              <div className="w-[84px] h-[98px] border-[1.8px] border-slate-900 bg-white flex items-center justify-center overflow-hidden shrink-0 rounded-xs shadow-2xs">
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-bold text-slate-500 text-center px-1">
                    {tr('ছবি', 'Photo')}
                  </span>
                )}
              </div>
            </div>

            {/* Meta Boxes Row: Left (নতুন/পুরাতন, ফরম নম্বর) | CENTER (শিক্ষাবর্ষ: খ্রি., হি., বাং) | Right (রেজিঃ নং, তারিখ) */}
            <div
              className="px-6 pt-2.5 pb-2 flex items-end justify-between gap-2 text-[10.5px] font-bold"
              style={pxStyle(design?.metaFontPx)}
            >
              <div className="flex items-end gap-2">
                <div className="text-center">
                  <p className="mb-0.5 text-slate-700">{tr('নতুন / পুরাতন', 'Status')}</p>
                  <div className="min-w-[72px] h-[22px] border border-slate-500 bg-white px-1.5 flex items-center justify-center text-[10.5px] rounded-xs">
                    {student.previousClass ? tr('পুরাতন ✓', 'Returning') : tr('নতুন ✓', 'New ✓')}
                  </div>
                </div>
                <div className="text-center">
                  <p className="mb-0.5 text-slate-700">{tr('ফরম নম্বর', 'Form No.')}</p>
                  <div className="min-w-[92px] h-[22px] border border-slate-500 bg-white px-2 flex items-center justify-center tabular-nums rounded-xs">
                    {formatNumberByLang(design?.customSerialNo || student.studentId, lang)}
                  </div>
                </div>
              </div>

              {/* CENTER: শিক্ষাবর্ষ cleanly positioned between the left & right meta boxes */}
              <div className="text-center px-2 py-1 rounded-md border bg-white shadow-2xs" style={{ borderColor: primary }}>
                <p className="text-[9.5px] font-extrabold uppercase tracking-wider mb-0.5" style={{ color: primary }}>
                  {tr('শিক্ষাবর্ষ (খ্রি. · হি. · বাং)', 'Academic Session')}
                </p>
                <div className="flex items-center justify-center gap-1 text-[10.5px] font-extrabold text-slate-900">
                  <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 border border-slate-300 tabular-nums">
                    {formatNumberByLang(gregSession, lang)} {tr('খ্রি.', 'AD')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 border border-slate-300 tabular-nums">
                    {formatNumberByLang(hijriYear, lang)} {tr('হি.', 'AH')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 border border-slate-300 tabular-nums">
                    {formatNumberByLang(banglaYear, lang)} {tr('বাং', 'BS')}
                  </span>
                </div>
              </div>

              <div className="flex items-end gap-2">
                <div className="text-center">
                  <p className="mb-0.5 text-slate-700">{tr('রেজিঃ নং', 'Reg. No.')}</p>
                  <div className="min-w-[96px] h-[22px] border border-slate-500 bg-white px-2 flex items-center justify-center tabular-nums rounded-xs">
                    {design?.customRegNo || institution.regNo}
                  </div>
                </div>
                <div className="text-center">
                  <p className="mb-0.5 text-slate-700">{tr('তারিখ', 'Date')}</p>
                  <div className="min-w-[84px] h-[22px] border border-slate-500 bg-white px-2 flex items-center justify-center tabular-nums rounded-xs">
                    {localizeDateStr(design?.customDate || student.admissionDate, lang)}
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Architectural Arch Banner (NO colliding text!) OR Formal Section Header */}
            {isFormal ? (
              <div className="mx-6 mt-1 mb-2 py-2 px-4 rounded border text-center bg-slate-100" style={{ borderColor: primary }}>
                <h3 className="text-[14.5px] font-extrabold" style={{ color: primary }}>
                  {tr('শিক্ষার্থীর পরিচয় ও ভর্তির বিবরণ', 'STUDENT IDENTITY & ADMISSION PARTICULARS')}
                </h3>
                <p className="text-[10.5px] font-semibold text-slate-600">
                  {tr('[জন্ম নিবন্ধন / টিকা কার্ড অনুযায়ী পূর্ণ নাম-ঠিকানা]', '[Full Name & Address as per Birth Certificate]')}
                </p>
              </div>
            ) : (
              <div className="relative mt-0.5 mb-1.5" style={{ height: '82px' }}>
                <svg viewBox="0 0 794 82" className="w-full h-full block" preserveAspectRatio="none">
                  {/* Smooth subtle corner accent curves */}
                  <path d="M0,18 C75,65 115,76 155,82 L0,82 Z" fill={accent} />
                  <path d="M794,18 C719,65 679,76 639,82 L794,82 Z" fill={accent} />
                  <path d="M0,36 C65,68 105,78 145,82 L0,82 Z" fill={primary} opacity="0.25" />
                  <path d="M794,36 C729,68 689,78 649,82 L794,82 Z" fill={primary} opacity="0.25" />

                  {/* Roomy Modern Architectural Arch Dome */}
                  <path d="M110,82 Q397,-22 684,82 Z" fill={primary} />
                  <path d="M126,82 Q397,-10 668,82 Z" fill={bandBg} />
                  <path d="M142,82 Q397,2 652,82" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.45" />
                </svg>

                <div className="absolute inset-x-0 bottom-2 flex flex-col items-center text-center px-6">
                  <h3 className="text-[15.5px] font-extrabold text-slate-950 leading-none">
                    {tr('শিক্ষার্থীর পরিচয়', 'Student Identity Particulars')}
                  </h3>
                  <p className="text-[11px] font-bold text-slate-800 mt-1">
                    {tr('[জন্ম নিবন্ধন / টিকা কার্ড অনুযায়ী পূর্ণ নাম-ঠিকানা]', '[Full Name & Address per Birth Registration]')}
                  </p>
                </div>
              </div>
            )}

            {/* FORM BANDED SECTIONS */}
            <div
              className="px-6 space-y-2 text-[11.5px]"
              style={{ fontSize: `${(design?.bodyFontPx ?? 11.5) * fontScale}px` }}
            >
              {/* SECTION 1: শিক্ষার্থীর পরিচয় */}
              <div className="p-2.5 space-y-1.5 rounded border" style={{ backgroundColor: bandBg, borderColor: bandBorder }}>
                <div className="flex items-center gap-2">
                  <span className="w-[118px] font-bold shrink-0">{tr('নাম (বাংলায়)', 'Name (Bangla)')}</span>
                  <span className="font-bold">:</span>
                  <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 font-bold min-h-[21px] flex items-center rounded-xs">
                    {stNameBn}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-[118px] font-bold shrink-0">{tr('ইংরেজিতে', 'Name (English)')}</span>
                  <span className="font-bold">:</span>
                  <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 font-semibold min-h-[21px] flex items-center rounded-xs">
                    {stNameEn}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-[118px] font-bold shrink-0">{tr('জন্ম তারিখ', 'Date of Birth')}</span>
                  <span className="font-bold">:</span>
                  <div className="w-[134px] bg-white border border-slate-200 px-2 py-0.5 font-semibold min-h-[21px] tabular-nums flex items-center rounded-xs">
                    {localizeDateStr(student.dob, lang)}
                  </div>
                  <span className="font-bold shrink-0">{tr('বয়স :', 'Age :')}</span>
                  <div className="w-[68px] bg-white border border-slate-200 px-2 py-0.5 font-semibold min-h-[21px] text-center flex items-center justify-center rounded-xs">
                    {computeAgeLabel(student.dob, tr, lang)}
                  </div>
                  <span className="font-bold shrink-0 text-[10.5px]">
                    {tr('শারীরিক/মানসিক রোগের বিবরণ :', 'Medical Note:')}
                  </span>
                  <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center text-[10.5px] rounded-xs">
                    {tr('নাই', 'None')}
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[118px] font-bold shrink-0">{tr('শিক্ষার্থীর জন্ম স্থান', 'Birth Place')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 min-h-[21px] flex items-center rounded-xs">
                      {birthPlaceText}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="font-bold shrink-0">{tr('জন্মনিবন্ধন নং :', 'Birth Reg No :')}</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 min-h-[21px] tabular-nums font-semibold flex items-center rounded-xs">
                      {formatNumberByLang(student.birthRegNo || '-', lang)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-[118px] font-bold shrink-0">{tr('বর্তমান ও স্থায়ী ঠিকানা', 'Present/Perm Addr')}</span>
                  <span className="font-bold">:</span>
                  <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 min-h-[21px] flex items-center text-[11px] rounded-xs">
                    {presentAddrText || permAddrText || instAddr}
                  </div>
                </div>
              </div>

              {/* SECTION 2: একাডেমিক তথ্য */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                <span className="h-[1px] flex-1 bg-slate-300" />
                <span className="font-extrabold text-[12.5px] px-2" style={{ color: primary }}>
                  {tr('একাডেমিক তথ্য', 'Academic Information')}
                </span>
                <span className="h-[1px] flex-1 bg-slate-300" />
              </div>
              <div className="p-2.5 space-y-1.5 rounded border" style={{ backgroundColor: bandBg, borderColor: bandBorder }}>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[118px] font-bold shrink-0">{tr('ভর্তি ইচ্ছুক শ্রেণি', 'Applied Class')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 font-bold min-h-[21px] flex items-center rounded-xs">
                      {clsName}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="font-bold shrink-0">{tr('বিভাগ / ধরন :', 'Wing / Residence :')}</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 font-semibold min-h-[21px] flex items-center rounded-xs">
                      {student.department ? `${student.department} (${resLabel})` : resLabel}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-[118px] font-bold shrink-0">{tr('পূর্ব প্রতিষ্ঠানের নাম', 'Previous School')}</span>
                  <span className="font-bold">:</span>
                  <div className="flex-1 bg-white border border-slate-200 px-2.5 py-0.5 min-h-[21px] flex items-center rounded-xs">
                    {student.previousInstitution || '-'}
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-7 flex items-center gap-2">
                    <span className="w-[144px] font-bold shrink-0">{tr('সর্বশেষ উত্তীর্ণ পরীক্ষা', 'Last Exam Passed')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center rounded-xs">
                      {student.previousClass || '-'}
                    </div>
                  </div>
                  <div className="col-span-5 flex items-center gap-2">
                    <span className="font-bold shrink-0">{tr('শিক্ষাবর্ষ :', 'Session :')}</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums flex items-center rounded-xs">
                      {formatNumberByLang(student.previousSession || gregSession, lang)}
                    </div>
                    <span className="font-bold shrink-0">{tr('রোল :', 'Roll :')}</span>
                    <div className="w-[46px] bg-white border border-slate-200 px-1.5 py-0.5 min-h-[21px] tabular-nums font-bold text-center flex items-center justify-center rounded-xs">
                      {formatNumberByLang(student.rollNumber, lang)}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 3: পিতার তথ্য */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                <span className="h-[1px] flex-1 bg-slate-300" />
                <span className="font-extrabold text-[12.5px] px-2" style={{ color: primary }}>
                  {tr('পিতার তথ্য', "Father's Information")}
                </span>
                <span className="h-[1px] flex-1 bg-slate-300" />
              </div>
              <div className="p-2.5 space-y-1.5 rounded border" style={{ backgroundColor: bandBg, borderColor: bandBorder }}>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('পিতার নাম (বাংলায়)', 'Father (Bangla)')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 font-bold min-h-[21px] flex items-center rounded-xs">
                      {fNameBn}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('ইংরেজিতে', 'English')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 font-semibold min-h-[21px] flex items-center rounded-xs">
                      {fNameEn}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('ভোটার আইডি নাম্বার', 'NID Number')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums flex items-center rounded-xs">
                      {formatNumberByLang(student.fatherNid || '-', lang)}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('মোবাইল নং', 'Mobile')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums font-bold flex items-center rounded-xs">
                      {formatNumberByLang(student.fatherPhone || '-', lang)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('চাকুরীর স্থান / পেশা', 'Occupation')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center rounded-xs">
                      {student.fatherOccupation || '-'}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('ঠিকানা/ই-মেইল', 'Addr/Email')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center text-[10.5px] rounded-xs">
                      {presentAddrText || student.fatherAddress || '-'}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 4: মাতার তথ্য */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                <span className="h-[1px] flex-1 bg-slate-300" />
                <span className="font-extrabold text-[12.5px] px-2" style={{ color: primary }}>
                  {tr('মাতার তথ্য', "Mother's Information")}
                </span>
                <span className="h-[1px] flex-1 bg-slate-300" />
              </div>
              <div className="p-2.5 space-y-1.5 rounded border" style={{ backgroundColor: bandBg, borderColor: bandBorder }}>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('মাতার নাম (বাংলায়)', 'Mother (Bangla)')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 font-bold min-h-[21px] flex items-center rounded-xs">
                      {mNameBn}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('ইংরেজিতে', 'English')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 font-semibold min-h-[21px] flex items-center rounded-xs">
                      {mNameEn}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('ভোটার আইডি নাম্বার', 'NID Number')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums flex items-center rounded-xs">
                      {formatNumberByLang(student.motherNid || '-', lang)}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('মোবাইল নং', 'Mobile')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums font-semibold flex items-center rounded-xs">
                      {formatNumberByLang(student.motherPhone || '-', lang)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[120px] font-bold shrink-0">{tr('চাকুরীর স্থান (যদি)', 'Occupation')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center rounded-xs">
                      {student.motherOccupation || '-'}
                    </div>
                  </div>
                  <div className="col-span-6 flex items-center gap-2">
                    <span className="w-[74px] font-bold shrink-0">{tr('ঠিকানা/ই-মেইল', 'Addr/Email')}</span>
                    <span className="font-bold">:</span>
                    <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center text-[10.5px] rounded-xs">
                      {presentAddrText || student.motherAddress || '-'}
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 5: সাক্ষাৎকারের অনুমোদিত ব্যক্তিবর্গ */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                <span className="h-[1px] flex-1 bg-slate-300" />
                <span className="font-extrabold text-[12.5px] px-2" style={{ color: primary }}>
                  {tr('সাক্ষাৎকারের অনুমোদিত ব্যক্তিবর্গ', 'Authorized Persons for Student Visitation')}
                </span>
                <span className="h-[1px] flex-1 bg-slate-300" />
              </div>
              <div className="p-2.5 rounded border" style={{ backgroundColor: bandBg, borderColor: bandBorder }}>
                <div className="grid grid-cols-12 gap-2.5 text-center font-bold text-[11px] mb-1">
                  <div className="col-span-5">{tr('নাম', 'Full Name')}</div>
                  <div className="col-span-3">{tr('সম্পর্ক', 'Relation')}</div>
                  <div className="col-span-4">{tr('মোবাইল নং', 'Mobile Number')}</div>
                </div>
                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 gap-2.5 items-center">
                    <div className="col-span-5 flex items-center gap-1.5">
                      <span className="font-bold w-4">{formatNumberByLang(1, lang)}.</span>
                      <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] font-semibold flex items-center rounded-xs">
                        {student.guardianName || (isBn ? fNameBn : fNameEn)}
                      </div>
                    </div>
                    <div className="col-span-3 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] flex items-center justify-center rounded-xs">
                      {student.guardianRelation || tr('পিতা', 'Father')}
                    </div>
                    <div className="col-span-4 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] tabular-nums font-semibold flex items-center justify-center rounded-xs">
                      {formatNumberByLang(student.guardianPhone || student.fatherPhone, lang)}
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-2.5 items-center">
                    <div className="col-span-5 flex items-center gap-1.5">
                      <span className="font-bold w-4">{formatNumberByLang(2, lang)}.</span>
                      <div className="flex-1 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] rounded-xs" />
                    </div>
                    <div className="col-span-3 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] rounded-xs" />
                    <div className="col-span-4 bg-white border border-slate-200 px-2 py-0.5 min-h-[21px] rounded-xs" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Solid Dark Footer Strip */}
          <div
            className="text-white text-center py-2.5 px-5 text-[11px] font-semibold mt-2"
            style={{ backgroundColor: primary, ...pxStyle(design?.signatoryFontPx ?? design?.addressFontPx) }}
          >
            <span>{instAddr}</span>
            <span className="mx-2 opacity-70">|</span>
            <span className="tabular-nums">
              {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
            </span>
          </div>
        </div>
      </div>

      {/* ==================== PAGE 2: শিক্ষার্থী ও অভিভাবকের অঙ্গীকারনামা (4 Parts) ==================== */}
      <div
        className="doc-page bg-white text-slate-900 relative mx-auto overflow-hidden flex flex-col justify-between"
        style={{
          width: '794px',
          minHeight: '1123px',
          padding: '22px 26px',
          border: `3px double ${primary}`,
          boxSizing: 'border-box',
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        {showWatermark && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04]">
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 340} />
          </div>
        )}

        <div className="relative z-10 flex-1 flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="text-center border-b-2 pb-2 mb-2.5" style={{ borderColor: primary }}>
              <div className="flex items-center justify-center gap-2.5">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(36, design?.logoSizePx)} />
                <div>
                  <h2
                    className="text-[17px] font-extrabold leading-tight"
                    style={{ color: primary, ...pxStyle(design?.titleFontPx) }}
                  >
                    {tr('শিক্ষার্থী ও অভিভাবকের অঙ্গীকারনামা', 'STUDENT & GUARDIAN PLEDGE')}
                  </h2>
                  <p className="text-[11px] font-bold" style={{ color: accent, ...pxStyle(design?.metaFontPx) }}>
                    {instName} · {tr('শিক্ষার্থী:', 'Student:')}{' '}
                    <span className="text-slate-900">{isBn ? stNameBn : stNameEn}</span> (
                    {tr('আইডি:', 'ID:')} {formatNumberByLang(student.studentId, lang)}, {clsName})
                  </p>
                </div>
              </div>
            </div>

            {/* Part 1 & Part 2 Side-by-Side */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="border rounded-lg p-2.5 bg-slate-50/70" style={{ borderColor: isFormal ? '#CBD5E1' : `${primary}45` }}>
                <div
                  className="text-white text-[11px] font-extrabold px-2.5 py-1 rounded mb-1.5 text-center"
                  style={{ backgroundColor: primary }}
                >
                  {tr('প্রথম অংশ: শিক্ষার্থীর অঙ্গীকারনামা', 'Part 1: Student Pledge (1–12)')}
                </div>
                <ol className="space-y-[3px] text-[9.1px] leading-[1.36] text-slate-800">
                  {studentPledges.map(([bnLine, enLine], i) => (
                    <li key={i} className="flex gap-1">
                      <span className="font-bold shrink-0" style={{ color: primary }}>
                        {formatNumberByLang(i + 1, lang)}.
                      </span>
                      <span>{tr(bnLine, enLine)}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div
                className={`border rounded-lg p-2.5 ${isFormal ? 'bg-slate-50/70' : 'bg-amber-50/35'}`}
                style={{ borderColor: isFormal ? '#CBD5E1' : `${accent}45` }}
              >
                <div
                  className="text-white text-[11px] font-extrabold px-2.5 py-1 rounded mb-1.5 text-center"
                  style={{ backgroundColor: accent }}
                >
                  {tr('দ্বিতীয় অংশ: অভিভাবকের অঙ্গীকারনামা', 'Part 2: Guardian Pledge (1–14)')}
                </div>
                <ol className="space-y-[2.5px] text-[8.85px] leading-[1.33] text-slate-800">
                  {guardianPledges.map(([bnLine, enLine], i) => (
                    <li key={i} className="flex gap-1">
                      <span className="font-bold shrink-0" style={{ color: accent }}>
                        {formatNumberByLang(i + 1, lang)}.
                      </span>
                      <span>{tr(bnLine, enLine)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* তৃতীয় অংশ: সাধারণ শর্তাবলি ও শৃঙ্খলাবিধি */}
            <div className="mt-2.5 border rounded-lg p-2.5 bg-slate-50/80" style={{ borderColor: isFormal ? '#CBD5E1' : `${primary}40` }}>
              <p className="text-[11px] font-extrabold mb-1" style={{ color: primary }}>
                {tr('তৃতীয় অংশ: সাধারণ শর্তাবলি ও শৃঙ্খলাবিধি', 'Part 3: General Terms & Disciplinary Code')}
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-[3px] text-[9.1px] leading-[1.36] text-slate-800">
                {generalRules.map(([bnRule, enRule], i) => (
                  <p key={i} className={`flex gap-1 ${i === 6 ? 'col-span-2' : ''}`}>
                    <span className="font-bold shrink-0" style={{ color: primary }}>
                      {formatNumberByLang(i + 1, lang)}.
                    </span>
                    <span>{tr(bnRule, enRule)}</span>
                  </p>
                ))}
              </div>
            </div>

            {/* চতুর্থ অংশ: চূড়ান্ত ঘোষণা ও সম্মতিপত্র */}
            <div
              className="mt-2.5 border-2 rounded-lg p-2.5"
              style={{ borderColor: isFormal ? '#94A3B8' : `${accent}60`, backgroundColor: isFormal ? '#F8FAFC' : '#FFFDF5' }}
            >
              <p className="text-[11px] font-extrabold mb-1 text-center" style={{ color: accent }}>
                {tr('চূড়ান্ত ঘোষণা ও সম্মতিপত্র', 'Part 4: Final Declaration & Consent')}
              </p>
              <div className="text-[9.5px] leading-[1.45] space-y-1 text-slate-900 text-justify">
                <p>
                  {tr(
                    'আমি / আমরা উপরোক্ত শিক্ষার্থী ও অভিভাবকের সকল অঙ্গীকারনামা এবং মাদরাসার সাধারণ শর্তাবলি মনোযোগসহকারে পাঠ করেছি, সম্পূর্ণরূপে বুঝেছি এবং স্বেচ্ছায় ও সজ্ঞানে এগুলোতে সম্মতি প্রদান করছি।',
                    'I / We have carefully read, fully understood, and willingly consented to all student and guardian pledges as well as the general terms and regulations of the Madrasa stated above.',
                  )}
                </p>
                <p>
                  {tr(
                    'আমরা আরও ঘোষণা করছি যে, অধ্যয়নকালীন সময়ে মাদরাসার সকল বিধি-বিধান মেনে চলবো এবং দ্বীনি ও আদর্শ শিক্ষার লক্ষ্য অর্জনে সর্বাত্মক সহযোগিতা করবো।',
                    'We further declare that throughout the period of study we shall abide by all Madrasa rules and cooperate wholeheartedly toward achieving noble Islamic and academic excellence.',
                  )}
                </p>
                <p className="text-center font-extrabold pt-0.5 text-[10.5px]" style={{ color: primary }}>
                  {tr(
                    'আল্লাহ তাআলা আমাদের এই দ্বীনি শিক্ষার প্রচেষ্টা কবুল করুন। আমিন।',
                    'May Almighty Allah accept our sincere efforts in sacred education. Ameen.',
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom 6 Signature & Info Lines */}
          <div
            className="mt-4 pt-2 grid grid-cols-3 gap-x-6 gap-y-5 text-[10.5px]"
            style={pxStyle(design?.signatoryFontPx)}
          >
            <div className="text-center">
              <div className="h-5" />
              <div className="border-t border-slate-800 pt-1 font-bold">{tr('শিক্ষার্থীর স্বাক্ষর', "Student's Signature")}</div>
            </div>
            <div className="text-center">
              <div className="h-5" />
              <div className="border-t border-slate-800 pt-1 font-bold">{tr('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}</div>
            </div>
            <div className="text-center">
              <div className="h-5 flex items-end justify-center text-[10px] font-semibold text-slate-700">
                {student.guardianName || (isBn ? fNameBn : fNameEn)}
              </div>
              <div className="border-t border-slate-800 pt-1 font-bold">{tr('অভিভাবকের নাম', "Guardian's Name")}</div>
            </div>
            <div className="text-center">
              <div className="h-5 flex items-end justify-center text-[10px] font-semibold text-slate-700">
                {isBn ? stNameBn : stNameEn}
              </div>
              <div className="border-t border-slate-800 pt-1 font-bold">{tr('শিক্ষার্থীর নাম', "Student's Name")}</div>
            </div>
            <div className="text-center">
              <div className="h-5 flex items-end justify-center text-[10px] font-semibold tabular-nums text-slate-700">
                {localizeDateStr(design?.customDate || student.admissionDate, lang)}
              </div>
              <div className="border-t border-slate-800 pt-1 font-bold">{tr('তারিখ', 'Date')}</div>
            </div>
            <div className="text-center">
              <div className="h-5" />
              <div className="border-t border-slate-800 pt-1 font-bold" style={{ color: primary }}>
                {design?.signatoryRight || tr('মাদরাসা কর্তৃপক্ষের স্বাক্ষর ও সিল', 'Authority Signature & Seal')}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. STUDENT ID CARD TEMPLATE (6 Designs incl. Formal Executive — Student QR Only)
   ============================================================================ */
export const IdCardTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, lang = 'bn', design }) => {
  const { tr } = useErp();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const isBn = lang === 'bn';

  useEffect(() => {
    QRCode.toDataURL(student.qrToken || student.studentId, { width: 240, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [student.qrToken, student.studentId]);

  const variant = design?.templateVariant || 'classic_maroon';
  // Variants: 'classic_maroon' | 'royal_navy' | 'sunburst_gold' | 'modern_exec' | 'emerald_crest' | 'formal_classic'

  const defaultsByVariant: Record<string, { primary: string; accent: string }> = {
    classic_maroon: { primary: '#580830', accent: '#F59E0B' },
    royal_navy: { primary: '#172554', accent: '#16A34A' },
    sunburst_gold: { primary: '#1D4ED8', accent: '#F59E0B' },
    modern_exec: { primary: '#1E293B', accent: '#F59E0B' },
    emerald_crest: { primary: '#1E3A8A', accent: '#059669' },
    formal_classic: { primary: '#0F172A', accent: '#475569' },
  };
  const pal = defaultsByVariant[variant] || defaultsByVariant.classic_maroon;
  const primary = design?.primaryColor || pal.primary;
  const accent = design?.accentColor || pal.accent;
  const showQr = design?.showStudentQr !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instNameAlt = isBn ? institution.nameEn : institution.nameBn;
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);
  const sessionText = design?.customSession || student.session;
  const badgeLabel = design?.customTitle || tr('পরিচয় পত্র', 'IDENTITY CARD');
  const idFontScale = design?.fontScale || 1;
  const idBodyStyle: React.CSSProperties | undefined =
    design?.bodyFontPx !== undefined
      ? { fontSize: `${design.bodyFontPx * idFontScale}px` }
      : idFontScale !== 1
      ? { fontSize: `${11 * idFontScale}px` }
      : undefined;

  const StudentInfoRows = ({ compact = false }: { compact?: boolean }) => (
    <div
      className={`w-full ${compact ? 'mt-2 space-y-0.5 text-[11px]' : 'mt-3 space-y-1 text-[11.5px]'} leading-snug`}
      style={idBodyStyle}
    >
      <div className="flex">
        <span className="w-[76px] font-semibold shrink-0">{tr('পিতার নাম', "Father's Name")}</span>
        <span className="font-bold truncate">: {fName}</span>
      </div>
      <div className="flex">
        <span className="w-[76px] font-semibold shrink-0">{tr('শ্রেণি/রোল', 'Class/Roll')}</span>
        <span className="font-bold">
          : {clsName} ({formatNumberByLang(student.rollNumber, lang)})
        </span>
      </div>
      <div className="flex">
        <span className="w-[76px] font-semibold shrink-0">{tr('শিক্ষাবর্ষ', 'Session')}</span>
        <span className="font-bold tabular-nums">: {formatNumberByLang(sessionText, lang)}</span>
      </div>
      <div className="flex">
        <span className="w-[76px] font-semibold shrink-0">{tr('জন্ম তারিখ', 'Birth Date')}</span>
        <span className="font-bold tabular-nums">: {localizeDateStr(student.dob, lang)}</span>
      </div>
      <div className="flex">
        <span className="w-[76px] font-semibold shrink-0">{tr('মোবাইল', 'Mobile')}</span>
        <span className="font-bold tabular-nums">: {formatNumberByLang(student.fatherPhone, lang)}</span>
      </div>
      {student.bloodGroup && (
        <div className="flex">
          <span className="w-[76px] font-semibold shrink-0">{tr('রক্তের গ্রুপ', 'Blood')}</span>
          <span className="font-bold text-rose-700">: {student.bloodGroup}</span>
        </div>
      )}
    </div>
  );

  // ---------- DESIGN 6: FORMAL CLASSIC (Clean Official Print-Friendly Executive ID) ----------
  if (variant === 'formal_classic' || variant === 'formal') {
    return (
      <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
        {/* FRONT */}
        <div
          className="bg-white text-black relative overflow-hidden border-[3px] shadow-sm flex flex-col justify-between p-4"
          style={{ width: '324px', height: '500px', borderColor: primary, fontFamily: 'var(--erp-font-family)' }}
        >
          <div>
            <div className="flex items-center gap-2.5 border-b-2 pb-2.5" style={{ borderColor: primary }}>
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(42, design?.logoSizePx)} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold text-slate-600 leading-none" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName}</p>
                <h3 className="text-[13.5px] font-extrabold leading-tight mt-0.5 truncate" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>
                  {instName}
                </h3>
                <p className="text-[8.5px] text-slate-500 truncate" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
              </div>
            </div>

            <div className="text-center mt-2.5">
              <span className="inline-block border-2 px-5 py-0.5 text-[11px] font-extrabold tracking-widest uppercase" style={{ borderColor: primary, color: primary, ...pxStyle(design?.titleFontPx) }}>
                {badgeLabel}
              </span>
            </div>

            <div className="flex justify-center mt-3">
              <div className="w-[100px] h-[112px] border-2 p-1 bg-white overflow-hidden flex items-center justify-center" style={{ borderColor: primary }}>
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(70, design?.logoSizePx)} />
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center pt-2">
            <h4 className="text-[17px] font-extrabold text-center leading-tight" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
              {stName}
            </h4>
            <p className="text-[11.5px] font-bold text-slate-700 mt-0.5 tabular-nums" style={pxStyle(design?.metaFontPx)}>
              {tr('আইডি নং:', 'ID No:')} {formatNumberByLang(student.studentId, lang)}
            </p>
            <StudentInfoRows compact />
          </div>

          <div className="border-t pt-2 flex justify-between items-end text-[9.5px]" style={{ borderColor: '#CBD5E1', ...pxStyle(design?.signatoryFontPx) }}>
            <span className="text-slate-500 font-semibold">{institution.regNo}</span>
            <div className="text-center">
              <p className="italic font-serif text-slate-700">{institution.muhtamimName}</p>
              <div className="border-t border-black pt-0.5 px-3 font-bold">
                {design?.signatoryRight || tr('মুহতামিমের স্বাক্ষর', "Principal's Signature")}
              </div>
            </div>
          </div>
        </div>

        {/* BACK */}
        <div
          className="bg-white text-black relative overflow-hidden border-[3px] shadow-sm flex flex-col justify-between p-5 text-center"
          style={{ width: '324px', height: '500px', borderColor: primary, fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="border-b-2 pb-3" style={{ borderColor: primary }}>
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={46} />
            <h4 className="text-[13.5px] font-extrabold mt-1.5" style={{ color: primary }}>
              {instName}
            </h4>
            <p className="text-[9.5px] text-slate-600 mt-0.5">
              {tr('প্রতিষ্ঠিত:', 'Est.:')} {formatNumberByLang(institution.estYear, lang)} · {institution.regNo}
            </p>
          </div>

          <div className="space-y-2 text-[11px] text-slate-700 leading-relaxed">
            <p className="font-bold text-slate-900">
              {design?.customNote ||
                tr(
                  'এই পরিচয়পত্রটি কেবল প্রতিষ্ঠানের অনুমোদিত শিক্ষার্থীর জন্য প্রযোজ্য। কার্ডটি হারিয়ে গেলে বা পাওয়া গেলে নিচের ঠিকানায় পৌঁছে দেওয়ার অনুরোধ রইল।',
                  'This identity card is strictly non-transferable. If found, kindly return to the institutional address below.',
                )}
            </p>
            <p className="text-[10.5px] font-semibold">
              {tr('মেয়াদকাল:', 'Validity:')} {formatNumberByLang(sessionText, lang)}
            </p>
          </div>

          {showQr && qrDataUrl && (
            <div className="mx-auto p-2 border border-slate-400 bg-white inline-flex flex-col items-center">
              <img src={qrDataUrl} alt="Student QR" className="w-24 h-24" />
              <span className="text-[8.5px] font-bold text-slate-700 mt-1">{tr('শিক্ষার্থী যাচাই', 'Verify Student')}</span>
            </div>
          )}

          <div className="border-t-2 pt-2.5 text-[10.5px]" style={{ borderColor: primary }}>
            <p className="font-semibold text-slate-800">{instAddr}</p>
            <p className="font-bold mt-0.5 tabular-nums" style={{ color: primary }}>
              {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ---------- DESIGN 2: ROYAL NAVY ----------
  if (variant === 'royal_navy') {
    return (
      <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div>
            <div className="px-3 py-3 text-white flex items-center gap-2" style={{ backgroundColor: primary }}>
              <div className="w-10 h-10 rounded bg-white p-0.5 shrink-0 flex items-center justify-center">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(34, design?.logoSizePx)} />
              </div>
              <div className="min-w-0 flex-1 text-center">
                <p className="text-[10px] text-amber-300 font-semibold leading-none" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName}</p>
                <h3 className="text-[13.5px] font-extrabold leading-tight mt-0.5 truncate" style={pxStyle(design?.instNameFontPx)}>{instName}</h3>
                <p className="text-[8.5px] text-white/80 truncate" style={pxStyle(design?.addressFontPx)}>{instNameAlt}</p>
              </div>
            </div>

            <div className="flex justify-center mt-4">
              <div className="w-[104px] h-[116px] rounded-xl border-[3px] p-1 bg-white shadow-sm overflow-hidden flex items-center justify-center" style={{ borderColor: accent }}>
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-lg" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(72, design?.logoSizePx)} />
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center px-5 pt-2.5">
            <div className="px-6 py-0.5 rounded text-white text-[11.5px] font-bold" style={{ backgroundColor: accent, ...pxStyle(design?.titleFontPx) }}>
              {badgeLabel}
            </div>
            <h4 className="text-[18px] font-extrabold mt-2 text-center leading-tight" style={{ color: '#B91C1C' }}>
              {stName}
            </h4>
            <p className="text-[11.5px] font-bold text-slate-700 mt-0.5 tabular-nums" style={pxStyle(design?.metaFontPx)}>
              {tr('আইডি নং:', 'ID No:')} {formatNumberByLang(student.studentId, lang)}
            </p>
            <StudentInfoRows compact />
          </div>

          <div className="h-3 w-full" style={{ backgroundColor: primary }} />
        </div>

        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="h-4 w-full" style={{ backgroundColor: primary }} />
          <div className="px-5 py-3 flex-1 flex flex-col justify-between text-center">
            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-rose-700">{tr('কার্ডটি পরিবর্তনশীল নয়', 'Non-Transferable Card')}</p>
              <p className="text-[11px] font-semibold text-rose-600 leading-snug">
                {tr('কার্ড হারিয়ে গেলে তাৎক্ষণিকভাবে প্রতিষ্ঠানকে জানাতে হবে।', 'Report lost card immediately to the Madrasa office.')}
              </p>
            </div>

            <div className="py-1.5 px-3 text-white font-extrabold text-[12px] rounded" style={{ backgroundColor: accent }}>
              {tr('মেয়াদ কাল : ১ বছর', 'Validity : 1 Year')} [{formatNumberByLang(sessionText, lang)}]
            </div>

            <div className="flex flex-col items-center">
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={44} />
              <h4 className="text-[13px] font-extrabold mt-1" style={{ color: primary }}>{instName}</h4>
              <p className="text-[10px] text-slate-600 mt-1 font-bold">{tr('যোগাযোগঃ', 'Contact:')}</p>
              <p className="text-[10.5px] text-slate-800 leading-snug">{instAddr}</p>
              <p className="text-[11px] font-bold text-slate-900 mt-0.5 tabular-nums">
                {tr('মোবাইল:', 'Mobile:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>

            <div className="flex items-end justify-between pt-2">
              {showQr && qrDataUrl ? (
                <div className="p-1 border border-slate-300 bg-white">
                  <img src={qrDataUrl} alt="Student QR" className="w-16 h-16" />
                </div>
              ) : (
                <div />
              )}
              <div className="text-center text-[10px]">
                <p className="italic font-serif text-slate-700">{institution.muhtamimName}</p>
                <div className="border-t border-black pt-0.5 px-3 font-bold">
                  {design?.signatoryRight || tr('পরিচালকের স্বাক্ষর', "Director's Signature")}
                </div>
              </div>
            </div>
          </div>
          <div className="h-4 w-full" style={{ backgroundColor: primary }} />
        </div>
      </div>
    );
  }

  // ---------- DESIGN 3: SUNBURST GOLD ----------
  if (variant === 'sunburst_gold') {
    return (
      <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="relative">
            <svg viewBox="0 0 324 160" className="w-full h-[160px] block">
              <path d="M0,0 L324,0 L324,112 Q162,162 0,112 Z" fill={accent} />
              <path d="M0,0 L324,0 L324,92 Q162,144 0,92 Z" fill={primary} />
            </svg>
            <div className="absolute inset-x-0 top-3 text-center px-3 text-white">
              <p className="text-[10px] text-amber-200 font-semibold" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName}</p>
              <h3 className="text-[14px] font-extrabold leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h3>
              <p className="text-[8.5px] text-white/85 uppercase" style={pxStyle(design?.addressFontPx)}>{instNameAlt}</p>
            </div>
            <div className="flex justify-center -mt-[62px] relative z-10">
              <div className="w-[106px] h-[106px] rounded-full bg-white p-1 border-[4px] shadow-md overflow-hidden flex items-center justify-center" style={{ borderColor: accent }}>
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-full" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(82, design?.logoSizePx)} />
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center px-5 pt-1.5">
            <span className="px-6 py-0.5 rounded-full text-white text-[11.5px] font-bold bg-[#15803D]" style={pxStyle(design?.titleFontPx)}>{badgeLabel}</span>
            <h4 className="text-[17px] font-extrabold text-rose-700 mt-1.5 text-center">{stName}</h4>
            <p className="text-[11px] font-bold text-slate-700 tabular-nums" style={pxStyle(design?.metaFontPx)}>
              {tr('আইডি নং:', 'ID:')} {formatNumberByLang(student.studentId, lang)}
            </p>
            <StudentInfoRows compact />
          </div>

          <div className="px-4 pb-2.5 flex justify-between items-end" style={pxStyle(design?.signatoryFontPx)}>
            <span className="text-[9.5px] font-semibold text-slate-500">{institution.regNo}</span>
            <div className="text-center text-[9.5px]">
              <div className="border-t border-black pt-0.5 px-3 font-bold">
                {design?.signatoryRight || tr('প্রিন্সিপাল', 'Principal')}
              </div>
            </div>
          </div>
        </div>

        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="relative">
            <svg viewBox="0 0 324 125" className="w-full h-[125px] block">
              <path d="M0,0 L324,0 L324,95 Q162,135 0,95 Z" fill={accent} />
              <path d="M0,0 L324,0 L324,80 Q162,122 0,80 Z" fill={primary} />
            </svg>
            <div className="absolute inset-x-0 top-5 flex justify-center">
              <div className="w-16 h-16 rounded-full bg-white p-1 border-2 border-amber-300 shadow flex items-center justify-center">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={52} />
              </div>
            </div>
          </div>

          <div className="px-5 flex-1 flex flex-col justify-between py-2 text-center">
            <div>
              <p className="text-[11px] font-bold text-slate-800 leading-snug">{instAddr}</p>
              <p className="text-[12px] font-extrabold mt-1 tabular-nums" style={{ color: '#B91C1C' }}>
                {tr('মাদরাসা মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>

            {showQr && qrDataUrl && (
              <div className="mx-auto p-2 border border-slate-300 bg-white inline-flex flex-col items-center">
                <img src={qrDataUrl} alt="Student QR" className="w-24 h-24" />
                <span className="text-[8.5px] font-bold text-slate-700 mt-1">{tr('শিক্ষার্থী যাচাই', 'Verify Student')}</span>
              </div>
            )}

            <div className="text-left text-[10.5px] space-y-1 bg-rose-50/70 p-2.5 rounded-lg border border-rose-200 text-rose-800 font-semibold">
              <p>■ {tr('বিঃ দ্রঃ কার্ড বিহীন ক্লাসে প্রবেশ নিষেধ।', 'Note: Entry without ID card is prohibited.')}</p>
              <p>■ {tr('কার্ডটি কোথাও পাওয়া গেলে উপরোক্ত নাম্বারে যোগাযোগ করিবেন।', 'If found, kindly contact the number above.')}</p>
            </div>
          </div>
          <div className="h-3 w-full" style={{ backgroundColor: primary }} />
        </div>
      </div>
    );
  }

  // ---------- DESIGN 4: MODERN EXEC ----------
  if (variant === 'modern_exec') {
    return (
      <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="px-4 pt-5 text-center">
            <h3 className="text-[15.5px] font-extrabold tracking-tight" style={{ color: '#DC2626', ...pxStyle(design?.instNameFontPx) }}>
              {instName}
            </h3>
            <p className="text-[10px] font-bold text-slate-600" style={pxStyle(design?.addressFontPx)}>{instNameAlt}</p>
          </div>

          <div className="relative flex-1 flex flex-col items-center justify-center px-5">
            <svg viewBox="0 0 324 270" className="w-full h-[250px] block">
              <path d="M55,80 Q162,25 270,80 L270,225 Q162,255 55,225 Z" fill={primary} />
              <path d="M72,225 Q162,205 252,235 L252,258 Q162,240 72,252 Z" fill={accent} />
            </svg>
            <div className="absolute top-2 flex flex-col items-center w-full px-6">
              <div className="w-[104px] h-[104px] rounded-full bg-white p-1 border-[3px] shadow-lg overflow-hidden flex items-center justify-center" style={{ borderColor: accent }}>
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-full" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(80, design?.logoSizePx)} />
                )}
              </div>
              <h4 className="text-[16px] font-extrabold text-amber-300 mt-3 text-center leading-tight">{stName}</h4>
              <p className="text-[11px] font-bold text-white mt-0.5" style={pxStyle(design?.bodyFontPx)}>
                {clsName} · {tr('রোল:', 'Roll:')} {formatNumberByLang(student.rollNumber, lang)}
              </p>
              <p className="text-[10.5px] text-white/85 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                {tr('আইডি:', 'ID:')} {formatNumberByLang(student.studentId, lang)}
              </p>
            </div>
          </div>

          <div className="px-5 pb-4 text-center space-y-1">
            <p className="text-[11px] font-bold text-slate-700" style={pxStyle(design?.bodyFontPx)}>
              {tr('পিতা:', 'Father:')} {fName}
            </p>
            <p className="text-[12px] font-extrabold tracking-wide" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
              {badgeLabel} · {formatNumberByLang(sessionText, lang)}
            </p>
          </div>
        </div>

        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between p-5"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="flex flex-col items-center text-center">
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(52, design?.logoSizePx)} />
            <h4 className="text-[13px] font-extrabold mt-2" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>{instName}</h4>
          </div>

          {showQr && qrDataUrl && (
            <div className="mx-auto p-2 border border-slate-300 bg-white flex flex-col items-center">
              <img src={qrDataUrl} alt="Student QR" className="w-24 h-24" />
              <span className="text-[8.5px] font-bold text-slate-700 mt-1">{tr('শিক্ষার্থী যাচাই', 'Verify Student')}</span>
            </div>
          )}

          <div className="rounded-3xl p-4 text-white space-y-2.5 text-[11px]" style={{ backgroundColor: primary }}>
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-slate-900 font-bold text-xs shrink-0" style={{ backgroundColor: accent }}>📞</span>
              <span className="font-bold tabular-nums">{formatNumberByLang(phone, lang)}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-slate-900 font-bold text-xs shrink-0" style={{ backgroundColor: accent }}>✉</span>
              <span className="truncate">{institution.email}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-slate-900 font-bold text-xs shrink-0" style={{ backgroundColor: accent }}>📍</span>
              <span className="leading-snug">{instAddr}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- DESIGN 5: EMERALD CREST ----------
  if (variant === 'emerald_crest') {
    return (
      <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="relative">
            <svg viewBox="0 0 324 165" className="w-full h-[165px] block">
              <path d="M0,120 Q162,175 324,120 L324,165 L0,165 Z" fill={accent} opacity="0.22" />
              <path d="M0,0 L324,0 L324,110 Q162,155 0,110 Z" fill={accent} />
              <path d="M0,0 L324,0 L324,95 Q162,140 0,95 Z" fill={primary} />
            </svg>
            <div className="absolute inset-x-0 top-3 text-center px-3 text-white">
              <p className="text-[10px] text-emerald-200 font-semibold" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName}</p>
              <h3 className="text-[14.5px] font-extrabold leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h3>
              <p className="text-[8.5px] text-white/80 uppercase" style={pxStyle(design?.addressFontPx)}>{instNameAlt}</p>
            </div>
            <div className="flex justify-center -mt-[62px] relative z-10">
              <div className="w-[106px] h-[106px] rounded-full bg-white p-1 border-[3.5px] shadow-md overflow-hidden flex items-center justify-center" style={{ borderColor: accent }}>
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-full" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(82, design?.logoSizePx)} />
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center px-5 pt-1.5">
            <span className="px-6 py-0.5 rounded text-white text-[11.5px] font-bold" style={{ backgroundColor: accent, ...pxStyle(design?.titleFontPx) }}>
              {badgeLabel}
            </span>
            <h4 className="text-[17px] font-extrabold mt-1.5 text-center" style={{ color: '#B91C1C' }}>{stName}</h4>
            <p className="text-[11px] font-bold text-slate-700 tabular-nums" style={pxStyle(design?.metaFontPx)}>
              {tr('আইডি নং:', 'ID:')} {formatNumberByLang(student.studentId, lang)}
            </p>
            <StudentInfoRows compact />
          </div>

          <div className="px-4 pb-2 flex justify-between items-end text-[9.5px]" style={pxStyle(design?.signatoryFontPx)}>
            <span className="text-slate-500 font-semibold">{tr('রক্ত:', 'Blood:')} {student.bloodGroup || '-'}</span>
            <div className="text-center">
              <p className="italic font-serif text-slate-600">{institution.muhtamimName}</p>
              <div className="border-t border-black pt-0.5 px-3 font-bold">
                {design?.signatoryRight || tr('মুহতামিমের স্বাক্ষর', "Principal's Signature")}
              </div>
            </div>
          </div>
        </div>

        <div
          className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
          style={{ width: '324px', height: '500px', fontFamily: 'var(--erp-font-family)' }}
        >
          <div className="relative">
            <svg viewBox="0 0 324 135" className="w-full h-[135px] block">
              <path d="M0,0 L324,0 L324,100 Q162,145 0,100 Z" fill={accent} />
              <path d="M0,0 L324,0 L324,86 Q162,130 0,86 Z" fill={primary} />
            </svg>
            <div className="absolute inset-x-0 top-5 flex justify-center">
              <div className="w-20 h-20 rounded-full bg-white p-1 border-[3px] shadow-md flex items-center justify-center" style={{ borderColor: accent }}>
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={64} />
              </div>
            </div>
          </div>

          <div className="px-5 flex-1 flex flex-col justify-between py-2 text-center">
            <p className="text-[11px] font-bold text-rose-700 leading-snug">
              {tr(
                'এই কার্ডটি ব্যবহারকারী ব্যতীত অন্য কেউ পেলে মাদরাসায় পৌঁছে দিবেন।',
                'If found by anyone other than the bearer, please return to the Madrasa.',
              )}
            </p>
            <div>
              <h4 className="text-[13.5px] font-extrabold" style={{ color: primary }}>{instName}</h4>
              <p className="text-[10px] text-slate-700 mt-0.5 leading-snug">{instAddr}</p>
              <p className="text-[12px] font-extrabold mt-1 tabular-nums" style={{ color: accent }}>
                {tr('যোগাযোগ:', 'Phone:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>
            {showQr && qrDataUrl && (
              <div className="mx-auto p-1.5 border border-slate-300 bg-white inline-flex flex-col items-center">
                <img src={qrDataUrl} alt="Student QR" className="w-20 h-20" />
                <span className="text-[8px] font-bold text-slate-700 mt-0.5">{tr('শিক্ষার্থী যাচাই', 'Verify Student')}</span>
              </div>
            )}
          </div>
          <div className="h-4 w-full" style={{ backgroundColor: primary }} />
        </div>
      </div>
    );
  }

  // ---------- DESIGN 1: CLASSIC MAROON ----------
  return (
    <div className="doc-page bg-white p-6 flex flex-wrap justify-center gap-8 mx-auto" style={{ width: '760px' }}>
      <div
        className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
        style={{
          width: '324px',
          height: '500px',
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        <div className="relative">
          <svg viewBox="0 0 324 150" className="w-full h-[150px] block">
            <path d="M0,0 L324,0 L324,96 Q162,162 0,96 Z" fill={accent} />
            <path d="M0,0 L324,0 L324,88 Q162,152 0,88 Z" fill={primary} />
          </svg>
          <div className="absolute inset-x-0 top-2.5 text-center px-3">
            <p className="text-[11px] text-white/95 font-semibold leading-tight" style={pxStyle(design?.arabicNameFontPx)}>
              {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
            </p>
            <h3 className="text-[14.5px] font-extrabold text-[#FACC15] leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h3>
            <p className="text-[9.5px] text-white/90 mt-1" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
          </div>

          <div className="flex justify-center -mt-[54px] relative z-10">
            <div className="w-[104px] h-[104px] rounded-full bg-white p-1 border-[3.5px] shadow-md relative" style={{ borderColor: accent }}>
              <div className="w-full h-full rounded-full overflow-hidden border-2 border-[#0D7A3E] bg-slate-100 flex items-center justify-center">
                {student.photoDataUrl ? (
                  <img src={student.photoDataUrl} alt={stName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(88, design?.logoSizePx)} />
                )}
              </div>
              {student.photoDataUrl && (
                <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 border shadow" style={{ borderColor: accent }}>
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(26, design?.logoSizePx)} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center px-5 pt-1.5">
          <span className="inline-block bg-[#0D7A3E] text-white text-[12px] font-bold px-6 py-0.5 rounded-md shadow-sm" style={pxStyle(design?.titleFontPx)}>
            {badgeLabel}
          </span>

          <h4 className="text-[17px] font-extrabold text-black mt-2 text-center leading-snug">{stName}</h4>
          <p className="text-[12px] font-bold text-[#991B1B] mt-0.5" style={pxStyle(design?.metaFontPx)}>
            {tr('আইডি নং :', 'ID No :')} {formatNumberByLang(student.studentId, lang)}
          </p>

          <StudentInfoRows />
        </div>

        <div className="relative h-16 flex items-end justify-between px-4 pb-2.5" style={pxStyle(design?.signatoryFontPx)}>
          <svg viewBox="0 0 210 64" className="absolute bottom-0 left-0 w-[205px] h-[64px] pointer-events-none">
            <path d="M0,12 Q115,12 205,64 L0,64 Z" fill={accent} />
            <path d="M0,22 Q100,22 175,64 L0,64 Z" fill={primary} />
          </svg>
          <span className="relative z-10 text-[10px] font-semibold text-white pb-0.5 tabular-nums">
            {tr('শিক্ষাবর্ষ:', 'Session:')} {formatNumberByLang(sessionText, lang)}
          </span>
          <div className="relative z-10 text-center text-[10px]">
            <p className="italic font-serif text-slate-700 text-[11px] -mb-0.5">{institution.founderName}</p>
            <div className="border-t border-black px-2 pt-0.5 font-bold">
              {design?.signatoryRight || tr('পরিচালকের স্বাক্ষর', "Director's Signature")}
            </div>
          </div>
        </div>
      </div>

      <div
        className="bg-white text-black relative overflow-hidden border border-slate-300 shadow-sm flex flex-col justify-between"
        style={{
          width: '324px',
          height: '500px',
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        <div>
          <div className="text-center px-3 pt-3.5 pb-8 border-b-[4px]" style={{ backgroundColor: primary, borderColor: accent }}>
            <p className="text-[11px] text-white/95 font-semibold" style={pxStyle(design?.arabicNameFontPx)}>
              {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
            </p>
            <h3 className="text-[14px] font-extrabold text-[#FACC15] leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h3>
          </div>

          <div className="flex justify-center -mt-7 relative z-10">
            <div className="w-[62px] h-[62px] rounded-full bg-white p-1 border-[3px] shadow flex items-center justify-center" style={{ borderColor: accent }}>
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(50, design?.logoSizePx)} />
            </div>
          </div>

          <p className="text-center text-[11.5px] font-bold px-5 mt-4 leading-[1.65] text-slate-900" style={pxStyle(design?.bodyFontPx)}>
            {design?.customNote ||
              tr(
                'এই কার্ডটি প্রতিষ্ঠানের নিজস্ব পরিচিতি। ব্যবহারকারী ব্যতীত অন্য কোথাও পাওয়া গেলে অনুগ্রহ করে মাদরাসার ঠিকানায় পৌঁছে দেওয়ার জন্য অনুরোধ করা হলো।',
                'This card is the property of the institution. If found, please return it to the Madrasa office address below.',
              )}
          </p>
        </div>

        {showQr && (
          <div className="flex justify-center items-center my-2 px-4">
            <div className="p-2.5 border border-slate-300 bg-white flex flex-col items-center rounded-lg shadow-2xs">
              {qrDataUrl && <img src={qrDataUrl} alt="Student QR" className="w-28 h-28" />}
              <span className="text-[9px] font-bold text-slate-800 mt-1">
                {tr('শিক্ষার্থী যাচাই কিউআর', 'Verify Student ID')}
              </span>
            </div>
          </div>
        )}

        <div className="text-white text-center py-3 px-3 border-t-[4px]" style={{ backgroundColor: primary, borderColor: accent, ...pxStyle(design?.addressFontPx) }}>
          <p className="text-[11.5px] font-semibold">{instAddr}</p>
          <p className="text-[12.5px] font-bold mt-0.5 tracking-wide tabular-nums">
            {formatNumberByLang(phone, lang)}
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. MARKSHEET / ACADEMIC TRANSCRIPT (Modern Ornate + Clean Formal Executive)
   ============================================================================ */
export const MarksheetTemplate: React.FC<{
  institution: InstitutionInfo;
  student?: StudentRecord;
  result: ExamResult;
  gradingScale: GradeRule[];
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, result, gradingScale, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0F5C4D');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#1E7B8C');
  const paperBg = design?.paperBg || (isFormal ? '#FFFFFF' : '#F6FCF8');
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const compulsorySubjects = result.subjects.slice(0, 11);
  const additionalSubject = result.subjects.length > 11 ? result.subjects[11] : undefined;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const examName = design?.customExamName || tr(result.examNameBn, result.examNameEn || result.examNameBn);
  const sessionText = design?.customSession || result.session;
  const stName = isBn ? result.studentNameBn : result.studentNameEn || result.studentNameBn;
  const fName = isBn
    ? student?.fatherNameBn || result.fatherNameBn
    : student?.fatherNameEn || result.fatherNameBn;
  const mName = isBn
    ? student?.motherNameBn || result.motherNameBn || '-'
    : student?.motherNameEn || result.motherNameBn || '-';
  const clsName = tr(result.classNameBn, result.classNameEn || result.classNameBn);
  const pubDate = design?.customDate || result.publishedAt;
  const serialNo = design?.customSerialNo || result.id.slice(-7);

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '794px',
        minHeight: '1123px',
        padding: '28px',
        backgroundColor: paperBg,
        boxSizing: 'border-box',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showBorder && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 794 1123" preserveAspectRatio="none">
          {!isFormal && (
            <defs>
              <pattern id="cyanLaceBorder" width="20" height="20" patternUnits="userSpaceOnUse">
                <rect width="20" height="20" fill="#E8F6F8" />
                <circle cx="10" cy="10" r="8" fill="none" stroke={accent} strokeWidth="1.2" />
                <circle cx="10" cy="10" r="3.5" fill="none" stroke={primary} strokeWidth="1" />
                <path d="M0 10 Q10 0 20 10 Q10 20 0 10 Z" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.6" />
              </pattern>
              <pattern id="guillocheGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M0 14 Q14 0 28 14 Q14 28 0 14 Z" fill="none" stroke={primary} strokeWidth="0.5" opacity="0.2" />
              </pattern>
            </defs>
          )}
          {!isFormal && <rect x="0" y="0" width="794" height="1123" fill="url(#cyanLaceBorder)" />}
          <rect x="24" y="24" width="746" height="1075" fill={paperBg} stroke={primary} strokeWidth={isFormal ? '3' : '1.6'} />
          <rect x="30" y="30" width="734" height="1063" fill={!isFormal ? 'url(#guillocheGrid)' : 'none'} stroke={accent} strokeWidth="0.9" />
        </svg>
      )}

      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06]">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 320} />
        </div>
      )}

      <div className="relative z-10 px-6 py-4 flex flex-col justify-between min-h-[1060px]" style={{ fontSize: `${(design?.bodyFontPx ?? 12) * fontScale}px` }}>
        <div>
          <div className="text-center border-b pb-2" style={{ borderColor: `${primary}35` }}>
            <p className="text-xs font-bold text-slate-600" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName}</p>
            <h1 className="text-[20px] font-extrabold tracking-wide leading-tight mt-0.5" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>
              {instName}
            </h1>
            <p className="text-[11.5px] font-semibold text-slate-700 mt-0.5" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
          </div>

          <div className="flex items-start justify-between gap-2 mt-3">
            <div className="w-52 space-y-1.5 pt-1 text-[11.5px]" style={pxStyle(design?.metaFontPx)}>
              <p style={{ color: primary }}>
                {tr('ক্রমিক নং:', 'Serial No.')}{' '}
                <strong className="text-black text-sm ml-1 tabular-nums" style={pxStyle(design?.metaFontPx)}>{formatNumberByLang(serialNo, lang)}</strong>
              </p>
              <p>
                {tr('নিবন্ধন / আইডি :', 'Reg. / ID No :')}{' '}
                <strong className="text-[11.5px] tabular-nums" style={pxStyle(design?.metaFontPx)}>{formatNumberByLang(result.studentId, lang)}</strong>
              </p>
              {student?.photoDataUrl && (
                <img src={student.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-14 h-16 object-cover border border-black mt-1" />
              )}
            </div>

            <div className="flex-1 text-center pt-1">
              <div className="flex justify-center mb-1.5">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(50, design?.logoSizePx)} />
              </div>
              <div
                className="inline-block px-5 py-1 rounded text-white text-[14px] font-extrabold tracking-wide uppercase"
                style={{ backgroundColor: isFormal ? primary : '#7C2D12', ...pxStyle(design?.titleFontPx) }}
              >
                {design?.customTitle || tr('একাডেমিক ট্রান্সক্রিপ্ট / নম্বরপত্র', 'ACADEMIC TRANSCRIPT')}
              </div>
              <p className="text-[13.5px] font-bold text-black mt-1.5" style={pxStyle(design?.metaFontPx)}>
                {examName}, {formatNumberByLang(sessionText, lang)}
              </p>
            </div>

            <table className="w-[182px] border-collapse text-[9.5px] bg-white shrink-0">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-500 px-1 py-0.5 font-bold">{tr('গ্রেড', 'Grade')}</th>
                  <th className="border border-slate-500 px-1 py-0.5 font-bold">{tr('নম্বর সীমা', 'Interval')}</th>
                  <th className="border border-slate-500 px-1 py-0.5 font-bold">{tr('জিপিএ', 'Point')}</th>
                </tr>
              </thead>
              <tbody>
                {gradingScale.map((g) => (
                  <tr key={g.grade}>
                    <td className="border border-slate-400 px-1 py-[1px] text-center font-semibold">{g.grade}</td>
                    <td className="border border-slate-400 px-1 py-[1px] text-center tabular-nums">
                      {formatNumberByLang(`${g.minPercent}-${Math.round(g.maxPercent)}`, lang)}
                    </td>
                    <td className="border border-slate-400 px-1 py-[1px] text-center tabular-nums">
                      {formatNumberByLang(g.gpa % 1 === 0 ? g.gpa.toFixed(0) : g.gpa.toFixed(1), lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 p-3 rounded border bg-white/80 space-y-1 text-[11.5px]" style={{ borderColor: `${primary}35`, ...pxStyle(design?.bodyFontPx) }}>
            <div className="flex">
              <span className="w-40 shrink-0 text-slate-600 font-semibold">{tr('শিক্ষার্থীর নাম', 'Name of Student')}</span>
              <span className="font-bold">: {stName}</span>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7 flex">
                <span className="w-40 shrink-0 text-slate-600 font-semibold">{tr('পিতার নাম', "Father's Name")}</span>
                <span className="font-bold">: {fName}</span>
              </div>
              <div className="col-span-5 flex">
                <span className="w-24 shrink-0 text-slate-600 font-semibold">{tr('মাতার নাম', "Mother's Name")}</span>
                <span className="font-bold">: {mName}</span>
              </div>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7 flex">
                <span className="w-40 shrink-0 text-slate-600 font-semibold">{tr('কেন্দ্র / রেজিঃ নং', 'Centre / Reg No')}</span>
                <span className="font-bold">: {formatNumberByLang(design?.customRegNo || institution.regNo, lang)}</span>
              </div>
              <div className="col-span-5 flex">
                <span className="w-24 shrink-0 text-slate-600 font-semibold">{tr('ধরন', 'Type')}</span>
                <span className="font-bold">
                  :{' '}
                  {student?.residenceType === 'residential'
                    ? tr('আবাসিক', 'Residential')
                    : tr('নিয়মিত', 'Regular')}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-7 flex">
                <span className="w-40 shrink-0 text-slate-600 font-semibold">{tr('শ্রেণি ও রোল নম্বর', 'Class & Roll No')}</span>
                <span className="font-bold tabular-nums">
                  : {clsName} ({tr('রোল:', 'Roll:')} {formatNumberByLang(result.rollNumber, lang)})
                </span>
              </div>
              <div className="col-span-5 flex">
                <span className="w-24 shrink-0 text-slate-600 font-semibold">{tr('জন্ম তারিখ', 'Date of Birth')}</span>
                <span className="font-bold tabular-nums">: {localizeDateStr(result.dob, lang)}</span>
              </div>
            </div>
          </div>

          <table className="w-full border-collapse text-[11.5px] mt-3 bg-white" style={pxStyle(design?.bodyFontPx)}>
            <thead>
              <tr style={{ backgroundColor: isFormal ? '#F1F5F9' : `${primary}14` }}>
                <th className="border border-slate-700 px-1.5 py-1.5 w-11 text-center font-bold">{tr('ক্রমিক', 'Sl.')}</th>
                <th className="border border-slate-700 px-2 py-1.5 text-left font-bold">{tr('বিষয়ের নাম', 'Subjects')}</th>
                <th className="border border-slate-700 px-1.5 py-1.5 w-16 text-center font-bold leading-tight">{tr('প্রাপ্ত নম্বর', 'Marks')}</th>
                <th className="border border-slate-700 px-1.5 py-1.5 w-14 text-center font-bold leading-tight">{tr('লেটার গ্রেড', 'Grade')}</th>
                <th className="border border-slate-700 px-1.5 py-1.5 w-14 text-center font-bold leading-tight">{tr('গ্রেড পয়েন্ট', 'GP')}</th>
                <th className="border border-slate-700 px-1.5 py-1.5 w-24 text-center font-bold leading-tight">{tr('মোট ও মেধাস্থান', 'Total & Rank')}</th>
                <th className="border border-slate-700 px-1.5 py-1.5 w-16 text-center font-bold">{tr('জিপিএ', 'GPA')}</th>
              </tr>
            </thead>
            <tbody>
              {compulsorySubjects.map((sub, idx) => (
                <tr key={sub.subjectId}>
                  <td className="border border-slate-600 px-1.5 py-1 text-center tabular-nums">{formatNumberByLang(idx + 1, lang)}</td>
                  <td className="border border-slate-600 px-2 py-1 font-semibold">{tr(sub.subjectBn, sub.subjectEn || sub.subjectBn)}</td>
                  <td className="border border-slate-600 px-1.5 py-1 text-center font-bold tabular-nums">
                    {formatNumberByLang(String(sub.obtainedMarks).padStart(3, '0'), lang)}
                  </td>
                  <td className="border border-slate-600 px-1.5 py-1 text-center font-bold">{sub.grade}</td>
                  <td className="border border-slate-600 px-1.5 py-1 text-center font-semibold tabular-nums">{formatNumberByLang(sub.gpa.toFixed(1), lang)}</td>
                  {idx === 0 && (
                    <>
                      <td rowSpan={compulsorySubjects.length} className="border border-slate-600 px-1.5 py-1 text-center font-bold text-sm tabular-nums">
                        {formatNumberByLang(`${result.totalObtainedMarks}/${result.totalFullMarks}`, lang)}
                        <div className="text-[10px] font-semibold mt-1">
                          {result.resultStatus === 'Pass' ? tr('উত্তীর্ণ', 'Pass') : tr('অকৃতকার্য', 'Fail')}
                        </div>
                        {result.position && (
                          <div className="text-[10px] font-extrabold mt-0.5" style={{ color: primary }}>
                            {tr('মেধাস্থান', 'Rank')} #{formatNumberByLang(result.position, lang)}
                          </div>
                        )}
                      </td>
                      <td rowSpan={compulsorySubjects.length} className="border border-slate-600 px-1.5 py-1 text-center font-extrabold text-base tabular-nums">
                        {formatNumberByLang(result.gpa.toFixed(2), lang)}
                        <div className="text-[10px] font-bold mt-1">({result.grade})</div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {additionalSubject && (
            <div className="mt-2" style={pxStyle(design?.bodyFontPx)}>
              <p className="text-[10.5px] font-semibold mb-0.5" style={pxStyle(design?.bodyFontPx)}>{tr('অতিরিক্ত বিষয় :', 'Additional Subject :')}</p>
              <table className="w-full border-collapse text-[11.5px] bg-white" style={pxStyle(design?.bodyFontPx)}>
                <tbody>
                  <tr>
                    <td className="border border-slate-600 px-1.5 py-1 w-11 text-center">{formatNumberByLang(compulsorySubjects.length + 1, lang)}</td>
                    <td className="border border-slate-600 px-2 py-1">{tr(additionalSubject.subjectBn, additionalSubject.subjectEn || additionalSubject.subjectBn)}</td>
                    <td className="border border-slate-600 px-1.5 py-1 w-16 text-center font-bold tabular-nums">
                      {formatNumberByLang(String(additionalSubject.obtainedMarks).padStart(3, '0'), lang)}
                    </td>
                    <td className="border border-slate-600 px-1.5 py-1 w-14 text-center font-bold">{additionalSubject.grade}</td>
                    <td className="border border-slate-600 px-1.5 py-1 w-14 text-center font-semibold tabular-nums">
                      {formatNumberByLang(additionalSubject.gpa.toFixed(1), lang)}
                    </td>
                    <td className="border border-slate-600 px-1.5 py-1 w-24 text-center text-[10px] font-semibold">
                      {result.resultStatus === 'Pass' ? tr('উত্তীর্ণ', 'Pass') : tr('অকৃতকার্য', 'Fail')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex justify-between items-end pt-10 text-[11.5px]" style={pxStyle(design?.signatoryFontPx)}>
          <div>
            <p>
              {tr('ফলাফল প্রকাশের তারিখ :', 'Date of Publication :')}{' '}
              <strong className="tabular-nums">{localizeDateStr(pubDate, lang)}</strong>
            </p>
          </div>
          <div className="text-center">
            <div className="border-t border-black pt-0.5 px-6 text-[10.5px] font-semibold" style={pxStyle(design?.signatoryFontPx)}>
              {design?.signatoryLeft || tr('নিরীক্ষক / শ্রেণি শিক্ষক', 'Compared & Verified by')}
            </div>
          </div>
          <div className="text-center">
            <p className="italic font-serif text-slate-800 text-xs mb-1" style={pxStyle(design?.signatoryFontPx)}>{institution.muhtamimName}</p>
            <p className="text-[11.5px] font-bold" style={{ color: primary, ...pxStyle(design?.signatoryFontPx) }}>
              ✓ {design?.signatoryRight || tr('পরীক্ষা নিয়ন্ত্রক', 'Controller of Examinations')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. CERTIFICATE / SANADPATRA TEMPLATE (Ornate + Royal + Formal Classic)
   ============================================================================ */
export const CertificateTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  result?: ExamResult;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, result, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'ornate'; // 'ornate' | 'royal' | 'formal' | 'formal_classic'
  const isFormal = variant === 'formal' || variant === 'formal_classic';

  const defaultPrimary = variant === 'royal' ? '#6D1339' : isFormal ? '#0F172A' : '#124B5B';
  const defaultAccent = variant === 'royal' ? '#B45309' : isFormal ? '#334155' : '#B45309';
  const primary = design?.primaryColor || defaultPrimary;
  const accent = design?.accentColor || defaultAccent;
  const paperBg = design?.paperBg || (isFormal ? '#FFFFFF' : '#F8F4E8');
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const issueDate = design?.customDate || new Date().toISOString().slice(0, 10);
  const serialNo = design?.customSerialNo || student.studentId;
  const session = design?.customSession || student.session;
  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;

  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const mName = isBn ? student.motherNameBn : student.motherNameEn || student.motherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);

  const dobText = localizeDateStr(student.dob, lang);
  const villageText = displayGeoName(student.permanentAddress?.village || '', lang) || '-';
  const unionText = displayGeoName(student.permanentAddress?.union || '', lang) || '-';
  const upazilaText = displayGeoName(student.permanentAddress?.upazila || '', lang) || '-';
  const districtText = displayGeoName(student.permanentAddress?.district || '', lang) || '-';
  const sessionText = formatNumberByLang(session, lang);
  const examNameText = result
    ? tr(result.examNameBn, result.examNameEn || result.examNameBn)
    : design?.customExamName || tr('বার্ষিক পরীক্ষা', 'Annual Examination');
  const gpaText = result ? formatNumberByLang(result.gpa.toFixed(2), lang) : '';

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '960px',
        minHeight: '690px',
        padding: '28px',
        backgroundColor: paperBg,
        boxSizing: 'border-box',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showBorder && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 960 690" preserveAspectRatio="none">
          {!isFormal && (
            <defs>
              <pattern id="sanadBorderPatUpgraded" width="32" height="32" patternUnits="userSpaceOnUse">
                <rect width="32" height="32" fill={paperBg} />
                <circle cx="16" cy="16" r="13" fill="none" stroke={primary} strokeWidth="1.25" />
                <path d="M16 2 C22 10, 22 22, 16 30 C10 22, 10 10, 16 2 Z" fill="none" stroke={primary} strokeWidth="1.1" />
                <path d="M2 16 C10 10, 22 10, 30 16 C22 22, 10 22, 2 16 Z" fill="none" stroke={accent} strokeWidth="1" />
                <circle cx="16" cy="16" r="3" fill={accent} opacity="0.35" />
              </pattern>
            </defs>
          )}
          {!isFormal && <rect x="0" y="0" width="960" height="690" fill="url(#sanadBorderPatUpgraded)" />}
          <rect x="34" y="34" width="892" height="622" fill={paperBg} stroke={primary} strokeWidth={isFormal ? '3.5' : '2'} />
          <rect x="41" y="41" width="878" height="608" fill="none" stroke={accent} strokeWidth="1.1" />
        </svg>
      )}

      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.07] pt-16">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 300} />
        </div>
      )}

      <div className="relative z-10 px-10 py-6 flex flex-col justify-between min-h-[630px]" style={{ fontSize: `${(design?.bodyFontPx ?? 14) * fontScale}px` }}>
        <div>
          <div className="flex items-center justify-between gap-4">
            <div className="w-[330px] leading-tight text-xs font-bold" style={{ color: primary, ...pxStyle(design?.metaFontPx) }}>
              <p>
                {tr('স্থাপিত:', 'Est.:')} {formatNumberByLang(institution.estYear, lang)} ·{' '}
                {tr('রেজিঃ নং:', 'Reg:')} {formatNumberByLang(design?.customRegNo || institution.regNo, lang)}
              </p>
              <p className="text-[11px] font-semibold mt-0.5 tabular-nums text-slate-700" style={pxStyle(design?.metaFontPx)}>
                {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>
            <div className="shrink-0 p-1 rounded-full border-2 bg-white shadow-sm" style={{ borderColor: accent }}>
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(58, design?.logoSizePx)} />
            </div>
            <p className="text-[17px] font-bold text-right w-[330px] leading-tight" style={{ color: accent, ...pxStyle(design?.arabicNameFontPx) }}>
              {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
            </p>
          </div>

          <div className="text-center mt-2">
            <h2 className="text-[32px] font-extrabold tracking-tight leading-tight" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>
              {instName}
            </h2>
            <p className="text-[14px] font-semibold mt-0.5 text-slate-800" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>

            <div className="mt-2.5 flex flex-col items-center">
              <div className="inline-flex items-center gap-3 px-8 py-1 rounded-full border-2 bg-white shadow-2xs" style={{ borderColor: accent }}>
                <span className="text-xl select-none" style={{ color: accent }}>❧</span>
                <span className="text-[24px] font-extrabold tracking-wide px-2" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
                  {design?.customTitle || tr('সনদপত্র (একাডেমিক ও চরিত্র সনদ)', 'CERTIFICATE OF MERIT & CHARACTER')}
                </span>
                <span className="text-xl select-none scale-x-[-1] inline-block" style={{ color: accent }}>❧</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-[13px] mt-4" style={pxStyle(design?.metaFontPx)}>
            <span>
              {tr('সিরিয়াল নং:', 'Serial No.:')}{' '}
              <span className="border-b border-dotted border-black px-2 font-bold tabular-nums">
                {formatNumberByLang(serialNo, lang)}
              </span>
            </span>
            <span>
              {tr('তারিখঃ', 'Date:')}{' '}
              <span className="border-b border-dotted border-black px-4 font-bold tabular-nums">
                {localizeDateStr(issueDate, lang)}
              </span>
            </span>
          </div>

          <div className="mt-4 leading-[2.2] text-justify" style={pxStyle(design?.bodyFontPx)}>
            <p>
              {tr(
                `এই মর্মে সনদ প্রদান করা যাইতেছে যে, ${stName}, জন্ম তারিখঃ ${dobText}। পিতাঃ ${fName}, মাতাঃ ${mName}। গ্রামঃ ${villageText}, ডাকঘর/ইউনিয়নঃ ${unionText}, উপজেলাঃ ${upazilaText}, জেলাঃ ${districtText}। সে ${sessionText} শিক্ষাবর্ষে অত্র মাদরাসায় ${clsName} শ্রেণিতে অধ্যয়ন সমাপ্ত করিয়াছে এবং ${result ? `${examNameText} (${result.grade}, জিপিএ ${gpaText})` : examNameText} পরীক্ষায় উত্তীর্ণ হইয়াছে। মাদরাসায় অধ্যয়নরত অবস্থায় সে মাদরাসার শৃঙ্খলা ভঙ্গের মতো কোনো কার্যকলাপ বা রাষ্ট্রদ্রোহী কোনো কাজের সঙ্গে জড়িত ছিল না। ${design?.customNote ? `${design.customNote} ` : ''}তাহার স্বভাব চরিত্র অত্যন্ত ভালো, আমি তাহার ভবিষ্যৎ ও জীবনের সার্বিক মঙ্গল কামনা করছি।`,
                `This is to certify that ${stName}, Date of Birth: ${dobText}, Child of ${fName} & ${mName}, residing at ${[villageText, upazilaText, districtText].filter((x) => x && x !== '-').join(', ') || '-'}, has successfully completed studies in ${clsName} during the academic session ${sessionText} and passed ${result ? `${examNameText} (Grade ${result.grade}, GPA ${gpaText})` : examNameText}. During study at this institution, the student maintained exemplary moral character and discipline. ${design?.customNote ? `${design.customNote} ` : ''}We wish every success in future endeavors.`,
              )}
            </p>
          </div>
        </div>

        <div className="flex justify-between items-end pt-6 text-[13px] px-4" style={pxStyle(design?.signatoryFontPx)}>
          <div className="text-center">
            <p className="italic font-serif text-slate-700 text-xs mb-1" style={pxStyle(design?.signatoryFontPx)}>{institution.founderName}</p>
            <div className="border-t border-slate-600 pt-1 px-8 font-semibold">
              {design?.signatoryLeft || tr('পরিচালকের স্বাক্ষর', "Director's Signature")}
            </div>
          </div>
          <div
            className="w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center text-[8.5px] font-bold text-center opacity-70"
            style={{ borderColor: accent, color: primary }}
          >
            {tr('প্রাতিষ্ঠানিক সিল', 'OFFICIAL SEAL')}
          </div>
          <div className="text-center">
            <p className="italic font-serif text-slate-700 text-xs mb-1" style={pxStyle(design?.signatoryFontPx)}>{institution.muhtamimName}</p>
            <div className="border-t border-slate-600 pt-1 px-8 font-bold" style={{ color: primary }}>
              {design?.signatoryRight || tr('মুহতামিমের স্বাক্ষর', "Principal's Signature")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. FEE RECEIPT TEMPLATE (Modern Pastel + Formal Official Voucher + 80mm Thermal)
   ============================================================================ */
export const ReceiptTemplate: React.FC<{
  institution: InstitutionInfo;
  student?: StudentRecord;
  tx: FeeTransaction;
  compactThermal?: boolean;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, tx, compactThermal = false, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#047857');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#DC2626');

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const stName = isBn ? tx.studentNameBn : tx.studentNameEn || tx.studentNameBn;
  const fName = isBn ? tx.fatherNameBn : student?.fatherNameEn || tx.fatherNameBn;
  const clsName = tr(tx.classNameBn, tx.classNameEn || tx.classNameBn);
  const feeLabel = tr(tx.feeTypeLabelBn, tx.feeTypeLabelEn || tx.feeTypeLabelBn);
  const methodLabel = formatPaymentMethodLabel(tx.paymentMethod, lang);
  const monthObj = MONTHS_LIST.find((m) => m.value === tx.paymentMonth);
  const monthLabel = monthObj ? tr(monthObj.bn, monthObj.en) : tx.paymentMonth;
  const wordsText = tr(numberToWordsBn(tx.paidAmount), numberToWordsEn(tx.paidAmount));

  if (compactThermal) {
    return (
      <div
        className="doc-page bg-white text-black mx-auto p-4 border border-slate-300 text-xs space-y-2"
        style={{
          width: '320px',
          fontFamily: 'var(--erp-font-family)',
          ...pxStyle(design?.bodyFontPx),
        }}
      >
        <div className="text-center border-b border-dashed border-black pb-2">
          <p className="font-bold text-sm" style={pxStyle(design?.instNameFontPx)}>{instName}</p>
          <p className="text-[10px]" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
          <p className="text-[10px] tabular-nums" style={pxStyle(design?.metaFontPx)}>
            {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
          </p>
        </div>
        <div className="flex justify-between">
          <span>{tr('রশিদ নং:', 'Receipt:')}</span>
          <strong>{formatNumberByLang(design?.customSerialNo || tx.receiptNo, lang)}</strong>
        </div>
        <div className="flex justify-between">
          <span>{tr('তারিখ:', 'Date:')}</span>
          <span>{localizeDateStr(design?.customDate || tx.paymentDate, lang)}</span>
        </div>
        <div className="flex justify-between">
          <span>{tr('আইডি:', 'ID:')}</span>
          <span>{formatNumberByLang(tx.studentId, lang)}</span>
        </div>
        <div className="flex justify-between">
          <span>{tr('নাম:', 'Name:')}</span>
          <span>{stName}</span>
        </div>
        <div className="flex justify-between">
          <span>{tr('শ্রেণি:', 'Class:')}</span>
          <span>{clsName}</span>
        </div>
        <div className="border-y border-dashed border-black py-1.5 space-y-1">
          <div className="flex justify-between">
            <span>
              {feeLabel} ({monthLabel})
            </span>
            <span>{formatNumberByLang(tx.amount, lang)}</span>
          </div>
          {Boolean(tx.lateFine && tx.lateFine > 0) && (
            <div className="flex justify-between">
              <span>{tr('বিলম্ব জরিমানা', 'Late Fine')}</span>
              <span>+{formatNumberByLang(tx.lateFine || 0, lang)}</span>
            </div>
          )}
          {tx.discount > 0 && (
            <div className="flex justify-between">
              <span>{tr('ছাড়', 'Discount')}</span>
              <span>-{formatNumberByLang(tx.discount, lang)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm">
            <span>
              {tr('পরিশোধিত', 'PAID')} ({methodLabel})
            </span>
            <span>
              {formatNumberByLang(tx.paidAmount, lang)} {tr('টাকা', 'BDT')}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{tr('বকেয়া', 'Due')}</span>
            <span>
              {formatNumberByLang(tx.remainingDue, lang)} {tr('টাকা', 'BDT')}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-center pt-1">
          <p className="text-center text-[10px] pt-1 font-semibold">
            {tr('ধন্যবাদ', 'Thank you')} · {instName}
          </p>
        </div>
      </div>
    );
  }

  const effectiveDate = design?.customDate || tx.paymentDate;
  const dateDigits = effectiveDate.replace(/[^0-9]/g, '');
  const ddmmyyyyRaw = `${dateDigits.slice(6, 8)}${dateDigits.slice(4, 6)}${dateDigits.slice(0, 4)}`.padEnd(8, ' ');
  const ddmmyyyy = formatNumberByLang(ddmmyyyyRaw, lang);
  const dateBoxLabels = [
    tr('দি', 'D'),
    tr('দি', 'D'),
    tr('মা', 'M'),
    tr('মা', 'M'),
    tr('ব', 'Y'),
    tr('ব', 'Y'),
    tr('ব', 'Y'),
    tr('ব', 'Y'),
  ];

  // Clean Formal Official Voucher Receipt
  if (isFormal) {
    return (
      <div
        className="doc-page bg-white mx-auto text-black border-[3px] relative overflow-hidden p-6 flex flex-col justify-between"
        style={{
          width: '800px',
          minHeight: '380px',
          borderColor: primary,
          fontFamily: 'var(--erp-font-family)',
          ...pxStyle(design?.bodyFontPx),
        }}
      >
        <div>
          <div className="flex items-center justify-between border-b-2 pb-3" style={{ borderColor: primary }}>
            <div className="flex items-center gap-3">
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(48, design?.logoSizePx)} />
              <div>
                <h2 className="text-xl font-extrabold" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>{instName}</h2>
                <p className="text-[11px] text-slate-600" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
                <p className="text-[10.5px] font-semibold text-slate-600 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                  {tr('রেজিঃ:', 'Reg:')} {formatNumberByLang(design?.customRegNo || institution.regNo, lang)} · {tr('ফোন:', 'Phone:')}{' '}
                  {formatNumberByLang(phone, lang)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block px-5 py-1 text-white font-extrabold text-xs uppercase tracking-wider" style={{ backgroundColor: primary, ...pxStyle(design?.titleFontPx) }}>
                {design?.customTitle || tr('ফি আদায়ের রশিদ', 'OFFICIAL FEE RECEIPT')}
              </span>
              <p className="text-xs font-bold mt-1.5 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                {tr('রশিদ নং:', 'Receipt No:')} {formatNumberByLang(design?.customSerialNo || tx.receiptNo, lang)}
              </p>
              <p className="text-[11px] text-slate-600 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                {tr('তারিখ:', 'Date:')} {localizeDateStr(effectiveDate, lang)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs mt-3 bg-slate-50 border border-slate-300 p-2.5 rounded" style={pxStyle(design?.bodyFontPx)}>
            <p>
              <strong>{tr('শিক্ষার্থী:', 'Student:')}</strong> {stName}
            </p>
            <p>
              <strong>{tr('আইডি:', 'ID:')}</strong> <span className="tabular-nums">{formatNumberByLang(tx.studentId, lang)}</span>
            </p>
            <p>
              <strong>{tr('শ্রেণি:', 'Class:')}</strong> {clsName}
            </p>
            <p>
              <strong>{tr('পিতার নাম:', "Father's Name:")}</strong> {fName}
            </p>
            <p>
              <strong>{tr('মাস / বছর:', 'Period:')}</strong> {monthLabel}, {formatNumberByLang(tx.paymentYear, lang)}
            </p>
            <p>
              <strong>{tr('মাধ্যম:', 'Method:')}</strong> {methodLabel}
            </p>
          </div>

          <table className="w-full border-collapse text-xs mt-3" style={pxStyle(design?.bodyFontPx)}>
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-500 px-3 py-1.5 text-left">{tr('ফি-এর বিবরণ', 'Fee Description')}</th>
                <th className="border border-slate-500 px-3 py-1.5 text-right">{tr('মূল ফি', 'Amount')}</th>
                <th className="border border-slate-500 px-3 py-1.5 text-right">{tr('ছাড়', 'Discount')}</th>
                <th className="border border-slate-500 px-3 py-1.5 text-right">{tr('পরিশোধিত', 'Paid')}</th>
                <th className="border border-slate-500 px-3 py-1.5 text-right">{tr('বকেয়া', 'Due')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-400 px-3 py-2 font-semibold">
                  {feeLabel}
                  {Boolean(tx.lateFine && tx.lateFine > 0) && (
                    <span className="block text-[10px] text-amber-700">
                      (+ {tr('বিলম্ব জরিমানা:', 'Late Fine:')} {formatNumberByLang(tx.lateFine || 0, lang)})
                    </span>
                  )}
                </td>
                <td className="border border-slate-400 px-3 py-2 text-right tabular-nums">
                  {formatNumberByLang(tx.amount + (tx.lateFine || 0), lang)}
                </td>
                <td className="border border-slate-400 px-3 py-2 text-right tabular-nums">{formatNumberByLang(tx.discount, lang)}</td>
                <td className="border border-slate-400 px-3 py-2 text-right font-extrabold tabular-nums">{formatNumberByLang(tx.paidAmount, lang)}</td>
                <td className="border border-slate-400 px-3 py-2 text-right tabular-nums">{formatNumberByLang(tx.remainingDue, lang)}</td>
              </tr>
            </tbody>
          </table>

          <p className="text-xs mt-2.5 font-semibold" style={pxStyle(design?.bodyFontPx)}>
            {tr('কথায়:', 'In Words:')} {wordsText}
          </p>
        </div>

        <div className="flex justify-between items-end pt-6 text-xs" style={pxStyle(design?.signatoryFontPx)}>
          <span className="border-t border-black pt-1 px-4 font-semibold">
            {design?.signatoryLeft || tr('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}
          </span>
          <span className="text-[10.5px] text-slate-500" style={pxStyle(design?.signatoryFontPx)}>{instName}</span>
          <span className="border-t border-black pt-1 px-4 font-bold">
            {design?.signatoryRight || tr('আদায়কারীর স্বাক্ষর', "Collector's Signature")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="doc-page mx-auto text-black border border-slate-300 relative overflow-hidden flex"
      style={{
        width: '800px',
        minHeight: '360px',
        background: design?.paperBg || 'linear-gradient(125deg, #DCFCE7 0%, #FEF3C7 48%, #FCE7F3 72%, #E0F2FE 100%)',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      <div
        className="w-10 shrink-0 border-r border-amber-700/20"
        style={{ background: 'linear-gradient(180deg, #D9B382 0%, #C69C6D 100%)' }}
      />

      <svg className="absolute inset-0 left-10 w-[760px] h-full pointer-events-none" viewBox="0 0 760 360" preserveAspectRatio="none">
        <g opacity="0.35" stroke="#FFFFFF" fill="none">
          {[50, 75, 100, 125, 150, 175, 200, 225, 250].map((r) => (
            <ellipse key={r} cx="110" cy="115" rx={r * 1.4} ry={r * 0.7} strokeWidth="0.9" transform="rotate(-12 110 115)" />
          ))}
        </g>
        <g opacity="0.16" fill={primary}>
          <rect x="170" y="215" width="16" height="90" />
          <path d="M168,215 Q178,195 188,215 Z" />
          <path d="M225,245 Q275,180 325,245 Z" />
          <rect x="215" y="245" width="120" height="60" />
          <rect x="370" y="190" width="18" height="115" />
          <path d="M367,190 Q379,165 391,190 Z" />
          <path d="M445,235 Q485,185 525,235 Z" />
          <rect x="440" y="235" width="90" height="70" />
          <path d="M580,220 Q630,165 680,220 Z" />
          <rect x="570" y="220" width="120" height="85" />
        </g>
      </svg>

      <div className="relative z-10 flex-1 px-6 py-4 flex flex-col justify-between" style={pxStyle(design?.bodyFontPx)}>
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="pt-1 shrink-0">
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(46, design?.logoSizePx)} />
            </div>
            <div className="flex-1 text-center">
              <h2
                className="text-[26px] font-extrabold tracking-tight leading-none"
                style={{
                  color: accent,
                  textShadow: '-1.5px -1.5px 0 #fff, 1.5px -1.5px 0 #fff, -1.5px 1.5px 0 #fff, 1.5px 1.5px 0 #fff',
                  ...pxStyle(design?.instNameFontPx),
                }}
              >
                {instName}
              </h2>
              <div className="flex flex-wrap justify-center gap-x-5 text-[11px] font-bold text-slate-900 mt-1" style={pxStyle(design?.metaFontPx)}>
                <span>
                  {tr('স্থাপিত :', 'Est.:')} {formatNumberByLang(institution.estYear, lang)},{' '}
                  {tr('রেজিঃ নং-', 'Reg:')} {formatNumberByLang(design?.customRegNo || institution.regNo, lang)}
                </span>
                <span>
                  {tr('মোবাঃ', 'Phone:')} {formatNumberByLang(phone, lang)}
                </span>
              </div>
              <p className="text-[13px] font-extrabold text-[#1E3A8A] mt-0.5" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
            </div>
            {(tx.photoDataUrl || student?.photoDataUrl) ? (
              <div className="w-11 h-12 border border-slate-500 bg-white overflow-hidden shrink-0">
                <img src={tx.photoDataUrl || student?.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-11 shrink-0" />
            )}
          </div>

          <div className="flex items-center justify-between mt-2.5 gap-2">
            <span className="text-[12px] font-bold" style={pxStyle(design?.metaFontPx)}>
              {tr('নং-', 'No.')}{' '}
              <span style={{ color: accent }}>{formatNumberByLang(design?.customSerialNo || tx.receiptNo, lang)}</span>
            </span>

            <div className="flex items-center gap-1.5">
              <div className="flex gap-0.5 -skew-x-12">
                <span className="w-1 h-6" style={{ backgroundColor: primary }} />
                <span className="w-1 h-6" style={{ backgroundColor: accent }} />
                <span className="w-1 h-6 bg-[#EA580C]" />
              </div>
              <span className="text-white font-extrabold px-7 py-1 text-[14px] -skew-x-12 shadow-sm" style={{ backgroundColor: primary, ...pxStyle(design?.titleFontPx) }}>
                <span className="inline-block skew-x-12">
                  {design?.customTitle || tr('ফি আদায়ের রশিদ', 'FEE RECEIPT')}
                </span>
              </span>
              <div className="flex gap-0.5 -skew-x-12">
                <span className="w-1 h-6 bg-[#EA580C]" />
                <span className="w-1 h-6" style={{ backgroundColor: accent }} />
                <span className="w-1 h-6" style={{ backgroundColor: primary }} />
              </div>
            </div>

            <div className="flex items-end gap-0.5">
              <span className="text-[11px] font-bold mr-1 pb-1" style={pxStyle(design?.metaFontPx)}>{tr('তারিখঃ', 'Date:')}</span>
              {ddmmyyyy.split('').map((ch, idx) => (
                <div key={idx} className="flex flex-col items-center">
                  <span className="text-[8px] font-semibold text-slate-600 leading-none mb-0.5">{dateBoxLabels[idx]}</span>
                  <span className="w-[20px] h-[22px] border border-slate-700 bg-white flex items-center justify-center font-bold text-[11px]">
                    {ch}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-2 text-[12px]" style={pxStyle(design?.bodyFontPx)}>
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-7 flex items-baseline">
                <span className="font-semibold shrink-0 mr-1.5">{tr('নাম :', 'Name :')}</span>
                <span className="flex-1 border-b border-dotted border-black font-bold px-1">
                  {stName} ({formatNumberByLang(tx.studentId, lang)})
                </span>
              </div>
              <div className="col-span-5 flex items-baseline">
                <span className="font-semibold shrink-0 mr-1.5">{tr('পিতার নাম :', "Father's Name :")}</span>
                <span className="flex-1 border-b border-dotted border-black px-1">{fName}</span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-4 flex items-baseline">
                <span className="font-semibold shrink-0 mr-1.5">{tr('শ্রেণি :', 'Class :')}</span>
                <span className="flex-1 border-b border-dotted border-black px-1">{clsName}</span>
              </div>
              <div className="col-span-8 flex items-baseline">
                <span className="font-semibold shrink-0 mr-1.5">{tr('বিবরণ ও মাধ্যম :', 'Fee & Method :')}</span>
                <span className="flex-1 border-b border-dotted border-black px-1">
                  {feeLabel} ({monthLabel}, {formatNumberByLang(tx.paymentYear, lang)}) · {methodLabel}
                  {Boolean(tx.lateFine && tx.lateFine > 0)
                    ? ` · ${tr('জরিমানা:', 'Fine:')} ${formatNumberByLang(tx.lateFine || 0, lang)}`
                    : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="border-[1.5px] border-black bg-white px-4 py-1.5 min-w-[155px] font-extrabold text-[15px] tabular-nums" style={pxStyle(design?.bodyFontPx ? design.bodyFontPx + 2 : undefined)}>
                {tr('৳', 'BDT')} {formatNumberByLang(tx.paidAmount, lang)}/-
              </div>
              <div className="flex-1 flex items-baseline text-[12px]" style={pxStyle(design?.bodyFontPx)}>
                <span className="font-semibold shrink-0 mr-1.5">{tr('টাকা (কথায়) :', 'In Words :')}</span>
                <span className="flex-1 border-b border-dotted border-black px-1 font-medium">
                  {wordsText} ({tr('বকেয়া:', 'Due:')} {formatNumberByLang(tx.remainingDue, lang)} {tr('৳', 'BDT')})
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-end pt-5 text-[11.5px] gap-4" style={pxStyle(design?.signatoryFontPx)}>
          <div className="border-t border-dotted border-black pt-0.5 px-4 font-semibold">
            {design?.signatoryLeft || tr('অভিভাবকের স্বাক্ষর', "Guardian's Signature")}
          </div>
          <div className="text-center leading-tight">
            <p className="text-[10.5px] font-bold" style={{ color: accent, ...pxStyle(design?.signatoryFontPx) }}>
              {tr('সার্বিক তত্ত্বাবধানে :', 'Supervised By :')}
            </p>
            <p className="text-[10.5px] font-semibold text-slate-900" style={pxStyle(design?.signatoryFontPx)}>{instName}</p>
          </div>
          <div className="border-t border-dotted border-black pt-0.5 px-4 font-semibold">
            {design?.signatoryRight || tr('আদায়কারীর স্বাক্ষর', "Collector's Signature")}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. ADMIT CARD TEMPLATE (Upgraded Modern Color + Formal Classic)
   ============================================================================ */
export const AdmitCardTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  classItem?: ClassItem;
  examName?: string;
  examDate?: string;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, classItem, examName, examDate, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0F5C4D');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#D97706');
  const paperBg = design?.paperBg || '#FFFFFF';
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);
  const resolvedExamName = design?.customExamName || examName || tr('প্রথম সাময়িক পরীক্ষা', 'First Term Examination');
  const resolvedExamDate = design?.customDate || examDate || new Date().toISOString().slice(0, 10);
  const sessionText = design?.customSession || student.session;

  const admitLogoSz = scaleLogoSize(52, design?.logoSizePx);

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '790px',
        minHeight: '530px',
        backgroundColor: paperBg,
        border: showBorder ? (isFormal ? `3px double ${primary}` : `4px solid ${primary}`) : undefined,
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.05]">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 270} />
        </div>
      )}

      <div className="relative z-10 flex flex-col justify-between min-h-[520px]" style={{ fontSize: `${(design?.bodyFontPx ?? 12) * fontScale}px` }}>
        <div>
          {/* Modern Color Gradient Banner OR Formal White Header */}
          <div
            className={`px-6 py-4 flex items-center justify-between gap-4 border-b-2 ${isFormal ? 'bg-white' : 'text-white'}`}
            style={{
              background: isFormal ? '#FFFFFF' : `linear-gradient(135deg, ${primary} 0%, #0B3B49 100%)`,
              borderColor: isFormal ? primary : accent,
            }}
          >
            <div
              className="rounded-full bg-white p-1 border-2 shadow-xs flex items-center justify-center shrink-0"
              style={{
                borderColor: accent,
                width: `${Math.max(58, admitLogoSz + 12)}px`,
                height: `${Math.max(58, admitLogoSz + 12)}px`,
              }}
            >
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={admitLogoSz} />
            </div>

            <div className="text-center flex-1">
              <p className="text-xs font-bold" style={{ color: isFormal ? accent : '#FDE68A', ...pxStyle(design?.arabicNameFontPx) }}>
                {institution.arabicName}
              </p>
              <h2 className="text-[21px] font-extrabold leading-tight mt-0.5" style={{ color: isFormal ? primary : '#FFFFFF', ...pxStyle(design?.instNameFontPx) }}>
                {instName}
              </h2>
              <p className={`text-[11px] ${isFormal ? 'text-slate-600' : 'text-white/85'}`} style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
              <div
                className="inline-block text-xs font-extrabold px-6 py-0.5 rounded-full mt-2 shadow-xs"
                style={{
                  backgroundColor: isFormal ? primary : accent,
                  color: '#FFFFFF',
                  ...pxStyle(design?.titleFontPx),
                }}
              >
                {design?.customTitle || tr('পরীক্ষার প্রবেশপত্র', 'EXAMINATION ADMIT CARD')}
              </div>
            </div>

            <div className="w-20 h-24 border-2 bg-white overflow-hidden shrink-0 flex items-center justify-center rounded-xs shadow-xs" style={{ borderColor: accent }}>
              {student.photoDataUrl ? (
                <img src={student.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] text-slate-400">{tr('ছবি', 'Photo')}</span>
              )}
            </div>
          </div>

          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs p-3 rounded-lg border bg-slate-50/75" style={{ borderColor: `${primary}35`, ...pxStyle(design?.bodyFontPx) }}>
              <p>
                <strong>{tr('শিক্ষার্থীর নাম:', 'Student Name:')}</strong> {stName}
              </p>
              <p>
                <strong>{tr('আইডি নং:', 'ID No:')}</strong>{' '}
                <span className="font-bold tabular-nums" style={{ color: primary }}>{formatNumberByLang(student.studentId, lang)}</span>
              </p>
              <p>
                <strong>{tr('পিতার নাম:', "Father's Name:")}</strong> {fName}
              </p>
              <p>
                <strong>{tr('শ্রেণি ও রোল:', 'Class & Roll:')}</strong> {clsName} ·{' '}
                {tr('রোল:', 'Roll:')} <strong className="tabular-nums">{formatNumberByLang(student.rollNumber, lang)}</strong>
              </p>
              <p>
                <strong>{tr('পরীক্ষার নাম:', 'Examination:')}</strong> {resolvedExamName} (
                {formatNumberByLang(sessionText, lang)})
              </p>
              <p>
                <strong>{tr('পরীক্ষা শুরুর তারিখ:', 'Exam Start Date:')}</strong>{' '}
                <span className="tabular-nums font-semibold">{localizeDateStr(resolvedExamDate, lang)}</span>
              </p>
            </div>

            <div className="mt-4">
              <p className="text-xs font-extrabold mb-1.5" style={{ color: primary, ...pxStyle(design?.metaFontPx) }}>
                {tr('পরীক্ষার বিষয়সমূহ:', 'Examination Subjects:')}
              </p>
              <table className="w-full border-collapse text-xs bg-white" style={pxStyle(design?.bodyFontPx)}>
                <thead>
                  <tr style={{ backgroundColor: isFormal ? '#F1F5F9' : `${primary}15` }}>
                    <th className="border border-slate-500 p-1.5 w-14">{tr('ক্রমিক', 'Sl.')}</th>
                    <th className="border border-slate-500 p-1.5 text-left">{tr('বিষয়ের নাম', 'Subject Name')}</th>
                    <th className="border border-slate-500 p-1.5 w-24">{tr('পূর্ণমান', 'Full Marks')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(classItem?.subjects || []).map((sub, i) => (
                    <tr key={sub.id} className={i % 2 === 1 ? 'bg-slate-50/50' : ''}>
                      <td className="border border-slate-400 p-1.5 text-center tabular-nums">{formatNumberByLang(i + 1, lang)}</td>
                      <td className="border border-slate-400 p-1.5 font-medium">{tr(sub.nameBn, sub.nameEn || sub.nameBn)}</td>
                      <td className="border border-slate-400 p-1.5 text-center tabular-nums font-semibold">
                        {formatNumberByLang(sub.fullMarks, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {design?.customNote && <p className="text-[11px] text-slate-600 mt-3 italic" style={pxStyle(design?.bodyFontPx)}>{design.customNote}</p>}
          </div>
        </div>

        <div className="flex justify-between items-end px-6 pb-5 pt-10 text-xs" style={pxStyle(design?.signatoryFontPx)}>
          <span className="border-t border-black pt-1 px-4 font-semibold">
            {design?.signatoryLeft || tr('শ্রেণি শিক্ষকের স্বাক্ষর', "Class Teacher's Signature")}
          </span>
          <span className="text-[10px] text-slate-500 font-medium" style={pxStyle(design?.signatoryFontPx)}>
            {tr('পরীক্ষার হলে প্রবেশপত্র সঙ্গে আনা বাধ্যতামূলক', 'Admit Card is mandatory inside the exam hall')}
          </span>
          <span className="border-t border-black pt-1 px-4 font-bold" style={{ color: primary }}>
            {design?.signatoryRight || tr('মুহতামিমের স্বাক্ষর ও সিল', "Principal's Signature & Seal")}
          </span>
        </div>
      </div>
    </div>
  );
};
