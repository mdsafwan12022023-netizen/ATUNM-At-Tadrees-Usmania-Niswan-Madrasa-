import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CalendarCheck,
  Edit3,
  FileText,
  MessageCircle,
  Phone,
  PhoneCall,
  Trash2,
  Award,
  IdCard,
  ClipboardEdit,
  Video,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DocPreviewType, NavRoute, StudentDocumentBundle } from '../types/erp';
import { StudentEditModal } from './StudentEditModal';
import {
  formatCurrency,
  formatNumberByLang,
  localizeDateStr,
  localizeMonthLabel,
  transliterateBnToEn,
} from '../utils/imageAndExport';

interface StudentProfileViewProps {
  studentDocId: string;
  onBack: () => void;
  onNavigate: (route: NavRoute, studentDocId?: string) => void;
  onOpenDocumentPreview: (
    docType: DocPreviewType,
    payload: Record<string, unknown>
  ) => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  studentDocId,
  onBack,
  onNavigate,
  onOpenDocumentPreview,
}) => {
  const {
    students,
    settings,
    feeTransactions,
    attendance,
    examResults,
    getStudentDocs,
    updateStudent,
    softDeleteRecord,
    initiateCallWithStudent,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const student = students.find((s) => s.id === studentDocId);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'personal' | 'academic' | 'attendance' | 'fees' | 'results' | 'documents' | 'certificates' | 'activity'
  >('overview');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editInitialTab, setEditInitialTab] = useState<'personal' | 'academic'>('personal');
  const [docsBundle, setDocsBundle] = useState<StudentDocumentBundle | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (student) {
      getStudentDocs(student.id).then(setDocsBundle);
    }
  }, [studentDocId, student?.updatedAt]);

  const studentFees = useMemo(
    () => feeTransactions.filter((f) => !f.isDeleted && f.studentDocId === studentDocId),
    [feeTransactions, studentDocId]
  );

  const studentAtt = useMemo(
    () => attendance.filter((a) => !a.isDeleted && a.studentDocId === studentDocId),
    [attendance, studentDocId]
  );

  const studentResults = useMemo(
    () => examResults.filter((r) => !r.isDeleted && r.studentDocId === studentDocId),
    [examResults, studentDocId]
  );

  if (!student) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-slate-500">{t('noData')}</p>
        <button onClick={onBack} className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs">
          {tr('ফিরে যান', 'Back')}
        </button>
      </div>
    );
  }

  const totalPresent = studentAtt.filter((a) => a.status === 'present').length;
  const attPct = studentAtt.length > 0 ? Math.round((totalPresent / studentAtt.length) * 100) : 0;
  const totalPaid = studentFees.filter((f) => f.status === 'completed').reduce((s, f) => s + f.paidAmount, 0);
  const totalDue = studentFees.filter((f) => f.status === 'completed').reduce((s, f) => s + f.remainingDue, 0);

  const handleToggleStatus = async () => {
    const nextStatus = student.status === 'active' ? 'inactive' : 'active';
    await updateStudent(student.id, { status: nextStatus }, `Status changed to ${nextStatus}`);
    notify('success', `${t('statusLabel')}: ${t(nextStatus)}`);
  };

  const handleDelete = async () => {
    await softDeleteRecord('students', student.id, `${student.nameBn} (${student.studentId})`);
    notify('info', tr('রিসাইকেল বিনে পাঠানো হয়েছে।', 'Moved to Recycle Bin.'));
    onBack();
  };

  const waDigits = (student.fatherPhone || student.guardianPhone || '').replace(/[^0-9]/g, '');
  const waNumber = waDigits.startsWith('88') ? waDigits : `88${waDigits}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('students')}
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setEditInitialTab('personal');
              setEditModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {t('edit')}
          </button>
          <button
            onClick={handleToggleStatus}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            {student.status === 'active' ? t('inactive') : t('active')}
          </button>
          <button
            onClick={() => setConfirmDelete(true)}
            className="px-3.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t('delete')}
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-rose-800 dark:text-rose-200">
            {tr(
              'শিক্ষার্থীকে রিসাইকেল বিনে স্থানান্তর করতে চান? পরবর্তীতে পুনরুদ্ধার করা যাবে।',
              'Move this student to Recycle Bin? You can restore them later.'
            )}
          </p>
          <div className="flex gap-2">
            <button onClick={() => setConfirmDelete(false)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300">
              {t('cancel')}
            </button>
            <button onClick={handleDelete} className="px-3 py-1.5 text-xs rounded-lg bg-rose-600 text-white font-semibold">
              {t('delete')}
            </button>
          </div>
        </div>
      )}

      {/* Profile Header */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {student.photoDataUrl ? (
            <img
              src={student.photoDataUrl}
              alt={student.nameEn}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-cover border-2 border-teal-600/30"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-2xl">
              {student.nameBn.slice(0, 1)}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold">
              {tr(student.nameBn, student.nameEn || transliterateBnToEn(student.nameBn))}
            </h1>
            <p className="text-xs text-slate-500">
              {t('fatherName')}:{' '}
              {tr(student.fatherNameBn, student.fatherNameEn || transliterateBnToEn(student.fatherNameBn))}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs mt-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="font-mono font-semibold">{formatNumberByLang(student.studentId, lang)}</span>
              <span>·</span>
              <span>{tr(student.classNameBn, student.classNameEn || transliterateBnToEn(student.classNameBn))}</span>
              <span>·</span>
              <span>{t('rollNo')}: {formatNumberByLang(student.rollNumber, lang)}</span>
              <span>·</span>
              <span className={student.status === 'active' ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                {t(student.status)}
              </span>
            </div>
          </div>
        </div>

        {/* Profile Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('fee_collection', student.id)}
            className="px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <Banknote className="w-3.5 h-3.5" />
            {t('feeCollection')}
          </button>
          <button
            onClick={() => onNavigate('attendance', student.id)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            {t('attendance')}
          </button>
          <button
            onClick={() => onNavigate('exams_input', student.id)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <ClipboardEdit className="w-3.5 h-3.5" />
            {t('examsInput')}
          </button>
          <button
            onClick={() => onOpenDocumentPreview('admission_form', { student })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <FileText className="w-3.5 h-3.5" />
            {t('admissionForm')}
          </button>
          <button
            onClick={() => onOpenDocumentPreview('id_card', { student })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <IdCard className="w-3.5 h-3.5" />
            {t('idCard')}
          </button>
          <button
            onClick={() => onOpenDocumentPreview('admit_card', { student })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <FileText className="w-3.5 h-3.5" />
            {t('admitCard')}
          </button>
          <button
            onClick={() => onOpenDocumentPreview('certificate', { student, result: studentResults[0] })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <Award className="w-3.5 h-3.5" />
            {t('certificate')}
          </button>
          <button
            type="button"
            onClick={() => initiateCallWithStudent('webrtc_audio', student)}
            className="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            {tr('অডিও কল', 'Audio Call')}
          </button>
          <button
            type="button"
            onClick={() => initiateCallWithStudent('webrtc_video', student)}
            className="px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
          >
            <Video className="w-3.5 h-3.5" />
            {tr('ভিডিও কল', 'Video Call')}
          </button>
          {waDigits && (
            <>
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-xl bg-green-600 text-white text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {tr('হোয়াটসঅ্যাপ', 'WhatsApp')}
              </a>
              <a
                href={`tel:${student.fatherPhone}`}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 erp-hover-btn"
              >
                <Phone className="w-3.5 h-3.5" />
                {tr('কল করুন', 'Call')}
              </a>
            </>
          )}
        </div>
      </div>

      {/* 9 Profile Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        {[
          { id: 'overview', label: tr('১. সারসংক্ষেপ', '1. Overview') },
          { id: 'personal', label: tr('২. ব্যক্তিগত তথ্য', '2. Personal') },
          { id: 'academic', label: tr('৩. একাডেমিক', '3. Academic') },
          { id: 'attendance', label: tr('৪. হাজিরা', '4. Attendance') },
          { id: 'fees', label: tr('৫. ফি ইতিহাস', '5. Fees') },
          { id: 'results', label: tr('৬. ফলাফল', '6. Results') },
          { id: 'documents', label: tr('৭. ডকুমেন্টস', '7. Documents') },
          { id: 'certificates', label: tr('৮. সনদ ও কার্ড', '8. Certificates') },
          { id: 'activity', label: tr('৯. পরিবর্তনের ইতিহাস', '9. Activity') },
        ].map((tb) => (
          <button
            key={tb.id}
            onClick={() => setActiveTab(tb.id as typeof activeTab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === tb.id ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 erp-hover-card">
              <p className="text-xs text-slate-500">{tr('উপস্থিতি', 'Attendance')}</p>
              <p className="text-xl font-bold tabular-nums text-teal-700 dark:text-teal-400 mt-1">
                {formatNumberByLang(attPct, lang)}%
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 erp-hover-card">
              <p className="text-xs text-slate-500">{tr('মোট পরিশোধিত ফি', 'Total Paid')}</p>
              <p className="text-xl font-bold tabular-nums text-emerald-600 mt-1">{formatCurrency(totalPaid, lang)}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 erp-hover-card">
              <p className="text-xs text-slate-500">{t('dueLabel')}</p>
              <p className="text-xl font-bold tabular-nums text-amber-600 mt-1">{formatCurrency(totalDue, lang)}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 erp-hover-card">
              <p className="text-xs text-slate-500">{t('biometricKyc')}</p>
              <p className="text-sm font-bold mt-2">
                {student.biometricEnrolled
                  ? tr('✓ নিবন্ধিত', '✓ Enrolled')
                  : tr('নিবন্ধিত নয়', 'Not Enrolled')}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'personal' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('নাম (বাংলা)', 'Student Name (Bangla)')}
              </label>
              <p className="font-medium">
                {tr(student.nameBn, transliterateBnToEn(student.nameBn))}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('নাম (ইংরেজি)', 'Student Name (English)')}
              </label>
              <p className="font-medium">{student.nameEn || transliterateBnToEn(student.nameBn)}</p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('জন্মতারিখ / জন্মনিবন্ধন', 'DOB / Birth Reg. No.')}
              </label>
              <p className="font-medium tabular-nums">
                {localizeDateStr(student.dob, lang)} · {formatNumberByLang(student.birthRegNo || '-', lang)}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('পিতার নাম ও মোবাইল', "Father's Name & Phone")}
              </label>
              <p className="font-medium">
                {tr(student.fatherNameBn, student.fatherNameEn || transliterateBnToEn(student.fatherNameBn))}{' '}
                · {formatNumberByLang(student.fatherPhone, lang)}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('মাতার নাম ও মোবাইল', "Mother's Name & Phone")}
              </label>
              <p className="font-medium">
                {tr(student.motherNameBn, student.motherNameEn || transliterateBnToEn(student.motherNameBn))}{' '}
                · {formatNumberByLang(student.motherPhone || '-', lang)}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('স্থায়ী ঠিকানা', 'Permanent Address')}
              </label>
              <p className="font-medium">
                {tr(
                  student.permanentAddress?.details || '',
                  transliterateBnToEn(student.permanentAddress?.details || '')
                )}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('বর্তমান ঠিকানা', 'Present Address')}
              </label>
              <p className="font-medium">
                {tr(
                  student.presentAddress?.details || student.permanentAddress?.details || '',
                  transliterateBnToEn(student.presentAddress?.details || student.permanentAddress?.details || '')
                )}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('রক্তের গ্রুপ ও ধর্ম', 'Blood Group & Religion')}
              </label>
              <p className="font-medium">
                {student.bloodGroup || '-'} · {student.religion || '-'}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('অভিভাবক', 'Guardian')}
              </label>
              <p className="font-medium">
                {student.guardianName || student.fatherNameBn} ({student.guardianRelation || '-'}) ·{' '}
                {formatNumberByLang(student.guardianPhone || student.fatherPhone, lang)}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'academic' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('studentIdLabel')}</label>
              <div className="flex items-center gap-2">
                <p className="font-mono font-bold tabular-nums text-teal-700 dark:text-teal-400">
                  {formatNumberByLang(student.studentId, lang)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditInitialTab('academic');
                    setEditModalOpen(true);
                  }}
                  className="text-xs text-sky-600 hover:text-sky-800 dark:text-sky-400 font-semibold flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  {t('edit')}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('className')}</label>
              <p className="font-semibold">
                {tr(student.classNameBn, student.classNameEn || transliterateBnToEn(student.classNameBn))}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('rollNo')}</label>
              <p className="font-semibold tabular-nums">{formatNumberByLang(student.rollNumber, lang)}</p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('শিক্ষাবর্ষ ও আবাসিক অবস্থা', 'Session & Residence')}
              </label>
              <p className="font-semibold">
                {formatNumberByLang(student.session, lang)} ·{' '}
                {student.residenceType === 'residential' ? t('residential') : t('nonResidential')}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('বিভাগ ও ভর্তির তারিখ', 'Department & Admission Date')}
              </label>
              <p className="font-medium tabular-nums">
                {student.department || '-'} · {localizeDateStr(student.admissionDate, lang)}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('পূর্বের প্রতিষ্ঠান', 'Previous Institution')}
              </label>
              <p className="font-medium">
                {student.previousInstitution || '-'} {student.previousClass ? `(${student.previousClass})` : ''}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {tr('ভর্তি ফি জমা', 'Admission Fee Paid')}
              </label>
              <p className="font-semibold tabular-nums">
                {formatCurrency(student.admissionFeePaid || 0, lang)} / {formatCurrency(student.admissionFeeAmount || 0, lang)}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2">{t('dateLabel')}</th>
                  <th className="py-2">{t('statusLabel')}</th>
                  <th className="py-2">{t('methodLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {studentAtt.map((a) => {
                  const methodLabel =
                    a.method === 'qr'
                      ? tr('কিউআর কোড', 'QR')
                      : a.method === 'face'
                      ? tr('ফেস স্ক্যান', 'Face')
                      : tr('ম্যানুয়াল', 'Manual');
                  return (
                    <tr key={a.id} className="border-b border-slate-100 dark:border-slate-800/50">
                      <td className="py-2 tabular-nums">{localizeDateStr(a.date, lang)}</td>
                      <td className="py-2 font-medium">{t(a.status)}</td>
                      <td className="py-2 text-xs text-slate-500">{methodLabel}</td>
                    </tr>
                  );
                })}
                {studentAtt.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-slate-400">{t('noData')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'fees' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2">{tr('রশিদ নং', 'Receipt')}</th>
                  <th className="py-2">{tr('ফি-এর ধরন', 'Fee Type')}</th>
                  <th className="py-2 text-right">{t('paidLabel')}</th>
                  <th className="py-2 text-right">{t('dueLabel')}</th>
                  <th className="py-2 text-right">{t('actionsLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {studentFees.map((f) => (
                  <tr key={f.id} className="border-b border-slate-100 dark:border-slate-800/50">
                    <td className="py-2 font-mono text-xs">{formatNumberByLang(f.receiptNo, lang)}</td>
                    <td className="py-2">
                      {tr(f.feeTypeLabelBn, f.feeTypeLabelEn || f.feeTypeLabelBn)} (
                      {localizeMonthLabel(f.paymentMonth, lang)})
                    </td>
                    <td className="py-2 text-right tabular-nums font-semibold">{formatCurrency(f.paidAmount, lang)}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(f.remainingDue, lang)}</td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => onOpenDocumentPreview('receipt', { student, tx: f })}
                        className="text-xs text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                      >
                        {t('feeReceipt')}
                      </button>
                    </td>
                  </tr>
                ))}
                {studentFees.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">{t('noData')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'results' && (
          <div className="space-y-3">
            {studentResults.map((r) => (
              <div key={r.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between erp-hover-card">
                <div>
                  <h4 className="font-bold text-sm">
                    {tr(r.examNameBn, r.examNameEn || transliterateBnToEn(r.examNameBn))} (
                    {formatNumberByLang(r.session, lang)})
                  </h4>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {formatNumberByLang(r.totalObtainedMarks, lang)}/{formatNumberByLang(r.totalFullMarks, lang)} ·{' '}
                    {formatNumberByLang(r.percentage, lang)}% · {r.grade} (
                    {tr('জিপিএ', 'GPA')} {formatNumberByLang(r.gpa.toFixed(2), lang)})
                  </p>
                </div>
                <button
                  onClick={() => onOpenDocumentPreview('marksheet', { student, result: r })}
                  className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold erp-hover-btn"
                >
                  {t('marksheet')}
                </button>
              </div>
            ))}
            {studentResults.length === 0 && <p className="text-center text-slate-400 py-4">{t('noData')}</p>}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: tr('জন্ম নিবন্ধন স্ক্যান', 'Birth Certificate Scan'), img: docsBundle?.birthCertImage },
              { label: tr('পিতার এনআইডি স্ক্যান', "Father's NID Scan"), img: docsBundle?.fatherNidImage },
              { label: tr('মাতার এনআইডি স্ক্যান', "Mother's NID Scan"), img: docsBundle?.motherNidImage },
            ].map((item, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2 erp-hover-card">
                <p className="text-xs font-bold">{item.label}</p>
                {item.img ? (
                  <img src={item.img} alt={item.label} referrerPolicy="no-referrer" className="w-full h-44 object-contain rounded-lg bg-slate-100" />
                ) : (
                  <div className="h-44 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-400">
                    {tr('সংযুক্ত করা হয়নি', 'Not Uploaded')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'certificates' && (
          <div className="flex flex-wrap gap-3">
            <button onClick={() => onOpenDocumentPreview('admission_form', { student })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('admissionForm')}
            </button>
            <button onClick={() => onOpenDocumentPreview('id_card', { student })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('idCard')}
            </button>
            <button onClick={() => onOpenDocumentPreview('admit_card', { student })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('admitCard')}
            </button>
            <button onClick={() => onOpenDocumentPreview('certificate', { student, result: studentResults[0] })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('certificate')}
            </button>
            <button onClick={() => onOpenDocumentPreview('transfer_certificate', { student })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('transferCertificate')}
            </button>
            <button onClick={() => onOpenDocumentPreview('study_certificate', { student })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('studyCertificate')}
            </button>
            <button onClick={() => onOpenDocumentPreview('testimonial', { student, result: studentResults[0] })} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold erp-hover-btn">
              {t('testimonialCert')}
            </button>
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="space-y-2 text-xs">
            {(student.history || []).map((h, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex justify-between">
                <span>
                  {h.summary} ({h.changedBy === 'Admin' ? tr('অ্যাডমিন', 'Admin') : h.changedBy})
                </span>
                <span className="text-slate-400 tabular-nums">{localizeDateStr(h.timestamp.slice(0, 10), lang)}</span>
              </div>
            ))}
            {(!student.history || student.history.length === 0) && <p className="text-slate-400">{t('noData')}</p>}
          </div>
        )}
      </div>

      {editModalOpen && (
        <StudentEditModal
          open={editModalOpen}
          student={student}
          initialDocsBundle={docsBundle}
          initialTab={editInitialTab}
          onClose={() => setEditModalOpen(false)}
          onSaved={(updatedDocs) => {
            if (updatedDocs) setDocsBundle(updatedDocs);
          }}
        />
      )}
    </div>
  );
};
