import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Edit3, QrCode, Search, UserPlus, Sparkles } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { NavRoute, StudentDocumentBundle, StudentRecord } from '../types/erp';
import { QrAttendanceSheetModal } from './QrAttendanceSheetModal';
import { StudentEditModal } from './StudentEditModal';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { formatNumberByLang, localizeDateStr, transliterateBnToEn } from '../utils/imageAndExport';

interface StudentsListViewProps {
  onSelectStudent: (studentDocId: string) => void;
  onNavigate: (route: NavRoute) => void;
}

export const StudentsListView: React.FC<StudentsListViewProps> = ({ onSelectStudent, onNavigate }) => {
  const { students, settings, getStudentDocs, promoteStudentsBulk, t, tr, lang, notify } = useErp();

  const lifetimeSessions = useMemo(
    () => generateLifetimeSessions(settings.sessions),
    [settings.sessions]
  );

  const [queryText, setQueryText] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [residenceFilter, setResidenceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Bulk Promotion Modal
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetClassId, setTargetClassId] = useState(settings.classes[1]?.id || settings.classes[0]?.id || 'nursery');
  const [targetSession, setTargetSession] = useState(settings.currentSession || String(new Date().getFullYear()));
  const [promoting, setPromoting] = useState(false);
  const [qrSheetModalOpen, setQrSheetModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editingDocsBundle, setEditingDocsBundle] = useState<StudentDocumentBundle | null>(null);

  const handleOpenEditFromList = async (st: StudentRecord) => {
    setEditingStudent(st);
    setEditingDocsBundle(null);
    const bundle = await getStudentDocs(st.id);
    setEditingDocsBundle(bundle);
  };

  const filteredStudents = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return students
      .filter((s) => !s.isDeleted)
      .filter((s) => (classFilter === 'all' ? true : s.classId === classFilter))
      .filter((s) => (sessionFilter === 'all' ? true : s.session === sessionFilter))
      .filter((s) => (residenceFilter === 'all' ? true : s.residenceType === residenceFilter))
      .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.nameBn.toLowerCase().includes(q) ||
          s.nameEn.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          String(s.serialNo).includes(q) ||
          s.rollNumber.toLowerCase().includes(q) ||
          s.fatherNameBn.toLowerCase().includes(q) ||
          s.motherNameBn.toLowerCase().includes(q) ||
          s.fatherPhone.includes(q) ||
          s.birthRegNo.includes(q) ||
          s.classNameBn.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cA = settings.classes.find((c) => c.id === a.classId)?.serial || 99;
        const cB = settings.classes.find((c) => c.id === b.classId)?.serial || 99;
        if (cA !== cB) return cA - cB;
        return a.serialNo - b.serialNo;
      });
  }, [students, queryText, classFilter, sessionFilter, residenceFilter, statusFilter, settings.classes]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkPromote = async () => {
    if (selectedIds.length === 0) {
      notify('error', tr('অন্তত একজন শিক্ষার্থী নির্বাচন করুন।', 'Select at least one student.'));
      return;
    }
    setPromoting(true);
    try {
      await promoteStudentsBulk(selectedIds, targetClassId, targetSession);
      setPromoteModalOpen(false);
      setSelectedIds([]);
      notify('success', tr('শ্রেণি উত্তীর্ণ সম্পন্ন হয়েছে।', 'Students promoted successfully.'));
    } finally {
      setPromoting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t('students')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatNumberByLang(filteredStudents.length, lang)} {tr('জন শিক্ষার্থী পাওয়া গেছে', 'students found')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQrSheetModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 erp-hover-btn"
          >
            <QrCode className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
            {tr('কিউআর কোড হাজিরা ডাউনলোড', 'QR Attendance Sheet PDF')}
          </button>
          <button
            onClick={() => setPromoteModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 erp-hover-btn"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            {t('promoteStudents')}
          </button>
          <button
            onClick={() => onNavigate('admission')}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <UserPlus className="w-4 h-4" />
            {t('admission')}
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="all">{t('allClasses')}</option>
          {settings.classes.map((c) => (
            <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
          ))}
        </select>
        <select
          value={sessionFilter}
          onChange={(e) => setSessionFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="all">{t('allSessions')}</option>
          {lifetimeSessions.map((s) => (
            <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
          ))}
        </select>
        <select
          value={residenceFilter}
          onChange={(e) => setResidenceFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="all">{tr('আবাসিক/অনাবাসিক', 'All Residence')}</option>
          <option value="residential">{t('residential')}</option>
          <option value="non_residential">{t('nonResidential')}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="all">{tr('সকল অবস্থা', 'All Status')}</option>
          <option value="active">{t('active')}</option>
          <option value="inactive">{t('inactive')}</option>
          <option value="graduated">{t('graduated')}</option>
        </select>
      </div>

      {/* Promotion Bar if Modal Open */}
      {promoteModalOpen && (
        <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold">
              {formatNumberByLang(selectedIds.length, lang)} {tr('জন নির্বাচিত', 'selected')}
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(filteredStudents.map((s) => s.id))}
              className="underline text-teal-700 dark:text-teal-300"
            >
              {tr('সবাইকে নির্বাচন করুন', 'Select All Filtered')}
            </button>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {settings.classes.map((c) => (
                <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
              ))}
            </select>
            <select
              value={targetSession}
              onChange={(e) => setTargetSession(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {lifetimeSessions.map((s) => (
                <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setPromoteModalOpen(false)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700">
              {t('cancel')}
            </button>
            <button
              disabled={promoting}
              onClick={handleBulkPromote}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 text-white erp-hover-btn"
            >
              {promoting ? t('loading') : t('promoteStudents')}
            </button>
          </div>
        </div>
      )}

      {/* Student Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredStudents.map((st: StudentRecord) => {
          const dispName = tr(st.nameBn, st.nameEn || transliterateBnToEn(st.nameBn));
          const dispFather = tr(st.fatherNameBn, st.fatherNameEn || transliterateBnToEn(st.fatherNameBn));
          const dispClass = tr(st.classNameBn, st.classNameEn || transliterateBnToEn(st.classNameBn));
          return (
            <div
              key={st.id}
              className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-4 hover:border-teal-600 transition-colors erp-hover-card"
            >
              {promoteModalOpen && (
                <input
                  type="checkbox"
                  checked={selectedIds.includes(st.id)}
                  onChange={() => toggleSelect(st.id)}
                  className="w-4 h-4 shrink-0"
                />
              )}
              <button
                onClick={() => onSelectStudent(st.id)}
                className="flex items-center gap-3.5 flex-1 text-left min-w-0"
              >
                {st.photoDataUrl ? (
                  <img
                    src={st.photoDataUrl}
                    alt={st.nameEn || st.nameBn}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-lg shrink-0">
                    {dispName.slice(0, 1)}
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm truncate">{dispName}</h3>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        st.status === 'active'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {t(st.status)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                    {t('fatherName')}: {dispFather}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>#{formatNumberByLang(st.serialNo, lang)}</span>
                    <span>·</span>
                    <span className="font-mono">{formatNumberByLang(st.studentId, lang)}</span>
                    <span>·</span>
                    <span>{dispClass}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {tr('ভর্তি', 'Admitted')}: {localizeDateStr(st.admissionDate, lang)} ·{' '}
                    {st.residenceType === 'residential' ? t('residential') : t('nonResidential')}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEditFromList(st);
                }}
                title={t('edit')}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {filteredStudents.length === 0 && (
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">{t('noData')}</p>
          <button
            onClick={() => onNavigate('admission')}
            className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
          >
            {t('admission')}
          </button>
        </div>
      )}

      <QrAttendanceSheetModal
        open={qrSheetModalOpen}
        initialClassId={classFilter}
        initialSession={sessionFilter}
        onClose={() => setQrSheetModalOpen(false)}
      />

      {editingStudent && (
        <StudentEditModal
          open={Boolean(editingStudent)}
          student={editingStudent}
          initialDocsBundle={editingDocsBundle}
          onClose={() => setEditingStudent(null)}
          onSaved={() => setEditingStudent(null)}
        />
      )}
    </div>
  );
};
