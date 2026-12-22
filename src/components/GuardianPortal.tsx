import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarCheck,
  CreditCard,
  FileText,
  GraduationCap,
  LogOut,
  MonitorPlay,
  PhoneCall,
  Play,
  Shield,
  UserCheck,
  Video,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { SavedQuestionPaper } from '../types/erp';
import { DEFAULT_FEE_TYPES, getFeeAmountForType, MONTHS_LIST } from '../data/curriculumDefaults';
import {
  formatCurrency,
  formatNumberByLang,
  formatPaymentMethodLabel,
  localizeDateStr,
  localizeMonthLabel,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { MadrasaLogoMark } from './SplashScreen';
import { PWAInstallButton } from './PWAInstallUI';
import { LanguageSelector } from './LanguageSelector';
import { OnlineExamView } from './OnlineExamView';

interface GuardianPortalProps {
  onOpenDocumentPreview: (docType: 'id_card' | 'admit_card' | 'marksheet' | 'certificate' | 'receipt', payload: Record<string, unknown>) => void;
}

export const GuardianPortal: React.FC<GuardianPortalProps> = ({ onOpenDocumentPreview }) => {
  const {
    institution,
    settings,
    students,
    feeTransactions,
    attendance,
    examResults,
    notices,
    questionPapers,
    onlineExamAttempts,
    logoutUser,
    submitGuardianOnlinePayment,
    initiateCallWithStudent,
    notifPermission,
    enableNotifications,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [activeTab, setActiveTab] = useState<'overview' | 'fees' | 'attendance' | 'results' | 'online_exams' | 'documents' | 'notices'>('overview');
  const [activeOnlinePaper, setActiveOnlinePaper] = useState<SavedQuestionPaper | null>(null);

  // Online Payment Submission State
  const [feeTypeId, setFeeTypeId] = useState('monthly_fee');
  const [customFeeTitle, setCustomFeeTitle] = useState('');
  const [payMonth, setPayMonth] = useState(MONTHS_LIST[new Date().getMonth()]?.value || 'January');
  const [payAmount, setPayAmount] = useState<number>(settings.feeConfig.monthlyFee);
  const [payMethod, setPayMethod] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Bank Transfer' | 'Other'>('bKash');
  const [customPayMethod, setCustomPayMethod] = useState('');
  const [txRef, setTxRef] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  const student = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0],
    [students, selectedStudentId]
  );

  useEffect(() => {
    if (!student) return;
    const suggested = getFeeAmountForType(
      settings.feeConfig,
      feeTypeId,
      student.classId,
      student.residenceType
    );
    setPayAmount(suggested);
  }, [feeTypeId, student?.id, student?.classId, student?.residenceType, settings.feeConfig]);

  const studentFees = useMemo(
    () => feeTransactions.filter((f) => !f.isDeleted && f.studentDocId === student?.id),
    [feeTransactions, student]
  );

  const studentAttendance = useMemo(
    () => attendance.filter((a) => !a.isDeleted && a.studentDocId === student?.id),
    [attendance, student]
  );

  const studentResults = useMemo(
    () => examResults.filter((r) => !r.isDeleted && r.studentDocId === student?.id),
    [examResults, student]
  );

  const totalPresent = studentAttendance.filter((a) => a.status === 'present').length;
  const attPct = studentAttendance.length > 0 ? Math.round((totalPresent / studentAttendance.length) * 100) : 0;
  const totalDue = studentFees.reduce((sum, f) => (f.status === 'completed' ? sum + (f.remainingDue || 0) : sum), 0);

  const handleOnlinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || payAmount <= 0 || !txRef.trim()) {
      notify('error', tr('সঠিক পরিমাণ ও লেনদেন নম্বর লিখুন।', 'Enter valid amount and Transaction ID.'));
      return;
    }
    if (feeTypeId === 'other_fee' && !customFeeTitle.trim()) {
      notify('error', tr('অন্যান্য ফি-এর বিবরণ লিখুন।', 'Please enter the custom fee title.'));
      return;
    }
    if (payMethod === 'Other' && !customPayMethod.trim()) {
      notify('error', tr('পেমেন্ট মাধ্যমের নাম লিখুন।', 'Please specify the payment method name.'));
      return;
    }
    const feeObj = DEFAULT_FEE_TYPES.find((f) => f.id === feeTypeId) || DEFAULT_FEE_TYPES[0];
    const resolvedFeeBn = feeTypeId === 'other_fee' && customFeeTitle.trim() ? customFeeTitle.trim() : feeObj.nameBn;
    const resolvedFeeEn =
      feeTypeId === 'other_fee' && customFeeTitle.trim()
        ? transliterateBnToEn(customFeeTitle.trim())
        : feeObj.nameEn;
    const resolvedMethod = payMethod === 'Other' && customPayMethod.trim() ? customPayMethod.trim() : payMethod;

    setSubmittingPay(true);
    try {
      await submitGuardianOnlinePayment({
        studentDocId: student.id,
        studentId: student.studentId,
        studentNameBn: student.nameBn,
        studentNameEn: student.nameEn,
        fatherNameBn: student.fatherNameBn,
        classId: student.classId,
        classNameBn: student.classNameBn,
        classNameEn: student.classNameEn,
        photoDataUrl: student.photoDataUrl,
        feeType: feeObj.id,
        feeTypeLabelBn: resolvedFeeBn,
        feeTypeLabelEn: resolvedFeeEn,
        paymentMonth: payMonth,
        paymentYear: String(new Date().getFullYear()),
        amount: payAmount,
        discount: 0,
        previousDue: 0,
        totalPayable: payAmount,
        paidAmount: payAmount,
        remainingDue: 0,
        paymentDate: new Date().toISOString().slice(0, 10),
        paymentMethod: resolvedMethod,
        ...(payMethod === 'Other' && customPayMethod.trim() ? { customPaymentMethod: customPayMethod.trim() } : {}),
        transactionRef: txRef.trim(),
        authorizedGuardianUids: student.authorizedGuardianUids || [],
      });
      setTxRef('');
      setCustomFeeTitle('');
      setCustomPayMethod('');
      notify(
        'success',
        tr(
          'পেমেন্ট আবেদন জমা হয়েছে। অ্যাডমিন যাচাইয়ের পর রশিদ অনুমোদিত হবে।',
          'Payment submitted for Admin verification.'
        )
      );
    } finally {
      setSubmittingPay(false);
    }
  };

  if (!student) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('loading')}</p>
          <button
            onClick={logoutUser}
            className="px-4 py-2 rounded-lg bg-slate-800 text-white text-xs font-medium"
          >
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={36} />
            <span className="font-bold text-sm sm:text-base truncate">
              {tr(institution.nameBn, transliterateBnToEn(institution.nameEn || institution.nameBn))}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {students.length > 1 && (
              <select
                value={student.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {tr(s.nameBn, transliterateBnToEn(s.nameEn || s.nameBn))} ({formatNumberByLang(s.studentId, lang)})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={enableNotifications}
              className={`erp-hover-btn px-2.5 py-1.5 text-xs rounded-lg border flex items-center gap-1.5 ${
                notifPermission === 'granted'
                  ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                  : 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
              }`}
              title={tr('রিংটোন ও ব্যাকগ্রাউন্ড নোটিফিকেশন চালু করুন', 'Enable ringtones & alerts')}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {notifPermission === 'granted'
                  ? tr('রিংটোন চালু', 'Alerts On')
                  : tr('রিংটোন ও অ্যালার্ট চালু করুন', 'Enable Alerts')}
              </span>
            </button>
            <PWAInstallButton lang={lang} />
            <LanguageSelector />
            <button
              onClick={logoutUser}
              className="erp-hover-btn px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Read-only notice banner + Call Admin actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-4">
            {student.photoDataUrl ? (
              <img
                src={student.photoDataUrl}
                alt={student.nameEn}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border-2 border-teal-600/30"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center font-bold text-xl text-teal-700 dark:text-teal-300">
                {tr(student.nameBn, transliterateBnToEn(student.nameEn || student.nameBn)).slice(0, 1)}
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold">
                {tr(student.nameBn, transliterateBnToEn(student.nameEn || student.nameBn))}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('studentIdLabel')}: {formatNumberByLang(student.studentId, lang)} · {tr(student.classNameBn, transliterateBnToEn(student.classNameEn || student.classNameBn))} · {t('rollNo')}: {formatNumberByLang(student.rollNumber, lang)}
              </p>
              <p className="text-xs text-teal-700 dark:text-teal-400 mt-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5" />
                {t('readOnlyMode')}
              </p>
              <div className="flex flex-wrap gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => initiateCallWithStudent('webrtc_audio', student)}
                  className="erp-hover-btn px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {tr('মাদরাসায় অডিও কল', 'Audio Call Admin')}
                </button>
                <button
                  type="button"
                  onClick={() => initiateCallWithStudent('webrtc_video', student)}
                  className="erp-hover-btn px-3 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" />
                  {tr('মাদরাসায় ভিডিও কল', 'Video Call Admin')}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="erp-hover-card px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{tr('উপস্থিতি হার', 'Attendance')}</p>
              <p className="text-lg font-bold tabular-nums text-teal-700 dark:text-teal-400">{formatNumberByLang(attPct, lang)}%</p>
            </div>
            <div className="erp-hover-card px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dueLabel')}</p>
              <p className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">{formatCurrency(totalDue, lang)}</p>
            </div>
            <div className="erp-hover-card px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('statusLabel')}</p>
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-1">{t(student.status)}</p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          {[
            { id: 'overview', label: tr('প্রোফাইল সারসংক্ষেপ', 'Overview'), icon: UserCheck },
            { id: 'fees', label: tr('ফি ও অনলাইন পেমেন্ট', 'Fees & Pay Online'), icon: CreditCard },
            { id: 'attendance', label: tr('হাজিরা রিপোর্ট', 'Attendance'), icon: CalendarCheck },
            { id: 'results', label: tr('পরীক্ষার ফলাফল', 'Results'), icon: GraduationCap },
            { id: 'online_exams', label: tr('অনলাইন পরীক্ষা', 'Online Exams'), icon: MonitorPlay },
            { id: 'documents', label: tr('ডাউনলোড সেন্টার', 'Documents'), icon: FileText },
            { id: 'notices', label: tr('নোটিশ বোর্ড', 'Notices'), icon: Bell },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div className="space-y-3 text-sm">
              <h3 className="font-bold text-base border-b border-slate-100 dark:border-slate-800 pb-2">{t('personalInfo')}</h3>
              <p>
                <span className="text-slate-500">{t('studentName')}:</span>{' '}
                {tr(student.nameBn, transliterateBnToEn(student.nameEn || student.nameBn))}
              </p>
              <p>
                <span className="text-slate-500">{t('fatherName')}:</span>{' '}
                {tr(student.fatherNameBn, transliterateBnToEn(student.fatherNameBn))}
              </p>
              <p>
                <span className="text-slate-500">{t('motherName')}:</span>{' '}
                {tr(student.motherNameBn, transliterateBnToEn(student.motherNameBn))}
              </p>
              <p>
                <span className="text-slate-500">{tr('জন্মতারিখ', 'DOB')}:</span>{' '}
                {localizeDateStr(student.dob, lang)}
              </p>
              <p>
                <span className="text-slate-500">{tr('রক্তের গ্রুপ', 'Blood Group')}:</span>{' '}
                {student.bloodGroup || '-'}
              </p>
            </div>
            <div className="space-y-3 text-sm">
              <h3 className="font-bold text-base border-b border-slate-100 dark:border-slate-800 pb-2">{t('academicInfo')}</h3>
              <p>
                <span className="text-slate-500">{t('className')}:</span>{' '}
                {tr(student.classNameBn, transliterateBnToEn(student.classNameEn || student.classNameBn))}
              </p>
              <p>
                <span className="text-slate-500">{tr('শিক্ষাবর্ষ', 'Session')}:</span>{' '}
                {formatNumberByLang(student.session, lang)}
              </p>
              <p>
                <span className="text-slate-500">{tr('আবাসিক অবস্থা', 'Residence')}:</span>{' '}
                {student.residenceType === 'residential' ? t('residential') : t('nonResidential')}
              </p>
              <p>
                <span className="text-slate-500">{tr('ভর্তির তারিখ', 'Admission Date')}:</span>{' '}
                {localizeDateStr(student.admissionDate, lang)}
              </p>
              <p>
                <span className="text-slate-500">{tr('ঠিকানা', 'Address')}:</span>{' '}
                {tr(
                  `${student.presentAddress?.village || ''}, ${student.presentAddress?.upazila || ''}, ${student.presentAddress?.district || ''}`,
                  `${transliterateBnToEn(student.presentAddress?.village || '')}, ${transliterateBnToEn(student.presentAddress?.upazila || '')}, ${transliterateBnToEn(student.presentAddress?.district || '')}`
                )}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'fees' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleOnlinePayment}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-bold text-base">{t('onlineFeePayment')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr(
                  'পেমেন্ট পাঠিয়ে লেনদেন নম্বর দিন। অ্যাডমিন যাচাই করার পর রশিদ কার্যকর হবে।',
                  'Submit your transfer details. Payment becomes verified after Administrator confirmation.'
                )}
              </p>
              <div>
                <label className="block text-xs font-medium mb-1">{tr('ফি-এর ধরন', 'Fee Type')}</label>
                <select
                  value={feeTypeId}
                  onChange={(e) => setFeeTypeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {DEFAULT_FEE_TYPES.map((f) => (
                    <option key={f.id} value={f.id}>{tr(f.nameBn, f.nameEn)}</option>
                  ))}
                </select>
              </div>
              {feeTypeId === 'other_fee' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {tr('অন্যান্য ফি-এর বিবরণ *', 'Specify Fee Title *')}
                  </label>
                  <input
                    required
                    value={customFeeTitle}
                    onChange={(e) => setCustomFeeTitle(e.target.value)}
                    placeholder={tr('যেমন: শিক্ষা সফর ফি', 'e.g. Library / Tour Fee')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{tr('মাস', 'Month')}</label>
                  <select
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {MONTHS_LIST.map((m) => (
                      <option key={m.value} value={m.value}>{localizeMonthLabel(m.value, lang)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{t('amountLabel')}</label>
                  <input
                    type="number"
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">{t('methodLabel')}</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {(['bKash', 'Nagad', 'Rocket', 'Bank Transfer', 'Other'] as const).map((m) => (
                      <option key={m} value={m}>{tr(formatPaymentMethodLabel(m, 'bn'), m)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {tr('লেনদেন নম্বর *', 'Transaction ID *')}
                  </label>
                  <input
                    required
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder={tr('যেমন: ৯৮২৩৪৫...', 'TXN98234...')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              {payMethod === 'Other' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {tr('অন্যান্য মাধ্যমের নাম *', 'Custom Payment Method *')}
                  </label>
                  <input
                    required
                    value={customPayMethod}
                    onChange={(e) => setCustomPayMethod(e.target.value)}
                    placeholder={tr('যেমন: উপায় / কার্ড', 'e.g. Upay / Debit Card')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submittingPay}
                className="erp-hover-btn w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
              >
                {submittingPay ? t('loading') : t('submitRequest')}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 overflow-x-auto">
              <h3 className="font-bold text-base mb-4">{tr('পেমেন্টের ইতিহাস', 'Payment History')}</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                    <th className="py-2 pr-3">{tr('রশিদ নং', 'Receipt')}</th>
                    <th className="py-2 pr-3">{tr('বিবরণ', 'Fee')}</th>
                    <th className="py-2 pr-3 text-right">{t('paidLabel')}</th>
                    <th className="py-2 pr-3">{t('statusLabel')}</th>
                    <th className="py-2 text-right">{t('actionsLabel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {studentFees.map((f) => (
                    <tr key={f.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2.5 pr-3 font-mono text-xs">{formatNumberByLang(f.receiptNo, lang)}</td>
                      <td className="py-2.5 pr-3">
                        {tr(f.feeTypeLabelBn, transliterateBnToEn(f.feeTypeLabelEn || f.feeTypeLabelBn))} ({localizeMonthLabel(f.paymentMonth, lang)})
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-semibold">{formatCurrency(f.paidAmount, lang)}</td>
                      <td className="py-2.5 pr-3 text-xs">
                        {f.status === 'completed'
                          ? tr('✓ যাচাইকৃত', '✓ Verified')
                          : f.status === 'pending'
                          ? tr('⏳ অপেক্ষমাণ', '⏳ Pending')
                          : tr('✕ প্রত্যাখ্যাত', '✕ Rejected')}
                      </td>
                      <td className="py-2.5 text-right">
                        {f.status === 'completed' && (
                          <button
                            onClick={() => onOpenDocumentPreview('receipt', { student, tx: f })}
                            className="text-xs text-teal-700 dark:text-teal-400 font-medium hover:underline"
                          >
                            {t('feeReceipt')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {studentFees.length === 0 && (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-400">{t('noData')}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 overflow-x-auto">
            <h3 className="font-bold text-base mb-4">{tr('দৈনিক হাজিরা তালিকা', 'Attendance Records')}</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2">{t('dateLabel')}</th>
                  <th className="py-2">{t('statusLabel')}</th>
                  <th className="py-2">{t('methodLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {studentAttendance.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 tabular-nums">{localizeDateStr(a.date, lang)}</td>
                    <td className="py-2.5 font-medium">{t(a.status)}</td>
                    <td className="py-2.5 text-xs text-slate-500">
                      {a.method === 'qr'
                        ? tr('কিউআর কোড', 'QR Code')
                        : a.method === 'face'
                        ? tr('মুখমণ্ডল যাচাই', 'Face Biometric')
                        : tr('ম্যানুয়াল', 'Manual')}
                    </td>
                  </tr>
                ))}
                {studentAttendance.length === 0 && (
                  <tr><td colSpan={3} className="py-6 text-center text-slate-400">{t('noData')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'results' && (
          <div className="space-y-4">
            {studentResults.map((res) => (
              <div key={res.id} className="erp-hover-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="font-bold">
                    {tr(res.examNameBn, transliterateBnToEn(res.examNameEn || res.examNameBn))} ({formatNumberByLang(res.session, lang)})
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {tr(
                      `নম্বর: ${formatNumberByLang(res.totalObtainedMarks, lang)}/${formatNumberByLang(res.totalFullMarks, lang)} · ${formatNumberByLang(res.percentage, lang)}% · গ্রেড: ${formatNumberByLang(res.grade, lang)} · জিপিএ: ${formatNumberByLang(res.gpa.toFixed(2), lang)}`,
                      `Marks: ${res.totalObtainedMarks}/${res.totalFullMarks} · ${res.percentage}% · Grade: ${res.grade} · GPA: ${res.gpa.toFixed(2)}`
                    )}
                  </p>
                </div>
                <button
                  onClick={() => onOpenDocumentPreview('marksheet', { student, result: res })}
                  className="erp-hover-btn px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                >
                  {t('marksheet')} ({t('downloadPdf')})
                </button>
              </div>
            ))}
            {studentResults.length === 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                {t('noData')}
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              onClick={() => onOpenDocumentPreview('id_card', { student })}
              className="erp-hover-card p-5 text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600 transition-colors"
            >
              <FileText className="w-6 h-6 text-teal-600 mb-3" />
              <h4 className="font-bold text-sm">{t('idCard')}</h4>
              <p className="text-xs text-slate-500 mt-1">{tr('প্রিন্ট ও ডাউনলোড', 'Print & Download')}</p>
            </button>
            <button
              onClick={() => onOpenDocumentPreview('admit_card', { student })}
              className="erp-hover-card p-5 text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600 transition-colors"
            >
              <FileText className="w-6 h-6 text-teal-600 mb-3" />
              <h4 className="font-bold text-sm">{t('admitCard')}</h4>
              <p className="text-xs text-slate-500 mt-1">{tr('প্রিন্ট ও ডাউনলোড', 'Print & Download')}</p>
            </button>
            <button
              onClick={() => onOpenDocumentPreview('certificate', { student, result: studentResults[0] })}
              className="erp-hover-card p-5 text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600 transition-colors"
            >
              <FileText className="w-6 h-6 text-teal-600 mb-3" />
              <h4 className="font-bold text-sm">{t('certificate')}</h4>
              <p className="text-xs text-slate-500 mt-1">{tr('প্রিন্ট ও ডাউনলোড', 'Print & Download')}</p>
            </button>
            {studentResults[0] && (
              <button
                onClick={() => onOpenDocumentPreview('marksheet', { student, result: studentResults[0] })}
                className="erp-hover-card p-5 text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600 transition-colors"
              >
                <FileText className="w-6 h-6 text-teal-600 mb-3" />
                <h4 className="font-bold text-sm">{t('marksheet')}</h4>
                <p className="text-xs text-slate-500 mt-1">{tr('প্রিন্ট ও ডাউনলোড', 'Print & Download')}</p>
              </button>
            )}
          </div>
        )}

        {activeTab === 'notices' && (
          <div className="space-y-3">
            {notices.filter((n) => !n.isDeleted).map((n) => (
              <div key={n.id} className="erp-hover-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm">{tr(n.title, transliterateBnToEn(n.title))}</h4>
                  <span className="text-xs text-slate-400">{localizeDateStr(n.createdAt.slice(0, 10), lang)}</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 whitespace-pre-wrap">
                  {tr(n.body, transliterateBnToEn(n.body))}
                </p>
              </div>
            ))}
            {notices.filter((n) => !n.isDeleted).length === 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400">
                {t('noData')}
              </div>
            )}
          </div>
        )}

        {activeTab === 'online_exams' && (
          <div className="space-y-4">
            {(() => {
              const published = questionPapers.filter(
                (p) => p.publishedOnline && (!p.classId || p.classId === student.classId)
              );
              if (published.length === 0) {
                return (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
                    {tr('বর্তমানে কোনো অনলাইন পরীক্ষা চালু নেই।', 'No active online exams right now.')}
                  </div>
                );
              }
              return published.map((paper) => {
                const attempt = onlineExamAttempts.find(
                  (a) => a.paperId === paper.id && a.studentDocId === student.id
                );
                return (
                  <div
                    key={paper.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <h4 className="font-bold text-base">
                        {paper.examNameBn} — {paper.subjectNameBn}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">
                        {paper.classNameBn} · {tr('মোট প্রশ্ন:', 'Questions:')} {formatNumberByLang(paper.items.length, lang)} ·{' '}
                        {tr('পূর্ণমান:', 'Full Marks:')} {formatNumberByLang(paper.totalMarks, lang)} ·{' '}
                        {tr('সময়:', 'Time:')} {formatNumberByLang(paper.onlineTimeMinutes || 30, lang)} {tr('মিনিট', 'mins')}
                      </p>
                      {attempt && (
                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                          {tr('জমা দেওয়া হয়েছে · প্রাপ্ত স্কোর:', 'Submitted · Score:')}{' '}
                          {formatNumberByLang(attempt.totalScore, lang)} / {formatNumberByLang(attempt.mcqTotal || attempt.totalFullMarks, lang)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveOnlinePaper(paper)}
                      className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {attempt ? tr('পুনরায় পরীক্ষা দিন', 'Retake Exam') : tr('পরীক্ষা শুরু করুন', 'Start Online Exam')}
                    </button>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </main>

      {activeOnlinePaper && (
        <OnlineExamView
          paper={activeOnlinePaper}
          studentsList={[student]}
          defaultStudentDocId={student.id}
          isModal={true}
          onClose={() => setActiveOnlinePaper(null)}
        />
      )}
    </div>
  );
};
