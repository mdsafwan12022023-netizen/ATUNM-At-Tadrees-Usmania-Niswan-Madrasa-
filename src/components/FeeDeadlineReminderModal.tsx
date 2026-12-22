import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  Phone,
  Search,
  User,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  DEFAULT_FEE_TYPES,
  evaluateFeeDeadlineRule,
  FeeDeadlineEvaluationResult,
} from '../data/curriculumDefaults';
import { FeeDeadlineRule } from '../types/erp';
import {
  formatCurrency,
  formatNumberByLang,
  localizeMonthLabel,
  transliterateBnToEn,
} from '../utils/imageAndExport';

export interface FeeCollectionPrefill {
  studentDocId: string;
  feeTypeId?: string;
  paymentMonth?: string;
  paymentYear?: string;
}

interface FeeDeadlineReminderModalProps {
  rulesToDisplay: FeeDeadlineRule[];
  isManualPreview?: boolean;
  onDismissForToday: () => void;
  onCloseOnly: () => void;
  onCollectFeeForStudent: (prefill: FeeCollectionPrefill) => void;
  onOpenStudentProfile: (studentDocId: string) => void;
  onOpenFeeReportTracker: (ruleId?: string) => void;
}

export const FeeDeadlineReminderModal: React.FC<FeeDeadlineReminderModalProps> = ({
  rulesToDisplay,
  isManualPreview = false,
  onDismissForToday,
  onCloseOnly,
  onCollectFeeForStudent,
  onOpenStudentProfile,
  onOpenFeeReportTracker,
}) => {
  const { settings, students, feeTransactions, tr, lang } = useErp();

  const evaluatedList = useMemo(() => {
    return rulesToDisplay.map((rule) => ({
      rule,
      evalResult: evaluateFeeDeadlineRule({
        students,
        feeTransactions,
        feeConfig: settings.feeConfig,
        rule,
      }),
    }));
  }, [rulesToDisplay, students, feeTransactions, settings.feeConfig]);

  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    () => evaluatedList[0]?.rule.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [classSubFilter, setClassSubFilter] = useState('all');

  const activeEntry: { rule: FeeDeadlineRule; evalResult: FeeDeadlineEvaluationResult } | undefined =
    useMemo(() => {
      return (
        evaluatedList.find((item) => item.rule.id === selectedRuleId) || evaluatedList[0]
      );
    }, [evaluatedList, selectedRuleId]);

  if (!activeEntry) return null;

  const { rule, evalResult } = activeEntry;
  const { unpaidList, paidList, targetStudents, totalUnpaidEstimatedAmount, windowInfo } =
    evalResult;

  const feeTypeObj = DEFAULT_FEE_TYPES.find((f) => f.id === rule.feeType);
  const feeTypeName = feeTypeObj
    ? tr(feeTypeObj.nameBn, feeTypeObj.nameEn)
    : rule.feeType === 'all'
    ? tr('সকল ফি', 'All Fees')
    : rule.feeType;

  const targetClassObj = settings.classes.find((c) => c.id === rule.classId);
  const classNameLabel =
    rule.classId === 'all'
      ? tr('সকল শ্রেণি', 'All Classes')
      : targetClassObj
      ? tr(targetClassObj.nameBn, targetClassObj.nameEn)
      : rule.classId;

  const filteredUnpaid = unpaidList.filter((item) => {
    const s = item.student;
    if (classSubFilter !== 'all' && s.classId !== classSubFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.nameBn.toLowerCase().includes(q) ||
      s.nameEn.toLowerCase().includes(q) ||
      s.studentId.toLowerCase().includes(q) ||
      s.rollNumber.toLowerCase().includes(q) ||
      (s.fatherPhone || '').toLowerCase().includes(q) ||
      (s.guardianPhone || '').toLowerCase().includes(q)
    );
  });

  const isOverdue = windowInfo.state === 'overdue';

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/65 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Alert Header */}
        <div
          className={`p-4 sm:p-5 text-white flex items-start justify-between gap-3 ${
            isOverdue
              ? 'bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600'
              : 'bg-gradient-to-r from-amber-600 via-amber-500 to-teal-700'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
              {isOverdue ? (
                <AlertTriangle className="w-6 h-6 text-white" />
              ) : (
                <BellRing className="w-6 h-6 text-white animate-pulse" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-black/25 text-[11px] font-bold">
                  {isOverdue
                    ? tr(
                        `সময়সীমা অতিক্রান্ত (${formatNumberByLang(windowInfo.daysOverdue, lang)} দিন)`,
                        `Overdue by ${windowInfo.daysOverdue} day(s)`
                      )
                    : windowInfo.state === 'active_window'
                    ? tr(
                        `চলমান আদায় সময়সীমা (বাকি ${formatNumberByLang(windowInfo.daysLeft, lang)} দিন)`,
                        `Active Window (${windowInfo.daysLeft} day(s) left)`
                      )
                    : tr('নোটিশ প্রিভিউ', 'Notice Preview')}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/20 text-[11px] font-semibold">
                  {tr(
                    `তারিখ: ${formatNumberByLang(windowInfo.dueStartDay, lang)}–${formatNumberByLang(windowInfo.dueEndDay, lang)} তারিখ`,
                    `Window: Day ${windowInfo.dueStartDay}–${windowInfo.dueEndDay}`
                  )}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold mt-1 leading-snug truncate">
                {rule.title ||
                  `${feeTypeName} — ${
                    rule.month === 'all'
                      ? tr('সকল মাস', 'All Months')
                      : localizeMonthLabel(rule.month, lang)
                  }`}
              </h2>
              <p className="text-xs text-white/90 mt-0.5">
                {classNameLabel} · {feeTypeName} ·{' '}
                {rule.month === 'all'
                  ? tr('সকল মাস', 'All Months')
                  : localizeMonthLabel(rule.month, lang)}{' '}
                (
                {rule.session === 'all'
                  ? tr('সকল সেশন', 'All Sessions')
                  : formatNumberByLang(rule.session, lang)}
                )
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={isManualPreview ? onCloseOnly : onDismissForToday}
            className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white shrink-0"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Rule Switcher when multiple rules have unpaid alerts */}
        {evaluatedList.length > 1 && (
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
            {evaluatedList.map(({ rule: r, evalResult: er }) => {
              const selected = r.id === rule.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRuleId(r.id);
                    setClassSubFilter('all');
                    setSearchQuery('');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 border transition-colors ${
                    selected
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span>{r.title}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                      selected ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {formatNumberByLang(er.unpaidList.length, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Notice Note + KPI Strip + Search */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900">
          {rule.noticeNote && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <CalendarClock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{rule.noticeNote}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] text-slate-500">{tr('মোট শিক্ষার্থী', 'Target Students')}</p>
              <p className="text-base font-bold tabular-nums">{formatNumberByLang(targetStudents.length, lang)}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">{tr('পরিশোধ করেছে', 'Paid')}</p>
              <p className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatNumberByLang(paidList.length, lang)} {tr('জন', '')}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <p className="text-[11px] text-rose-700 dark:text-rose-300">{tr('বকেয়া / দেয়নি', 'Unpaid')}</p>
              <p className="text-base font-bold tabular-nums text-rose-700 dark:text-rose-300">
                {formatNumberByLang(unpaidList.length, lang)} {tr('জন', '')}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <p className="text-[11px] text-amber-800 dark:text-amber-300">{tr('আনুমানিক বকেয়া', 'Est. Receivable')}</p>
              <p className="text-base font-bold tabular-nums text-amber-800 dark:text-amber-300">
                {formatCurrency(totalUnpaidEstimatedAmount, lang)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr('নাম, আইডি, রোল বা মোবাইল নম্বর দিয়ে খুঁজুন...', 'Search by name, ID, roll or phone...')}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            {rule.classId === 'all' && (
              <select
                value={classSubFilter}
                onChange={(e) => setClassSubFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="all">{tr('সকল শ্রেণি', 'All Classes')}</option>
                {settings.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tr(c.nameBn, c.nameEn)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Unpaid Students Cards List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-white dark:bg-slate-900">
          {filteredUnpaid.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {unpaidList.length === 0
                  ? tr('আলহামদুলিল্লাহ! এই তালিকাভুক্ত সকল শিক্ষার্থীর ফি পরিশোধিত।', 'All target students have paid this fee!')
                  : tr('অনুসন্ধানের সাথে মিলছে এমন কোনো শিক্ষার্থী পাওয়া যায়নি।', 'No matching unpaid students found.')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredUnpaid.map((item) => {
                const s = item.student;
                const displayPhone = s.fatherPhone || s.guardianPhone || s.motherPhone || s.studentPhone;
                return (
                  <div
                    key={s.id}
                    className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 hover:border-rose-300 dark:hover:border-rose-700 transition-all flex items-center gap-3"
                  >
                    {/* Student Photo */}
                    <button
                      type="button"
                      onClick={() => {
                        onCloseOnly();
                        onOpenStudentProfile(s.id);
                      }}
                      className="w-14 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0 flex items-center justify-center hover:ring-2 hover:ring-teal-500 transition"
                      title={tr('প্রোফাইল দেখুন', 'View Profile')}
                    >
                      {s.photoDataUrl ? (
                        <img
                          src={s.photoDataUrl}
                          alt={s.nameBn}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-7 h-7 text-slate-400" />
                      )}
                    </button>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onCloseOnly();
                            onOpenStudentProfile(s.id);
                          }}
                          className="text-left font-bold text-sm text-slate-900 dark:text-slate-100 hover:text-teal-700 truncate"
                        >
                          {tr(s.nameBn, transliterateBnToEn(s.nameEn || s.nameBn))}
                        </button>
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold tabular-nums shrink-0">
                          {formatCurrency(item.expectedAmount, lang)}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tr('আইডি:', 'ID:')} <span className="font-mono font-semibold">{formatNumberByLang(s.studentId, lang)}</span> ·{' '}
                        {tr('রোল:', 'Roll:')} {formatNumberByLang(s.rollNumber || '-', lang)} ·{' '}
                        {tr(s.classNameBn, transliterateBnToEn(s.classNameEn || s.classNameBn))}
                      </p>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {tr('পিতা:', 'Father:')} {tr(s.fatherNameBn, transliterateBnToEn(s.fatherNameEn || s.fatherNameBn))}
                        {displayPhone ? (
                          <span className="inline-flex items-center gap-0.5 ml-2 text-teal-700 dark:text-teal-400 font-medium">
                            <Phone className="w-3 h-3 inline" /> {formatNumberByLang(displayPhone, lang)}
                          </span>
                        ) : null}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onCollectFeeForStudent({
                              studentDocId: s.id,
                              feeTypeId: rule.feeType === 'all' ? 'monthly_fee' : rule.feeType,
                              paymentMonth: rule.month === 'all' ? undefined : rule.month,
                              paymentYear: rule.session === 'all' ? undefined : rule.session,
                            })
                          }
                          className="erp-hover-btn px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          {tr('ফি আদায় করুন', 'Collect Fee')}
                        </button>

                        {item.hasPendingOnline && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                            {tr('অনলাইন পেমেন্ট অপেক্ষমাণ', 'Online Pending')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {tr(
              'এই বকেয়া তালিকা প্রতিদিন প্রথমবার অ্যাপ ওপেন করার সময় স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।',
              'This unpaid reminder appears automatically once per day when opening the app.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenFeeReportTracker(rule.id)}
              className="erp-hover-btn px-3.5 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {tr('সম্পূর্ণ তালিকা ও PDF ডাউনলোড', 'Full List & PDF Export')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={isManualPreview ? onCloseOnly : onDismissForToday}
              className="erp-hover-btn px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
            >
              {isManualPreview
                ? tr('বন্ধ করুন', 'Close')
                : tr('আজকের মতো বন্ধ রাখুন', 'Dismiss for Today')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
