import React, { useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  exportElementAsPng,
  exportElementsAsPdf,
  formatNumberByLang,
  localizeDateStr,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { MadrasaLogoMark } from './SplashScreen';

export const AttendanceReportView: React.FC = () => {
  const { institution, settings, students, attendance, t, tr, lang } = useErp();

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'absent' | 'leave'>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const reportRef = useRef<HTMLDivElement | null>(null);

  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);

  const dateAttendance = useMemo(() => {
    return attendance
      .filter((a) => !a.isDeleted && a.date === selectedDate)
      .filter((a) => (classFilter === 'all' ? true : a.classId === classFilter));
  }, [attendance, selectedDate, classFilter]);

  const summary = useMemo(() => {
    const scopedStudents = activeStudents.filter((s) => (classFilter === 'all' ? true : s.classId === classFilter));
    const present = dateAttendance.filter((a) => a.status === 'present').length;
    const absent = dateAttendance.filter((a) => a.status === 'absent').length;
    const leave = dateAttendance.filter((a) => a.status === 'leave').length;
    return { total: scopedStudents.length, present, absent, leave };
  }, [activeStudents, dateAttendance, classFilter]);

  // Ranking by cumulative attendance percentage
  const rankingList = useMemo(() => {
    return activeStudents
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .map((st) => {
        const allRecs = attendance.filter((a) => !a.isDeleted && a.studentDocId === st.id);
        const presCount = allRecs.filter((a) => a.status === 'present').length;
        const pct = allRecs.length > 0 ? Math.round((presCount / allRecs.length) * 100) : 0;
        const todayRec = dateAttendance.find((a) => a.studentDocId === st.id);
        return {
          student: st,
          totalDays: allRecs.length,
          presentDays: presCount,
          absentDays: allRecs.filter((a) => a.status === 'absent').length,
          leaveDays: allRecs.filter((a) => a.status === 'leave').length,
          pct,
          todayStatus: todayRec?.status || 'unmarked',
          todayTime: todayRec?.markedAt || '-',
        };
      })
      .filter((row) => (statusFilter === 'all' ? true : row.todayStatus === statusFilter))
      .sort((a, b) => b.pct - a.pct || a.student.nameBn.localeCompare(b.student.nameBn));
  }, [activeStudents, attendance, dateAttendance, classFilter, statusFilter]);

  const detailRow = rankingList.find((r) => r.student.id === selectedStudentId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t('attendanceReport')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              'দৈনিক সারাংশ, উপস্থিতি র‍্যাংকিং ও A4 PDF/PNG রিপোর্ট',
              'Daily summary cards, attendance percentage ranking, and PDF/PNG reports'
            )}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => reportRef.current && exportElementsAsPdf([reportRef.current], `Attendance_${selectedDate}.pdf`)}
            className="erp-hover-btn px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {t('downloadPdf')}
          </button>
          <button
            onClick={() => reportRef.current && exportElementAsPng(reportRef.current, `Attendance_${selectedDate}.png`)}
            className="erp-hover-btn px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {t('downloadPng')}
          </button>
        </div>
      </div>

      {/* Clickable Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <button
          onClick={() => setStatusFilter('all')}
          className={`erp-hover-card text-left p-4 rounded-xl border transition-colors ${statusFilter === 'all' ? 'border-teal-600 bg-teal-50/50 dark:bg-teal-950/30' : 'glass-surface border-slate-200 dark:border-slate-800'}`}
        >
          <p className="text-xs text-slate-500">{t('totalStudents')}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{formatNumberByLang(summary.total, lang)}</p>
        </button>
        <button
          onClick={() => setStatusFilter('present')}
          className={`erp-hover-card text-left p-4 rounded-xl border transition-colors ${statusFilter === 'present' ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : 'glass-surface border-slate-200 dark:border-slate-800'}`}
        >
          <p className="text-xs text-slate-500">{t('present')}</p>
          <p className="text-xl font-bold tabular-nums text-emerald-600 mt-1">{formatNumberByLang(summary.present, lang)}</p>
        </button>
        <button
          onClick={() => setStatusFilter('absent')}
          className={`erp-hover-card text-left p-4 rounded-xl border transition-colors ${statusFilter === 'absent' ? 'border-rose-600 bg-rose-50/50 dark:bg-rose-950/30' : 'glass-surface border-slate-200 dark:border-slate-800'}`}
        >
          <p className="text-xs text-slate-500">{t('absent')}</p>
          <p className="text-xl font-bold tabular-nums text-rose-600 mt-1">{formatNumberByLang(summary.absent, lang)}</p>
        </button>
        <button
          onClick={() => setStatusFilter('leave')}
          className={`erp-hover-card text-left p-4 rounded-xl border transition-colors ${statusFilter === 'leave' ? 'border-amber-600 bg-amber-50/50 dark:bg-amber-950/30' : 'glass-surface border-slate-200 dark:border-slate-800'}`}
        >
          <p className="text-xs text-slate-500">{t('leave')}</p>
          <p className="text-xl font-bold tabular-nums text-amber-600 mt-1">{formatNumberByLang(summary.leave, lang)}</p>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        />
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="all">{t('allClasses')}</option>
          {settings.classes.map((c) => (
            <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
          ))}
        </select>
      </div>

      {/* Student Detail Box */}
      {detailRow && (
        <div className="p-5 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-bold">
              {tr(detailRow.student.nameBn, transliterateBnToEn(detailRow.student.nameEn || detailRow.student.nameBn))} ({formatNumberByLang(detailRow.student.studentId, lang)})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
              {tr(
                `মোট উপস্থিত: ${formatNumberByLang(detailRow.presentDays, lang)} · অনুপস্থিত: ${formatNumberByLang(detailRow.absentDays, lang)} · ছুটি: ${formatNumberByLang(detailRow.leaveDays, lang)} · উপস্থিতি হার: ${formatNumberByLang(detailRow.pct, lang)}%`,
                `Present: ${detailRow.presentDays} · Absent: ${detailRow.absentDays} · Leave: ${detailRow.leaveDays} · Attendance Rate: ${detailRow.pct}%`
              )}
            </p>
          </div>
          <button onClick={() => setSelectedStudentId(null)} className="text-xs underline">
            {t('close')}
          </button>
        </div>
      )}

      {/* Ranked Attendance Table */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <th className="py-2 pr-3">{tr('র‍্যাংক', 'Rank')}</th>
              <th className="py-2 pr-3">{t('studentName')}</th>
              <th className="py-2 pr-3">{t('className')}</th>
              <th className="py-2 pr-3">{tr('আজকের অবস্থা', "Today's Status")}</th>
              <th className="py-2 pr-3">{tr('সময়', 'Time')}</th>
              <th className="py-2 text-right">{tr('উপস্থিতি (%)', 'Attendance (%)')}</th>
            </tr>
          </thead>
          <tbody>
            {rankingList.map((row, idx) => (
              <tr
                key={row.student.id}
                onClick={() => setSelectedStudentId(row.student.id)}
                className="border-b border-slate-100 dark:border-slate-800/50 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <td className="py-2.5 pr-3 tabular-nums font-bold">#{formatNumberByLang(idx + 1, lang)}</td>
                <td className="py-2.5 pr-3">
                  <p className="font-semibold">
                    {tr(row.student.nameBn, transliterateBnToEn(row.student.nameEn || row.student.nameBn))}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatNumberByLang(row.student.studentId, lang)} · {tr(row.student.fatherNameBn, transliterateBnToEn(row.student.fatherNameBn))}
                  </p>
                </td>
                <td className="py-2.5 pr-3">
                  {tr(row.student.classNameBn, transliterateBnToEn(row.student.classNameEn || row.student.classNameBn))}
                </td>
                <td className="py-2.5 pr-3 font-medium">
                  {row.todayStatus === 'unmarked' ? tr('অচিহ্নিত', 'Unmarked') : t(row.todayStatus)}
                </td>
                <td className="py-2.5 pr-3 tabular-nums text-xs">{formatNumberByLang(row.todayTime, lang)}</td>
                <td className="py-2.5 text-right tabular-nums font-bold text-teal-700 dark:text-teal-400">
                  {formatNumberByLang(row.pct, lang)}%
                </td>
              </tr>
            ))}
            {rankingList.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-400">{t('noData')}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Off-screen Printable Report */}
      <div className="sr-only" aria-hidden="true">
        <div ref={reportRef} className="bg-white text-black p-8" style={{ width: '794px', minHeight: '1123px' }}>
          <div className="flex items-center justify-between border-b-2 border-teal-800 pb-3 mb-4">
            <div className="flex items-center gap-3">
              <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={48} />
              <div>
                <h2 className="text-lg font-bold text-teal-900">
                  {tr(institution.nameBn, transliterateBnToEn(institution.nameEn || institution.nameBn))}
                </h2>
                <p className="text-xs text-slate-600">
                  {tr(institution.addressBn, transliterateBnToEn(institution.addressEn || institution.addressBn))}
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-bold">{tr('হাজিরা প্রতিবেদন', 'Attendance Report')}</p>
              <p>{t('dateLabel')}: {localizeDateStr(selectedDate, lang)}</p>
            </div>
          </div>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-teal-50">
                <th className="border border-slate-400 p-1.5">{tr('র‍্যাংক', 'Rank')}</th>
                <th className="border border-slate-400 p-1.5">{tr('আইডি', 'ID')}</th>
                <th className="border border-slate-400 p-1.5 text-left">{t('studentName')}</th>
                <th className="border border-slate-400 p-1.5">{t('className')}</th>
                <th className="border border-slate-400 p-1.5">{t('statusLabel')}</th>
                <th className="border border-slate-400 p-1.5 text-right">{tr('উপস্থিতি হার', 'Rate')}</th>
              </tr>
            </thead>
            <tbody>
              {rankingList.map((r, i) => (
                <tr key={r.student.id}>
                  <td className="border border-slate-300 p-1.5 text-center">{formatNumberByLang(i + 1, lang)}</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono">{formatNumberByLang(r.student.studentId, lang)}</td>
                  <td className="border border-slate-300 p-1.5">
                    {tr(r.student.nameBn, transliterateBnToEn(r.student.nameEn || r.student.nameBn))}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-center">
                    {tr(r.student.classNameBn, transliterateBnToEn(r.student.classNameEn || r.student.classNameBn))}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-center">
                    {r.todayStatus === 'unmarked' ? tr('অচিহ্নিত', 'Unmarked') : t(r.todayStatus)}
                  </td>
                  <td className="border border-slate-300 p-1.5 text-right">{formatNumberByLang(r.pct, lang)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
