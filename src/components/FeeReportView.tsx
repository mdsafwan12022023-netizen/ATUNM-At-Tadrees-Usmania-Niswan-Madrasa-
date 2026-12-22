import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  Megaphone,
  Plus,
  Search,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  DEFAULT_FEE_TYPES,
  evaluateFeeDeadlineRule,
  EvaluatedFeeStudentStatus,
  MONTHS_LIST,
} from '../data/curriculumDefaults';
import { FeeDeadlineRule, FeeTransaction, StudentRecord } from '../types/erp';
import {
  exportElementAsPng,
  exportElementsAsPdf,
  formatCurrency,
  formatNumberByLang,
  formatPaymentMethodLabel,
  localizeDateStr,
  localizeMonthLabel,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';
import { MadrasaLogoMark } from './SplashScreen';
import { FeeCollectionPrefill } from './FeeDeadlineReminderModal';

interface FeeReportViewProps {
  onOpenReceipt: (student: StudentRecord | undefined, tx: FeeTransaction) => void;
  onNavigateToCollect?: (prefill: FeeCollectionPrefill) => void;
  onPreviewReminderRules?: (rules: FeeDeadlineRule[]) => void;
  initialTab?: 'ledger' | 'deadline_tracker';
  focusedRuleId?: string;
}

export const FeeReportView: React.FC<FeeReportViewProps> = ({
  onOpenReceipt,
  onNavigateToCollect,
  onPreviewReminderRules,
  initialTab = 'ledger',
  focusedRuleId,
}) => {
  const {
    institution,
    settings,
    saveSettings,
    students,
    feeTransactions,
    reviewPendingPayment,
    updateFeeTransaction,
    softDeleteRecord,
    sendNotice,
    user,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const [activeTab, setActiveTab] = useState<'ledger' | 'deadline_tracker'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- Tab 1: Regular Ledger States ---
  const [monthFilter, setMonthFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()));
  const [classFilter, setClassFilter] = useState('all');
  const [feeTypeFilter, setFeeTypeFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingTx, setEditingTx] = useState<FeeTransaction | null>(null);
  const [editPaidVal, setEditPaidVal] = useState(0);
  const [editNote, setEditNote] = useState('');
  const [exporting, setExporting] = useState(false);

  const reportPagesRef = useRef<HTMLDivElement | null>(null);

  // --- Tab 2: Fee Deadline Notice & Paid/Unpaid Studio States ---
  const currentMonthDefault = MONTHS_LIST[new Date().getMonth()]?.value || 'January';
  const currentYearDefault = String(new Date().getFullYear());

  const [trackerSession, setTrackerSession] = useState(currentYearDefault);
  const [trackerMonth, setTrackerMonth] = useState(currentMonthDefault);
  const [trackerClassId, setTrackerClassId] = useState('all');
  const [trackerFeeType, setTrackerFeeType] = useState('monthly_fee');
  const [trackerStrictMonth, setTrackerStrictMonth] = useState(true);
  const [trackerDueStartDay, setTrackerDueStartDay] = useState(1);
  const [trackerDueEndDay, setTrackerDueEndDay] = useState(10);
  const [trackerSearch, setTrackerSearch] = useState('');
  const [listMode, setListMode] = useState<'unpaid' | 'paid' | 'all'>('unpaid');

  // Rule Editor Form States
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleSession, setRuleSession] = useState(currentYearDefault);
  const [ruleMonth, setRuleMonth] = useState(currentMonthDefault);
  const [ruleClassId, setRuleClassId] = useState('all');
  const [ruleFeeType, setRuleFeeType] = useState('monthly_fee');
  const [ruleDueStartDay, setRuleDueStartDay] = useState(1);
  const [ruleDueEndDay, setRuleDueEndDay] = useState(10);
  const [ruleStrictMonth, setRuleStrictMonth] = useState(true);
  const [ruleNote, setRuleNote] = useState('');
  const [savingRule, setSavingRule] = useState(false);
  const [exportingStatusReport, setExportingStatusReport] = useState(false);

  const statusReportPagesRef = useRef<HTMLDivElement | null>(null);

  const deadlineRules = useMemo(
    () => settings.feeDeadlineRules || [],
    [settings.feeDeadlineRules]
  );

  // Load focused rule if navigated from Reminder Popup
  useEffect(() => {
    if (!focusedRuleId) return;
    const found = deadlineRules.find((r) => r.id === focusedRuleId);
    if (found) {
      setActiveTab('deadline_tracker');
      setTrackerSession(found.session);
      setTrackerMonth(found.month);
      setTrackerClassId(found.classId);
      setTrackerFeeType(found.feeType);
      setTrackerStrictMonth(found.matchMonthStrictly !== false);
      setTrackerDueStartDay(found.dueStartDay || 1);
      setTrackerDueEndDay(found.dueEndDay || 10);
      setListMode('unpaid');
    }
  }, [focusedRuleId, deadlineRules]);

  const lifetimeYears = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);

  const validTxs = useMemo(() => feeTransactions.filter((f) => !f.isDeleted), [feeTransactions]);
  const pendingOnlineTxs = useMemo(() => validTxs.filter((f) => f.status === 'pending'), [validTxs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return validTxs
      .filter((f) => (monthFilter === 'all' ? true : f.paymentMonth === monthFilter))
      .filter((f) => (yearFilter === 'all' ? true : f.paymentYear === yearFilter))
      .filter((f) => (classFilter === 'all' ? true : f.classId === classFilter))
      .filter((f) => (feeTypeFilter === 'all' ? true : f.feeType === feeTypeFilter))
      .filter((f) => (methodFilter === 'all' ? true : f.paymentMethod === methodFilter))
      .filter((f) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'due') return f.remainingDue > 0;
        return f.status === statusFilter;
      })
      .filter(
        (f) =>
          !q ||
          f.studentNameBn.toLowerCase().includes(q) ||
          f.studentId.toLowerCase().includes(q) ||
          f.receiptNo.toLowerCase().includes(q) ||
          f.fatherNameBn.toLowerCase().includes(q)
      );
  }, [validTxs, monthFilter, yearFilter, classFilter, feeTypeFilter, methodFilter, statusFilter, searchQuery]);

  const totalCollected = filtered
    .filter((f) => f.status === 'completed')
    .reduce((s, f) => s + f.paidAmount, 0);
  const totalDue = filtered
    .filter((f) => f.status === 'completed')
    .reduce((s, f) => s + f.remainingDue, 0);

  // Split filtered records into A4 pages of max 30 records per page
  const paginatedPages = useMemo(() => {
    const chunks: FeeTransaction[][] = [];
    for (let i = 0; i < filtered.length; i += 30) {
      chunks.push(filtered.slice(i, i + 30));
    }
    return chunks.length > 0 ? chunks : [[]];
  }, [filtered]);

  const handleExportPdf = async () => {
    if (!reportPagesRef.current) return;
    setExporting(true);
    try {
      const pageNodes = Array.from(reportPagesRef.current.querySelectorAll('.a4-report-page')) as HTMLElement[];
      await exportElementsAsPdf(pageNodes, `Fee_Report_${monthFilter}_${yearFilter}.pdf`, 'portrait');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPng = async () => {
    if (!reportPagesRef.current) return;
    setExporting(true);
    try {
      const firstPage = reportPagesRef.current.querySelector('.a4-report-page') as HTMLElement | null;
      if (firstPage) {
        await exportElementAsPng(firstPage, `Fee_Report_${monthFilter}_${yearFilter}.png`);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTx) return;
    await updateFeeTransaction(
      editingTx.id,
      editPaidVal,
      editNote || tr('অ্যাডমিন সংশোধন', 'Admin adjustment')
    );
    setEditingTx(null);
    notify('success', t('save') + ' ✓');
  };

  // --- Tab 2: Evaluation of Current Tracker Filters ---
  const trackerEvaluation = useMemo(() => {
    return evaluateFeeDeadlineRule({
      students,
      feeTransactions,
      feeConfig: settings.feeConfig,
      rule: {
        session: trackerSession,
        month: trackerMonth,
        classId: trackerClassId,
        feeType: trackerFeeType,
        dueStartDay: trackerDueStartDay,
        dueEndDay: trackerDueEndDay,
        matchMonthStrictly: trackerStrictMonth,
        enabled: true,
      },
    });
  }, [
    students,
    feeTransactions,
    settings.feeConfig,
    trackerSession,
    trackerMonth,
    trackerClassId,
    trackerFeeType,
    trackerDueStartDay,
    trackerDueEndDay,
    trackerStrictMonth,
  ]);

  const displayedStatusRows: EvaluatedFeeStudentStatus[] = useMemo(() => {
    const base =
      listMode === 'unpaid'
        ? trackerEvaluation.unpaidList
        : listMode === 'paid'
        ? trackerEvaluation.paidList
        : trackerEvaluation.targetStudents;
    const q = trackerSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(({ student: s }) => {
      return (
        s.nameBn.toLowerCase().includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        (s.fatherNameBn || '').toLowerCase().includes(q) ||
        (s.fatherPhone || '').toLowerCase().includes(q) ||
        (s.guardianPhone || '').toLowerCase().includes(q)
      );
    });
  }, [trackerEvaluation, listMode, trackerSearch]);

  // 25 rows per A4 page so photos + bilingual info look crisp without clipping
  const paginatedStatusPages = useMemo(() => {
    const chunks: EvaluatedFeeStudentStatus[][] = [];
    for (let i = 0; i < displayedStatusRows.length; i += 25) {
      chunks.push(displayedStatusRows.slice(i, i + 25));
    }
    return chunks.length > 0 ? chunks : [[]];
  }, [displayedStatusRows]);

  const buildSuggestedRuleTitle = (fType: string, mVal: string, yrVal: string, clsVal: string) => {
    const ft = DEFAULT_FEE_TYPES.find((f) => f.id === fType);
    const ftLabel = ft ? tr(ft.nameBn, ft.nameEn) : tr('ফি', 'Fee');
    const mLabel = mVal === 'all' ? tr('সকল মাস', 'All Months') : localizeMonthLabel(mVal, lang);
    const cls = settings.classes.find((c) => c.id === clsVal);
    const clsLabel = clsVal === 'all' ? '' : ` (${cls ? tr(cls.nameBn, cls.nameEn) : clsVal})`;
    return `${mLabel} ${yrVal === 'all' ? '' : formatNumberByLang(yrVal, lang)} — ${ftLabel}${clsLabel}`.trim();
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleTitle('');
    setRuleSession(currentYearDefault);
    setRuleMonth(currentMonthDefault);
    setRuleClassId('all');
    setRuleFeeType('monthly_fee');
    setRuleDueStartDay(1);
    setRuleDueEndDay(10);
    setRuleStrictMonth(true);
    setRuleNote('');
  };

  const handleSaveDeadlineRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const startDay = Math.max(1, Math.min(31, Number(ruleDueStartDay) || 1));
    const endDay = Math.max(startDay, Math.min(31, Number(ruleDueEndDay) || 10));
    const finalTitle =
      ruleTitle.trim() || buildSuggestedRuleTitle(ruleFeeType, ruleMonth, ruleSession, ruleClassId);
    const now = new Date().toISOString();

    setSavingRule(true);
    try {
      const existing = deadlineRules.find((r) => r.id === editingRuleId);
      const nextRule: FeeDeadlineRule = {
        id: existing ? existing.id : `fdr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: finalTitle,
        session: ruleSession,
        month: ruleMonth,
        classId: ruleClassId,
        feeType: ruleFeeType,
        dueStartDay: startDay,
        dueEndDay: endDay,
        matchMonthStrictly: ruleStrictMonth,
        noticeNote: ruleNote.trim(),
        enabled: existing ? existing.enabled : true,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      const updatedRules = existing
        ? deadlineRules.map((r) => (r.id === existing.id ? nextRule : r))
        : [nextRule, ...deadlineRules];

      await saveSettings({
        ...settings,
        feeDeadlineRules: updatedRules,
      });

      // Sync tracker view to newly saved rule
      setTrackerSession(nextRule.session);
      setTrackerMonth(nextRule.month);
      setTrackerClassId(nextRule.classId);
      setTrackerFeeType(nextRule.feeType);
      setTrackerStrictMonth(nextRule.matchMonthStrictly !== false);
      setTrackerDueStartDay(nextRule.dueStartDay);
      setTrackerDueEndDay(nextRule.dueEndDay);

      notify(
        'success',
        tr(
          'ফি সময়সীমা নোটিশ ও দৈনিক রিমাইন্ডার সংরক্ষিত হয়েছে ✓',
          'Fee deadline rule & daily reminder saved ✓'
        )
      );
      resetRuleForm();
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRuleEnabled = async (ruleId: string) => {
    const updatedRules = deadlineRules.map((r) =>
      r.id === ruleId ? { ...r, enabled: !r.enabled, updatedAt: new Date().toISOString() } : r
    );
    await saveSettings({
      ...settings,
      feeDeadlineRules: updatedRules,
    });
    notify('info', tr('রিমাইন্ডার অবস্থা হালনাগাদ হয়েছে', 'Reminder status updated'));
  };

  const handleDeleteRule = async (ruleId: string) => {
    const updatedRules = deadlineRules.filter((r) => r.id !== ruleId);
    await saveSettings({
      ...settings,
      feeDeadlineRules: updatedRules,
    });
    if (editingRuleId === ruleId) resetRuleForm();
    notify('info', tr('ফি সময়সীমা নোটিশ মুছে ফেলা হয়েছে', 'Fee deadline notice removed'));
  };

  const handleLoadRuleIntoTracker = (r: FeeDeadlineRule) => {
    setTrackerSession(r.session);
    setTrackerMonth(r.month);
    setTrackerClassId(r.classId);
    setTrackerFeeType(r.feeType);
    setTrackerStrictMonth(r.matchMonthStrictly !== false);
    setTrackerDueStartDay(r.dueStartDay || 1);
    setTrackerDueEndDay(r.dueEndDay || 10);
  };

  const handleEditRule = (r: FeeDeadlineRule) => {
    setEditingRuleId(r.id);
    setRuleTitle(r.title);
    setRuleSession(r.session);
    setRuleMonth(r.month);
    setRuleClassId(r.classId);
    setRuleFeeType(r.feeType);
    setRuleDueStartDay(r.dueStartDay || 1);
    setRuleDueEndDay(r.dueEndDay || 10);
    setRuleStrictMonth(r.matchMonthStrictly !== false);
    setRuleNote(r.noticeNote || '');
  };

  const handlePublishToNoticeBoard = async (r: FeeDeadlineRule) => {
    const ft = DEFAULT_FEE_TYPES.find((f) => f.id === r.feeType);
    const ftLabel = ft ? tr(ft.nameBn, ft.nameEn) : r.feeType;
    const mLabel = r.month === 'all' ? tr('সকল মাস', 'All Months') : localizeMonthLabel(r.month, lang);
    const cls = settings.classes.find((c) => c.id === r.classId);
    const clsLabel = r.classId === 'all' ? tr('সকল শ্রেণি', 'All Classes') : cls ? tr(cls.nameBn, cls.nameEn) : r.classId;
    const bodyText =
      lang === 'bn'
        ? `সম্মানিত অভিভাবক, ${clsLabel}-এর ${mLabel} (${formatNumberByLang(r.session, lang)})-এর "${ftLabel}" আগামী ${formatNumberByLang(r.dueStartDay, lang)} থেকে ${formatNumberByLang(r.dueEndDay, lang)} তারিখের মধ্যে পরিশোধ করার জন্য বিশেষভাবে অনুরোধ করা যাচ্ছে।${r.noticeNote ? `\n\nবিশেষ দ্রষ্টব্য: ${r.noticeNote}` : ''}`
        : `Dear Guardian, please pay "${ftLabel}" for ${clsLabel} (${mLabel} ${r.session}) between Day ${r.dueStartDay} and Day ${r.dueEndDay}.${r.noticeNote ? `\n\nNote: ${r.noticeNote}` : ''}`;

    await sendNotice({
      id: `ntc_fee_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: r.title,
      body: bodyText,
      messageType: 'fee_deadline',
      targetClassId: r.classId,
      urgent: true,
      sentVia: 'portal',
      createdBy: user?.email || 'Admin',
      createdAt: new Date().toISOString(),
      isDeleted: false,
    });
    notify('success', tr('অভিভাবক নোটিশ বোর্ডে প্রকাশিত হয়েছে ✓', 'Published to guardian Notice Board ✓'));
  };

  const handleExportStatusPdf = async () => {
    if (!statusReportPagesRef.current) return;
    setExportingStatusReport(true);
    try {
      const pageNodes = Array.from(
        statusReportPagesRef.current.querySelectorAll('.a4-report-page')
      ) as HTMLElement[];
      const modeTag = listMode === 'unpaid' ? 'Unpaid' : listMode === 'paid' ? 'Paid' : 'Paid_Unpaid';
      await exportElementsAsPdf(
        pageNodes,
        `Fee_${modeTag}_List_${trackerMonth}_${trackerSession}.pdf`,
        'portrait'
      );
    } finally {
      setExportingStatusReport(false);
    }
  };

  const handleExportStatusPng = async () => {
    if (!statusReportPagesRef.current) return;
    setExportingStatusReport(true);
    try {
      const firstPage = statusReportPagesRef.current.querySelector('.a4-report-page') as HTMLElement | null;
      if (firstPage) {
        const modeTag = listMode === 'unpaid' ? 'Unpaid' : listMode === 'paid' ? 'Paid' : 'Paid_Unpaid';
        await exportElementAsPng(
          firstPage,
          `Fee_${modeTag}_List_${trackerMonth}_${trackerSession}.png`
        );
      }
    } finally {
      setExportingStatusReport(false);
    }
  };

  const trackerFeeObj = DEFAULT_FEE_TYPES.find((f) => f.id === trackerFeeType);
  const trackerFeeLabel = trackerFeeObj
    ? tr(trackerFeeObj.nameBn, trackerFeeObj.nameEn)
    : trackerFeeType === 'all'
    ? tr('সকল ফি', 'All Fees')
    : trackerFeeType;
  const trackerClassObj = settings.classes.find((c) => c.id === trackerClassId);
  const trackerClassLabel =
    trackerClassId === 'all'
      ? tr('সকল শ্রেণি', 'All Classes')
      : trackerClassObj
      ? tr(trackerClassObj.nameBn, trackerClassObj.nameEn)
      : trackerClassId;

  return (
    <div className="space-y-6">
      {/* Header + Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t('feeReport')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              'ফি আদায় লেজার, সময়সীমা নোটিশ, দৈনিক বকেয়া রিমাইন্ডার এবং পরিশোধিত/অপরিশোধিত তালিকা ও এক্সপোর্ট',
              'Payment ledger, fee deadline notices, daily unpaid reminders, and 1-click Paid/Unpaid PDF & PNG exports'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'ledger'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {tr('১. সাধারণ ফি লেজার', '1. Fee Ledger & Receipts')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('deadline_tracker')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                activeTab === 'deadline_tracker'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              {tr('২. ফি নোটিশ ও পরিশোধ/বকেয়া তালিকা', '2. Fee Notice & Paid/Unpaid List')}
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: EXISTING FEE LEDGER & RECEIPTS (100% PRESERVED)                */}
      {/* ===================================================================== */}
      {activeTab === 'ledger' && (
        <>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              disabled={exporting}
              onClick={handleExportPdf}
              className="erp-hover-btn px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              {t('downloadPdf')}
            </button>
            <button
              disabled={exporting}
              onClick={handleExportPng}
              className="erp-hover-btn px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              {t('downloadPng')}
            </button>
          </div>

          {/* Pending Guardian Online Payments */}
          {pendingOnlineTxs.length > 0 && (
            <div className="p-5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
              <h2 className="font-bold text-sm text-sky-900 dark:text-sky-200">
                {t('pendingPayments')} ({formatNumberByLang(pendingOnlineTxs.length, lang)})
              </h2>
              <div className="space-y-2">
                {pendingOnlineTxs.map((tx) => (
                  <div
                    key={tx.id}
                    className="erp-hover-card p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold">
                        {tr(tx.studentNameBn, transliterateBnToEn(tx.studentNameEn || tx.studentNameBn))} (
                        {formatNumberByLang(tx.studentId, lang)}) ·{' '}
                        {tr(tx.classNameBn, transliterateBnToEn(tx.classNameEn || tx.classNameBn))}
                      </p>
                      <p className="text-slate-500">
                        {tr(tx.feeTypeLabelBn, transliterateBnToEn(tx.feeTypeLabelEn || tx.feeTypeLabelBn))} (
                        {localizeMonthLabel(tx.paymentMonth, lang)}) ·{' '}
                        {formatPaymentMethodLabel(tx.customPaymentMethod || tx.paymentMethod, lang)} ·{' '}
                        {tr('সূত্র:', 'Ref:')}{' '}
                        <span className="font-mono">{formatNumberByLang(tx.transactionRef || '-', lang)}</span> ·{' '}
                        <span className="font-bold text-teal-700">{formatCurrency(tx.paidAmount, lang)}</span>
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => reviewPendingPayment(tx, true)}
                        className="erp-hover-btn px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> {t('approve')}
                      </button>
                      <button
                        onClick={() => reviewPendingPayment(tx, false)}
                        className="erp-hover-btn px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> {t('reject')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary & Filters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500">{tr('মোট আদায়', 'Total Collected')}</p>
              <p className="text-xl font-bold tabular-nums text-emerald-600 mt-1">
                {formatCurrency(totalCollected, lang)}
              </p>
            </div>
            <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500">{tr('মোট বকেয়া', 'Total Due')}</p>
              <p className="text-xl font-bold tabular-nums text-amber-600 mt-1">
                {formatCurrency(totalDue, lang)}
              </p>
            </div>
            <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500">{tr('মোট রশিদ সংখ্যা', 'Transactions')}</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {formatNumberByLang(filtered.length, lang)}
              </p>
            </div>
            <div className="erp-hover-card glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500">{tr('প্রতিবেদন পৃষ্ঠা', 'Report Pages')}</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {formatNumberByLang(paginatedPages.length, lang)}
              </p>
            </div>
          </div>

          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr('নাম বা রশিদ নম্বর', 'Name / Receipt No')}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{tr('সকল মাস', 'All Months')}</option>
              {MONTHS_LIST.map((m) => (
                <option key={m.value} value={m.value}>
                  {tr(m.bn, m.en)}
                </option>
              ))}
            </select>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{tr('সকল বছর', 'All Years')}</option>
              {lifetimeYears.map((yr) => (
                <option key={yr} value={yr}>
                  {formatNumberByLang(yr, lang)}
                </option>
              ))}
            </select>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{t('allClasses')}</option>
              {settings.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {tr(c.nameBn, c.nameEn)}
                </option>
              ))}
            </select>
            <select
              value={feeTypeFilter}
              onChange={(e) => setFeeTypeFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{tr('সকল ফি', 'All Fee Types')}</option>
              {DEFAULT_FEE_TYPES.map((f) => (
                <option key={f.id} value={f.id}>
                  {tr(f.nameBn, f.nameEn)}
                </option>
              ))}
            </select>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{tr('সকল মাধ্যম', 'All Methods')}</option>
              {['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank Transfer', 'Other'].map((m) => (
                <option key={m} value={m}>
                  {formatPaymentMethodLabel(m, lang)}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{tr('সকল অবস্থা', 'All Status')}</option>
              <option value="completed">{tr('পরিশোধিত', 'Paid')}</option>
              <option value="due">{tr('বকেয়া', 'Due')}</option>
              <option value="pending">{tr('অপেক্ষমাণ', 'Pending')}</option>
            </select>
          </div>

          {/* Edit Modal */}
          {editingTx && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-wrap items-end gap-3">
              <div>
                <p className="text-xs font-bold mb-1">
                  {tr('রশিদ সংশোধন:', 'Edit Receipt:')} {formatNumberByLang(editingTx.receiptNo, lang)}
                </p>
                <input
                  type="number"
                  value={editPaidVal}
                  onChange={(e) => setEditPaidVal(Number(e.target.value))}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 bg-white dark:bg-slate-900 tabular-nums"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs mb-1">
                  {tr('সংশোধনের কারণ (নিরীক্ষা নথি)', 'Adjustment Reason (Audit Log)')}
                </label>
                <input
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-300 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                onClick={handleSaveEdit}
                className="erp-hover-btn px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
              >
                {t('save')}
              </button>
              <button
                onClick={() => setEditingTx(null)}
                className="erp-hover-btn px-3 py-2 rounded-lg border border-slate-300 text-xs"
              >
                {t('cancel')}
              </button>
            </div>
          )}

          {/* Interactive Table */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">{tr('রশিদ নং', 'Receipt No')}</th>
                  <th className="py-2 pr-3">{t('studentName')}</th>
                  <th className="py-2 pr-3">{t('className')}</th>
                  <th className="py-2 pr-3">{tr('ফি-এর ধরন', 'Fee Type')}</th>
                  <th className="py-2 pr-3 text-right">{t('paidLabel')}</th>
                  <th className="py-2 pr-3 text-right">{t('dueLabel')}</th>
                  <th className="py-2 pr-3">{t('dateLabel')}</th>
                  <th className="py-2 text-right">{t('actionsLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const st = students.find((s) => s.id === tx.studentDocId);
                  return (
                    <tr
                      key={tx.id}
                      className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 pr-3 font-mono text-xs">{formatNumberByLang(tx.receiptNo, lang)}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold">
                          {tr(tx.studentNameBn, transliterateBnToEn(tx.studentNameEn || tx.studentNameBn))}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatNumberByLang(tx.studentId, lang)} ·{' '}
                          {tr(tx.fatherNameBn, transliterateBnToEn(tx.fatherNameBn))}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        {tr(tx.classNameBn, transliterateBnToEn(tx.classNameEn || tx.classNameBn))}
                      </td>
                      <td className="py-2.5 pr-3">
                        {tr(tx.feeTypeLabelBn, transliterateBnToEn(tx.feeTypeLabelEn || tx.feeTypeLabelBn))} (
                        {localizeMonthLabel(tx.paymentMonth, lang)})
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-bold text-emerald-600">
                        {formatCurrency(tx.paidAmount, lang)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-amber-600">
                        {formatCurrency(tx.remainingDue, lang)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{localizeDateStr(tx.paymentDate, lang)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => onOpenReceipt(st, tx)}
                          title={t('feeReceipt')}
                          className="text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 text-xs"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setEditingTx(tx);
                            setEditPaidVal(tx.paidAmount);
                            setEditNote('');
                          }}
                          title={t('edit')}
                          className="text-slate-600 hover:text-slate-900 dark:text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          onClick={() => softDeleteRecord('feeTransactions', tx.id, tx.receiptNo)}
                          title={t('delete')}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      {t('noData')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Off-screen / Printable A4 Paginated Report (30 per page) */}
          <div className="sr-only" aria-hidden="true">
            <div ref={reportPagesRef}>
              {paginatedPages.map((pageRows, pIdx) => (
                <div
                  key={pIdx}
                  className="a4-report-page bg-white text-black p-8"
                  style={{ width: '794px', minHeight: '1123px' }}
                >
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
                      <p className="font-bold">{tr('মাসিক ফি আদায় প্রতিবেদন', 'Monthly Fee Collection Report')}</p>
                      <p>
                        {tr('মাস/বছর:', 'Month/Year:')}{' '}
                        {monthFilter === 'all' ? tr('সকল মাস', 'All Months') : localizeMonthLabel(monthFilter, lang)} /{' '}
                        {yearFilter === 'all' ? tr('সকল বছর', 'All Years') : formatNumberByLang(yearFilter, lang)}
                      </p>
                      <p>
                        {tr('প্রস্তুতের তারিখ:', 'Generated:')}{' '}
                        {localizeDateStr(new Date().toISOString().slice(0, 10), lang)}
                      </p>
                    </div>
                  </div>

                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-teal-50 border border-slate-400">
                        <th className="border border-slate-400 px-2 py-1.5">{tr('ক্রমিক', 'SL')}</th>
                        <th className="border border-slate-400 px-2 py-1.5">{tr('আইডি নং', 'ID No')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">{t('studentName')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">{t('fatherName')}</th>
                        <th className="border border-slate-400 px-2 py-1.5">{t('className')}</th>
                        <th className="border border-slate-400 px-2 py-1.5">{tr('ফি-এর ধরন', 'Fee Type')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">{t('paidLabel')}</th>
                        <th className="border border-slate-400 px-2 py-1.5">{t('dateLabel')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((r, idx) => (
                        <tr key={r.id}>
                          <td className="border border-slate-300 px-2 py-1 text-center">
                            {formatNumberByLang(pIdx * 30 + idx + 1, lang)}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-center font-mono">
                            {formatNumberByLang(r.studentId, lang)}
                          </td>
                          <td className="border border-slate-300 px-2 py-1">
                            {tr(r.studentNameBn, transliterateBnToEn(r.studentNameEn || r.studentNameBn))}
                          </td>
                          <td className="border border-slate-300 px-2 py-1">
                            {tr(r.fatherNameBn, transliterateBnToEn(r.fatherNameBn))}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-center">
                            {tr(r.classNameBn, transliterateBnToEn(r.classNameEn || r.classNameBn))}
                          </td>
                          <td className="border border-slate-300 px-2 py-1">
                            {tr(r.feeTypeLabelBn, transliterateBnToEn(r.feeTypeLabelEn || r.feeTypeLabelBn))}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-right font-semibold">
                            {formatCurrency(r.paidAmount, lang)}
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-center">
                            {localizeDateStr(r.paymentDate, lang)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="mt-4 flex justify-between items-center text-xs font-bold border-t border-slate-300 pt-2">
                    <span>
                      {tr('পৃষ্ঠা', 'Page')} {formatNumberByLang(pIdx + 1, lang)} /{' '}
                      {formatNumberByLang(paginatedPages.length, lang)}
                    </span>
                    <span>
                      {tr('সর্বমোট আদায়:', 'Total Collected:')} {formatCurrency(totalCollected, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: FEE DEADLINE NOTICE, DAILY REMINDER & PAID/UNPAID STUDIO       */}
      {/* ===================================================================== */}
      {activeTab === 'deadline_tracker' && (
        <div className="space-y-6">
          {/* A. Deadline Notice Rule Composer & Saved Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Form */}
            <form
              onSubmit={handleSaveDeadlineRule}
              className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  <h2 className="font-bold text-sm">
                    {editingRuleId
                      ? tr('ফি নোটিশ ও সময়সীমা সম্পাদনা', 'Edit Fee Deadline Notice')
                      : tr('নতুন ফি আদায় নোটিশ ও সময়সীমা সেটআপ', 'New Fee Deadline Notice & Daily Reminder')}
                  </h2>
                </div>
                {editingRuleId && (
                  <button
                    type="button"
                    onClick={resetRuleForm}
                    className="text-xs text-slate-500 hover:text-slate-800 underline"
                  >
                    {t('cancel')}
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {tr(
                  'যেমন: ১ থেকে ১০ তারিখের মধ্যে নির্দিষ্ট শ্রেণি ও মাসের ফি আদায়ের সময়সীমা সেট করুন। নির্ধারিত সময়ের মধ্যে যারা পরিশোধ করবে না, প্রতিদিন অ্যাপ ওপেন করলেই তাদের ছবিসহ তালিকা ভেসে উঠবে।',
                  'Set a monthly/exam collection window (e.g. Day 1 to 10). Unpaid students automatically pop up with their photo once daily upon opening the app.'
                )}
              </p>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr('নোটিশের শিরোনাম (ঐচ্ছিক)', 'Notice Title (Optional)')}
                </label>
                <input
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder={buildSuggestedRuleTitle(ruleFeeType, ruleMonth, ruleSession, ruleClassId)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('সেশন / বছর', 'Session / Year')}</label>
                  <select
                    value={ruleSession}
                    onChange={(e) => setRuleSession(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="all">{tr('সকল সেশন', 'All Sessions')}</option>
                    {lifetimeYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {formatNumberByLang(yr, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('নির্ধারিত মাস', 'Target Month')}</label>
                  <select
                    value={ruleMonth}
                    onChange={(e) => setRuleMonth(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="all">{tr('সকল মাস', 'All Months')}</option>
                    {MONTHS_LIST.map((m) => (
                      <option key={m.value} value={m.value}>
                        {tr(m.bn, m.en)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('নির্ধারিত শ্রেণি', 'Target Class')}</label>
                  <select
                    value={ruleClassId}
                    onChange={(e) => setRuleClassId(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="all">{tr('সকল শ্রেণি', 'All Classes')}</option>
                    {settings.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(c.nameBn, c.nameEn)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr('ফি-এর ধরন', 'Fee Type')}</label>
                  <select
                    value={ruleFeeType}
                    onChange={(e) => {
                      const v = e.target.value;
                      setRuleFeeType(v);
                      // Exam/one-time fees can optionally be checked across the year if desired
                      setRuleStrictMonth(
                        v === 'monthly_fee' ||
                          v === 'residential_monthly_fee' ||
                          v === 'non_residential_monthly_fee'
                      );
                    }}
                    className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {DEFAULT_FEE_TYPES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {tr(f.nameBn, f.nameEn)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr('শুরুর তারিখ (মাসের দিন)', 'Start Day (1–31)')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={ruleDueStartDay}
                    onChange={(e) => setRuleDueStartDay(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr('শেষ তারিখ (মাসের দিন)', 'End Day (1–31)')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={ruleDueEndDay}
                    onChange={(e) => setRuleDueEndDay(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ruleStrictMonth}
                  onChange={(e) => setRuleStrictMonth(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  {tr(
                    'শুধুমাত্র নির্ধারিত মাসের পেমেন্ট যাচাই করুন (মাসিক ফি-এর জন্য উপযুক্ত)',
                    'Match payment month strictly (best for monthly fees)'
                  )}
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr('অতিরিক্ত নোটিশ বার্তা (ঐচ্ছিক)', 'Notice Note (Optional)')}
                </label>
                <textarea
                  rows={2}
                  value={ruleNote}
                  onChange={(e) => setRuleNote(e.target.value)}
                  placeholder={tr(
                    'যেমন: ১ থেকে ১০ তারিখের মধ্যে ফি পরিশোধ না করলে দৈনিক জরিমানা প্রযোজ্য হবে।',
                    'e.g. Please clear the exam/monthly fee between 1st and 10th of the month.'
                  )}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={savingRule}
                className="w-full erp-hover-btn px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {editingRuleId
                  ? tr('সময়সীমা নোটিশ আপডেট করুন', 'Update Deadline Rule')
                  : tr('ফি নোটিশ ও দৈনিক রিমাইন্ডার চালু করুন', 'Save Fee Notice & Enable Daily Reminder')}
              </button>
            </form>

            {/* Saved Deadline Rules Cards */}
            <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-amber-600" />
                  <h2 className="font-bold text-sm">
                    {tr('সংরক্ষিত ফি সময়সীমা ও দৈনিক রিমাইন্ডার তালিকা', 'Saved Fee Deadline Rules')} (
                    {formatNumberByLang(deadlineRules.length, lang)})
                  </h2>
                </div>
                {onPreviewReminderRules && deadlineRules.some((r) => r.enabled) && (
                  <button
                    type="button"
                    onClick={() => onPreviewReminderRules(deadlineRules.filter((r) => r.enabled))}
                    className="erp-hover-btn px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {tr('দৈনিক পপ-আপ প্রিভিউ', 'Preview Daily Popup')}
                  </button>
                )}
              </div>

              {deadlineRules.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                  <CalendarClock className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {tr(
                      'এখনো কোনো ফি আদায় সময়সীমা নোটিশ সেট করা হয়নি।',
                      'No fee deadline notices configured yet.'
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                    {tr(
                      'বাম পাশের ফর্ম থেকে সেশন, মাস, শ্রেণি ও তারিখ (যেমন ১–১০ তারিখ) দিয়ে একটি নিয়ম তৈরি করলে প্রতিদিন বকেয়া শিক্ষার্থীদের ছবিসহ রিমাইন্ডার পপ-আপ দেখাবে।',
                      'Create a rule on the left (Session, Month, Class, Fee Type & Window Day 1–10) to activate daily unpaid reminder popups.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                  {deadlineRules.map((rule) => {
                    const evalRes = evaluateFeeDeadlineRule({
                      students,
                      feeTransactions,
                      feeConfig: settings.feeConfig,
                      rule,
                    });
                    const ftObj = DEFAULT_FEE_TYPES.find((f) => f.id === rule.feeType);
                    const ftName = ftObj ? tr(ftObj.nameBn, ftObj.nameEn) : rule.feeType;
                    const clsObj = settings.classes.find((c) => c.id === rule.classId);
                    const clsName =
                      rule.classId === 'all'
                        ? tr('সকল শ্রেণি', 'All Classes')
                        : clsObj
                        ? tr(clsObj.nameBn, clsObj.nameEn)
                        : rule.classId;
                    const win = evalRes.windowInfo;

                    return (
                      <div
                        key={rule.id}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          rule.enabled
                            ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                            : 'border-slate-200/60 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-950/50 opacity-75'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                                {rule.title}
                              </span>
                              {!rule.enabled ? (
                                <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-bold">
                                  {tr('বন্ধ', 'Paused')}
                                </span>
                              ) : win.state === 'overdue' ? (
                                <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                  {tr('সময়সীমা অতিক্রান্ত', 'Overdue')}
                                </span>
                              ) : win.state === 'active_window' ? (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                  {tr('চলমান রিমাইন্ডার', 'Active Reminder')}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                  {tr('আসন্ন', 'Upcoming')}
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {clsName} · {ftName} ·{' '}
                              {rule.month === 'all'
                                ? tr('সকল মাস', 'All Months')
                                : localizeMonthLabel(rule.month, lang)}{' '}
                              ({rule.session === 'all' ? tr('সকল সেশন', 'All') : formatNumberByLang(rule.session, lang)}) ·{' '}
                              <span className="font-semibold text-teal-700 dark:text-teal-400">
                                {tr(
                                  `${formatNumberByLang(rule.dueStartDay, lang)}–${formatNumberByLang(rule.dueEndDay, lang)} তারিখ`,
                                  `Day ${rule.dueStartDay}–${rule.dueEndDay}`
                                )}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
                            <span className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                              {tr('দিয়েছে:', 'Paid:')} {formatNumberByLang(evalRes.paidList.length, lang)}
                            </span>
                            <span className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">
                              {tr('দেয়নি:', 'Unpaid:')} {formatNumberByLang(evalRes.unpaidList.length, lang)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLoadRuleIntoTracker(rule)}
                              className="erp-hover-btn px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Users className="w-3 h-3" />
                              {tr('তালিকা দেখুন', 'Load List')}
                            </button>

                            {onPreviewReminderRules && (
                              <button
                                type="button"
                                onClick={() => onPreviewReminderRules([rule])}
                                className="erp-hover-btn px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" />
                                {tr('পপ-আপ দেখুন', 'Preview Popup')}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handlePublishToNoticeBoard(rule)}
                              className="erp-hover-btn px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Megaphone className="w-3 h-3" />
                              {tr('নোটিশ বোর্ডে পাঠান', 'Post Notice')}
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleRuleEnabled(rule.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                rule.enabled
                                  ? 'border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-slate-300 text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {rule.enabled ? tr('চালু আছে', 'Active') : tr('বন্ধ আছে', 'Paused')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditRule(rule)}
                              title={t('edit')}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              title={t('delete')}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* B. 1-Click Paid vs Unpaid Tracker & Exporter */}
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  {tr(
                    '১-ক্লিক পরিশোধিত ও অপরিশোধিত শিক্ষার্থীর তালিকা এবং PDF/ছবি ডাউনলোড',
                    '1-Click Paid & Unpaid Student Checker + PDF/PNG Export'
                  )}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tr(
                    'শ্রেণি, মাস, সেশন ও ফি-এর ধরন নির্বাচন করে এক ক্লিকেই কারা দিয়েছে এবং কারা দেয়নি তা দেখুন ও প্রিন্ট/ডাউনলোড করুন',
                    'Filter by Session, Month, Class & Fee Type to instantly separate Paid vs. Unpaid students and export with photos'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onPreviewReminderRules && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewReminderRules([
                        {
                          id: 'adhoc_preview',
                          title: buildSuggestedRuleTitle(
                            trackerFeeType,
                            trackerMonth,
                            trackerSession,
                            trackerClassId
                          ),
                          session: trackerSession,
                          month: trackerMonth,
                          classId: trackerClassId,
                          feeType: trackerFeeType,
                          dueStartDay: trackerDueStartDay,
                          dueEndDay: trackerDueEndDay,
                          matchMonthStrictly: trackerStrictMonth,
                          enabled: true,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString(),
                        },
                      ])
                    }
                    className="erp-hover-btn px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <BellRing className="w-4 h-4" />
                    {tr('বকেয়া পপ-আপ দেখুন', 'Open Unpaid Popup')}
                  </button>
                )}

                <button
                  type="button"
                  disabled={exportingStatusReport}
                  onClick={handleExportStatusPdf}
                  className="erp-hover-btn px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  {listMode === 'unpaid'
                    ? tr('অপরিশোধিত PDF ডাউনলোড', 'Download Unpaid PDF')
                    : listMode === 'paid'
                    ? tr('পরিশোধিত PDF ডাউনলোড', 'Download Paid PDF')
                    : tr('সমন্বিত PDF ডাউনলোড', 'Download Full PDF')}
                </button>

                <button
                  type="button"
                  disabled={exportingStatusReport}
                  onClick={handleExportStatusPng}
                  className="erp-hover-btn px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  {tr('ছবি (PNG) ডাউনলোড', 'Download PNG')}
                </button>
              </div>
            </div>

            {/* 1-Click Mode Segmented Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-100/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setListMode('unpaid')}
                  className={`erp-hover-btn px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                    listMode === 'unpaid'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" />
                  {tr('যারা ফি দেয়নি (অপরিশোধিত)', 'Unpaid Students')}
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                      listMode === 'unpaid'
                        ? 'bg-white/25 text-white'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {formatNumberByLang(trackerEvaluation.unpaidList.length, lang)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setListMode('paid')}
                  className={`erp-hover-btn px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                    listMode === 'paid'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {tr('যারা ফি দিয়েছে (পরিশোধিত)', 'Paid Students')}
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                      listMode === 'paid'
                        ? 'bg-white/25 text-white'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {formatNumberByLang(trackerEvaluation.paidList.length, lang)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setListMode('all')}
                  className={`erp-hover-btn px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                    listMode === 'all'
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  {tr('উভয় তালিকা (সকল শিক্ষার্থী)', 'Both (All Students)')}
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                      listMode === 'all'
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {formatNumberByLang(trackerEvaluation.targetStudents.length, lang)}
                  </span>
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trackerStrictMonth}
                  onChange={(e) => setTrackerStrictMonth(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>{tr('মাস মিলিয়ে যাচাই', 'Strict Month Match')}</span>
              </label>
            </div>

            {/* Filter Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={trackerSearch}
                  onChange={(e) => setTrackerSearch(e.target.value)}
                  placeholder={tr('নাম, আইডি, রোল বা ফোন নম্বর...', 'Name, ID, Roll or Phone...')}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <select
                value={trackerSession}
                onChange={(e) => setTrackerSession(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">{tr('সকল সেশন', 'All Sessions')}</option>
                {lifetimeYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {formatNumberByLang(yr, lang)}
                  </option>
                ))}
              </select>

              <select
                value={trackerMonth}
                onChange={(e) => setTrackerMonth(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">{tr('সকল মাস', 'All Months')}</option>
                {MONTHS_LIST.map((m) => (
                  <option key={m.value} value={m.value}>
                    {tr(m.bn, m.en)}
                  </option>
                ))}
              </select>

              <select
                value={trackerClassId}
                onChange={(e) => setTrackerClassId(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">{tr('সকল শ্রেণি', 'All Classes')}</option>
                {settings.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tr(c.nameBn, c.nameEn)}
                  </option>
                ))}
              </select>

              <select
                value={trackerFeeType}
                onChange={(e) => setTrackerFeeType(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {DEFAULT_FEE_TYPES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {tr(f.nameBn, f.nameEn)}
                  </option>
                ))}
              </select>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <p className="text-[11px] text-slate-500">{tr('মোট সক্রিয় শিক্ষার্থী', 'Target Students')}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">
                  {formatNumberByLang(trackerEvaluation.targetStudents.length, lang)} {tr('জন', '')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30">
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  {tr('পরিশোধ করেছে', 'Paid')} ({formatNumberByLang(trackerEvaluation.paidList.length, lang)} {tr('জন', '')})
                </p>
                <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                  {formatCurrency(trackerEvaluation.totalCollectedAmount, lang)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30">
                <p className="text-[11px] text-rose-700 dark:text-rose-300">
                  {tr('পরিশোধ করেনি (বকেয়া)', 'Unpaid')} ({formatNumberByLang(trackerEvaluation.unpaidList.length, lang)}{' '}
                  {tr('জন', '')})
                </p>
                <p className="text-lg font-bold tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
                  {formatCurrency(trackerEvaluation.totalUnpaidEstimatedAmount, lang)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30">
                <p className="text-[11px] text-amber-800 dark:text-amber-300">{tr('আদায়ের সময়সীমা', 'Collection Window')}</p>
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200 mt-1">
                  {tr(
                    `${formatNumberByLang(trackerDueStartDay, lang)}–${formatNumberByLang(trackerDueEndDay, lang)} তারিখ`,
                    `Day ${trackerDueStartDay}–${trackerDueEndDay}`
                  )}
                </p>
              </div>
            </div>

            {/* Paid / Unpaid Student Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                    <th className="py-2.5 px-3">{tr('ক্রমিক', 'SL')}</th>
                    <th className="py-2.5 px-3">{tr('ছবি ও শিক্ষার্থী', 'Photo & Student')}</th>
                    <th className="py-2.5 px-3">{tr('আইডি ও রোল', 'ID & Roll')}</th>
                    <th className="py-2.5 px-3">{t('className')}</th>
                    <th className="py-2.5 px-3">{tr('পিতা ও মোবাইল', 'Father & Phone')}</th>
                    <th className="py-2.5 px-3 text-right">{tr('ফি / পরিশোধিত', 'Amount / Paid')}</th>
                    <th className="py-2.5 px-3 text-center">{tr('অবস্থা', 'Status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('actionsLabel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedStatusRows.map((item, idx) => {
                    const s = item.student;
                    const phone = s.fatherPhone || s.guardianPhone || s.motherPhone || s.studentPhone || '-';
                    return (
                      <tr
                        key={s.id}
                        className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 tabular-nums text-xs">
                          {formatNumberByLang(idx + 1, lang)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 flex items-center justify-center">
                              {s.photoDataUrl ? (
                                <img
                                  src={s.photoDataUrl}
                                  alt={s.nameBn}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <User className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs sm:text-sm truncate">
                                {tr(s.nameBn, transliterateBnToEn(s.nameEn || s.nameBn))}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {s.residenceType === 'residential'
                                  ? tr('আবাসিক', 'Residential')
                                  : tr('অনাবাসিক', 'Non-Residential')}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <p className="font-mono font-semibold">{formatNumberByLang(s.studentId, lang)}</p>
                          <p className="text-[11px] text-slate-500">
                            {tr('রোল:', 'Roll:')} {formatNumberByLang(s.rollNumber || '-', lang)}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          {tr(s.classNameBn, transliterateBnToEn(s.classNameEn || s.classNameBn))}
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <p>{tr(s.fatherNameBn, transliterateBnToEn(s.fatherNameEn || s.fatherNameBn))}</p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {formatNumberByLang(phone, lang)}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-xs">
                          {item.isPaid ? (
                            <div>
                              <p className="font-bold text-emerald-600">
                                {formatCurrency(item.paidAmount, lang)}
                              </p>
                              {item.remainingDue > 0 && (
                                <p className="text-[10px] text-amber-600">
                                  {tr('বকেয়া:', 'Due:')} {formatCurrency(item.remainingDue, lang)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="font-bold text-rose-600">
                              {formatCurrency(item.expectedAmount, lang)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {item.isPaid ? (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                                {tr('পরিশোধিত', 'Paid')}
                              </span>
                              {item.latestTx && (
                                <span className="text-[10px] text-slate-500">
                                  {localizeDateStr(item.latestTx.paymentDate, lang)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                                {tr('অপরিশোধিত', 'Unpaid')}
                              </span>
                              {item.hasPendingOnline && (
                                <span className="text-[10px] text-sky-600 font-semibold">
                                  {tr('অনলাইন পেন্ডিং', 'Online Pending')}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {item.isPaid && item.latestTx ? (
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(s, item.latestTx!)}
                              className="erp-hover-btn px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {tr('রশিদ', 'Receipt')}
                            </button>
                          ) : onNavigateToCollect ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateToCollect({
                                  studentDocId: s.id,
                                  feeTypeId: trackerFeeType,
                                  paymentMonth: trackerMonth === 'all' ? undefined : trackerMonth,
                                  paymentYear: trackerSession === 'all' ? undefined : trackerSession,
                                })
                              }
                              className="erp-hover-btn px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              {tr('ফি আদায়', 'Collect')}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                  {displayedStatusRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        {t('noData')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Off-screen / Printable A4 Paginated Paid/Unpaid List Export (25 per page with photos) */}
          <div className="sr-only" aria-hidden="true">
            <div ref={statusReportPagesRef}>
              {paginatedStatusPages.map((pageRows, pIdx) => (
                <div
                  key={pIdx}
                  className="a4-report-page bg-white text-black p-7"
                  style={{ width: '794px', minHeight: '1123px' }}
                >
                  {/* Institution Header */}
                  <div className="flex items-center justify-between border-b-2 border-teal-800 pb-3 mb-3">
                    <div className="flex items-center gap-3">
                      <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={48} />
                      <div>
                        <h2 className="text-lg font-bold text-teal-900">
                          {tr(institution.nameBn, transliterateBnToEn(institution.nameEn || institution.nameBn))}
                        </h2>
                        <p className="text-[11px] text-slate-600">
                          {tr(
                            institution.addressBn,
                            transliterateBnToEn(institution.addressEn || institution.addressBn)
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-[11px]">
                      <p className="font-bold text-sm text-teal-900">
                        {listMode === 'unpaid'
                          ? tr('অপরিশোধিত (বকেয়া) শিক্ষার্থীর তালিকা', 'Unpaid Fee Defaulters List')
                          : listMode === 'paid'
                          ? tr('পরিশোধিত শিক্ষার্থীর তালিকা', 'Paid Fee Students List')
                          : tr('পরিশোধিত ও অপরিশোধিত সমন্বিত তালিকা', 'Combined Paid & Unpaid Fee List')}
                      </p>
                      <p>
                        {trackerClassLabel} · {trackerFeeLabel}
                      </p>
                      <p>
                        {trackerMonth === 'all'
                          ? tr('সকল মাস', 'All Months')
                          : localizeMonthLabel(trackerMonth, lang)}{' '}
                        /{' '}
                        {trackerSession === 'all'
                          ? tr('সকল সেশন', 'All Sessions')
                          : formatNumberByLang(trackerSession, lang)}{' '}
                        ·{' '}
                        {tr(
                          `সময়সীমা: ${formatNumberByLang(trackerDueStartDay, lang)}–${formatNumberByLang(trackerDueEndDay, lang)} তারিখ`,
                          `Window: Day ${trackerDueStartDay}–${trackerDueEndDay}`
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Summary Strip */}
                  <div className="grid grid-cols-4 gap-2 mb-3 text-[11px]">
                    <div className="border border-slate-300 rounded px-2.5 py-1.5 bg-slate-50">
                      <span className="text-slate-500">{tr('মোট শিক্ষার্থী:', 'Target:')}</span>{' '}
                      <span className="font-bold">
                        {formatNumberByLang(trackerEvaluation.targetStudents.length, lang)}
                      </span>
                    </div>
                    <div className="border border-emerald-300 rounded px-2.5 py-1.5 bg-emerald-50">
                      <span className="text-emerald-800">{tr('দিয়েছে:', 'Paid:')}</span>{' '}
                      <span className="font-bold text-emerald-900">
                        {formatNumberByLang(trackerEvaluation.paidList.length, lang)} (
                        {formatCurrency(trackerEvaluation.totalCollectedAmount, lang)})
                      </span>
                    </div>
                    <div className="border border-rose-300 rounded px-2.5 py-1.5 bg-rose-50">
                      <span className="text-rose-800">{tr('দেয়নি:', 'Unpaid:')}</span>{' '}
                      <span className="font-bold text-rose-900">
                        {formatNumberByLang(trackerEvaluation.unpaidList.length, lang)} (
                        {formatCurrency(trackerEvaluation.totalUnpaidEstimatedAmount, lang)})
                      </span>
                    </div>
                    <div className="border border-slate-300 rounded px-2.5 py-1.5 bg-slate-50 text-right">
                      <span>{localizeDateStr(new Date().toISOString().slice(0, 10), lang)}</span>
                    </div>
                  </div>

                  <table className="w-full border-collapse text-[10.5px]">
                    <thead>
                      <tr className="bg-teal-50 border border-slate-400">
                        <th className="border border-slate-400 px-1.5 py-1.5">{tr('ক্রমিক', 'SL')}</th>
                        <th className="border border-slate-400 px-1.5 py-1.5">{tr('ছবি', 'Photo')}</th>
                        <th className="border border-slate-400 px-1.5 py-1.5">{tr('আইডি ও রোল', 'ID & Roll')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">{t('studentName')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">{t('className')}</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">
                          {tr('পিতা ও মোবাইল', 'Father & Phone')}
                        </th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">
                          {tr('পরিমাণ', 'Amount')}
                        </th>
                        <th className="border border-slate-400 px-2 py-1.5">{tr('অবস্থা', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((item, idx) => {
                        const s = item.student;
                        const phone = s.fatherPhone || s.guardianPhone || s.motherPhone || '-';
                        return (
                          <tr key={s.id}>
                            <td className="border border-slate-300 px-1.5 py-1 text-center">
                              {formatNumberByLang(pIdx * 25 + idx + 1, lang)}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1 text-center">
                              {s.photoDataUrl ? (
                                <img
                                  src={s.photoDataUrl}
                                  alt={s.nameBn}
                                  className="w-7 h-8 object-cover rounded mx-auto border border-slate-300"
                                />
                              ) : (
                                <span className="text-[9px] text-slate-400">—</span>
                              )}
                            </td>
                            <td className="border border-slate-300 px-1.5 py-1 text-center font-mono">
                              <div>{formatNumberByLang(s.studentId, lang)}</div>
                              <div className="text-[9px] text-slate-500">
                                {tr('রোল', 'R')}: {formatNumberByLang(s.rollNumber || '-', lang)}
                              </div>
                            </td>
                            <td className="border border-slate-300 px-2 py-1 font-semibold">
                              {tr(s.nameBn, transliterateBnToEn(s.nameEn || s.nameBn))}
                            </td>
                            <td className="border border-slate-300 px-2 py-1">
                              {tr(s.classNameBn, transliterateBnToEn(s.classNameEn || s.classNameBn))}
                            </td>
                            <td className="border border-slate-300 px-2 py-1">
                              <div>{tr(s.fatherNameBn, transliterateBnToEn(s.fatherNameEn || s.fatherNameBn))}</div>
                              <div className="text-[9px] text-slate-600 font-mono">
                                {formatNumberByLang(phone, lang)}
                              </div>
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-semibold">
                              {item.isPaid
                                ? formatCurrency(item.paidAmount, lang)
                                : formatCurrency(item.expectedAmount, lang)}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-center font-bold">
                              {item.isPaid ? (
                                <span className="text-emerald-700">
                                  {tr('পরিশোধিত', 'Paid')}
                                  {item.latestTx ? ` (${localizeDateStr(item.latestTx.paymentDate, lang)})` : ''}
                                </span>
                              ) : (
                                <span className="text-rose-700">{tr('অপরিশোধিত', 'Unpaid')}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <div className="mt-6 flex justify-between items-end text-[11px] font-bold border-t border-slate-300 pt-3">
                    <span>
                      {tr('পৃষ্ঠা', 'Page')} {formatNumberByLang(pIdx + 1, lang)} /{' '}
                      {formatNumberByLang(paginatedStatusPages.length, lang)}
                    </span>
                    <div className="flex gap-10">
                      <span className="border-t border-slate-400 pt-1 px-3">
                        {tr('হিসাবরক্ষক / ক্যাশিয়ার', 'Accountant')}
                      </span>
                      <span className="border-t border-slate-400 pt-1 px-3">
                        {tr('মুহতামিম / অধ্যক্ষ', 'Principal / Muhtamim')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
