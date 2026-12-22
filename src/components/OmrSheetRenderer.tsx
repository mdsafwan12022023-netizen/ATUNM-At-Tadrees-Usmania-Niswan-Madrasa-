import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  formatQuestionNumber,
  getOptionLabels,
  getSetCodeLabels,
  OMR_COLOR_THEMES,
} from '../data/questionBankDefaults';
import { InstitutionInfo, OmrSheetConfig } from '../types/erp';
import { transliterateBnToEn } from '../utils/imageAndExport';

interface OmrSheetRendererProps {
  config: OmrSheetConfig;
  institution: InstitutionInfo;
  classNameLabel: string;
  subjectNameLabel: string;
  sheetRef?: React.Ref<HTMLDivElement>;
}

export const OmrSheetRenderer: React.FC<OmrSheetRendererProps> = ({
  config,
  institution,
  classNameLabel,
  subjectNameLabel,
  sheetRef,
}) => {
  const theme = OMR_COLOR_THEMES.find((t) => t.id === config.colorTheme) || OMR_COLOR_THEMES[6] || OMR_COLOR_THEMES[0];
  const isBn = config.sheetLang === 'bn';
  const numStyle = isBn ? 'bn' : 'en';
  const optLabels = getOptionLabels(config.sheetLang, config.optionsCount);
  const setLabels = getSetCodeLabels(config.setCodeType, config.sheetLang);
  const rollCols = Math.min(10, Math.max(4, Number(config.rollDigits) || 6));
  const totalQ = Math.min(200, Math.max(1, Number(config.questionCount) || 30));

  // Scale columns cleanly from 3 up to 5 columns for 1..200 questions
  const colCount = totalQ <= 45 ? 3 : totalQ <= 100 ? 4 : 5;
  const perCol = Math.ceil(totalQ / colCount);
  const columns: number[][] = [];
  for (let c = 0; c < colCount; c++) {
    const start = c * perCol + 1;
    const end = Math.min(totalQ, (c + 1) * perCol);
    const list: number[] = [];
    for (let q = start; q <= end; q++) list.push(q);
    if (list.length > 0) columns.push(list);
  }

  const instName = isBn
    ? institution.nameBn
    : institution.nameEn || transliterateBnToEn(institution.nameBn);
  const instAddr = isBn
    ? institution.addressBn
    : institution.addressEn || transliterateBnToEn(institution.addressBn);

  const digitsList = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const compactRow = totalQ > 60;
  const ultraCompact = totalQ > 120;

  // Deterministic sheet serial number from config
  const seedStr = `${config.id || 'omr'}_${config.session}_${totalQ}`;
  const serialNum = String(
    (Math.abs(seedStr.split('').reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 14490)) % 90000) +
      10000
  );
  const timingCount = 46;

  // Real scannable QR code payload containing Bangla metadata (Subject, Exam Type, Session, Class, Institution)
  const qrPayloadBn = useMemo(() => {
    const sessionBn = formatQuestionNumber(Number(config.session) || 2026, 'bn');
    return [
      `প্রতিষ্ঠান: ${institution.nameBn || instName}`,
      `পরীক্ষার ধরন: ${config.examName}`,
      `সেশন: ${sessionBn}`,
      `শ্রেণি: ${classNameLabel || '-'}`,
      `বিষয় / সাবজেক্ট: ${subjectNameLabel || '-'}`,
      `তারিখ: ${config.examDate}`,
      `শিট নং: ${serialNum}`,
    ].join('\n');
  }, [institution.nameBn, instName, config.examName, config.session, classNameLabel, subjectNameLabel, config.examDate, serialNum]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayloadBn, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayloadBn]);

  const pxStyle = (val?: number): React.CSSProperties | undefined =>
    val !== undefined ? { fontSize: `${val}px` } : undefined;
  const logoSz = config.logoSizePx ?? 40;
  const bubbleDim =
    config.optionBubbleFontPx !== undefined
      ? Math.max(14, Math.round(config.optionBubbleFontPx * 1.9))
      : undefined;

  return (
    <div
      ref={sheetRef}
      className="doc-page relative bg-white text-slate-900 w-[794px] min-h-[1123px] px-8 py-4 box-border mx-auto shadow-xl print:shadow-none flex flex-col justify-between"
      style={{ fontFamily: 'var(--erp-font-family)', margin: 0 }}
    >
      {/* Left & Right Optical Scanner Timing Tracks (Solid #000000 Black) */}
      <div
        aria-hidden="true"
        data-no-edit="true"
        className="absolute top-11 bottom-9 left-2 w-2.5 flex flex-col justify-between items-center pointer-events-none select-none"
      >
        {Array.from({ length: timingCount }).map((_, idx) => (
          <div key={idx} className="w-2.5 h-1.5" style={{ backgroundColor: '#000000' }} />
        ))}
      </div>
      <div
        aria-hidden="true"
        data-no-edit="true"
        className="absolute top-11 bottom-9 right-2 w-2.5 flex flex-col justify-between items-center pointer-events-none select-none"
      >
        {Array.from({ length: timingCount }).map((_, idx) => (
          <div key={idx} className="w-2.5 h-1.5" style={{ backgroundColor: '#000000' }} />
        ))}
      </div>

      {/* 4 Corner Circular Scanner Fiducial Dots */}
      <div aria-hidden="true" data-no-edit="true" className="absolute top-11 left-6 w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#000000' }} />
      <div aria-hidden="true" data-no-edit="true" className="absolute top-11 right-6 w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#000000' }} />
      <div aria-hidden="true" data-no-edit="true" className="absolute bottom-5 left-6 w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#000000' }} />
      <div aria-hidden="true" data-no-edit="true" className="absolute bottom-5 right-6 w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#000000' }} />

      <div className="flex-1 flex flex-col gap-2 px-2">
        {/* Top Fold/Instruction Line */}
        <div
          className="text-center text-[9px] font-semibold pb-1 border-b"
          style={{ color: theme.accentHex, borderColor: theme.borderHex, ...pxStyle(config.instructionFontPx) }}
        >
          {isBn
            ? 'নির্দেশনা: উত্তরপত্রটি ভাঁজ করবেন না এবং পরীক্ষা শেষে পরিদর্শকের নিকট জমা দিন।'
            : 'Instruction: Do not fold or wrinkle this OMR sheet. Handover to the invigilator after the exam.'}
        </div>

        {/* 1. VERY TOP: INSTITUTION NAME & LOGO FIRST, FOLLOWED BY EXAM TYPE / EXAM NAME */}
        <div className="relative flex items-center justify-between gap-2 pb-2 border-b-[1.5px]" style={{ borderColor: theme.borderHex }}>
          {/* Top-left square scanner fiducial */}
          <div aria-hidden="true" data-no-edit="true" className="w-3 h-3 shrink-0 self-start mt-1" style={{ backgroundColor: '#000000' }} />

          <div className="flex-1 flex flex-col items-center text-center">
            <div className="flex items-center justify-center gap-2.5">
              {institution.logoDataUrl && (
                <img
                  src={institution.logoDataUrl}
                  alt="Logo"
                  style={{ width: `${logoSz}px`, height: `${logoSz}px` }}
                  className="object-contain shrink-0"
                />
              )}
              <div>
                <h1
                  className="text-[19px] font-black tracking-tight leading-tight"
                  style={{ color: theme.accentHex, ...pxStyle(config.instNameFontPx) }}
                >
                  {instName}
                </h1>
                {instAddr && (
                  <p className="text-[9.5px] font-semibold text-slate-600 leading-tight" style={pxStyle(config.addressFontPx)}>{instAddr}</p>
                )}
              </div>
            </div>

            {/* Directly Below Institution Name: Exam Type / Name + OMR Sheet Title */}
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
              <span
                className="text-[13px] font-extrabold tracking-tight"
                style={{ color: '#0f172a', ...pxStyle(config.examTitleFontPx) }}
              >
                {config.examName}
              </span>
              <span className="text-slate-400">·</span>
              <span
                className="text-[11px] font-bold"
                style={{
                  color: theme.accentHex,
                  ...(config.examTitleFontPx !== undefined ? { fontSize: `${Math.max(9, config.examTitleFontPx - 2)}px` } : {}),
                }}
              >
                {isBn ? 'সেশন:' : 'Session:'} {formatQuestionNumber(Number(config.session) || 2026, numStyle)}
              </span>
              <span className="text-slate-400">·</span>
              <span
                className="text-[10.5px] font-semibold text-slate-700"
                style={config.examTitleFontPx !== undefined ? { fontSize: `${Math.max(9, config.examTitleFontPx - 2)}px` } : undefined}
              >
                {config.examDate}
              </span>
              <span
                className="px-2.5 py-0.5 text-white font-extrabold text-[9.5px] tracking-wider uppercase"
                style={{
                  backgroundColor: theme.accentHex,
                  ...(config.examTitleFontPx !== undefined ? { fontSize: `${Math.max(8, config.examTitleFontPx - 3)}px` } : {}),
                }}
              >
                {isBn ? 'ওএমআর উত্তরপত্র' : 'OMR ANSWER SHEET'}
              </span>
            </div>
          </div>

          {/* Top-right square scanner fiducial */}
          <div aria-hidden="true" data-no-edit="true" className="w-3 h-3 shrink-0 self-start mt-1" style={{ backgroundColor: '#000000' }} />
        </div>

        {/* 2. STUDENT'S NAME (COMPLETELY BLANK BOX - NO HINT TEXT) + STUDENT ID BOX */}
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-7 flex items-center gap-2">
            <span
              className="text-[11px] font-extrabold uppercase shrink-0"
              style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx) }}
            >
              {isBn ? '১. শিক্ষার্থীর নাম:' : "1. STUDENT'S NAME:"}
            </span>
            <div
              data-no-edit="true"
              className="flex-1 h-7 border-[1.5px] bg-white"
              style={{ borderColor: theme.borderHex }}
            />
          </div>

          <div className="col-span-5 flex items-center gap-1.5">
            <span
              className="text-[10px] font-extrabold uppercase shrink-0"
              style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx) }}
            >
              {isBn ? 'আইডি নং:' : 'ID NO:'}
            </span>
            <div data-no-edit="true" className="flex-1 grid grid-cols-10 gap-[2px]">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-6 border-[1.25px] bg-white"
                  style={{ borderColor: theme.borderHex }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Section 2: ROLL NO (Column-locked boxes + 0..9 bubbles) & Instructions / Metadata / Scannable QR */}
        <div className="grid grid-cols-12 gap-3 items-stretch">
          {/* Left Column: 2. ROLL NO */}
          <div className="col-span-5 flex flex-col">
            <div
              className="text-[11px] font-extrabold uppercase mb-1"
              style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx) }}
            >
              {isBn ? '২. রোল নম্বর (লিখুন ও বৃত্ত ভরাট করুন)' : '2. ROLL NO. (WRITE & FILL BUBBLES)'}
            </div>
            <div
              data-no-edit="true"
              className="border-[1.5px] p-1.5 bg-white flex-1 flex flex-col justify-center"
              style={{ borderColor: theme.borderHex }}
            >
              <div className="flex justify-between gap-0.5">
                {Array.from({ length: rollCols }).map((_, colIdx) => (
                  <div
                    key={colIdx}
                    className="flex-1 flex flex-col items-center py-0.5 rounded-sm"
                    style={{
                      backgroundColor: colIdx % 2 === 1 ? theme.lightTintHex : '#ffffff',
                    }}
                  >
                    <div
                      className="w-[21px] h-[21px] border-[1.5px] bg-white mb-1 shrink-0"
                      style={{ borderColor: theme.borderHex }}
                    />
                    <div className="flex flex-col items-center gap-[2.5px]">
                      {digitsList.map((d) => (
                        <div
                          key={d}
                          className="w-[17px] h-[17px] rounded-full border-[1.25px] bg-white flex items-center justify-center text-[9.5px] font-extrabold leading-none tabular-nums"
                          style={{
                            borderColor: theme.borderHex,
                            color: theme.accentHex,
                          }}
                        >
                          {formatQuestionNumber(d, numStyle)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Marking Instructions + Class/Subject/Set + Scannable QR Code */}
          <div className="col-span-7 flex flex-col justify-between gap-2">
            {/* Instructions for Marking Box */}
            <div
              className="border-[1.5px] p-2 bg-white space-y-1.5"
              style={{ borderColor: theme.borderHex }}
            >
              <div
                className="text-[10px] font-extrabold uppercase border-b pb-0.5"
                style={{
                  color: theme.accentHex,
                  borderColor: theme.borderHex,
                  ...(config.instructionFontPx !== undefined ? { fontSize: `${config.instructionFontPx + 1}px` } : {}),
                }}
              >
                {isBn ? 'বৃত্ত ভরাটের সঠিক নিয়মাবলি' : 'INSTRUCTIONS FOR MARKING'}
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6 text-[9px] leading-snug space-y-1" style={{ color: theme.accentHex, ...pxStyle(config.instructionFontPx) }}>
                  <p className="font-semibold">
                    {isBn
                      ? '১. শুধুমাত্র কালো বা নীল কালির বলপেন দিয়ে সম্পূর্ণ বৃত্ত ভরাট করুন।'
                      : '1. MARKING SHOULD BE DARK AND COMPLETELY FILL USING BLUE/BLACK PEN.'}
                  </p>
                  <p className="font-semibold">
                    {isBn
                      ? '২. একাধিক বৃত্ত ভরাট, টিক চিহ্ন বা কাটাছেঁড়া করলে উত্তর বাতিল হবে।'
                      : '2. MULTIPLE MARKS OR STRAY MARKING WILL INVALIDATE THE ANSWER.'}
                  </p>
                  <div className="pt-0.5 font-extrabold text-[9.5px] text-slate-800" style={pxStyle(config.instructionFontPx)}>
                    {isBn ? 'প্রতি সঠিক:' : 'Marks:'} +{formatQuestionNumber(config.marksPerCorrect, numStyle)} |{' '}
                    {config.negativeMarks > 0
                      ? `${isBn ? 'ভুল:' : 'Neg:'} -${formatQuestionNumber(config.negativeMarks, numStyle)}`
                      : isBn
                      ? 'নেগেটিভ নেই'
                      : 'No Negative'}
                  </div>
                </div>

                {/* Wrong vs Correct Methods Diagram */}
                <div data-no-edit="true" className="col-span-6 space-y-1">
                  <div className="border p-1" style={{ borderColor: theme.borderHex }}>
                    <div className="text-[8px] font-bold mb-0.5 uppercase" style={{ color: theme.accentHex }}>
                      {isBn ? 'ভুল পদ্ধতি (WRONG METHODS)' : 'WRONG METHODS'}
                    </div>
                    <div className="flex items-center justify-around text-[9px] font-bold" style={{ color: theme.accentHex }}>
                      <span className="w-4 h-4 rounded-full border flex items-center justify-center" style={{ borderColor: theme.borderHex }}>✕</span>
                      <span className="w-4 h-4 rounded-full border flex items-center justify-center" style={{ borderColor: theme.borderHex }}>✓</span>
                      <span className="w-4 h-4 rounded-full border relative overflow-hidden" style={{ borderColor: theme.borderHex }}>
                        <span className="absolute inset-y-0 left-0 w-2 bg-slate-900" />
                      </span>
                      <span className="w-4 h-4 rounded-full border flex items-center justify-center" style={{ borderColor: theme.borderHex }}>
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-900" />
                      </span>
                    </div>
                  </div>
                  <div className="border p-1 flex items-center justify-between" style={{ borderColor: theme.borderHex }}>
                    <span className="text-[8px] font-bold uppercase" style={{ color: theme.accentHex }}>
                      {isBn ? 'সঠিক পদ্ধতি' : 'CORRECT METHOD'}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="w-3.5 h-3.5 rounded-full border text-[8px] flex items-center justify-center" style={{ borderColor: theme.borderHex }}>
                        {optLabels[0]}
                      </span>
                      <span className="w-3.5 h-3.5 rounded-full bg-slate-950 border border-slate-950" />
                      <span className="w-3.5 h-3.5 rounded-full border text-[8px] flex items-center justify-center" style={{ borderColor: theme.borderHex }}>
                        {optLabels[2] || optLabels[1]}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Row in Right Col: Class/Subject/Set + Real Scannable QR Code */}
            <div className="grid grid-cols-12 gap-2 flex-1">
              <div
                className="col-span-8 border-[1.5px] p-2 bg-white flex flex-col justify-between gap-1.5"
                style={{ borderColor: theme.borderHex }}
              >
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <div
                      className="font-extrabold uppercase text-[9px]"
                      style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx ? Math.max(8, config.labelFontPx - 1) : undefined) }}
                    >
                      {isBn ? '৩. শ্রেণি / শাখা' : '3. CLASS / STANDARD'}
                    </div>
                    <div
                      className="mt-0.5 px-2 py-1 border font-bold text-slate-900 truncate text-[10.5px]"
                      style={{ borderColor: theme.borderHex, backgroundColor: theme.lightTintHex, ...pxStyle(config.labelFontPx) }}
                    >
                      {classNameLabel}
                    </div>
                  </div>
                  <div>
                    <div
                      className="font-extrabold uppercase text-[9px]"
                      style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx ? Math.max(8, config.labelFontPx - 1) : undefined) }}
                    >
                      {isBn ? '৪. বিষয় / সাবজেক্ট' : '4. SUBJECT'}
                    </div>
                    <div
                      className="mt-0.5 px-2 py-1 border font-bold text-slate-900 truncate text-[10.5px]"
                      style={{ borderColor: theme.borderHex, backgroundColor: theme.lightTintHex, ...pxStyle(config.labelFontPx) }}
                    >
                      {subjectNameLabel}
                    </div>
                  </div>
                </div>

                {setLabels.length > 0 && (
                  <div className="flex items-center justify-between border-t pt-1.5" style={{ borderColor: theme.borderHex }}>
                    <span className="text-[10px] font-extrabold uppercase" style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx) }}>
                      {isBn ? '৫. প্রশ্নপত্রের সেট কোড:' : '5. QUESTION SET CODE:'}
                    </span>
                    <div data-no-edit="true" className="flex items-center gap-2">
                      {setLabels.map((lbl) => (
                        <div
                          key={lbl}
                          className="w-5 h-5 rounded-full border-[1.5px] flex items-center justify-center text-[10px] font-extrabold"
                          style={{ borderColor: theme.borderHex, color: theme.accentHex }}
                        >
                          {lbl}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Scannable Bangla Metadata QR Code Box */}
              <div
                data-no-edit="true"
                className="col-span-4 border-[1.5px] p-1.5 bg-white flex flex-col items-center justify-center text-center"
                style={{ borderColor: theme.borderHex }}
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Exam QR Code"
                    className="w-[82px] h-[82px] object-contain"
                  />
                ) : (
                  <div className="w-[82px] h-[82px] border border-dashed border-slate-300 flex items-center justify-center text-[8px] text-slate-400">
                    QR
                  </div>
                )}
                <span className="text-[8px] font-extrabold tracking-tight mt-0.5 tabular-nums" style={{ color: theme.accentHex }}>
                  {isBn ? `শিট নং: ${formatQuestionNumber(Number(serialNum), 'bn')}` : `SHEET #${serialNum}`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 6: MARK YOUR ANSWERS */}
        <div className="flex-1 flex flex-col">
          <div
            className="text-center font-extrabold text-[11px] tracking-wider uppercase py-0.5"
            style={{ color: theme.accentHex, ...pxStyle(config.labelFontPx) }}
          >
            {isBn ? 'উত্তরপত্র — সঠিক বৃত্তটি সম্পূর্ণ ভরাট করুন (MARK YOUR ANSWERS)' : 'MARK YOUR ANSWERS'}
          </div>

          <div
            data-no-edit="true"
            className="grid gap-2.5 flex-1"
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map((colQs, cIdx) => (
              <div
                key={cIdx}
                className="border-[1.5px] bg-white flex flex-col"
                style={{ borderColor: theme.borderHex }}
              >
                {/* Table Header: Q. NO | ANSWERS */}
                <div
                  className="flex items-center border-b-[1.5px] text-[9.5px] font-extrabold uppercase"
                  style={{
                    borderColor: theme.borderHex,
                    color: theme.accentHex,
                    backgroundColor: theme.lightTintHex,
                    ...pxStyle(config.labelFontPx ? Math.max(8, config.labelFontPx - 1) : undefined),
                  }}
                >
                  <div
                    className="w-10 shrink-0 text-center py-1 border-r-[1.5px]"
                    style={{ borderColor: theme.borderHex }}
                  >
                    {isBn ? 'প্রশ্ন' : 'Q. NO'}
                  </div>
                  <div className="flex-1 text-center py-1">
                    {isBn ? 'উত্তরসমূহ (ANSWERS)' : 'ANSWERS'}
                  </div>
                </div>

                {/* Question Rows */}
                <div className="flex-1 flex flex-col justify-start">
                  {colQs.map((qNo) => (
                    <div
                      key={qNo}
                      className="flex items-center border-b last:border-b-0"
                      style={{
                        borderColor: `${theme.borderHex}40`,
                        backgroundColor: qNo % 2 === 0 ? theme.lightTintHex : '#ffffff',
                      }}
                    >
                      <div
                        className="w-10 shrink-0 text-center font-extrabold tabular-nums border-r-[1.5px]"
                        style={{
                          borderColor: theme.borderHex,
                          color: theme.accentHex,
                          fontSize:
                            config.questionNumFontPx !== undefined
                              ? `${config.questionNumFontPx}px`
                              : ultraCompact
                              ? '8.5px'
                              : compactRow
                              ? '9.5px'
                              : '11px',
                          paddingTop: ultraCompact ? '2px' : compactRow ? '3px' : '4.5px',
                          paddingBottom: ultraCompact ? '2px' : compactRow ? '3px' : '4.5px',
                        }}
                      >
                        {formatQuestionNumber(qNo, numStyle)}
                      </div>
                      <div
                        className="flex-1 flex items-center justify-around px-1"
                        style={{
                          paddingTop: ultraCompact ? '2px' : compactRow ? '3px' : '4px',
                          paddingBottom: ultraCompact ? '2px' : compactRow ? '3px' : '4px',
                        }}
                      >
                        {optLabels.map((optL, oIdx) => (
                          <div
                            key={oIdx}
                            className={`rounded-full border-[1.25px] bg-white flex items-center justify-center font-extrabold leading-none ${
                              bubbleDim
                                ? ''
                                : ultraCompact
                                ? 'w-3.5 h-3.5 text-[7.5px]'
                                : compactRow
                                ? 'w-4 h-4 text-[8.5px]'
                                : 'w-[18px] h-[18px] text-[9.5px]'
                            }`}
                            style={{
                              borderColor: theme.borderHex,
                              color: theme.accentHex,
                              ...(bubbleDim
                                ? {
                                    width: `${bubbleDim}px`,
                                    height: `${bubbleDim}px`,
                                    fontSize: `${config.optionBubbleFontPx}px`,
                                  }
                                : {}),
                            }}
                          >
                            {optL}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Signatures Strip */}
      <div className="grid grid-cols-2 gap-4 pt-2 px-2">
        <div
          className="border-[1.5px] bg-white flex items-center h-10"
          style={{ borderColor: theme.borderHex }}
        >
          <div
            className="w-28 px-2 text-[9px] font-extrabold uppercase leading-tight border-r-[1.5px] h-full flex items-center"
            style={{
              borderColor: theme.borderHex,
              color: theme.accentHex,
              backgroundColor: theme.lightTintHex,
              ...pxStyle(config.labelFontPx ? Math.max(8, config.labelFontPx - 1) : undefined),
            }}
          >
            {isBn ? 'শিক্ষার্থীর স্বাক্ষর' : "STUDENT'S SIGNATURE"}
          </div>
          <div data-no-edit="true" className="flex-1" />
        </div>
        <div
          className="border-[1.5px] bg-white flex items-center h-10"
          style={{ borderColor: theme.borderHex }}
        >
          <div
            className="w-28 px-2 text-[9px] font-extrabold uppercase leading-tight border-r-[1.5px] h-full flex items-center"
            style={{
              borderColor: theme.borderHex,
              color: theme.accentHex,
              backgroundColor: theme.lightTintHex,
              ...pxStyle(config.labelFontPx ? Math.max(8, config.labelFontPx - 1) : undefined),
            }}
          >
            {isBn ? 'পরিদর্শকের স্বাক্ষর' : "INVIGILATOR'S SIGNATURE"}
          </div>
          <div data-no-edit="true" className="flex-1" />
        </div>
      </div>
    </div>
  );
};
