import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  calculateSuggestedLateFine,
  DEFAULT_FEE_TYPES,
  getFeeAmountForType,
  MONTHS_LIST,
  resolveClassFeeConfig,
} from '../data/curriculumDefaults';
import { FeeTransaction, StudentRecord } from '../types/erp';
import { formatCurrency, formatNumberByLang, formatPaymentMethodLabel } from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { buildFeeVoiceScript } from '../utils/soundAndNotify';
import { FeeCollectionPrefill } from './FeeDeadlineReminderModal';

interface FeeCollectionViewProps {
  preselectedStudentDocId?: string;
  prefill?: FeeCollectionPrefill | null;
  onReceiptGenerated: (student: StudentRecord, tx: FeeTransaction) => void;
}

const STANDARD_PAYMENT_METHODS = ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank Transfer', 'Other'] as const;

export const FeeCollectionView: React.FC<FeeCollectionViewProps> = ({
  preselectedStudentDocId,
  prefill,
  onReceiptGenerated,
}) => {
  const {
    institution,
    settings,
    students,
    feeTransactions,
    collectFee,
    triggerAutoVoiceCall,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);
  const targetPreId = prefill?.studentDocId || preselectedStudentDocId;
  const preStudent = activeStudents.find((s) => s.id === targetPreId);

  const [selectedClassId, setSelectedClassId] = useState(
    preStudent?.classId || settings.classes[0]?.id || 'play'
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentDocId, setSelectedStudentDocId] = useState(preStudent?.id || '');
  const [feeTypeId, setFeeTypeId] = useState(prefill?.feeTypeId || 'monthly_fee');
  const [customFeeTitle, setCustomFeeTitle] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [paymentMonth, setPaymentMonth] = useState(
    prefill?.paymentMonth || MONTHS_LIST[new Date().getMonth()]?.value || 'January'
  );
  const [paymentYear, setPaymentYear] = useState(
    prefill?.paymentYear || String(new Date().getFullYear())
  );
  const [amount, setAmount] = useState(() =>
    getFeeAmountForType(
      settings.feeConfig,
      prefill?.feeTypeId || 'monthly_fee',
      preStudent?.classId || settings.classes[0]?.id,
      preStudent?.residenceType
    )
  );
  const [lateFine, setLateFine] = useState(0);
  const [autoApplyLateFine, setAutoApplyLateFine] = useState(true);
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(() =>
    getFeeAmountForType(
      settings.feeConfig,
      prefill?.feeTypeId || 'monthly_fee',
      preStudent?.classId || settings.classes[0]?.id,
      preStudent?.residenceType
    )
  );
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [customPaymentMethod, setCustomPaymentMethod] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    const st = activeStudents.find((s) => s.id === prefill.studentDocId);
    if (st) {
      setSelectedClassId(st.classId);
      setSelectedStudentDocId(st.id);
    }
    if (prefill.feeTypeId) setFeeTypeId(prefill.feeTypeId);
    if (prefill.paymentMonth) setPaymentMonth(prefill.paymentMonth);
    if (prefill.paymentYear) setPaymentYear(prefill.paymentYear);
  }, [prefill, activeStudents]);

  const lifetimeYears = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);

  const classStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return activeStudents
      .filter((s) => s.classId === selectedClassId)
      .filter(
        (s) =>
          !q ||
          s.nameBn.toLowerCase().includes(q) ||
          s.nameEn.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          s.rollNumber.includes(q)
      );
  }, [activeStudents, selectedClassId, studentSearch]);

  const selectedStudent = useMemo(
    () => activeStudents.find((s) => s.id === selectedStudentDocId) || classStudents[0],
    [activeStudents, selectedStudentDocId, classStudents]
  );

  const activeClassId = selectedStudent?.classId || selectedClassId;
  const activeClassObj = useMemo(
    () => settings.classes.find((c) => c.id === activeClassId),
    [settings.classes, activeClassId]
  );
  const resolvedClassFee = useMemo(
    () => resolveClassFeeConfig(settings.feeConfig, activeClassId),
    [settings.feeConfig, activeClassId]
  );

  // Compute previous due for selected student
  const previousDue = useMemo(() => {
    if (!selectedStudent) return 0;
    return feeTransactions
      .filter((f) => !f.isDeleted && f.status === 'completed' && f.studentDocId === selectedStudent.id)
      .reduce((sum, f) => sum + (f.remainingDue || 0), 0);
  }, [feeTransactions, selectedStudent]);

  const suggestedFineInfo = useMemo(
    () =>
      calculateSuggestedLateFine({
        feeConfig: settings.feeConfig,
        classId: activeClassId,
        feeTypeId,
        paymentMonth,
        paymentYear,
        paymentDate,
      }),
    [settings.feeConfig, activeClassId, feeTypeId, paymentMonth, paymentYear, paymentDate]
  );

  // Auto-suggest class-wise fee amount and late fine based on class, feeType, residence type, and date
  useEffect(() => {
    const base = getFeeAmountForType(
      settings.feeConfig,
      feeTypeId,
      activeClassId,
      selectedStudent?.residenceType
    );
    const nextFine = autoApplyLateFine ? suggestedFineInfo.lateFineAmount : 0;
    setAmount(base);
    setLateFine(nextFine);
    setPaidAmount(Math.max(0, base + nextFine - discount));
  }, [
    feeTypeId,
    activeClassId,
    selectedStudent?.residenceType,
    settings.feeConfig,
    suggestedFineInfo.lateFineAmount,
    autoApplyLateFine,
  ]);

  const totalPayable = Math.max(0, amount + lateFine + previousDue - discount);
  const remainingDue = Math.max(0, totalPayable - paidAmount);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      notify('error', tr('শিক্ষার্থী নির্বাচন করুন।', 'Please select a student.'));
      return;
    }
    if (feeTypeId === 'other_fee' && !customFeeTitle.trim()) {
      notify(
        'error',
        tr('অন্যান্য ফি-এর শিরোনাম লিখুন।', 'Please enter the custom fee title.')
      );
      return;
    }
    if (paymentMethod === 'Other' && !customPaymentMethod.trim()) {
      notify(
        'error',
        tr('অন্যান্য পেমেন্ট মাধ্যমের নাম লিখুন।', 'Please enter the custom payment method name.')
      );
      return;
    }
    if (paidAmount < 0) return;

    const feeTypeObj = DEFAULT_FEE_TYPES.find((f) => f.id === feeTypeId) || DEFAULT_FEE_TYPES[0];
    const resolvedFeeLabelBn =
      feeTypeId === 'other_fee' ? customFeeTitle.trim() : feeTypeObj.nameBn;
    const resolvedFeeLabelEn =
      feeTypeId === 'other_fee' ? customFeeTitle.trim() : feeTypeObj.nameEn;
    const resolvedPaymentMethod =
      paymentMethod === 'Other' ? customPaymentMethod.trim() : paymentMethod;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const receiptNo = `RCP-${paymentYear}-${String(feeTransactions.length + 1).padStart(4, '0')}`;

      const tx: FeeTransaction = {
        id: txId,
        receiptNo,
        studentDocId: selectedStudent.id,
        studentId: selectedStudent.studentId,
        studentNameBn: selectedStudent.nameBn,
        studentNameEn: selectedStudent.nameEn,
        fatherNameBn: selectedStudent.fatherNameBn,
        classId: selectedStudent.classId,
        classNameBn: selectedStudent.classNameBn,
        classNameEn: selectedStudent.classNameEn,
        photoDataUrl: selectedStudent.photoDataUrl || '',
        feeType: feeTypeObj.id,
        feeTypeLabelBn: resolvedFeeLabelBn,
        feeTypeLabelEn: resolvedFeeLabelEn,
        ...(feeTypeId === 'other_fee' && customDescription.trim()
          ? { customDescription: customDescription.trim() }
          : {}),
        paymentMonth,
        paymentYear,
        amount,
        ...(lateFine > 0 ? { lateFine } : {}),
        discount,
        previousDue,
        totalPayable,
        paidAmount,
        remainingDue,
        paymentDate,
        paymentMethod: resolvedPaymentMethod,
        ...(paymentMethod === 'Other' ? { customPaymentMethod: customPaymentMethod.trim() } : {}),
        ...(transactionRef.trim() ? { transactionRef: transactionRef.trim() } : {}),
        status: 'completed',
        authorizedGuardianUids: selectedStudent.authorizedGuardianUids || [],
        isDeleted: false,
        createdAt: now,
        updatedAt: now,
      };

      await collectFee(tx);
      const voiceScripts = buildFeeVoiceScript({
        institutionNameBn: institution.nameBn,
        institutionNameEn: institution.nameEn || institution.nameBn,
        studentNameBn: selectedStudent.nameBn,
        studentNameEn: selectedStudent.nameEn || selectedStudent.nameBn,
        studentId: selectedStudent.studentId,
        classNameBn: selectedStudent.classNameBn,
        classNameEn: selectedStudent.classNameEn || selectedStudent.classNameBn,
        feeTypeLabelBn: resolvedFeeLabelBn,
        feeTypeLabelEn: resolvedFeeLabelEn,
        paymentMonth,
        paidAmount,
        remainingDue,
        receiptNo,
      });
      triggerAutoVoiceCall({
        student: selectedStudent,
        eventType: 'fee',
        voiceScriptBn: voiceScripts.bn,
        voiceScriptEn: voiceScripts.en,
      }).catch(() => {});
      notify(
        'success',
        `${tr('ফি সংগ্রহ সম্পন্ন! রশিদ:', 'Fee collected! Receipt:')} ${formatNumberByLang(receiptNo, lang)}`
      );
      onReceiptGenerated(selectedStudent, tx);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('feeCollection')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'শ্রেণি ও শিক্ষার্থী নির্বাচন করে ফি সংগ্রহ এবং তাৎক্ষণিক ডিজিটাল রশিদ তৈরি করুন',
            'Select class and student to collect fees and generate a printable receipt'
          )}
        </p>
      </div>

      {/* Step 1 & Step 2 */}
      <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {formatNumberByLang(1, lang)}. {t('className')}
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedStudentDocId('');
              }}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {settings.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {tr(c.nameBn, c.nameEn)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {formatNumberByLang(2, lang)}. {tr('শিক্ষার্থী খুঁজুন', 'Search Student')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder={tr('নাম বা আইডি লিখুন', 'Name or ID')}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {tr('নির্বাচিত শিক্ষার্থী *', 'Select Student *')}
            </label>
            <select
              value={selectedStudent?.id || ''}
              onChange={(e) => setSelectedStudentDocId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {classStudents.length === 0 && <option value="">{t('noData')}</option>}
              {classStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {tr(st.nameBn, st.nameEn || st.nameBn)} (
                  {formatNumberByLang(st.studentId, lang)}) - {t('rollNo')}{' '}
                  {formatNumberByLang(st.rollNumber, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedStudent && (
          <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              {selectedStudent.photoDataUrl ? (
                <img
                  src={selectedStudent.photoDataUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold">
                  {tr(selectedStudent.nameBn, selectedStudent.nameEn || selectedStudent.nameBn).slice(0, 1)}
                </div>
              )}
              <div>
                <p className="font-bold text-sm">
                  {tr(selectedStudent.nameBn, selectedStudent.nameEn || selectedStudent.nameBn)}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {t('fatherName')}:{' '}
                  {tr(
                    selectedStudent.fatherNameBn,
                    selectedStudent.fatherNameEn || selectedStudent.fatherNameBn
                  )}{' '}
                  · {formatNumberByLang(selectedStudent.studentId, lang)} ·{' '}
                  {selectedStudent.residenceType === 'residential' ? t('residential') : t('nonResidential')}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-slate-500">{tr('পূর্বের বকেয়া:', 'Previous Due:')} </span>
              <span className="font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {formatCurrency(previousDue, lang)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Step 3 & Step 4 */}
      <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">
              {formatNumberByLang(3, lang)}. {tr('ফি-এর ধরন', 'Fee Type')}
            </label>
            <select
              value={feeTypeId}
              onChange={(e) => setFeeTypeId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {DEFAULT_FEE_TYPES.map((f) => (
                <option key={f.id} value={f.id}>
                  {tr(f.nameBn, f.nameEn)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{tr('মাস', 'Month')}</label>
            <select
              value={paymentMonth}
              onChange={(e) => setPaymentMonth(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {MONTHS_LIST.map((m) => (
                <option key={m.value} value={m.value}>
                  {tr(m.bn, m.en)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{tr('বছর', 'Year')}</label>
            <select
              value={paymentYear}
              onChange={(e) => setPaymentYear(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            >
              {lifetimeYears.map((yr) => (
                <option key={yr} value={yr}>
                  {formatNumberByLang(yr, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Fee Title when 'other_fee' is chosen — replaces "অন্যান্য ফি" on Receipt & Ledger */}
        {feeTypeId === 'other_fee' && (
          <div className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr('অন্যান্য ফি-এর নাম লিখুন *', 'Custom Fee Title *')}
              </label>
              <input
                required
                value={customFeeTitle}
                onChange={(e) => setCustomFeeTitle(e.target.value)}
                placeholder={tr('যেমন: বোর্ড রেজিস্ট্রেশন ফি / বই ফি', 'e.g. Board Registration Fee / Books')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr('অতিরিক্ত বিবরণ (ঐচ্ছিক)', 'Additional Note (Optional)')}
              </label>
              <input
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                placeholder={tr('ফি সংক্রান্ত বাড়তি নোট', 'Optional fee note')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        )}

        {/* Active Class Fee & Fine Rate Summary */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              {activeClassObj ? tr(activeClassObj.nameBn, activeClassObj.nameEn) : ''} —{' '}
              {tr('নির্ধারিত শ্রেণিভিত্তিক ফি তালিকা', 'Active Class Fee & Fine Schedule')}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                resolvedClassFee.hasClassOverride
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {resolvedClassFee.hasClassOverride
                ? tr('শ্রেণিভিত্তিক কাস্টম রেট', 'Custom Class Rate')
                : tr('সাধারণ ডিফল্ট রেট', 'Standard Default Rate')}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
            <span>
              {tr('মাসিক (আবাসিক/অনাবাসিক):', 'Monthly (Res/Non-Res):')}{' '}
              <strong>
                {formatCurrency(resolvedClassFee.residentialMonthlyFee, lang)} /{' '}
                {formatCurrency(resolvedClassFee.nonResidentialMonthlyFee, lang)}
              </strong>
            </span>
            <span>
              {tr('১ম সাময়িক:', '1st Term:')}{' '}
              <strong>{formatCurrency(resolvedClassFee.firstTermExamFee, lang)}</strong>
            </span>
            <span>
              {tr('২য় সাময়িক:', '2nd Term:')}{' '}
              <strong>{formatCurrency(resolvedClassFee.secondTermExamFee, lang)}</strong>
            </span>
            <span>
              {tr('বার্ষিক পরীক্ষা:', 'Annual:')}{' '}
              <strong>{formatCurrency(resolvedClassFee.annualExamFee, lang)}</strong>
            </span>
            <span>
              {tr('ভর্তি:', 'Admission:')}{' '}
              <strong>{formatCurrency(resolvedClassFee.admissionFee, lang)}</strong>
            </span>
            <span>
              {tr('দৈনিক জরিমানা:', 'Late Fine:')}{' '}
              <strong>
                {formatCurrency(resolvedClassFee.lateFinePerDay, lang)}/{tr('দিন', 'day')}
              </strong>{' '}
              ({formatNumberByLang(resolvedClassFee.lateFineGraceDay, lang)} {tr('তারিখের পর', 'th+')})
            </span>
          </div>
        </div>

        {suggestedFineInfo.daysLate > 0 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-semibold">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {tr(
                  `${formatNumberByLang(suggestedFineInfo.graceDay, lang)} তারিখের পর ${formatNumberByLang(suggestedFineInfo.daysLate, lang)} দিন বিলম্ব হয়েছে — নির্ধারিত জরিমানা: ${formatCurrency(suggestedFineInfo.lateFineAmount, lang)}`,
                  `${suggestedFineInfo.daysLate} days past due day ${suggestedFineInfo.graceDay} — Suggested fine: ${formatCurrency(suggestedFineInfo.lateFineAmount, lang)}`
                )}
              </span>
            </div>
            <label className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApplyLateFine}
                onChange={(e) => setAutoApplyLateFine(e.target.checked)}
                className="rounded text-teal-600"
              />
              <span>{tr('স্বয়ংক্রিয় জরিমানা যোগ করুন', 'Auto-apply late fine')}</span>
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('ফি পরিমাণ (৳)', 'Fee Amount (BDT)')}
            </label>
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => {
                const nextAmt = Number(e.target.value);
                setAmount(nextAmt);
                setPaidAmount(Math.max(0, nextAmt + lateFine - discount));
              }}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('বিলম্ব জরিমানা (৳)', 'Late Fine (BDT)')}
            </label>
            <input
              type="number"
              min={0}
              value={lateFine}
              onChange={(e) => {
                const nextF = Math.max(0, Number(e.target.value));
                setLateFine(nextF);
                setPaidAmount(Math.max(0, amount + nextF - discount));
              }}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {t('discount')} ({tr('৳', 'BDT')})
            </label>
            <input
              type="number"
              min={0}
              value={discount}
              onChange={(e) => {
                const nextDisc = Math.max(0, Number(e.target.value));
                setDiscount(nextDisc);
                setPaidAmount(Math.max(0, amount + lateFine - nextDisc));
              }}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('সর্বমোট প্রদেয়', 'Total Payable')}
            </label>
            <div className="px-3 py-2 text-sm rounded-xl bg-slate-100 dark:bg-slate-800 font-bold tabular-nums">
              {formatCurrency(totalPayable, lang)}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('জমা টাকা (৳) *', 'Paid Amount (BDT) *')}
            </label>
            <input
              type="number"
              min={0}
              value={paidAmount}
              onChange={(e) => setPaidAmount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm rounded-xl border border-teal-500 bg-white dark:bg-slate-900 font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('অবশিষ্ট বকেয়া', 'Remaining Due')}
            </label>
            <div className="px-3 py-2 text-sm rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 font-bold tabular-nums">
              {formatCurrency(remainingDue, lang)}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{t('dateLabel')}</label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">{t('methodLabel')}</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {STANDARD_PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {formatPaymentMethodLabel(pm, lang)}
                </option>
              ))}
            </select>
          </div>

          {paymentMethod === 'Other' && (
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr('অন্যান্য পেমেন্ট মাধ্যমের নাম *', 'Specify Payment Method *')}
              </label>
              <input
                required
                value={customPaymentMethod}
                onChange={(e) => setCustomPaymentMethod(e.target.value)}
                placeholder={tr('যেমন: উপায় / হাতে-হাতে চেক', 'e.g. Upay / Cheque')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-teal-500 bg-white dark:bg-slate-900"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('লেনদেন আইডি / রেফারেন্স', 'Transaction ID / Reference')}
            </label>
            <input
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder={tr('ঐচ্ছিক রেফারেন্স নম্বর', 'Optional Reference')}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving || !selectedStudent}
            className="erp-hover-btn px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-5 h-5" />
            {saving ? t('loading') : t('confirmFee')}
          </button>
        </div>
      </div>
    </form>
  );
};
