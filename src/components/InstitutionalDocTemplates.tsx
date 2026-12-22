import React from 'react';
import {
  DocumentCustomConfig,
  ExamResult,
  InstitutionInfo,
  LanguageCode,
  StudentRecord,
} from '../types/erp';
import { MadrasaLogoMark } from './SplashScreen';
import { useErp } from '../context/ErpContext';
import { displayGeoName, formatNumberByLang, localizeDateStr } from '../utils/imageAndExport';

function formatGeoAddr(addr: StudentRecord['permanentAddress'] | undefined, lang: LanguageCode): string {
  if (!addr) return '';
  return [
    displayGeoName(addr.village || '', lang),
    displayGeoName(addr.union || '', lang),
    displayGeoName(addr.upazila || '', lang),
    displayGeoName(addr.district || '', lang),
  ]
    .filter(Boolean)
    .join(', ');
}

function pxStyle(customPx?: number): React.CSSProperties | undefined {
  return customPx !== undefined ? { fontSize: `${customPx}px` } : undefined;
}

function scaleLogoSize(defaultSize: number, customLogoPx?: number): number {
  if (customLogoPx === undefined) return defaultSize;
  return Math.max(18, Math.round(defaultSize * (customLogoPx / 62)));
}

/* ============================================================================
   7. TRANSFER CERTIFICATE (ছাড়পত্র / ট্রান্সফার সার্টিফিকেট)
   ============================================================================ */
