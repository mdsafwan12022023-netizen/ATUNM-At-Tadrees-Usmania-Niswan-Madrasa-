import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  Users,
  Banknote,
  FileSpreadsheet,
  CalendarCheck,
  BarChart3,
  ClipboardEdit,
  Award,
  Megaphone,
  Wallet,
  FolderOpen,
  Settings as SettingsIcon,
  Search,
  Home,
  UserCheck,
  UserX,
  Clock,
  TrendingUp,
  TrendingDown,
  AreaChart as AreaChartIcon,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useErp } from '../context/ErpContext';
import { NavRoute } from '../types/erp';
import {
  formatCurrency,
  formatNumberByLang,
  localizeDateStr,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { MadrasaLogoMark } from './SplashScreen';

interface DashboardViewProps {
  onNavigate: (route: NavRoute, studentDocId?: string) => void;
}

function formatYearMonthLabel(ym: string, lang: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return formatNumberByLang(ym, lang);
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const dt = new Date(year, Math.max(0, monthIdx), 1);
  try {
    const locale =
      lang === 'bn' ? 'bn-BD' : lang === 'en' ? 'en-US' : lang;
    return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(dt);
  } catch {
    return formatNumberByLang(ym, lang);
  }
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    institution,
    settings,
    students,
    feeTransactions,
    financialEntries,
    attendance,
    notices,
    guardianRequests,
    examinations,
    t,
    tr,
    lang,
  } = useErp();

  const primaryColor = settings.themeConfig?.primaryColor || '#0f766e';
  const expenseColor = '#e11d48';

  const [globalQuery, setGlobalQuery] = useState('');
  const [chartMode, setChartMode] = useState<'bar' | 'area'>('bar');

  const activeStudentsList = useMemo(() => students.filter((s) => !s.isDeleted), [students]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' });
  const currentYear = String(new Date().getFullYear());

  const stats = useMemo(() => {
    const total = activeStudentsList.length;
    const active = activeStudentsList.filter((s) => s.status === 'active').length;
    const inactive = activeStudentsList.filter((s) => s.status === 'inactive').length;
    const residential = activeStudentsList.filter((s) => s.residenceType === 'residential').length;
    const nonResidential = activeStudentsList.filter((s) => s.residenceType === 'non_residential').length;

    const todayAtt = attendance.filter((a) => !a.isDeleted && a.date === todayStr);
    const todayPresent = todayAtt.filter((a) => a.status === 'present').length;
    const todayAbsent = todayAtt.filter((a) => a.status === 'absent').length;

    const validFin = financialEntries.filter((f) => !f.isDeleted);
    const totalIncome = validFin.filter((f) => f.type === 'income').reduce((s, f) => s + (f.amount || 0), 0);
    const totalExpense = validFin.filter((f) => f.type === 'expense').reduce((s, f) => s + (f.amount || 0), 0);
    const currentBalance = totalIncome - totalExpense;

    const validFees = feeTransactions.filter((f) => !f.isDeleted);
    const monthFees = validFees.filter(
      (f) => f.status === 'completed' && f.paymentMonth === currentMonth && f.paymentYear === currentYear
    );
    const monthCollection = monthFees.reduce((s, f) => s + (f.paidAmount || 0), 0);
    const monthDue = validFees
      .filter((f) => f.status === 'completed')
      .reduce((s, f) => s + (f.remainingDue || 0), 0);
    const pendingPayments = validFees.filter((f) => f.status === 'pending').length;

    return {
      total,
      active,
      inactive,
      residential,
      nonResidential,
      todayPresent,
      todayAbsent,
      totalIncome,
      totalExpense,
      currentBalance,
      monthCollection,
      monthDue,
      pendingPayments,
    };
  }, [activeStudentsList, attendance, financialEntries, feeTransactions, todayStr, currentMonth, currentYear]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    const validFin = financialEntries.filter((f) => !f.isDeleted);
    validFin.forEach((f) => {
      const m = f.date.slice(0, 7) || currentYear;
      const prev = map.get(m) || { month: m, income: 0, expense: 0 };
      if (f.type === 'income') prev.income += f.amount;
      else prev.expense += f.amount;
      map.set(m, prev);
    });
    const list = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
    if (list.length === 0) {
      return [{ month: todayStr.slice(0, 7), income: 0, expense: 0 }];
    }
    return list;
  }, [financialEntries, todayStr, currentYear]);

  const surplusRatio =
    stats.totalIncome > 0
      ? Math.round(((stats.totalIncome - stats.totalExpense) / stats.totalIncome) * 100)
      : 0;

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return activeStudentsList
      .filter(
        (s) =>
          s.nameBn.toLowerCase().includes(q) ||
          s.nameEn.toLowerCase().includes(q) ||
          s.studentId.toLowerCase().includes(q) ||
          s.fatherNameBn.toLowerCase().includes(q) ||
          s.fatherPhone.includes(q)
      )
      .slice(0, 6);
  }, [globalQuery, activeStudentsList]);

  const quickActions: Array<{ id: NavRoute; label: string; icon: React.ElementType; color: string }> = [
    { id: 'admission', label: t('admission'), icon: UserPlus, color: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50' },
    { id: 'students', label: t('students'), icon: Users, color: 'text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50' },
    { id: 'fee_collection', label: t('feeCollection'), icon: Banknote, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50' },
    { id: 'fee_report', label: t('feeReport'), icon: FileSpreadsheet, color: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50' },
    { id: 'attendance', label: t('attendance'), icon: CalendarCheck, color: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50' },
    { id: 'attendance_report', label: t('attendanceReport'), icon: BarChart3, color: 'text-orange-700 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50' },
    { id: 'exams_input', label: t('examsInput'), icon: ClipboardEdit, color: 'text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50' },
    { id: 'exams_report', label: t('examsReport'), icon: Award, color: 'text-violet-700 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50' },
    { id: 'notices', label: t('notices'), icon: Megaphone, color: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50' },
    { id: 'finance', label: t('finance'), icon: Wallet, color: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50' },
    { id: 'documents', label: t('documents'), icon: FolderOpen, color: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50' },
    { id: 'settings', label: t('settings'), icon: SettingsIcon, color: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800' },
  ];

  const pendingGuardianReqs = guardianRequests.filter((r) => r.status === 'pending').length;

  const renderFinancialTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ value?: unknown; dataKey?: unknown; name?: unknown }>;
    label?: string | number;
  }) => {
    if (!active || !payload || payload.length === 0) return null;
    const incVal = Number(payload.find((p) => p.dataKey === 'income')?.value ?? 0);
    const expVal = Number(payload.find((p) => p.dataKey === 'expense')?.value ?? 0);
    const netVal = incVal - expVal;

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl px-3.5 py-2.5 text-xs min-w-[190px] space-y-1.5">
        <p className="font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1">
          {formatYearMonthLabel(String(label || ''), lang)}
        </p>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600 dark:text-slate-300">{t('totalIncome')}</span>
          <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrency(incVal, lang)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-600 dark:text-slate-300">{t('totalExpense')}</span>
          <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {formatCurrency(expVal, lang)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {tr('নিট উদ্বৃত্ত', 'Net Balance')}
          </span>
          <span
            className={`font-bold tabular-nums ${
              netVal >= 0 ? 'text-teal-700 dark:text-teal-300' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(netVal, lang)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Institution Header Banner */}
      <section className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={64} className="shrink-0" />
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {tr(institution.nameBn, institution.nameEn || transliterateBnToEn(institution.nameBn))}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {tr(institution.addressBn, institution.addressEn || transliterateBnToEn(institution.addressBn))}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{t('estYear')}: {formatNumberByLang(institution.estYear, lang)}</span>
              <span>·</span>
              <span>{t('regNo')}: {formatNumberByLang(institution.regNo, lang)}</span>
              <span>·</span>
              <span>
                {t('eiinNo')}:{' '}
                {formatNumberByLang(
                  institution.eiin.replace('Pending', tr('প্রক্রিয়াধীন', 'Pending')),
                  lang
                )}
              </span>
              <span>·</span>
              <span>
                {t('founderDirector')}:{' '}
                {tr(institution.founderName, transliterateBnToEn(institution.founderName))}
              </span>
            </div>
          </div>
        </div>

        {/* Global Quick Search */}
        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          {searchResults.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg z-30 divide-y divide-slate-100 dark:divide-slate-800">
              {searchResults.map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setGlobalQuery('');
                    onNavigate('student_profile', st.id);
                  }}
                  className="w-full px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold truncate">
                    {tr(st.nameBn, st.nameEn || transliterateBnToEn(st.nameBn))}
                  </span>
                  <span className="font-mono text-slate-500 shrink-0">{formatNumberByLang(st.studentId, lang)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Pending Action Alerts */}
      {(pendingGuardianReqs > 0 || stats.pendingPayments > 0) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pendingGuardianReqs > 0 && (
            <button
              onClick={() => onNavigate('guardian_requests')}
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-left flex items-center justify-between hover:bg-amber-100/70 transition-colors"
            >
              <div>
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {tr('অভিভাবক লগইন অনুমোদনের আবেদন', 'Pending Guardian Approvals')}
                </p>
                <p className="text-sm font-bold text-amber-950 dark:text-amber-100 mt-0.5 tabular-nums">
                  {formatNumberByLang(pendingGuardianReqs, lang)} {tr('টি নতুন আবেদন অপেক্ষমাণ', 'pending requests')}
                </p>
              </div>
              <Clock className="w-5 h-5 text-amber-600" />
            </button>
          )}
          {stats.pendingPayments > 0 && (
            <button
              onClick={() => onNavigate('fee_report')}
              className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-left flex items-center justify-between hover:bg-sky-100/70 transition-colors erp-hover-card"
            >
              <div>
                <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">{t('pendingPayments')}</p>
                <p className="text-sm font-bold text-sky-950 dark:text-sky-100 mt-0.5 tabular-nums">
                  {formatNumberByLang(stats.pendingPayments, lang)} {tr('টি অনলাইন পেমেন্ট যাচাই বাকি', 'online payments awaiting review')}
                </p>
              </div>
              <Banknote className="w-5 h-5 text-sky-600" />
            </button>
          )}
        </section>
      )}

      {/* 13 Live Statistics Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
        {[
          { label: t('totalStudents'), val: formatNumberByLang(stats.total, lang), icon: Users, accent: 'text-slate-900 dark:text-white' },
          { label: t('activeStudents'), val: formatNumberByLang(stats.active, lang), icon: UserCheck, accent: 'text-emerald-600 dark:text-emerald-400' },
          { label: t('inactiveStudents'), val: formatNumberByLang(stats.inactive, lang), icon: UserX, accent: 'text-rose-600 dark:text-rose-400' },
          { label: t('todayPresent'), val: formatNumberByLang(stats.todayPresent, lang), icon: CalendarCheck, accent: 'text-teal-600 dark:text-teal-400' },
          { label: t('todayAbsent'), val: formatNumberByLang(stats.todayAbsent, lang), icon: Clock, accent: 'text-amber-600 dark:text-amber-400' },
          { label: t('totalIncome'), val: formatCurrency(stats.totalIncome, lang), icon: TrendingUp, accent: 'text-emerald-600 dark:text-emerald-400' },
          { label: t('totalExpense'), val: formatCurrency(stats.totalExpense, lang), icon: TrendingDown, accent: 'text-rose-600 dark:text-rose-400' },
          { label: t('currentBalance'), val: formatCurrency(stats.currentBalance, lang), icon: Wallet, accent: 'text-teal-700 dark:text-teal-300' },
          { label: t('monthFeeCollection'), val: formatCurrency(stats.monthCollection, lang), icon: Banknote, accent: 'text-sky-600 dark:text-sky-400' },
          { label: t('monthFeeDue'), val: formatCurrency(stats.monthDue, lang), icon: FileSpreadsheet, accent: 'text-amber-600 dark:text-amber-400' },
          { label: t('pendingPayments'), val: formatNumberByLang(stats.pendingPayments, lang), icon: Clock, accent: 'text-indigo-600 dark:text-indigo-400' },
          { label: t('residentialStudents'), val: formatNumberByLang(stats.residential, lang), icon: Home, accent: 'text-teal-600 dark:text-teal-400' },
          { label: t('nonResidentialStudents'), val: formatNumberByLang(stats.nonResidential, lang), icon: Users, accent: 'text-slate-700 dark:text-slate-300' },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="glass-surface border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-2 erp-hover-card"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-tight">{item.label}</span>
                <Icon className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className={`text-lg sm:text-xl font-bold tabular-nums ${item.accent}`}>{item.val}</p>
            </div>
          );
        })}
      </section>

      {/* 12 Quick Actions Grid */}
      <section className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <h2 className="text-base font-bold mb-4">{t('quickActions')}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                onClick={() => onNavigate(act.id)}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600 dark:hover:border-teal-500 active:scale-[0.98] transition-all flex flex-col items-center text-center gap-2.5 erp-hover-card"
              >
                <div className={`p-2.5 rounded-xl ${act.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold leading-snug">{act.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Financial Overview Analytics Panel + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          {/* Header & Segmented Chart Mode Switcher */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white tracking-tight">
                {t('financialOverview')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {formatNumberByLang(examinations.length, lang)} {tr('টি পরীক্ষা', 'Exams')} ·{' '}
                {formatNumberByLang(notices.filter((n) => !n.isDeleted).length, lang)} {tr('টি নোটিশ', 'Notices')} ·{' '}
                {tr('সর্বশেষ ৬ মাস', 'Last 6 Months')}
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  chartMode === 'bar'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                {tr('তুলনামূলক বার', 'Monthly Bars')}
              </button>
              <button
                type="button"
                onClick={() => setChartMode('area')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  chartMode === 'area'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <AreaChartIcon className="w-3.5 h-3.5" />
                {tr('প্রবাহ গ্রাফ', 'Cashflow Trend')}
              </button>
            </div>
          </div>

          {/* Executive 3-Column Telemetry Strip (Single-elevation, flat hairline dividers, zero pill clutter) */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 py-3">
            <div className="pr-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{t('totalIncome')}</span>
              </div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatCurrency(stats.totalIncome, lang)}
              </p>
            </div>
            <div className="px-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <TrendingDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="truncate">{t('totalExpense')}</span>
              </div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
                {formatCurrency(stats.totalExpense, lang)}
              </p>
            </div>
            <div className="pl-3">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Wallet className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="truncate">{tr('নিট উদ্বৃত্ত', 'Net Surplus')}</span>
              </div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(stats.currentBalance, lang)}{' '}
                <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  ({formatNumberByLang(surplusRatio, lang)}%)
                </span>
              </p>
            </div>
          </div>

          {/* Interactive Chart Surface */}
          <div className="h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bar' ? (
                <BarChart data={monthlyChartData} barGap={8} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="erpIncomeBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={primaryColor} stopOpacity={0.96} />
                      <stop offset="100%" stopColor="#14b8a6" stopOpacity={0.78} />
                    </linearGradient>
                    <linearGradient id="erpExpenseBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={expenseColor} stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#fb7185" stopOpacity={0.78} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.25)" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    dy={6}
                    tickFormatter={(v) => formatYearMonthLabel(String(v), lang)}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => formatNumberByLang(String(v), lang)}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 118, 110, 0.06)', radius: 8 }}
                    content={renderFinancialTooltip}
                  />
                  <Bar
                    dataKey="income"
                    name={t('totalIncome')}
                    fill="url(#erpIncomeBarGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="expense"
                    name={t('totalExpense')}
                    fill="url(#erpExpenseBarGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={44}
                  />
                </BarChart>
              ) : (
                <AreaChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="erpIncomeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={primaryColor} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={primaryColor} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="erpExpenseAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={expenseColor} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={expenseColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.25)" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    dy={6}
                    tickFormatter={(v) => formatYearMonthLabel(String(v), lang)}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => formatNumberByLang(String(v), lang)}
                  />
                  <Tooltip content={renderFinancialTooltip} />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name={t('totalIncome')}
                    stroke={primaryColor}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#erpIncomeAreaGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name={t('totalExpense')}
                    stroke={expenseColor}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#erpExpenseAreaGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Clean Legend Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <span className="w-3 h-1.5 rounded-sm bg-teal-600 inline-block" />
                {t('totalIncome')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <span className="w-3 h-1.5 rounded-sm bg-rose-500 inline-block" />
                {t('totalExpense')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
            >
              {tr('বিস্তারিত হিসাব দেখুন →', 'Open Full Ledger →')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-sm">{t('recentAdmissions')}</h3>
              <button onClick={() => onNavigate('students')} className="text-xs text-teal-700 dark:text-teal-400 hover:underline">
                {t('students')}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeStudentsList.slice(0, 4).map((st) => (
                <button
                  key={st.id}
                  onClick={() => onNavigate('student_profile', st.id)}
                  className="w-full py-2 flex items-center justify-between text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded px-1"
                >
                  <div>
                    <p className="text-xs font-semibold">
                      {tr(st.nameBn, st.nameEn || transliterateBnToEn(st.nameBn))}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {tr(st.classNameBn, st.classNameEn || transliterateBnToEn(st.classNameBn))} ·{' '}
                      {formatNumberByLang(st.studentId, lang)}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">{localizeDateStr(st.admissionDate, lang)}</span>
                </button>
              ))}
              {activeStudentsList.length === 0 && (
                <p className="text-xs text-slate-400 py-3">{t('noData')}</p>
              )}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-bold text-sm">{t('recentPayments')}</h3>
              <button onClick={() => onNavigate('fee_report')} className="text-xs text-teal-700 dark:text-teal-400 hover:underline">
                {t('feeReport')}
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feeTransactions.filter((f) => !f.isDeleted).slice(0, 4).map((tx) => (
                <div key={tx.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold">
                      {tr(tx.studentNameBn, tx.studentNameEn || transliterateBnToEn(tx.studentNameBn))}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {tr(tx.feeTypeLabelBn, tx.feeTypeLabelEn || tx.feeTypeLabelBn)} ·{' '}
                      {formatNumberByLang(tx.receiptNo, lang)}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(tx.paidAmount, lang)}
                  </span>
                </div>
              ))}
              {feeTransactions.filter((f) => !f.isDeleted).length === 0 && (
                <p className="text-xs text-slate-400 py-3">{t('noData')}</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
