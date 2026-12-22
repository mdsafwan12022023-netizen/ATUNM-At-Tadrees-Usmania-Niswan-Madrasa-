import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Download, Loader2, Printer, QrCode, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { StudentRecord } from '../types/erp';
import {
  exportElementsAsPdf,
  formatNumberByLang,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';

interface QrAttendanceSheetModalProps {
  open: boolean;
  initialClassId?: string;
  initialSession?: string;
  onClose: () => void;
}

interface SheetPageData {
  key: string;
  classId: string;
  classNameBn: string;
  classNameEn: string;
  totalInClass: number;
  pageNumberInClass: number;
  totalPagesInClass: number;
  startIndex: number;
  rows: StudentRecord[];
}

const ROWS_PER_PAGE = 8;

export const QrAttendanceSheetModal: React.FC<QrAttendanceSheetModalProps> = ({
  open,
  initialClassId = 'all',
  initialSession = 'all',
  onClose,
}) => {
  const { institution, settings, students, tr, lang, notify } = useErp();

  const lifetimeSessions = useMemo(
    () => generateLifetimeSessions(settings.sessions),
    [settings.sessions]
  );

  const [classId, setClassId] = useState(initialClassId);
  const [sessionFilter, setSessionFilter] = useState(initialSession);
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [buildingQr, setBuildingQr] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (open) {
      setClassId(initialClassId || 'all');
      setSessionFilter(initialSession || 'all');
      document.body.classList.add('qr-printing-active');
    } else {
      document.body.classList.remove('qr-printing-active');
    }
    return () => {
      document.body.classList.remove('qr-printing-active');
    };
  }, [open, initialClassId, initialSession]);

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => !s.isDeleted)
      .filter((s) => (statusFilter === 'active' ? s.status === 'active' : true))
      .filter((s) => (classId === 'all' ? true : s.classId === classId))
      .filter((s) => (sessionFilter === 'all' ? true : s.session === sessionFilter))
      .sort((a, b) => {
        const cA = settings.classes.find((c) => c.id === a.classId)?.serial || 99;
        const cB = settings.classes.find((c) => c.id === b.classId)?.serial || 99;
        if (cA !== cB) return cA - cB;
        const rollA = Number.parseInt(a.rollNumber, 10);
        const rollB = Number.parseInt(b.rollNumber, 10);
        if (Number.isFinite(rollA) && Number.isFinite(rollB) && rollA !== rollB) {
          return rollA - rollB;
        }
        return a.serialNo - b.serialNo;
      });
  }, [students, statusFilter, classId, sessionFilter, settings.classes]);

  const paginatedSheets = useMemo<SheetPageData[]>(() => {
    const classOrder = settings.classes.map((c) => c.id);
    const groupMap = new Map<string, StudentRecord[]>();

    filteredStudents.forEach((st) => {
      const arr = groupMap.get(st.classId) || [];
      arr.push(st);
      groupMap.set(st.classId, arr);
    });

    const sortedClassIds = Array.from(groupMap.keys()).sort((a, b) => {
      const idxA = classOrder.indexOf(a);
      const idxB = classOrder.indexOf(b);
      return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
    });

    const pages: SheetPageData[] = [];
    sortedClassIds.forEach((cId) => {
      const list = groupMap.get(cId) || [];
      const classObj = settings.classes.find((c) => c.id === cId);
      const classNameBn = classObj?.nameBn || list[0]?.classNameBn || cId;
      const classNameEn = classObj?.nameEn || list[0]?.classNameEn || transliterateBnToEn(classNameBn);
      const totalPagesInClass = Math.max(1, Math.ceil(list.length / ROWS_PER_PAGE));

      for (let p = 0; p < totalPagesInClass; p++) {
        const start = p * ROWS_PER_PAGE;
        pages.push({
          key: `${cId}_p${p + 1}`,
          classId: cId,
          classNameBn,
          classNameEn,
          totalInClass: list.length,
          pageNumberInClass: p + 1,
          totalPagesInClass,
          startIndex: start,
          rows: list.slice(start, start + ROWS_PER_PAGE),
        });
      }
    });

    return pages;
  }, [filteredStudents, settings.classes]);

  // Generate QR data URLs for all visible students
  useEffect(() => {
    if (!open || filteredStudents.length === 0) return;
    let cancelled = false;
    setBuildingQr(true);

    Promise.all(
      filteredStudents.map(async (st) => {
        if (qrMap[st.id]) return [st.id, qrMap[st.id]] as const;
        const token = st.qrToken || st.studentId;
        const url = await QRCode.toDataURL(token, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        return [st.id, url] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setQrMap((prev) => {
          const next = { ...prev };
          entries.forEach(([id, url]) => {
            next[id] = url;
          });
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setBuildingQr(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, filteredStudents]);

  if (!open) return null;

  const handleDownloadPdf = async () => {
    const validEls = pageRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    if (validEls.length === 0) {
      notify('error', tr('ডাউনলোডের জন্য কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No students to export.'));
      return;
    }
    setExportingPdf(true);
    try {
      const classLabel =
        classId === 'all'
          ? 'All-Classes'
          : settings.classes.find((c) => c.id === classId)?.nameEn || classId;
      const safeName = `QR-Attendance-Sheet-${classLabel.replace(/\s+/g, '-')}.pdf`;
      await exportElementsAsPdf(validEls, safeName, 'portrait', false);
      notify(
        'success',
        tr('শ্রেণিভিত্তিক কিউআর হাজিরা পিডিএফ ডাউনলোড সম্পন্ন হয়েছে!', 'QR Attendance Sheet PDF downloaded!')
      );
    } catch {
      notify('error', tr('পিডিএফ তৈরি ব্যর্থ হয়েছে।', 'Failed to generate PDF.'));
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const modalNode = (
    <div className="fixed inset-0 z-[115] flex flex-col bg-slate-900/80 backdrop-blur-xs print:static print:bg-white">
      {/* Top Toolbar */}
      <div className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {tr('শ্রেণিভিত্তিক কিউআর কোড হাজিরা শিট (PDF)', 'Class-Wise QR Attendance Sheet (PDF)')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {`${formatNumberByLang(filteredStudents.length, lang)} ${tr('জন শিক্ষার্থী', 'students')} · ${formatNumberByLang(paginatedSheets.length, lang)} ${tr('টি A4 পৃষ্ঠা', 'A4 page(s)')}`}
            </p>
          </div>
        </div>

        {/* Filters & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="all">
              {tr('সকল শ্রেণি (শ্রেণিভিত্তিক)', 'All Classes (Grouped)')}
            </option>
            {settings.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {tr(c.nameBn, c.nameEn)}
              </option>
            ))}
          </select>

          <select
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="all">{tr('সকল শিক্ষাবর্ষ', 'All Sessions')}</option>
            {lifetimeSessions.map((s) => (
              <option key={s} value={s}>
                {formatNumberByLang(s, lang)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'active' | 'all')}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="active">{tr('শুধু সক্রিয় শিক্ষার্থী', 'Active Only')}</option>
            <option value="all">{tr('সকল শিক্ষার্থী', 'All Status')}</option>
          </select>

          <button
            type="button"
            disabled={exportingPdf || buildingQr || paginatedSheets.length === 0}
            onClick={handleDownloadPdf}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            {exportingPdf || buildingQr ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {exportingPdf
              ? tr('পিডিএফ তৈরি হচ্ছে...', 'Exporting PDF...')
              : tr('পিডিএফ ডাউনলোড করুন', 'Download PDF')}
          </button>

          <button
            type="button"
            disabled={paginatedSheets.length === 0}
            onClick={handlePrint}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {tr('প্রিন্ট', 'Print')}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Preview Area */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6 print:overflow-visible print:p-0 print:space-y-0">
        {paginatedSheets.length === 0 ? (
          <div className="max-w-lg mx-auto mt-16 rounded-2xl bg-white dark:bg-slate-900 p-8 text-center shadow-lg">
            <QrCode className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {tr('নির্বাচিত শ্রেণি বা ফিল্টারে কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No students matched the selected class or filter.')}
            </p>
          </div>
        ) : (
          paginatedSheets.map((page, pageIdx) => (
            <div
              key={page.key}
              ref={(el) => {
                pageRefs.current[pageIdx] = el;
              }}
              className="doc-page w-[794px] min-h-[1122px] bg-white text-slate-900 mx-auto rounded-lg shadow-xl border border-slate-200 p-7 flex flex-col justify-between print:shadow-none print:border-0 print:rounded-none print:break-after-page"
            >
              <div>
                {/* Institution & Sheet Header */}
                <div className="border-b-2 border-teal-800 pb-3.5 mb-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {institution.logoDataUrl && (
                      <img
                        src={institution.logoDataUrl}
                        alt="Logo"
                        className="w-14 h-14 object-contain rounded-lg border border-slate-200 p-0.5 shrink-0 bg-white"
                      />
                    )}
                    <div className="min-w-0">
                      <h1 className="text-lg font-extrabold text-teal-950 truncate">
                        {tr(institution.nameBn, institution.nameEn || institution.nameBn)}
                      </h1>
                      <p className="text-[11px] text-slate-600 truncate">
                        {tr(institution.addressBn, institution.addressEn || institution.addressBn)}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        {institution.phone ? `${tr('মোবাইল', 'Phone')}: ${institution.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="inline-block px-3 py-1 rounded-md bg-teal-800 text-white text-xs font-extrabold">
                      {tr(page.classNameBn, page.classNameEn)}
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 mt-1">
                      {tr('কিউআর কোড হাজিরা শিট', 'QR Code Attendance Sheet')}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {`${tr('শিক্ষার্থী:', 'Students:')} ${formatNumberByLang(page.totalInClass, lang)} · ${tr('পৃষ্ঠা', 'Page')} ${formatNumberByLang(page.pageNumberInClass, lang)}/${formatNumberByLang(page.totalPagesInClass, lang)}`}
                    </p>
                  </div>
                </div>

                {/* Line-by-Line Student QR Attendance Table */}
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-y border-slate-300">
                      <th className="py-2 px-2 text-center font-bold w-12">
                        {tr('ক্রমিক / রোল', 'SL / Roll')}
                      </th>
                      <th className="py-2 px-2 text-center font-bold w-16">
                        {tr('ছবি (NID)', 'Photo')}
                      </th>
                      <th className="py-2 px-2 text-left font-bold">
                        {tr('শিক্ষার্থীর নাম ও আইডি', 'Student Name & ID')}
                      </th>
                      <th className="py-2 px-2 text-left font-bold">
                        {tr('পিতা ও মাতার নাম', "Parents' Names")}
                      </th>
                      <th className="py-2 px-2 text-left font-bold w-28">
                        {tr('শ্রেণি ও ধরন', 'Class & Type')}
                      </th>
                      <th className="py-2 px-2 text-center font-bold w-24">
                        {tr('হাজিরা QR কোড', 'Attendance QR')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {page.rows.map((st, rowIdx) => {
                      const sl = page.startIndex + rowIdx + 1;
                      const dispName =
                        lang === 'bn' ? st.nameBn : st.nameEn || transliterateBnToEn(st.nameBn);
                      const subName = lang === 'bn' ? st.nameEn : st.nameBn;
                      const dispFather =
                        lang === 'bn'
                          ? st.fatherNameBn
                          : st.fatherNameEn || transliterateBnToEn(st.fatherNameBn);
                      const dispMother =
                        lang === 'bn'
                          ? st.motherNameBn || '-'
                          : st.motherNameEn || (st.motherNameBn ? transliterateBnToEn(st.motherNameBn) : '-');
                      const qrSrc = qrMap[st.id];

                      return (
                        <tr key={st.id} className="hover:bg-slate-50/70">
                          {/* SL / Roll */}
                          <td className="py-2 px-2 text-center align-middle tabular-nums">
                            <div className="font-extrabold text-slate-900 text-sm">
                              {formatNumberByLang(String(sl).padStart(2, '0'), lang)}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {tr('রোল', 'Roll')}: {formatNumberByLang(st.rollNumber, lang)}
                            </div>
                          </td>

                          {/* NID-Style Face-Cropped Portrait Photo */}
                          <td className="py-2 px-2 text-center align-middle">
                            <div className="mx-auto w-[48px] h-[58px] rounded-[5px] border border-slate-400 bg-slate-100 overflow-hidden shadow-2xs flex items-center justify-center">
                              {st.photoDataUrl ? (
                                <img
                                  src={st.photoDataUrl}
                                  alt={dispName}
                                  className="w-full h-full object-cover object-[50%_18%] scale-[1.28]"
                                />
                              ) : (
                                <span className="text-base font-bold text-slate-500">
                                  {dispName.slice(0, 1)}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Name & ID */}
                          <td className="py-2 px-2 align-middle">
                            <p className="font-bold text-[13px] text-slate-950 leading-tight">{dispName}</p>
                            {subName && subName !== dispName && (
                              <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{subName}</p>
                            )}
                            <p className="font-mono text-[11px] font-bold text-teal-800 mt-1 tabular-nums">
                              {formatNumberByLang(st.studentId, lang)}
                            </p>
                          </td>

                          {/* Father & Mother */}
                          <td className="py-2 px-2 align-middle space-y-0.5">
                            <p className="text-[11px] text-slate-800 leading-snug">
                              <span className="font-semibold text-slate-500">
                                {tr('পিতা:', 'F:')}
                              </span>{' '}
                              {dispFather}
                            </p>
                            <p className="text-[11px] text-slate-700 leading-snug">
                              <span className="font-semibold text-slate-500">
                                {tr('মাতা:', 'M:')}
                              </span>{' '}
                              {dispMother}
                            </p>
                          </td>

                          {/* Class & Residence */}
                          <td className="py-2 px-2 align-middle">
                            <p className="font-semibold text-slate-900">
                              {tr(st.classNameBn, st.classNameEn || transliterateBnToEn(st.classNameBn))}
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {st.residenceType === 'residential'
                                ? tr('আবাসিক', 'Residential')
                                : tr('অনাবাসিক', 'Non-Residential')}
                            </p>
                            <p className="text-[10px] text-slate-500 tabular-nums">
                              {formatNumberByLang(st.session, lang)}
                            </p>
                          </td>

                          {/* Scannable QR Code */}
                          <td className="py-1.5 px-2 text-center align-middle">
                            <div className="inline-flex flex-col items-center">
                              <div className="w-[64px] h-[64px] p-1 rounded-md border border-slate-300 bg-white flex items-center justify-center">
                                {qrSrc ? (
                                  <img src={qrSrc} alt={st.studentId} className="w-full h-full object-contain" />
                                ) : (
                                  <span className="text-[9px] text-slate-400">...</span>
                                )}
                              </div>
                              <span className="font-mono text-[8.5px] text-slate-600 mt-0.5 tracking-tight">
                                {st.studentId}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div className="pt-4 mt-4 border-t border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {tr('মাদরাসা ইআরপি · কিউআর হাজিরা স্ক্যানার দিয়ে সরাসরি স্ক্যানযোগ্য', 'Madrasa ERP · Ready for direct QR Attendance Scanner')}
                </span>
                <span>
                  {tr('মুহতামিম / প্রধান শিক্ষকের স্বাক্ষর:', 'Principal Signature:')} __________________
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null;
};
