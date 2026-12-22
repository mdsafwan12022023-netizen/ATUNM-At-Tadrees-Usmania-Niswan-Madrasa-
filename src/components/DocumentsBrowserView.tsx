import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpenCheck,
  FileBadge2,
  FileCheck2,
  FileText,
  IdCard,
  Megaphone,
  Receipt,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { DocPreviewType, NavRoute } from '../types/erp';
import { formatCurrency, formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';

interface DocumentsBrowserViewProps {
  onOpenDocumentPreview: (docType: DocPreviewType, payload: Record<string, unknown>) => void;
  onNavigate?: (route: NavRoute) => void;
}

export const DocumentsBrowserView: React.FC<DocumentsBrowserViewProps> = ({
  onOpenDocumentPreview,
  onNavigate,
}) => {
  const { settings, students, feeTransactions, examResults, t, tr, lang } = useErp();

  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);
  const [classFilter, setClassFilter] = useState('all');
  const [selectedStudentDocId, setSelectedStudentDocId] = useState(activeStudents[0]?.id || '');
  const [alertModal, setAlertModal] = useState<{ title: string; message: string; showAdmissionCta?: boolean } | null>(
    null
  );

  const filteredStudents = useMemo(
    () => activeStudents.filter((s) => (classFilter === 'all' ? true : s.classId === classFilter)),
    [activeStudents, classFilter]
  );

  // Strict class isolation: NEVER fall back to activeStudents outside the filtered class!
  const selectedStudent = useMemo(() => {
    if (filteredStudents.length === 0) return undefined;
    return filteredStudents.find((s) => s.id === selectedStudentDocId) || filteredStudents[0];
  }, [filteredStudents, selectedStudentDocId]);

  const handleClassChange = (nextClassId: string) => {
    setClassFilter(nextClassId);
    const nextFiltered = activeStudents.filter((s) => (nextClassId === 'all' ? true : s.classId === nextClassId));
    setSelectedStudentDocId(nextFiltered[0]?.id || '');
  };

  const studentResult = useMemo(
    () => (selectedStudent ? examResults.find((r) => !r.isDeleted && r.studentDocId === selectedStudent.id) : undefined),
    [examResults, selectedStudent]
  );

  const studentTx = useMemo(
    () => (selectedStudent ? feeTransactions.find((f) => !f.isDeleted && f.studentDocId === selectedStudent.id) : undefined),
    [feeTransactions, selectedStudent]
  );

  const showEmptyClassAlert = () => {
    setAlertModal({
      title: t('noStudentsInClass'),
      message: t('noStudentsInClassDesc'),
      showAdmissionCta: true,
    });
  };

  const handleStudentCardClick = (docType: DocPreviewType) => {
    if (!selectedStudent) {
      showEmptyClassAlert();
      return;
    }
    if (docType === 'marksheet' && !studentResult) {
      setAlertModal({
        title: tr('ফলাফল পাওয়া যায়নি', 'No Exam Result Found'),
        message: tr(
          'নির্বাচিত শিক্ষার্থীর কোনো পরীক্ষার ফলাফল এখনো এন্ট্রি করা হয়নি। মার্কশিট ডাউনলোড করতে প্রথমে ফলাফল ইনপুট দিন।',
          'No exam marks have been entered for this student yet. Please enter marks in Exam Marks Input first.'
        ),
      });
      return;
    }
    if (docType === 'receipt' && !studentTx) {
      setAlertModal({
        title: tr('ফি রশিদ পাওয়া যায়নি', 'No Fee Receipt Found'),
        message: tr(
          'নির্বাচিত শিক্ষার্থীর কোনো ফি পেমেন্ট রেকর্ড এখনো নেই। রশিদ প্রিন্ট করতে প্রথমে ফি কালেকশন করুন।',
          'No fee transaction found for this student yet. Please collect a fee payment first.'
        ),
      });
      return;
    }

    onOpenDocumentPreview(docType, {
      student: selectedStudent,
      result: studentResult,
      tx: studentTx,
    });
  };

  const studentCards: Array<{
    type: DocPreviewType;
    title: string;
    subtitle: string;
    icon: React.ElementType;
  }> = [
    {
      type: 'admission_form',
      title: t('admissionForm'),
      subtitle: tr(
        'নতুন আর্চ ও ফরমাল ২-পৃষ্ঠার A4 ভর্তি ফরম ও অঙ্গীকারনামা',
        '2-page A4 Admission Form & 4-Part Pledge'
      ),
      icon: FileText,
    },
    {
      type: 'id_card',
      title: t('idCard'),
      subtitle: tr(
        '৫টি কাস্টমাইজযোগ্য ডিজাইন (সামনে ও পেছনে যাচাই QR কোডসহ)',
        '5 Selectable ID Card Designs with Verification QR'
      ),
      icon: IdCard,
    },
    {
      type: 'admit_card',
      title: t('admitCard'),
      subtitle: tr(
        'বিষয় তালিকাসহ কাস্টমাইজযোগ্য পরীক্ষার প্রবেশপত্র',
        'Customizable Exam Admit Card with Subjects'
      ),
      icon: ShieldCheck,
    },
    {
      type: 'marksheet',
      title: t('marksheet'),
      subtitle: studentResult
        ? `${tr(studentResult.examNameBn, studentResult.examNameEn || transliterateBnToEn(studentResult.examNameBn))} (${formatNumberByLang(studentResult.grade, lang)})`
        : tr('প্রথমে ফলাফল ইনপুট দিন', 'Enter exam marks first'),
      icon: FileText,
    },
    {
      type: 'certificate',
      title: t('certificate'),
      subtitle: tr(
        'উন্নত ইসলামী গিলোচ বর্ডারযুক্ত অফিসিয়াল সনদপত্র',
        'Ornate Institutional Sanadpatra / Certificate'
      ),
      icon: Award,
    },
    {
      type: 'transfer_certificate',
      title: t('transferCertificate'),
      subtitle: tr(
        'বকেয়া ক্লিয়ারেন্স ও কারণসহ অফিসিয়াল ছাড়পত্র (T.C.)',
        'Official Student Transfer Certificate with Dues Status'
      ),
      icon: FileBadge2,
    },
    {
      type: 'study_certificate',
      title: t('studyCertificate'),
      subtitle: tr(
        'নিয়মিত অধ্যয়ন ও শিক্ষাবর্ষ সংক্রান্ত প্রত্যয়নপত্র',
        'Official Bonafide / Regular Enrollment Certificate'
      ),
      icon: BookOpenCheck,
    },
    {
      type: 'testimonial',
      title: t('testimonialCert'),
      subtitle: tr(
        'অলংকৃত চারিত্রিক সনদ ও মেধা প্রশংসাপত্র',
        'Ornate Character & Merit Testimonial'
      ),
      icon: FileCheck2,
    },
    {
      type: 'receipt',
      title: t('feeReceipt'),
      subtitle: studentTx
        ? `${formatNumberByLang(studentTx.receiptNo, lang)} · ${formatCurrency(studentTx.paidAmount, lang)}`
        : tr('কোনো ফি রশিদ নেই', 'No fee transaction yet'),
      icon: Receipt,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('documents')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'শ্রেণি ও শিক্ষার্থী নির্বাচন করে ডকুমেন্ট কাস্টমাইজ ও ডাউনলোড করুন',
            'Select a class and student to customize, print, or download documents'
          )}
        </p>
      </div>

      {/* Institutional Promotion / Brochure Section — Always accessible without student */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('institutionalDocuments')}
        </h2>
        <button
          onClick={() => onOpenDocumentPreview('admission_brochure', {})}
          className="w-full erp-hover-card glass-surface border-2 border-teal-600/35 dark:border-teal-500/35 rounded-2xl p-5 text-left hover:border-teal-600 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-teal-50/60 via-white to-amber-50/50 dark:from-teal-950/30 dark:via-slate-900 dark:to-amber-950/20"
        >
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{t('admissionBrochure')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {tr(
                  'প্রিন্ট-রেডি ট্রাই-ফোল্ড ভর্তি ব্রোশিওর — শিক্ষার্থী ছাড়াই সরাসরি কাস্টমাইজ ও ডাউনলোড করুন',
                  'Print-ready tri-fold admission brochure — customize and export directly'
                )}
              </p>
            </div>
          </div>
          <span className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold shrink-0 text-center">
            {tr('ডিজাইন ও ডাউনলোড →', 'Open Studio →')}
          </span>
        </button>
      </div>

      {/* Class & Student Filter */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1.5">{t('className')}</label>
          <select
            value={classFilter}
            onChange={(e) => handleClassChange(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="all">{t('allClasses')}</option>
            {settings.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {tr(c.nameBn, c.nameEn)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">{t('studentName')}</label>
          <select
            value={selectedStudent?.id || ''}
            onChange={(e) => setSelectedStudentDocId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {filteredStudents.length === 0 && (
              <option value="">{t('noStudentsInClass')}</option>
            )}
            {filteredStudents.map((st) => (
              <option key={st.id} value={st.id}>
                {lang === 'bn' ? st.nameBn : transliterateBnToEn(st.nameEn || st.nameBn)} ({formatNumberByLang(st.studentId, lang)}) -{' '}
                {tr(st.classNameBn, st.classNameEn || transliterateBnToEn(st.classNameBn))}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Student Documents Grid (Cards remain clickable to trigger empty-class modal alert!) */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('studentDocuments')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {studentCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.type}
                type="button"
                onClick={() => handleStudentCardClick(card.type)}
                className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 text-left hover:border-teal-600 transition-colors space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <h3 className="font-bold text-sm">{card.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{card.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Class / Missing Record Alert Modal */}
      {alertModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{alertModal.title}</h3>
              </div>
              <button
                onClick={() => setAlertModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{alertModal.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              {alertModal.showAdmissionCta && onNavigate && (
                <button
                  onClick={() => {
                    setAlertModal(null);
                    onNavigate('admission');
                  }}
                  className="px-4 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {t('goToAdmission')}
                </button>
              )}
              <button
                onClick={() => setAlertModal(null)}
                className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
              >
                {t('understood')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
