import React, { useMemo, useRef, useState } from 'react';
import { Award, Download, FileText } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ExamResult, StudentRecord } from '../types/erp';
import { exportElementsAsPdf, formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { MarksheetTemplate } from './DocumentTemplates';

interface ExamReportViewProps {
  onOpenMarksheet: (student: StudentRecord | undefined, result: ExamResult) => void;
}

export const ExamReportView: React.FC<ExamReportViewProps> = ({ onOpenMarksheet }) => {
  const { institution, settings, students, examinations, examResults, t, tr, lang } = useErp();

  const [classFilter, setClassFilter] = useState(settings.classes[0]?.id || 'play');
  const [examFilter, setExamFilter] = useState('all');
  const [sessionFilter, setSessionFilter] = useState(settings.currentSession || '2026');
  const [searchText, setSearchText] = useState('');
  const [exportingBulk, setExportingBulk] = useState(false);

  const lifetimeSessions = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);
  const bulkRef = useRef<HTMLDivElement | null>(null);

  const rankedResults = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = examResults
      .filter((r) => !r.isDeleted)
      .filter((r) => (classFilter === 'all' ? true : r.classId === classFilter))
      .filter((r) => (examFilter === 'all' ? true : r.examId === examFilter))
      .filter((r) => (sessionFilter === 'all' ? true : r.session === sessionFilter))
      .filter(
        (r) =>
          !q ||
          r.studentNameBn.toLowerCase().includes(q) ||
          r.studentId.toLowerCase().includes(q) ||
          r.rollNumber.includes(q)
      )
      .sort((a, b) => b.totalObtainedMarks - a.totalObtainedMarks || b.gpa - a.gpa);

    return list.map((item, idx) => ({ ...item, position: idx + 1 }));
  }, [examResults, classFilter, examFilter, sessionFilter, searchText]);

  const handleBulkMarksheetsPdf = async () => {
    if (!bulkRef.current || rankedResults.length === 0) return;
    setExportingBulk(true);
    try {
      const nodes = Array.from(bulkRef.current.querySelectorAll('.bulk-marksheet-page')) as HTMLElement[];
      await exportElementsAsPdf(nodes, `All_Marksheets_${classFilter}_${sessionFilter}.pdf`, 'portrait');
    } finally {
      setExportingBulk(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t('examsReport')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              'মেধাক্রম অনুযায়ী ফলাফল তালিকা ও এক ক্লিকে সকল শিক্ষার্থীর মার্কশিট PDF ডাউনলোড',
              'Merit-ranked examination results with one-click Bulk Marksheet PDF export'
            )}
          </p>
        </div>

        <button
          disabled={exportingBulk || rankedResults.length === 0}
          onClick={handleBulkMarksheetsPdf}
          className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          {exportingBulk ? t('loading') : t('downloadAllMarksheets')}
        </button>
      </div>

      {/* Filters */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <option value="all">{t('allClasses')}</option>
          {settings.classes.map((c) => (
            <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
          ))}
        </select>
        <select value={examFilter} onChange={(e) => setExamFilter(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <option value="all">{tr('সকল পরীক্ষা', 'All Exams')}</option>
          {examinations.filter((e) => !e.isDeleted).map((ex) => (
            <option key={ex.id} value={ex.id}>
              {tr(ex.nameBn, ex.nameEn || transliterateBnToEn(ex.nameBn))} ({formatNumberByLang(ex.session, lang)})
            </option>
          ))}
        </select>
        <select value={sessionFilter} onChange={(e) => setSessionFilter(e.target.value)} className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <option value="all">{t('allSessions')}</option>
          {lifetimeSessions.map((s) => (
            <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
          ))}
        </select>
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder={tr('নাম, আইডি বা রোল', 'Name / ID / Roll')}
          className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        />
      </div>

      {/* Ranked Table */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <th className="py-2 pr-3">{tr('মেধাক্রম', 'Merit Rank')}</th>
              <th className="py-2 pr-3">{t('studentName')}</th>
              <th className="py-2 pr-3">{t('className')}</th>
              <th className="py-2 pr-3">{tr('পরীক্ষা', 'Exam')}</th>
              <th className="py-2 pr-3 text-right">{tr('নম্বর', 'Marks')}</th>
              <th className="py-2 pr-3 text-right">%</th>
              <th className="py-2 pr-3">{tr('গ্রেড / জিপিএ', 'Grade / GPA')}</th>
              <th className="py-2 pr-3">{tr('ফলাফল', 'Result')}</th>
              <th className="py-2 text-right">{t('marksheet')}</th>
            </tr>
          </thead>
          <tbody>
            {rankedResults.map((res) => {
              const st = students.find((s) => s.id === res.studentDocId);
              return (
                <tr key={res.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-bold tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      {formatNumberByLang(res.position, lang)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">
                      {lang === 'bn' ? res.studentNameBn : transliterateBnToEn(res.studentNameEn || res.studentNameBn)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatNumberByLang(res.studentId, lang)} · {t('rollNo')} {formatNumberByLang(res.rollNumber, lang)}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">
                    {tr(res.classNameBn, res.classNameEn || transliterateBnToEn(res.classNameBn))}
                  </td>
                  <td className="py-2.5 pr-3">
                    {tr(res.examNameBn, res.examNameEn || transliterateBnToEn(res.examNameBn))}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums font-semibold">
                    {formatNumberByLang(res.totalObtainedMarks, lang)}/{formatNumberByLang(res.totalFullMarks, lang)}
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{formatNumberByLang(res.percentage, lang)}%</td>
                  <td className="py-2.5 pr-3 font-bold tabular-nums">
                    {formatNumberByLang(res.grade, lang)} ({formatNumberByLang(res.gpa.toFixed(2), lang)})
                  </td>
                  <td className={`py-2.5 pr-3 font-bold ${res.resultStatus === 'Pass' ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {res.resultStatus === 'Pass' ? t('passStatus') : t('failStatus')}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => onOpenMarksheet(st, res)}
                      className="erp-hover-btn px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {t('marksheet')}
                    </button>
                  </td>
                </tr>
              );
            })}
            {rankedResults.length === 0 && (
              <tr><td colSpan={9} className="py-8 text-center text-slate-400">{t('noData')}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Off-screen Bulk Marksheet Pages */}
      <div className="sr-only" aria-hidden="true">
        <div ref={bulkRef}>
          {rankedResults.map((res) => {
            const st = students.find((s) => s.id === res.studentDocId);
            return (
              <div key={res.id} className="bulk-marksheet-page">
                <MarksheetTemplate institution={institution} student={st} result={res} gradingScale={settings.gradingScale} lang={lang} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