export const TransferCertificateTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';
  const isOrnate = variant === 'ornate';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0F4C5C');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#B45309');
  const paperBg = design?.paperBg || (isFormal ? '#FFFFFF' : '#FFFDF7');
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const issueDate = design?.customDate || new Date().toISOString().slice(0, 10);
  const serialNo = design?.customSerialNo || `TC-${student.studentId}`;
  const session = design?.customSession || student.session;
  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const mName = isBn ? student.motherNameBn : student.motherNameEn || student.motherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);
  const reasonText =
    design?.customReason ||
    tr('অভিভাবকের আবেদনের প্রেক্ষিতে ও স্থানান্তরজনিত কারণে', "Upon guardian's request / family relocation");

  const addrLine = formatGeoAddr(student.permanentAddress, lang);

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '820px',
        minHeight: '1080px',
        padding: '32px',
        backgroundColor: paperBg,
        boxSizing: 'border-box',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showBorder && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 820 1080" preserveAspectRatio="none">
          <rect
            x="16"
            y="16"
            width="788"
            height="1048"
            fill="none"
            stroke={primary}
            strokeWidth={isFormal ? '3' : isOrnate ? '4' : '2.5'}
          />
          <rect
            x="23"
            y="23"
            width="774"
            height="1034"
            fill="none"
            stroke={accent}
            strokeWidth="1"
            strokeDasharray={isOrnate ? '6 3' : undefined}
          />
          {!isFormal && (
            <>
              <circle cx="28" cy="28" r="6" fill={accent} />
              <circle cx="792" cy="28" r="6" fill={accent} />
              <circle cx="28" cy="1052" r="6" fill={accent} />
              <circle cx="792" cy="1052" r="6" fill={accent} />
            </>
          )}
        </svg>
      )}

      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06]">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 340} />
        </div>
      )}

      <div
        className="relative z-10 px-6 py-4 flex flex-col justify-between min-h-[1005px]"
        style={{ fontSize: `${(design?.bodyFontPx ?? 13.5) * fontScale}px` }}
      >
        <div>
          <p className="text-center text-xs font-bold tracking-wide" style={{ color: primary }}>
            {tr('বিসমিল্লাহির রাহমানির রাহীম', 'In the Name of Allah, the Most Gracious')}
          </p>

          <div className="flex items-center justify-between gap-4 mt-2 pb-4 border-b-2" style={{ borderColor: primary }}>
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(74, design?.logoSizePx)} />
            <div className="flex-1 text-center">
              <p className="text-base font-bold leading-tight" style={{ color: accent, ...pxStyle(design?.arabicNameFontPx) }}>
                {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
              </p>
              <h1 className="text-2xl font-extrabold leading-tight mt-0.5" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>
                {instName}
              </h1>
              <p className="text-xs font-semibold text-slate-700 mt-0.5" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
              <p className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                {tr('প্রতিষ্ঠিত:', 'Est.:')} {formatNumberByLang(institution.estYear, lang)} ·{' '}
                {tr('রেজিঃ নং:', 'Reg:')} {design?.customRegNo || institution.regNo} ·{' '}
                {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>
            <div className="w-[78px] h-[92px] border border-slate-400 bg-white overflow-hidden shrink-0 flex items-center justify-center">
              {student.photoDataUrl ? (
                <img src={student.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] text-slate-400">{tr('ছবি', 'Photo')}</span>
              )}
            </div>
          </div>

          <div className="text-center my-5">
            <span
              className={`inline-block px-8 py-1.5 text-lg font-extrabold tracking-wide ${
                isFormal ? 'border-2 bg-white' : 'text-white rounded-md shadow-sm'
              }`}
              style={{
                ...(isFormal ? { borderColor: primary, color: primary } : { backgroundColor: primary }),
                ...pxStyle(design?.titleFontPx),
              }}
            >
              {design?.customTitle || tr('ছাড়পত্র (ট্রান্সফার সার্টিফিকেট)', 'TRANSFER CERTIFICATE (T.C.)')}
            </span>
          </div>

          <div className="flex justify-between items-center text-xs font-semibold mb-5 px-1" style={pxStyle(design?.metaFontPx)}>
            <span>
              {tr('স্মারক / সিরিয়াল নং:', 'Memo / Serial No.:')}{' '}
              <strong className="border-b border-dotted border-black px-2 tabular-nums">{formatNumberByLang(serialNo, lang)}</strong>
            </span>
            <span>
              {tr('ইস্যুর তারিখ:', 'Date of Issue:')}{' '}
              <strong className="border-b border-dotted border-black px-2 tabular-nums">{localizeDateStr(issueDate, lang)}</strong>
            </span>
          </div>

          <div className="leading-[2.05] text-justify mb-5">
            <p>
              {tr(
                `এই মর্মে প্রত্যয়ন ও ছাড়পত্র প্রদান করা যাইতেছে যে, ${stName} (আইডি নং: ${formatNumberByLang(student.studentId, lang)}), পিতাঃ ${fName}, মাতাঃ ${mName}, ঠিকানাঃ ${addrLine || instAddr} — অত্র মাদরাসার একজন নিয়মিত শিক্ষার্থী ছিল। সে ${formatNumberByLang(session, lang)} শিক্ষাবর্ষে ${clsName} শ্রেণিতে (রোল নং: ${formatNumberByLang(student.rollNumber, lang)}) অধ্যয়নরত ছিল এবং তাহার জন্ম তারিখ ${localizeDateStr(student.dob, lang)}।`,
                `This is to certify that ${stName} (Student ID: ${formatNumberByLang(student.studentId, lang)}), Child of ${fName} and ${mName}, residing at ${addrLine || instAddr}, was a bonafide student of this institution in class ${clsName} (Roll: ${formatNumberByLang(student.rollNumber, lang)}) during the academic session ${formatNumberByLang(session, lang)}. Her Date of Birth as recorded in the Madrasa register is ${localizeDateStr(student.dob, lang)}.`,
              )}
            </p>
          </div>

          <table className="w-full border-collapse text-xs bg-white mb-5">
            <tbody>
              {[
                [tr('ভর্তির তারিখ', 'Date of Admission'), localizeDateStr(student.admissionDate, lang)],
                [tr('অধ্যয়নকৃত সর্বশেষ শ্রেণি', 'Last Class Studied'), clsName],
                [tr('মাদরাসার সকল বেতন ও ফি পরিশোধ অবস্থা', 'Dues & Financial Clearance'), tr('সকল বকেয়া পরিশোধিত (ক্লিয়ার)', 'All institutional dues cleared')],
                [tr('আচরণ ও চরিত্র', 'Conduct & Moral Character'), tr('অত্যন্ত ভালো ও প্রশংসনীয়', 'Satisfactory & Exemplary')],
                [tr('ছাড়পত্র গ্রহণের কারণ', 'Reason for Leaving'), reasonText],
                [tr('ছাড়পত্র প্রদানের তারিখ', 'Date of Leaving / Issue'), localizeDateStr(issueDate, lang)],
              ].map(([label, val], idx) => (
                <tr key={idx}>
                  <td className="border border-slate-500 px-3 py-2 font-bold w-64 bg-slate-50">{label}</td>
                  <td className="border border-slate-500 px-3 py-2 font-semibold">{val}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {design?.customNote && (
            <p className="text-xs italic text-slate-700 border-l-2 pl-3 py-1 mb-4" style={{ borderColor: accent }}>
              {design.customNote}
            </p>
          )}

          <p className="text-xs leading-relaxed">
            {tr(
              'অত্র প্রতিষ্ঠানে অধ্যয়নকালে সে মাদরাসার শৃঙ্খলাবিরোধী কোনো কর্মকাণ্ডে জড়িত ছিল না। আমরা তাহার উজ্জ্বল ভবিষ্যৎ ও দ্বীনি-দুনিয়াবি কল্যাণ কামনা করি।',
              'During her tenure at the Madrasa, she maintained exemplary discipline and conduct. We wish her every success in future academic and spiritual endeavors.',
            )}
          </p>
        </div>

        <div className="flex justify-between items-end pt-12 text-xs px-2" style={pxStyle(design?.signatoryFontPx)}>
          <div className="text-center">
            <div className="border-t border-black pt-1 px-5 font-semibold">
              {design?.signatoryLeft || tr('দপ্তর সম্পাদক / হিসাবরক্ষক', 'Office Secretary / Accounts')}
            </div>
          </div>
          <div className="text-center">
            <div
              className="w-20 h-20 rounded-full border-2 border-dashed flex items-center justify-center text-[9px] font-bold opacity-60 mx-auto"
              style={{ borderColor: primary, color: primary }}
            >
              {tr('প্রাতিষ্ঠানিক সিল', 'OFFICIAL SEAL')}
            </div>
          </div>
          <div className="text-center">
            <p className="font-serif italic text-slate-700 mb-1">{institution.muhtamimName}</p>
            <div className="border-t border-black pt-1 px-6 font-bold" style={{ color: primary }}>
              {design?.signatoryRight || tr('মুহতামিম / প্রিন্সিপালের স্বাক্ষর', 'Muhtamim / Principal')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   8. STUDY / BONAFIDE CERTIFICATE (প্রত্যয়নপত্র / অধ্যয়ন সনদ)
   ============================================================================ */
export const StudyCertificateTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';
  const isOrnate = variant === 'ornate';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0D5C4B');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#D97706');
  const paperBg = design?.paperBg || '#FFFFFF';
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const issueDate = design?.customDate || new Date().toISOString().slice(0, 10);
  const serialNo = design?.customSerialNo || `SC-${student.studentId}`;
  const session = design?.customSession || student.session;
  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const mName = isBn ? student.motherNameBn : student.motherNameEn || student.motherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);

  const addrLine = formatGeoAddr(student.permanentAddress, lang);

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '820px',
        minHeight: '960px',
        padding: '32px',
        backgroundColor: paperBg,
        boxSizing: 'border-box',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showBorder && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 820 960" preserveAspectRatio="none">
          <rect x="16" y="16" width="788" height="928" fill="none" stroke={primary} strokeWidth={isOrnate ? '4' : '2.8'} />
          <rect x="23" y="23" width="774" height="914" fill="none" stroke={accent} strokeWidth="1" />
        </svg>
      )}

      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.06]">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 320} />
        </div>
      )}

      <div
        className="relative z-10 px-8 py-5 flex flex-col justify-between min-h-[880px]"
        style={{ fontSize: `${(design?.bodyFontPx ?? 14) * fontScale}px` }}
      >
        <div>
          <p className="text-center text-xs font-bold" style={{ color: primary }}>
            {tr('বিসমিল্লাহির রাহমানির রাহীম', 'In the Name of Allah, the Most Compassionate')}
          </p>

          <div className="flex items-center justify-between gap-4 mt-2 pb-4 border-b-2" style={{ borderColor: primary }}>
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(72, design?.logoSizePx)} />
            <div className="flex-1 text-center">
              <p className="text-base font-bold" style={{ color: accent, ...pxStyle(design?.arabicNameFontPx) }}>
                {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
              </p>
              <h1 className="text-2xl font-extrabold mt-0.5" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>{instName}</h1>
              <p className="text-xs font-semibold text-slate-700 mt-0.5" style={pxStyle(design?.addressFontPx)}>{instAddr}</p>
              <p className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums" style={pxStyle(design?.metaFontPx)}>
                {tr('স্থাপিত:', 'Est.:')} {formatNumberByLang(institution.estYear, lang)} ·{' '}
                {tr('রেজিঃ নং:', 'Reg:')} {design?.customRegNo || institution.regNo} ·{' '}
                {tr('ফোন:', 'Phone:')} {formatNumberByLang(phone, lang)}
              </p>
            </div>
            <div className="w-[74px] h-[88px] border border-slate-400 bg-white overflow-hidden shrink-0 flex items-center justify-center">
              {student.photoDataUrl ? (
                <img src={student.photoDataUrl} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] text-slate-400">{tr('ছবি', 'Photo')}</span>
              )}
            </div>
          </div>

          <div className="text-center my-6">
            <span
              className={`inline-block px-10 py-1.5 text-lg font-extrabold ${
                isFormal ? 'border-2 bg-white' : 'text-white rounded-full shadow-sm'
              }`}
              style={{
                ...(isFormal ? { borderColor: primary, color: primary } : { backgroundColor: primary }),
                ...pxStyle(design?.titleFontPx),
              }}
            >
              {design?.customTitle || tr('প্রত্যয়নপত্র (অধ্যয়ন সনদ)', 'STUDY / BONAFIDE CERTIFICATE')}
            </span>
          </div>

          <div className="flex justify-between items-center text-xs font-semibold mb-6" style={pxStyle(design?.metaFontPx)}>
            <span>
              {tr('সূত্র / স্মারক নং:', 'Ref. No.:')}{' '}
              <strong className="border-b border-dotted border-black px-2 tabular-nums">{formatNumberByLang(serialNo, lang)}</strong>
            </span>
            <span>
              {tr('তারিখ:', 'Date:')}{' '}
              <strong className="border-b border-dotted border-black px-2 tabular-nums">{localizeDateStr(issueDate, lang)}</strong>
            </span>
          </div>

          <div className="leading-[2.35] text-justify space-y-5">
            <p>
              {tr(
                `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, ${stName}, পিতাঃ ${fName}, মাতাঃ ${mName}, স্থায়ী ঠিকানাঃ ${addrLine || instAddr} — সে অত্র ${instName}-এর একজন নিয়মিত ও বৈধ শিক্ষার্থী। বর্তমানে সে ${formatNumberByLang(session, lang)} শিক্ষাবর্ষে ${clsName} শ্রেণিতে (আইডি নং: ${formatNumberByLang(student.studentId, lang)}, রোল নং: ${formatNumberByLang(student.rollNumber, lang)}, ধরন: ${student.residenceType === 'residential' ? 'আবাসিক' : 'অনাবাসিক'}) অধ্যয়নরত আছে।`,
                `This is to certify that ${stName}, daughter of ${fName} and ${mName}, residing at ${addrLine || instAddr}, is a bonafide regular student of ${instName}. She is currently enrolled in ${clsName} (Student ID: ${formatNumberByLang(student.studentId, lang)}, Roll No.: ${formatNumberByLang(student.rollNumber, lang)}, Type: ${student.residenceType === 'residential' ? 'Residential' : 'Non-Residential'}) for the academic session ${formatNumberByLang(session, lang)}.`,
              )}
            </p>
            <p>
              {tr(
                `মাদরাসার ভর্তি রেজিস্টার অনুযায়ী তাহার জন্ম তারিখ ${localizeDateStr(student.dob, lang)}${student.birthRegNo ? ` এবং জন্ম নিবন্ধন নম্বর ${formatNumberByLang(student.birthRegNo, lang)}` : ''}।${design?.customNote ? ` ${design.customNote}` : ''} মাদরাসায় অধ্যয়নরত অবস্থায় তাহার স্বভাব-চরিত্র, আচার-আচরণ ও শৃঙ্খলাবোধ অত্যন্ত সন্তোষজনক। আমি তাহার সার্বিক উন্নতি ও উজ্জ্বল ভবিষ্যৎ কামনা করছি।`,
                `According to the institutional admission register, her Date of Birth is ${localizeDateStr(student.dob, lang)}${student.birthRegNo ? ` and Birth Registration No. is ${formatNumberByLang(student.birthRegNo, lang)}` : ''}.${design?.customNote ? ` ${design.customNote}` : ''} Her academic attendance, discipline, and moral character are commendable. We wish her continued success in her educational journey.`,
              )}
            </p>
          </div>
        </div>

        <div className="flex justify-between items-end pt-14 text-xs" style={pxStyle(design?.signatoryFontPx)}>
          <div className="text-center">
            <div className="border-t border-black pt-1 px-6 font-semibold">
              {design?.signatoryLeft || tr('শ্রেণি শিক্ষক / যাচাইকারী', 'Class Teacher / Verifier')}
            </div>
          </div>
          <div className="text-center">
            <div
              className="w-20 h-20 rounded-full border-2 border-dashed flex items-center justify-center text-[9px] font-bold opacity-60 mx-auto"
              style={{ borderColor: primary, color: primary }}
            >
              {tr('সিলমোহর', 'SEAL')}
            </div>
          </div>
          <div className="text-center">
            <p className="font-serif italic text-slate-700 mb-1">{institution.muhtamimName}</p>
            <div className="border-t border-black pt-1 px-7 font-bold" style={{ color: primary }}>
              {design?.signatoryRight || tr('মুহতামিম / প্রিন্সিপালের স্বাক্ষর', 'Muhtamim / Principal')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   9. TESTIMONIAL / CHARACTER CERTIFICATE (প্রশংসাপত্র / চারিত্রিক সনদ)
   ============================================================================ */
export const TestimonialTemplate: React.FC<{
  institution: InstitutionInfo;
  student: StudentRecord;
  result?: ExamResult;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, student, result, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'ornate';
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : variant === 'royal' ? '#6D1339' : '#581C3C');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#B45309');
  const paperBg = design?.paperBg || (isFormal ? '#FFFFFF' : '#FAF6EC');
  const fontScale = design?.fontScale || 1;
  const showWatermark = design?.showWatermark !== false;
  const showBorder = design?.showBorder !== false;

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const issueDate = design?.customDate || new Date().toISOString().slice(0, 10);
  const serialNo = design?.customSerialNo || `TM-${student.studentId}`;
  const session = design?.customSession || student.session;
  const stName = isBn ? student.nameBn : student.nameEn || student.nameBn;
  const fName = isBn ? student.fatherNameBn : student.fatherNameEn || student.fatherNameBn;
  const mName = isBn ? student.motherNameBn : student.motherNameEn || student.motherNameBn;
  const clsName = tr(student.classNameBn, student.classNameEn || student.classNameBn);

  const villageText = displayGeoName(student.permanentAddress?.village || '', lang) || instAddr;
  const upazilaText = displayGeoName(student.permanentAddress?.upazila || institution.upazila || '', lang);
  const districtText = displayGeoName(student.permanentAddress?.district || institution.district || '', lang);

  return (
    <div
      className="doc-page text-black mx-auto relative overflow-hidden"
      style={{
        width: '960px',
        minHeight: '680px',
        padding: '28px',
        backgroundColor: paperBg,
        boxSizing: 'border-box',
        fontFamily: 'var(--erp-font-family)',
      }}
    >
      {showBorder && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 960 680" preserveAspectRatio="none">
          {!isFormal && (
            <defs>
              <pattern id="testimonialBorderPat" width="28" height="28" patternUnits="userSpaceOnUse">
                <rect width="28" height="28" fill={paperBg} />
                <path d="M14 2 L26 14 L14 26 L2 14 Z" fill="none" stroke={primary} strokeWidth="1.2" opacity="0.6" />
                <circle cx="14" cy="14" r="3" fill={accent} opacity="0.45" />
              </pattern>
            </defs>
          )}
          {!isFormal && <rect x="0" y="0" width="960" height="680" fill="url(#testimonialBorderPat)" />}
          <rect x="30" y="30" width="900" height="620" fill={paperBg} stroke={primary} strokeWidth={isFormal ? '3.5' : '2.5'} />
          <rect x="36" y="36" width="888" height="608" fill="none" stroke={accent} strokeWidth="1.1" />
        </svg>
      )}

      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.07] pt-12">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={design?.watermarkSizePx ?? 290} />
        </div>
      )}

      <div
        className="relative z-10 px-10 py-6 flex flex-col justify-between min-h-[620px]"
        style={{ fontSize: `${(design?.bodyFontPx ?? 14) * fontScale}px` }}
      >
        <div>
          <div className="flex items-center justify-between gap-4">
            <div className="text-xs font-bold w-64" style={{ color: primary, ...pxStyle(design?.metaFontPx) }}>
              <p>
                {tr('প্রতিষ্ঠিত:', 'Est.:')} {formatNumberByLang(institution.estYear, lang)}
              </p>
              <p>
                {tr('রেজিঃ নং:', 'Reg:')} {design?.customRegNo || institution.regNo}
              </p>
            </div>
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(62, design?.logoSizePx)} />
            <p className="text-base font-bold text-right w-64" style={{ color: accent, ...pxStyle(design?.arabicNameFontPx) }}>
              {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
            </p>
          </div>

          <div className="text-center mt-1.5">
            <h2 className="text-3xl font-extrabold leading-tight" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>{instName}</h2>
            <p className="text-xs font-semibold text-slate-700 mt-0.5" style={pxStyle(design?.addressFontPx)}>
              {instAddr} · {tr('মোবাইল:', 'Phone:')} {formatNumberByLang(phone, lang)}
            </p>
            <div
              className="mt-3 inline-flex items-center gap-3 px-8 py-1 rounded-full border-2 bg-white"
              style={{ borderColor: accent }}
            >
              <span style={{ color: accent }}>✦</span>
              <span className="text-xl font-extrabold tracking-wide" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
                {design?.customTitle || tr('প্রশংসাপত্র (চারিত্রিক সনদ)', 'TESTIMONIAL & CHARACTER CERTIFICATE')}
              </span>
              <span style={{ color: accent }}>✦</span>
            </div>
          </div>

          <div className="flex justify-between text-xs font-semibold mt-4" style={pxStyle(design?.metaFontPx)}>
            <span>
              {tr('ক্রমিক নং:', 'Serial No.:')} <strong>{formatNumberByLang(serialNo, lang)}</strong>
            </span>
            <span>
              {tr('তারিখ:', 'Date:')} <strong>{localizeDateStr(issueDate, lang)}</strong>
            </span>
          </div>

          <div className="mt-5 leading-[2.25] text-justify">
            <p>
              {tr(
                `এই মর্মে প্রশংসাপত্র প্রদান করা যাইতেছে যে, ${stName}, পিতাঃ ${fName}, মাতাঃ ${mName}, গ্রাম/এলাকাঃ ${villageText}, উপজেলাঃ ${upazilaText}, জেলাঃ ${districtText}। সে ${formatNumberByLang(session, lang)} শিক্ষাবর্ষে অত্র মাদরাসার ${clsName} শ্রেণির (আইডি: ${formatNumberByLang(student.studentId, lang)}, রোল: ${formatNumberByLang(student.rollNumber, lang)}) একজন মেধাবী ও নিয়মিত শিক্ষার্থী ${result ? `এবং ${result.examNameBn} পরীক্ষায় ${result.grade} (জিপিএ ${formatNumberByLang(result.gpa.toFixed(2), lang)}) অর্জন করিয়াছে` : 'ছিল'}। অধ্যয়নকালে তাহার চরিত্র, পর্দা, আদব-কায়দা ও শৃঙ্খলা ছিল অত্যন্ত উত্তম ও প্রশংসনীয়। ${design?.customNote ? `${design.customNote} ` : ''}আমরা তাহার জীবনের উত্তরোত্তর সাফল্য ও মঙ্গল কামনা করি।`,
                `This testimonial is proudly awarded to ${stName}, daughter of ${fName} and ${mName}, residing at ${[villageText, upazilaText, districtText].filter(Boolean).join(', ')}. She studied diligently in ${clsName} (ID: ${formatNumberByLang(student.studentId, lang)}, Roll: ${formatNumberByLang(student.rollNumber, lang)}) during the session ${formatNumberByLang(session, lang)}${result ? ` and achieved Grade ${result.grade} (GPA ${formatNumberByLang(result.gpa.toFixed(2), lang)}) in ${result.examNameEn || result.examNameBn}` : ''}. To the best of our knowledge, she bears an exemplary moral character and disciplined conduct. ${design?.customNote ? `${design.customNote} ` : ''}We wish her boundless success in all future endeavors.`,
              )}
            </p>
          </div>
        </div>

        <div className="flex justify-between items-end pt-8 text-xs px-4" style={pxStyle(design?.signatoryFontPx)}>
          <div className="text-center">
            <div className="border-t border-black pt-1 px-7 font-semibold">
              {design?.signatoryLeft || tr('পরিচালকের স্বাক্ষর', "Director's Signature")}
            </div>
          </div>
          <div className="text-center">
            <p className="font-serif italic text-slate-700 mb-1">{institution.muhtamimName}</p>
            <div className="border-t border-black pt-1 px-7 font-bold" style={{ color: primary }}>
              {design?.signatoryRight || tr('মুহতামিমের স্বাক্ষর ও সিল', "Principal's Signature & Seal")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   10. ADMISSION TRI-FOLD BROCHURE (Modern Color & Formal Prospectus — A4 Landscape 2-Sided)
   ============================================================================ */
export const AdmissionBrochureTemplate: React.FC<{
  institution: InstitutionInfo;
  lang?: LanguageCode;
  design?: DocumentCustomConfig;
}> = ({ institution, lang = 'bn', design }) => {
  const { tr } = useErp();
  const isBn = lang === 'bn';
  const variant = design?.templateVariant || 'modern_color';
  const isFormal = variant === 'formal_classic' || variant === 'formal';

  const primary = design?.primaryColor || (isFormal ? '#0F172A' : '#0D3B8E');
  const accent = design?.accentColor || (isFormal ? '#334155' : '#D97706');
  const headerCrimson = design?.headerBg || (isFormal ? '#1E293B' : '#B91C1C');
  const showBleed = design?.showBleedGuides !== false;
  const sessionYear = formatNumberByLang(design?.customSession || '2027', lang);

  const instName = design?.customInstName || tr(institution.nameBn, institution.nameEn);
  const instNameAlt = isBn ? institution.nameEn : institution.nameBn;
  const instAddr = design?.customInstAddr || tr(institution.addressBn, institution.addressEn);
  const phone = design?.customPhone || institution.phone;
  const tagline =
    design?.customTagline ||
    tr(
      'দ্বীনি ও আধুনিক শিক্ষায় সমন্বিত ব্যতিক্রমধর্মী যুগোপযোগী মহিলা শিক্ষাপ্রতিষ্ঠান',
      'An Exemplary Residential & Non-Residential Islamic & Modern Academy for Girls',
    );

  const panelW = '374.33px';

  const FoldGuides = () =>
    showBleed ? (
      <div className="pointer-events-none absolute inset-0 z-30">
        <div className="absolute inset-[11px] border border-dashed border-rose-400/55" />
        <div className="absolute top-0 bottom-0 left-1/3 border-l border-dashed border-sky-500/70" />
        <div className="absolute top-0 bottom-0 left-2/3 border-l border-dashed border-sky-500/70" />
      </div>
    ) : null;

  return (
    <div className="space-y-8">
      {/* ==================== SIDE 1 (OUTER 3 PANELS) ==================== */}
      <div
        className="doc-page bg-white text-slate-900 mx-auto relative overflow-hidden shadow-md flex"
        style={{
          width: '1123px',
          height: '794px',
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        <FoldGuides />

        {/* PANEL 1: আমাদের পরিচিতি */}
        <div
          className="h-full flex flex-col justify-between relative overflow-hidden border-r border-slate-200"
          style={{
            width: panelW,
            background: isFormal ? '#FFFFFF' : 'linear-gradient(180deg, #F0F9FF 0%, #FFFFFF 55%, #FEF3C7 100%)',
          }}
        >
          <div
            className="h-3 w-full"
            style={{ background: isFormal ? primary : `linear-gradient(90deg, ${primary}, ${accent})` }}
          />

          <div className="p-7 flex-1 flex flex-col justify-between">
            <div>
              <div className="inline-block px-4 py-1 rounded-r-full text-white text-xs font-bold mb-3" style={{ backgroundColor: primary }}>
                {tr('আমাদের সম্পর্কে', 'ABOUT US')}
              </div>
              <h3 className="text-[22px] font-extrabold leading-snug mb-3" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
                {tr('আমাদের পরিচিতি', 'Institution Profile')}
              </h3>
              <p className="text-[12.5px] leading-[1.85] text-justify text-slate-700" style={pxStyle(design?.bodyFontPx)}>
                {tr(
                  `“${instName}” একটি স্বনামধন্য দ্বীনি ও আদর্শ মহিলা শিক্ষাপ্রতিষ্ঠান। এখানে কুরআন-সুন্নাহর বিশুদ্ধ শিক্ষার পাশাপাশি যুগোপযোগী বাংলা, ইংরেজি, গণিত ও সাধারণ শিক্ষার সমন্বয়ে ছাত্রীদেরকে আদর্শ, শালীন ও চরিত্রবান মুসলিম নারী হিসেবে গড়ে তোলা হয়।`,
                  `“${instName}” is a premier Islamic and modern academic academy dedicated to nurturing young women with authentic Quranic knowledge, moral integrity, and essential modern sciences in a safe, pious campus.`,
                )}
              </p>

              <div className="mt-5 p-4 rounded-2xl border bg-white shadow-2xs space-y-2" style={{ borderColor: `${primary}30` }}>
                <p className="text-xs font-extrabold" style={{ color: headerCrimson }}>
                  {tr('❖ প্রতিষ্ঠানের মূল লক্ষ্য ও আদর্শ', '❖ Core Vision & Values')}
                </p>
                <ul className="text-[11.5px] space-y-1.5 text-slate-700 leading-relaxed">
                  <li>✓ {tr('বিশুদ্ধ তাজবীদসহ কুরআনুল কারীম ও হিফজ শিক্ষা', 'Authentic Tajweed, Nazera & Hifz-ul-Quran')}</li>
                  <li>✓ {tr('পর্দা, আমল-আখলাক ও সুন্নতি জীবনাদর্শ গঠন', 'Strict Hijab, Modesty & Prophetic Etiquette')}</li>
                  <li>✓ {tr('বাংলা, ইংরেজি ও গণিতে মজবুত একাডেমিক ভিত্তি', 'Strong Foundation in Bangla, English & Math')}</li>
                  <li>✓ {tr('অভিজ্ঞ ও স্নেহশীল মহিলা আলেমা ও শিক্ষিকা দ্বারা পাঠদান', 'Dedicated Female Scholars & Qualified Teachers')}</li>
                </ul>
              </div>
            </div>

            <div
              className="rounded-2xl p-4 text-white shadow-sm"
              style={{ background: isFormal ? primary : `linear-gradient(135deg, ${primary} 0%, #0B6B53 100%)` }}
            >
              <p className="text-[12px] font-bold leading-relaxed text-center">
                {tr(
                  '“আপনার কন্যা সন্তানকে একজন আদর্শ, শিক্ষিতা ও দ্বীনদার মুসলিমাহ হিসেবে গড়ে তুলতে আজই আমাদের ক্যাম্পাস পরিদর্শন করুন।”',
                  '“Visit our campus today to secure a bright Islamic & academic future for your daughter.”',
                )}
              </p>
            </div>
          </div>
        </div>

        {/* PANEL 2: যোগাযোগ ও ঠিকানা */}
        <div
          className="h-full flex flex-col justify-between relative overflow-hidden border-r border-slate-200"
          style={{
            width: panelW,
            background: isFormal ? '#F8FAFC' : 'linear-gradient(180deg, #FFFBEB 0%, #FFFFFF 45%, #EFF6FF 100%)',
          }}
        >
          <div
            className="h-3 w-full"
            style={{ background: isFormal ? accent : `linear-gradient(90deg, ${accent}, ${headerCrimson})` }}
          />

          <div className="p-7 flex-1 flex flex-col justify-between">
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(66, design?.logoSizePx)} />
              </div>
              <p className="text-sm font-bold" style={{ color: accent, ...pxStyle(design?.arabicNameFontPx) }}>
                {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
              </p>
              <h3 className="text-[20px] font-extrabold mt-0.5 leading-snug" style={{ color: primary, ...pxStyle(design?.instNameFontPx) }}>
                {instName}
              </h3>
              <p className="text-[11px] font-semibold text-slate-600 mt-1" style={pxStyle(design?.addressFontPx)}>{tagline}</p>
            </div>

            <div className="space-y-3 my-4">
              <div className="p-4 rounded-2xl border bg-white shadow-2xs" style={{ borderColor: `${primary}30` }}>
                <h4 className="text-sm font-extrabold mb-2 flex items-center gap-1.5" style={{ color: primary }}>
                  <span>📍</span>
                  {tr('যোগাযোগ ও ঠিকানা', 'Contact & Campus Address')}
                </h4>
                <p className="text-[12px] font-semibold text-slate-800 leading-relaxed">{instAddr}</p>
                <div className="mt-2 pt-2 border-t border-slate-100 text-[11.5px] space-y-1 text-slate-700 tabular-nums">
                  <p>
                    <strong>{tr('প্রতিষ্ঠিত:', 'Established:')}</strong> {formatNumberByLang(institution.estYear, lang)} ·{' '}
                    <strong>{tr('রেজিঃ:', 'Reg:')}</strong> {institution.regNo}
                  </p>
                  <p>
                    <strong>{tr('মুহতামিম:', 'Principal:')}</strong> {institution.muhtamimName}
                  </p>
                  <p>
                    <strong>{tr('ই-মেইল:', 'Email:')}</strong> {institution.email}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl text-white shadow-md text-center" style={{ backgroundColor: primary }}>
                <p className="text-[11px] uppercase tracking-wider opacity-85 font-semibold">
                  {tr('ভর্তি ও তথ্যের জন্য সরাসরি কল করুন', 'ADMISSION HOTLINE')}
                </p>
                <p className="text-[22px] font-extrabold tracking-wide mt-1 text-[#FDE047] tabular-nums">
                  📞 {formatNumberByLang(phone, lang)}
                </p>
                <p className="text-[11px] mt-1.5 opacity-90">
                  {tr('অফিস খোলা: শনিবার – বৃহস্পতিবার (সকাল ৮টা – বিকেল ৪টা)', 'Office Hours: Sat – Thu (8:00 AM – 4:00 PM)')}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-dashed text-center text-[11.5px] font-bold" style={{ borderColor: accent, color: headerCrimson }}>
              {design?.customNote ||
                tr(
                  'আবাসিক ও অনাবাসিক উভয় শাখায় আসন সীমিত — আগে আসলে আগে পাবেন ভিত্তিতে ভর্তি চলছে!',
                  'Limited seats in both Residential & Non-Residential wings — Enroll Early!',
                )}
            </div>
          </div>
        </div>

        {/* PANEL 3 (FRONT COVER): ভর্তি চলছে প্রচ্ছদ */}
        <div className="h-full flex flex-col justify-between relative overflow-hidden bg-white" style={{ width: panelW }}>
          {isFormal ? (
            <div className="p-7 text-center border-b-2 bg-slate-50" style={{ borderColor: primary }}>
              <p className="text-[10.5px] font-bold uppercase tracking-widest text-slate-600">
                {tr('অফিশিয়াল ভর্তি প্রসপেক্টাস', 'OFFICIAL ADMISSION PROSPECTUS')}
              </p>
              <div className="mt-3 py-4 px-5 rounded-xl border-2 bg-white shadow-2xs" style={{ borderColor: primary }}>
                <p className="text-[30px] font-extrabold leading-none" style={{ color: primary, ...pxStyle(design?.titleFontPx) }}>
                  {design?.customTitle || tr('ভর্তি চলছে!', 'ADMISSION OPEN!')}
                </p>
                <p className="text-[13px] font-bold text-slate-600 mt-1.5 tabular-nums">
                  {tr(`${sessionYear} শিক্ষাবর্ষে`, `Academic Session ${sessionYear}`)}
                </p>
              </div>
              <p className="text-[10.5px] font-bold mt-2.5 text-slate-700">
                {tr('সিসি ক্যামেরা দ্বারা সার্বক্ষণিক নিয়ন্ত্রিত নিরাপদ ক্যাম্পাস', '24/7 CCTV Monitored Safe Girls Campus')}
              </p>
            </div>
          ) : (
            <div className="relative h-[245px] overflow-hidden">
              <svg viewBox="0 0 375 245" className="w-full h-full block" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="coverSunGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="50%" stopColor="#FBBF24" />
                    <stop offset="100%" stopColor="#FEF3C7" />
                  </linearGradient>
                </defs>
                <rect width="375" height="245" fill="url(#coverSunGrad)" />
                <path d="M0,195 Q185,255 375,165 L375,245 L0,245 Z" fill="#FFFFFF" />
                <path d="M-20,65 Q130,0 245,95 Q150,155 -20,130 Z" fill={headerCrimson} opacity="0.22" />
              </svg>

              <div className="absolute top-4 right-4 bg-white/90 px-3 py-1 rounded-full shadow-sm border border-amber-300 text-[10px] font-extrabold text-amber-900">
                {tr('শৈশব থেকে দ্বীনি শিক্ষার আলোকিত পথ', 'Illuminating Minds with Deen & Knowledge')}
              </div>

              <div className="absolute inset-x-0 top-12 flex flex-col items-center px-5">
                <div
                  className="px-7 py-3 rounded-2xl text-white shadow-xl border-[3px] border-amber-300 text-center"
                  style={{ background: `linear-gradient(135deg, ${headerCrimson} 0%, #7F1D1D 100%)` }}
                >
                  <p className="text-[32px] font-extrabold leading-none tracking-tight drop-shadow" style={pxStyle(design?.titleFontPx)}>
                    {design?.customTitle || tr('ভর্তি চলছে!', 'ADMISSION OPEN!')}
                  </p>
                  <p className="text-[13px] font-bold text-amber-200 mt-1.5 tabular-nums">
                    {tr(`${sessionYear} শিক্ষাবর্ষে`, `Academic Session ${sessionYear}`)}
                  </p>
                </div>
                <div className="mt-2 bg-slate-900 text-white text-[10.5px] font-bold px-4 py-1 rounded-full shadow">
                  {tr('সিসি ক্যামেরা দ্বারা সার্বক্ষণিক নিয়ন্ত্রিত নিরাপদ ক্যাম্পাস', '24/7 CCTV Monitored Safe Girls Campus')}
                </div>
              </div>
            </div>
          )}

          {/* Middle Highlights */}
          <div className="px-6 py-2 flex-1 flex flex-col justify-center">
            <div className="grid grid-cols-2 gap-3 text-[11.5px]">
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold border-b pb-0.5" style={{ color: headerCrimson, borderColor: `${headerCrimson}40` }}>
                  {tr('প্রধান বিভাগসমূহ', 'Academic Wings')}
                </p>
                {[
                  ['প্লে ও নার্সারী', 'Play & Nursery'],
                  ['মক্তব ও নূরানী বিভাগ', 'Maktab & Noorani'],
                  ['নাযেরা ও হিফজুল কুরআন', 'Nazera & Hifz-ul-Quran'],
                  ['১ম – ৫ম শ্রেণি (প্রাথমিক)', 'Primary (Class 1–5)'],
                  ['৬ষ্ঠ – ৮ম শ্রেণি (কিতাব)', 'Kitab Wing (Class 6–8)'],
                ].map(([bnItem, enItem], i) => (
                  <p key={i} className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
                    <span>{tr(bnItem, enItem)}</span>
                  </p>
                ))}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-extrabold border-b pb-0.5" style={{ color: primary, borderColor: `${primary}40` }}>
                  {tr('আবাসন ও সুবিধা', 'Campus Facilities')}
                </p>
                {[
                  ['আবাসিক (নিরাপদ হোস্টেল)', 'Residential Hostel'],
                  ['অনাবাসিক', 'Non-Residential'],
                  ['ডে-কেয়ার সুবিধা', 'Day-Care Wing'],
                  ['মেধাবী ও দরিদ্র তহবিল', 'Merit & Orphan Support'],
                  ['বার্ষিক মেধা পুরস্কার', 'Annual Talent Awards'],
                ].map(([bnItem, enItem], i) => (
                  <p key={i} className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: primary }} />
                    <span>{tr(bnItem, enItem)}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          {isFormal ? (
            <div className="p-5 text-white text-center" style={{ backgroundColor: primary }}>
              <div className="w-14 h-14 rounded-full bg-white p-1 border-2 mx-auto mb-2 flex items-center justify-center" style={{ borderColor: accent }}>
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(46, design?.logoSizePx)} />
              </div>
              <p className="text-xs font-bold text-slate-200" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}</p>
              <h2 className="text-[18px] font-extrabold text-white leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h2>
              <p className="text-[10px] text-slate-300 mt-0.5 uppercase tracking-wide">{instNameAlt}</p>
              <div className="mt-2.5 border-t border-white/20 pt-2 text-[11px] font-semibold" style={pxStyle(design?.addressFontPx)}>
                <p>{instAddr}</p>
                <p className="text-xs font-extrabold mt-0.5 tabular-nums text-amber-300">📞 {formatNumberByLang(phone, lang)}</p>
              </div>
            </div>
          ) : (
            <div className="relative pt-10 pb-5 px-5 text-white text-center">
              <svg viewBox="0 0 375 230" className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                <path d="M0,45 Q185,-10 375,30 L375,230 L0,230 Z" fill={accent} />
                <path d="M0,58 Q185,5 375,42 L375,230 L0,230 Z" fill={primary} />
              </svg>
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-16 h-16 rounded-full bg-white p-1 border-2 border-amber-300 shadow-lg -mt-11 mb-2 flex items-center justify-center">
                  <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={scaleLogoSize(54, design?.logoSizePx)} />
                </div>
                <p className="text-xs font-bold text-amber-200" style={pxStyle(design?.arabicNameFontPx)}>{institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}</p>
                <h2 className="text-[19px] font-extrabold text-white leading-tight mt-0.5" style={pxStyle(design?.instNameFontPx)}>{instName}</h2>
                <p className="text-[10.5px] font-semibold text-sky-200 mt-0.5 uppercase tracking-wide">{instNameAlt}</p>
                <div className="mt-2.5 bg-[#FACC15] text-slate-950 rounded-lg px-3 py-1.5 w-full text-[11px] font-extrabold shadow" style={pxStyle(design?.addressFontPx)}>
                  <p>{instAddr}</p>
                  <p className="text-xs mt-0.5 tabular-nums">📞 {formatNumberByLang(phone, lang)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== SIDE 2 (INNER 3 PANELS) ==================== */}
      <div
        className="doc-page bg-white text-slate-900 mx-auto relative overflow-hidden shadow-md flex"
        style={{
          width: '1123px',
          height: '794px',
          fontFamily: 'var(--erp-font-family)',
        }}
      >
        <FoldGuides />

        {/* PANEL 4: আমাদের শিক্ষা বিভাগসমূহ */}
        <div
          className="h-full flex flex-col justify-between relative overflow-hidden border-r border-slate-200"
          style={{
            width: panelW,
            background: isFormal ? '#FFFFFF' : 'linear-gradient(180deg, #E0F2FE 0%, #FFFFFF 30%, #FFFFFF 100%)',
          }}
        >
          <div className="p-6 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                {tr('পাঠ্যক্রম ও বিভাগ', 'ACADEMIC PROGRAMS')}
              </p>
              <h3 className="text-[21px] font-extrabold mt-0.5 mb-4 pb-2 border-b-2" style={{ color: primary, borderColor: accent }}>
                {tr('আমাদের শিক্ষা বিভাগসমূহ', 'Our Educational Divisions')}
              </h3>

              <div className="space-y-2.5 text-[11.5px]">
                {[
                  {
                    titleBn: '১. প্লে ও নার্সারী শ্রেণি',
                    titleEn: '1. Play & Nursery Classes',
                    descBn: 'শিশুদের উপযোগী আনন্দময় পরিবেশে আরবী, বাংলা, গণিত ও ইংরেজির প্রাথমিক ভিত্তি গঠন।',
                    descEn: 'Gentle early-childhood learning in Arabic, Bangla, Mathematics, and English.',
                  },
                  {
                    titleBn: '২. মক্তব ও নূরানী বিভাগ',
                    titleEn: '2. Maktab & Noorani Division',
                    descBn: 'সঠিক মাখরাজ ও তাজবীদসহ বিশুদ্ধ কুরআন তেলাওয়াত, প্রয়োজনীয় মাসআলা-মাসাইল ও দোয়া শিক্ষা।',
                    descEn: 'Proper Makhraj, Tajweed, Quran recitation, daily Masail, and foundational Duas.',
                  },
                  {
                    titleBn: '৩. নাযেরা ও হিফজুল কুরআন বিভাগ',
                    titleEn: '3. Nazera & Hifz-ul-Quran Wing',
                    descBn: 'অভিজ্ঞ হাফেজা ও কারী শিক্ষিকা দ্বারা পূর্ণ ৩০ পারা কুরআন মাজীদ হিফজের সুব্যবস্থা।',
                    descEn: 'Complete 30-Juz memorization supervised by certified Huffaz and Qari teachers.',
                  },
                  {
                    titleBn: '৪. প্রাথমিক ও মাধ্যমিক স্তর (১ম–৮ম শ্রেণি)',
                    titleEn: '4. Primary & Secondary (Class 1–8)',
                    descBn: 'বোর্ড ও মাদরাসা কারিকুলামের সমন্বয়ে আরবী ও সাধারণ বিষয়ের আধুনিক পাঠদান।',
                    descEn: 'Integrated Islamic & National curriculum with Arabic, Bangla, English, and Science.',
                  },
                  {
                    titleBn: '৫. আদব ও আখলাক প্রশিক্ষণ',
                    titleEn: '5. Adab & Character Building',
                    descBn: 'ইসলামী পর্দা, নামাজ, শালীনতা ও দৈনন্দিন সুন্নতি জীবনাদর্শের বাস্তব অনুশীলন।',
                    descEn: 'Practical grooming in Hijab, daily Salah, Islamic manners, and Sunnah etiquette.',
                  },
                ].map((div, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border ${isFormal ? 'bg-slate-50' : 'bg-sky-50/50'}`}
                    style={{ borderColor: `${primary}25` }}
                  >
                    <h4 className="font-extrabold text-[12px]" style={{ color: primary }}>{tr(div.titleBn, div.titleEn)}</h4>
                    <p className="text-slate-700 leading-relaxed mt-0.5 text-[11px]">{tr(div.descBn, div.descEn)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="mt-3 p-3.5 rounded-2xl text-white flex items-center gap-3"
              style={{ background: isFormal ? primary : `linear-gradient(135deg, ${accent} 0%, ${headerCrimson} 100%)` }}
            >
              <span className="text-2xl">📖</span>
              <p className="text-[11px] font-bold leading-snug">
                {tr(
                  'দুর্বল শিক্ষার্থীদের জন্য বিশেষ কেয়ার, নিয়মিত সাপ্তাহিক ও মাসিক মূল্যায়নের ব্যবস্থা।',
                  'Special academic care for slower learners with regular weekly and monthly assessments.',
                )}
              </p>
            </div>
          </div>
        </div>

        {/* PANEL 5: আমাদের বিশেষ বৈশিষ্ট্য */}
        <div
          className="h-full flex flex-col justify-between relative overflow-hidden border-r border-slate-200"
          style={{
            width: panelW,
            background: isFormal ? '#F8FAFC' : 'linear-gradient(180deg, #E0F2FE 0%, #FFFFFF 30%, #FFFFFF 100%)',
          }}
        >
          <div className="p-6 flex-1 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: headerCrimson }}>
                {tr('কেন আমাদের মাদরাসা সেরা?', 'WHY CHOOSE US')}
              </p>
              <h3 className="text-[21px] font-extrabold mt-0.5 mb-3.5 pb-2 border-b-2" style={{ color: primary, borderColor: headerCrimson }}>
                {tr('আমাদের বিশেষ বৈশিষ্ট্য', 'Our Salient Features')}
              </h3>

              <ul className="space-y-1.5 text-[11.5px] leading-snug text-slate-800">
                {[
                  ['অভিজ্ঞ, যোগ্য ও স্নেহশীল মহিলা শিক্ষিকা দ্বারা পাঠদান', 'Experienced, certified, and caring female teachers'],
                  ['শরয়ী পর্দা ও নিরাপদ আবাসিক/অনাবাসিক ব্যবস্থা', 'Strict Islamic Hijab & secure residential/day facilities'],
                  ['কুরআন, হাদীস ও আধুনিক শিক্ষার সুন্দর সমন্বয়', 'Balanced blend of Quran, Hadith & modern academics'],
                  ['ছোট ক্লাস সাইজ ও ব্যক্তিগত যত্ন', 'Small class sizes ensuring individual attention'],
                  ['নিয়মিত মাসিক, সাময়িক ও বার্ষিক পরীক্ষা ও মূল্যায়ন', 'Regular monthly, term, and annual assessments'],
                  ['ডিজিটাল হাজিরা, আইডি কার্ড ও অভিভাবক পোর্টাল সুবিধা', 'Smart digital attendance, ID cards & Guardian Portal'],
                  ['পরিষ্কার-পরিচ্ছন্ন শ্রেণিকক্ষ ও স্বাস্থ্যকর পরিবেশ', 'Clean, hygienic classrooms & wholesome meals'],
                  ['সিসি ক্যামেরা ও সার্বক্ষণিক নিরাপত্তা তদারকি', '24/7 CCTV surveillance & campus security'],
                  ['দরিদ্র ও মেধাবী শিক্ষার্থীদের জন্য বিশেষ বৃত্তি ও ছাড়ের ব্যবস্থা', 'Special scholarships & fee waivers for deserving students'],
                ].map(([bnFeat, enFeat], idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="w-4 h-4 rounded-full text-white text-[9px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: isFormal ? primary : idx % 2 === 0 ? primary : '#0D9488' }}
                    >
                      ✓
                    </span>
                    <span className="font-medium">{tr(bnFeat, enFeat)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className={`mt-4 rounded-2xl p-4 border-2 text-center space-y-1.5 ${isFormal ? 'bg-white' : 'bg-amber-50/75'}`}
              style={{ borderColor: accent }}
            >
              <span className="inline-block px-4 py-0.5 rounded-full text-[11px] font-extrabold text-white" style={{ backgroundColor: headerCrimson }}>
                {tr('আমাদের অঙ্গীকার', 'OUR PROMISE')}
              </span>
              <p className="text-[12px] font-bold text-slate-900 leading-relaxed">
                {tr(
                  'নিরাপদ পরিবেশে ইলমে দ্বীন ও আধুনিক শিক্ষার আলোয় আপনার কন্যা সন্তানকে আদর্শ মানুষ হিসেবে গড়ে তোলা।',
                  'Raising your daughter into an ideal, enlightened Muslimah through sacred Islamic knowledge and modern excellence.',
                )}
              </p>
            </div>
          </div>
        </div>

        {/* PANEL 6: ভর্তি বিজ্ঞপ্তি */}
        <div
          className="h-full flex flex-col justify-between relative overflow-hidden"
          style={{
            width: panelW,
            background: isFormal ? '#FFFFFF' : 'linear-gradient(180deg, #E0F2FE 0%, #FFFFFF 30%, #F0FDF4 100%)',
          }}
        >
          <div className="p-6 flex-1 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: isFormal ? accent : '#0D9488' }}>
                  {tr('আবেদন নির্দেশিকা', 'ADMISSION GUIDELINES')}
                </p>
                <h3 className="text-[21px] font-extrabold mt-0.5 pb-2 border-b-2" style={{ color: primary, borderColor: isFormal ? primary : '#0D9488' }}>
                  {tr('ভর্তি বিজ্ঞপ্তি', 'Admission Notice')}
                </h3>
              </div>

              <div className="p-3 rounded-xl border bg-white shadow-2xs" style={{ borderColor: `${primary}30` }}>
                <p className="text-xs font-extrabold mb-1" style={{ color: primary }}>
                  {tr('❖ ভর্তির ধরন:', '❖ Admission Categories:')}
                </p>
                <div className="flex flex-wrap gap-2 text-[11.5px] font-bold text-slate-800">
                  <span className="px-2.5 py-0.5 rounded bg-slate-100 border border-slate-300">• {tr('আবাসিক', 'Residential')}</span>
                  <span className="px-2.5 py-0.5 rounded bg-slate-100 border border-slate-300">• {tr('অনাবাসিক', 'Non-Residential')}</span>
                  <span className="px-2.5 py-0.5 rounded bg-slate-100 border border-slate-300">• {tr('ডে-কেয়ার', 'Day-Care')}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border bg-white shadow-2xs" style={{ borderColor: `${accent}35` }}>
                <p className="text-xs font-extrabold mb-2" style={{ color: headerCrimson }}>
                  {tr('❖ ভর্তির জন্য প্রয়োজনীয় কাগজপত্র:', '❖ Required Documents:')}
                </p>
                <ol className="text-[11.5px] space-y-1.5 text-slate-800 font-medium leading-snug">
                  {[
                    ['১. শিক্ষার্থীর জন্মনিবন্ধন সনদের ফটোকপি', "1. Photocopy of Student's Birth Certificate"],
                    ['২. পিতা ও মাতার জাতীয় পরিচয়পত্র (NID)-এর ফটোকপি', "2. Photocopies of Father's & Mother's National ID (NID)"],
                    ['৩. শিক্ষার্থীর ২ কপি পাসপোর্ট সাইজের রঙিন ছবি', '3. 2 Copies of Passport-size Color Photographs'],
                    ['৪. পূর্ববর্তী শিক্ষাপ্রতিষ্ঠানের ছাড়পত্র / প্রশংসাপত্র (প্রযোজ্য ক্ষেত্রে)', '4. Transfer / Character Certificate (if applicable)'],
                    ['৫. নির্ধারিত ভর্তি ফরম পূরণ ও অঙ্গীকারনামায় স্বাক্ষর', '5. Completed Admission Form & Signed Pledge'],
                  ].map(([bnDoc, enDoc], idx) => (
                    <li key={idx}>{tr(bnDoc, enDoc)}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="rounded-2xl p-4 text-white shadow-md space-y-1.5" style={{ backgroundColor: primary }}>
              <p className="text-[11px] font-bold text-amber-300">
                {tr('ভর্তির সরাসরি যোগাযোগ:', 'FOR ADMISSION & INQUIRIES:')}
              </p>
              <p className="text-[19px] font-extrabold text-[#FDE047] tabular-nums">
                📞 {formatNumberByLang(phone, lang)}
              </p>
              <p className="text-[11px] text-white/95 leading-snug">📍 {instAddr}</p>
              <p className="text-[10.5px] font-bold text-sky-200 pt-1 border-t border-white/20">
                {tr(
                  'আসন সংখ্যা সীমিত! তাই বিলম্ব না করে আজই আপনার সন্তানের ভর্তি নিশ্চিত করুন।',
                  'Seats are limited! Confirm your daughter’s enrollment today.',
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
