/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Banknote,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  Calendar,
  CalendarCheck,
  ClipboardEdit,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  RefreshCw,
  Settings as SettingsIcon,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ErpProvider, useErp } from './context/ErpContext';
import { evaluateFeeDeadlineRule } from './data/curriculumDefaults';
import { FeeDeadlineRule, NavRoute } from './types/erp';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MadrasaLogoMark, SplashScreen } from './components/SplashScreen';
import { AuthGate } from './components/AuthGate';
import { InitialSetupWizard } from './components/InitialSetupWizard';
import { GuardianPortal } from './components/GuardianPortal';
import { DashboardView } from './components/DashboardView';
import { AdmissionView } from './components/AdmissionView';
import { StudentsListView } from './components/StudentsListView';
import { StudentProfileView } from './components/StudentProfileView';
import { FeeCollectionView } from './components/FeeCollectionView';
import { FeeReportView } from './components/FeeReportView';
import { FinanceView } from './components/FinanceView';
import { AttendanceView } from './components/AttendanceView';
import { AttendanceReportView } from './components/AttendanceReportView';
import { ExamInputView } from './components/ExamInputView';
import { ExamReportView } from './components/ExamReportView';
import { QuestionBankView } from './components/QuestionBankView';
import {
  AcademicCalendarView,
  GuardianApprovalsView,
  NoticesView,
  RecycleBinView,
} from './components/NoticesAndApprovalsView';
import { DocumentsBrowserView } from './components/DocumentsBrowserView';
import { SettingsView } from './components/SettingsView';
import { DocPreviewType, DocumentCenterModal } from './components/DocumentCenterModal';
import { CallCenterOverlay } from './components/CallCenterOverlay';
import {
  FeeCollectionPrefill,
  FeeDeadlineReminderModal,
} from './components/FeeDeadlineReminderModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallUI';
import { LanguageSelector } from './components/LanguageSelector';
import { formatNumberByLang, transliterateBnToEn } from './utils/imageAndExport';

const ErpShell: React.FC = () => {
  const {
    authReady,
    user,
    portalMode,
    adminVerified,
    isOnline,
    syncStatus,
    pendingWriteCount,
    offlineGuardianApproved,
    institution,
    settings,
    saveSettings,
    students,
    guardianLinks,
    guardianRequests,
    feeTransactions,
    notifPermission,
    enableNotifications,
    logoutUser,
    toasts,
    dismissToast,
    notify,
    t,
    tr,
    lang,
  } = useErp();

  const [refreshingApp, setRefreshingApp] = useState(false);

  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [selectedStudentDocId, setSelectedStudentDocId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [docPreview, setDocPreview] = useState<{
    docType: DocPreviewType;
    payload: Record<string, unknown>;
  } | null>(null);

  const [feeCollectionPrefill, setFeeCollectionPrefill] = useState<FeeCollectionPrefill | null>(
    null
  );
  const [feeReportTab, setFeeReportTab] = useState<'ledger' | 'deadline_tracker'>('ledger');
  const [feeReportFocusedRuleId, setFeeReportFocusedRuleId] = useState<string | undefined>(
    undefined
  );
  const [autoFeeReminderOpen, setAutoFeeReminderOpen] = useState(false);
  const [manualFeePreviewRules, setManualFeePreviewRules] = useState<FeeDeadlineRule[] | null>(
    null
  );
  const autoReminderEvaluatedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1100);
    return () => clearTimeout(timer);
  }, []);

  const localTodayKey = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const activeAutoReminderRules = useMemo(() => {
    const rules = settings.feeDeadlineRules || [];
    return rules.filter((rule) => {
      if (!rule.enabled) return false;
      const res = evaluateFeeDeadlineRule({
        students,
        feeTransactions,
        feeConfig: settings.feeConfig,
        rule,
      });
      return res.windowInfo.shouldAutoRemind && res.unpaidList.length > 0;
    });
  }, [settings.feeDeadlineRules, settings.feeConfig, students, feeTransactions]);

  const totalUnpaidReminderAlerts = useMemo(() => {
    return activeAutoReminderRules.reduce((sum, rule) => {
      const res = evaluateFeeDeadlineRule({
        students,
        feeTransactions,
        feeConfig: settings.feeConfig,
        rule,
      });
      return sum + res.unpaidList.length;
    }, 0);
  }, [activeAutoReminderRules, students, feeTransactions, settings.feeConfig]);

  useEffect(() => {
    if (showSplash || !authReady || !adminVerified || !institution.setupCompleted || !user) return;
    if (autoReminderEvaluatedRef.current) return;
    if (activeAutoReminderRules.length === 0) return;

    const storageKey = `atunm_fee_daily_reminder_${user.uid}`;
    const lastDismissed = localStorage.getItem(storageKey);
    autoReminderEvaluatedRef.current = true;
    if (lastDismissed !== localTodayKey) {
      setAutoFeeReminderOpen(true);
    }
  }, [
    showSplash,
    authReady,
    adminVerified,
    institution.setupCompleted,
    user,
    activeAutoReminderRules.length,
    localTodayKey,
  ]);

  const handleDismissAutoReminderForToday = () => {
    if (user) {
      localStorage.setItem(`atunm_fee_daily_reminder_${user.uid}`, localTodayKey);
    }
    setAutoFeeReminderOpen(false);
  };

  const navigateTo = (nextRoute: NavRoute, studentDocId?: string) => {
    if (studentDocId) setSelectedStudentDocId(studentDocId);
    if (nextRoute !== 'fee_report') {
      setFeeReportFocusedRuleId(undefined);
    }
    setRoute(nextRoute);
    setMobileMenuOpen(false);
  };

  if (showSplash || !authReady) {
    return <SplashScreen institution={institution} />;
  }

  // Guardian approved check (supports offline re-entry after initial approval)
  const isApprovedGuardian =
    portalMode === 'guardian' &&
    user &&
    (guardianLinks.some((l) => l.status === 'active') ||
      guardianRequests.some((r) => r.status === 'approved') ||
      (!isOnline && offlineGuardianApproved));

  // Auth Gate
  if (!user || (!adminVerified && !isApprovedGuardian)) {
    return (
      <>
        <AuthGate />
        <OfflineIndicator lang={lang} pendingCount={pendingWriteCount} />
      </>
    );
  }

  // Guardian Read-Only Portal
  if (!adminVerified && isApprovedGuardian) {
    return (
      <>
        <GuardianPortal
          onOpenDocumentPreview={(docType, payload) => setDocPreview({ docType, payload })}
        />
        {docPreview && (
          <DocumentCenterModal
            docType={docPreview.docType}
            payload={docPreview.payload}
            onClose={() => setDocPreview(null)}
          />
        )}
        <CallCenterOverlay />
        <div className="no-print fixed bottom-6 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-emerald-700 text-white'
                  : toast.type === 'error'
                  ? 'bg-rose-700 text-white'
                  : 'bg-slate-800 text-white'
              }`}
            >
              <span>{toast.text}</span>
              <button onClick={() => dismissToast(toast.id)} className="opacity-80 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
        <OfflineIndicator lang={lang} pendingCount={pendingWriteCount} />
      </>
    );
  }

  // Initial Setup Wizard on first admin launch
  if (!institution.setupCompleted) {
    return (
      <>
        <InitialSetupWizard />
        <OfflineIndicator lang={lang} pendingCount={pendingWriteCount} />
      </>
    );
  }

  const pendingGuardianCount = guardianRequests.filter((r) => r.status === 'pending').length;
  const pendingFeeCount = feeTransactions.filter((f) => !f.isDeleted && f.status === 'pending').length;

  const navItems: Array<{ id: NavRoute; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { id: 'admission', label: t('admission'), icon: UserPlus },
    { id: 'students', label: t('students'), icon: Users },
    { id: 'fee_collection', label: t('feeCollection'), icon: Banknote },
    { id: 'fee_report', label: t('feeReport'), icon: FileSpreadsheet, badge: pendingFeeCount },
    { id: 'finance', label: t('finance'), icon: Wallet },
    { id: 'attendance', label: t('attendance'), icon: CalendarCheck },
    { id: 'attendance_report', label: t('attendanceReport'), icon: BarChart3 },
    { id: 'exams_input', label: t('examsInput'), icon: ClipboardEdit },
    { id: 'exams_report', label: t('examsReport'), icon: Award },
    { id: 'question_bank', label: t('questionBank'), icon: BookOpen },
    { id: 'documents', label: t('documents'), icon: FolderOpen },
    { id: 'notices', label: t('notices'), icon: Megaphone },
    { id: 'guardian_requests', label: t('guardianRequests'), icon: UserCheck, badge: pendingGuardianCount },
    { id: 'calendar', label: t('calendar'), icon: Calendar },
    { id: 'recycle_bin', label: t('recycleBin'), icon: Trash2 },
    { id: 'settings', label: t('settings'), icon: SettingsIcon },
  ];

  const isDark =
    settings.themeConfig.mode === 'dark' ||
    (settings.themeConfig.mode === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    saveSettings({
      ...settings,
      themeConfig: { ...settings.themeConfig, mode: isDark ? 'light' : 'dark' },
    });
  };

  const instDisplayName = tr(
    institution.nameBn,
    institution.nameEn || transliterateBnToEn(institution.nameBn)
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={40} className="shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-xs leading-snug truncate">
              {instDisplayName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{t('adminPanel')}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.id || (route === 'student_profile' && item.id === 'students');
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors erp-hover-btn ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {Boolean(item.badge && item.badge > 0) && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-white text-teal-800' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {formatNumberByLang(item.badge ?? 0, lang)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            onClick={logoutUser}
            className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            {t('logout')}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col z-10 shadow-xl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={34} />
                <span className="font-bold text-xs truncate">
                  {instDisplayName}
                </span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-white tabular-nums">
                        {formatNumberByLang(item.badge ?? 0, lang)}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={logoutUser}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                {t('logout')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base truncate">
                {navItems.find((n) => n.id === route)?.label || t('students')}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg ${
                isOnline
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                  : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {syncStatus === 'syncing'
                ? tr('সিঙ্ক হচ্ছে...', 'Syncing...')
                : isOnline
                ? tr('অনলাইন', 'Synced')
                : pendingWriteCount > 0
                ? tr(
                    `অফলাইন · পেন্ডিং (${formatNumberByLang(pendingWriteCount, lang)})`,
                    `Offline · Pending (${pendingWriteCount})`
                  )
                : tr('অফলাইন', 'Offline')}
            </span>

            {isOnline && (
              <button
                type="button"
                disabled={refreshingApp}
                onClick={async () => {
                  setRefreshingApp(true);
                  try {
                    if ('caches' in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    }
                    if ('serviceWorker' in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.update().catch(() => {})));
                    }
                    notify(
                      'info',
                      tr('সর্বশেষ আপডেট লোড হচ্ছে...', 'Loading latest update...')
                    );
                  } finally {
                    window.location.reload();
                  }
                }}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 erp-hover-btn"
                title={tr('আপডেট ও ক্যাশ রিফ্রেশ', 'Check update & refresh cache')}
                aria-label={tr('আপডেট রিফ্রেশ', 'Refresh app update')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingApp ? 'animate-spin' : ''}`} />
              </button>
            )}

            <PWAInstallButton lang={lang} />

            <button
              type="button"
              onClick={enableNotifications}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 erp-hover-btn ${
                notifPermission === 'granted'
                  ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                  : 'border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
              }`}
              title={tr('রিংটোন ও ব্যাকগ্রাউন্ড নোটিফিকেশন চালু করুন', 'Enable ringtone & background alerts')}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {notifPermission === 'granted'
                  ? tr('রিংটোন চালু', 'Alerts On')
                  : tr('অ্যালার্ট চালু করুন', 'Enable Alerts')}
              </span>
            </button>

            <LanguageSelector />

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 erp-hover-btn"
              aria-label={tr('থিম পরিবর্তন', 'Toggle theme')}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 relative erp-hover-btn"
                aria-label={tr('বিজ্ঞপ্তি', 'Notifications')}
              >
                <Bell className="w-4 h-4" />
                {pendingGuardianCount + pendingFeeCount + (activeAutoReminderRules.length > 0 ? 1 : 0) > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {formatNumberByLang(
                      pendingGuardianCount + pendingFeeCount + (activeAutoReminderRules.length > 0 ? 1 : 0),
                      lang
                    )}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-3 space-y-2 z-40 text-xs">
                  <p className="font-bold border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    {tr('অপেক্ষমাণ বিজ্ঞপ্তি', 'Action Queue')}
                  </p>
                  <button
                    onClick={() => {
                      setNotifOpen(false);
                      navigateTo('guardian_requests');
                    }}
                    className="w-full text-left p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                  >
                    <span>{t('guardianRequests')}</span>
                    <span className="font-bold tabular-nums">{formatNumberByLang(pendingGuardianCount, lang)}</span>
                  </button>
                  <button
                    onClick={() => {
                      setNotifOpen(false);
                      setFeeReportTab('ledger');
                      navigateTo('fee_report');
                    }}
                    className="w-full text-left p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex justify-between"
                  >
                    <span>{t('pendingPayments')}</span>
                    <span className="font-bold tabular-nums">{formatNumberByLang(pendingFeeCount, lang)}</span>
                  </button>
                  {activeAutoReminderRules.length > 0 && (
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        setManualFeePreviewRules(activeAutoReminderRules);
                      }}
                      className="w-full text-left p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 flex justify-between font-semibold"
                    >
                      <span>{tr('বকেয়া ফি রিমাইন্ডার তালিকা', 'Unpaid Fee Reminders')}</span>
                      <span className="font-bold tabular-nums">
                        {formatNumberByLang(totalUnpaidReminderAlerts, lang)}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Route View */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {route === 'dashboard' && <DashboardView onNavigate={navigateTo} />}
          {route === 'admission' && (
            <AdmissionView
              onAdmissionComplete={(st) => {
                setSelectedStudentDocId(st.id);
                setRoute('student_profile');
                setDocPreview({ docType: 'admission_form', payload: { student: st } });
              }}
            />
          )}
          {route === 'students' && (
            <StudentsListView
              onSelectStudent={(id) => navigateTo('student_profile', id)}
              onNavigate={navigateTo}
            />
          )}
          {route === 'student_profile' && (
            <StudentProfileView
              studentDocId={selectedStudentDocId}
              onBack={() => navigateTo('students')}
              onNavigate={navigateTo}
              onOpenDocumentPreview={(docType, payload) => setDocPreview({ docType, payload })}
            />
          )}
          {route === 'fee_collection' && (
            <FeeCollectionView
              preselectedStudentDocId={selectedStudentDocId}
              prefill={feeCollectionPrefill}
              onReceiptGenerated={(student, tx) =>
                setDocPreview({ docType: 'receipt', payload: { student, tx } })
              }
            />
          )}
          {route === 'fee_report' && (
            <FeeReportView
              initialTab={feeReportTab}
              focusedRuleId={feeReportFocusedRuleId}
              onOpenReceipt={(student, tx) =>
                setDocPreview({ docType: 'receipt', payload: { student, tx } })
              }
              onNavigateToCollect={(prefill) => {
                setFeeCollectionPrefill(prefill);
                navigateTo('fee_collection', prefill.studentDocId);
              }}
              onPreviewReminderRules={(rules) => setManualFeePreviewRules(rules)}
            />
          )}
          {route === 'finance' && <FinanceView />}
          {route === 'attendance' && <AttendanceView />}
          {route === 'attendance_report' && <AttendanceReportView />}
          {route === 'exams_input' && (
            <ExamInputView preselectedStudentDocId={selectedStudentDocId} />
          )}
          {route === 'exams_report' && (
            <ExamReportView
              onOpenMarksheet={(student, result) =>
                setDocPreview({ docType: 'marksheet', payload: { student, result } })
              }
            />
          )}
          {route === 'question_bank' && <QuestionBankView />}
          {route === 'documents' && (
            <DocumentsBrowserView
              onOpenDocumentPreview={(docType, payload) => setDocPreview({ docType, payload })}
              onNavigate={navigateTo}
            />
          )}
          {route === 'notices' && <NoticesView />}
          {route === 'guardian_requests' && <GuardianApprovalsView />}
          {route === 'calendar' && <AcademicCalendarView />}
          {route === 'recycle_bin' && <RecycleBinView />}
          {route === 'settings' && <SettingsView />}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 h-16">
          {[
            { id: 'dashboard' as NavRoute, label: t('dashboard'), icon: LayoutDashboard },
            { id: 'admission' as NavRoute, label: t('admission'), icon: UserPlus },
            { id: 'students' as NavRoute, label: t('students'), icon: Users },
            { id: 'fee_collection' as NavRoute, label: t('feeCollection'), icon: Banknote },
            { id: 'attendance' as NavRoute, label: t('attendance'), icon: CalendarCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                  active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Document Preview & Export Modal */}
      {docPreview && (
        <DocumentCenterModal
          docType={docPreview.docType}
          payload={docPreview.payload}
          onClose={() => setDocPreview(null)}
        />
      )}

      {/* Real-time Audio/Video & Auto Voice Call Overlay */}
      <CallCenterOverlay />

      {/* Daily Fee Deadline Unpaid Reminder Auto-Popup / Manual Preview */}
      {(manualFeePreviewRules || (autoFeeReminderOpen && activeAutoReminderRules.length > 0)) && (
        <FeeDeadlineReminderModal
          rulesToDisplay={manualFeePreviewRules || activeAutoReminderRules}
          isManualPreview={Boolean(manualFeePreviewRules)}
          onDismissForToday={handleDismissAutoReminderForToday}
          onCloseOnly={() => {
            setManualFeePreviewRules(null);
            setAutoFeeReminderOpen(false);
          }}
          onCollectFeeForStudent={(prefill) => {
            setManualFeePreviewRules(null);
            setAutoFeeReminderOpen(false);
            setFeeCollectionPrefill(prefill);
            navigateTo('fee_collection', prefill.studentDocId);
          }}
          onOpenStudentProfile={(studentDocId) => {
            setManualFeePreviewRules(null);
            setAutoFeeReminderOpen(false);
            navigateTo('student_profile', studentDocId);
          }}
          onOpenFeeReportTracker={(ruleId) => {
            setManualFeePreviewRules(null);
            setAutoFeeReminderOpen(false);
            setFeeReportTab('deadline_tracker');
            setFeeReportFocusedRuleId(ruleId);
            navigateTo('fee_report');
          }}
        />
      )}

      {/* Toast Stack */}
      <div className="no-print fixed bottom-20 lg:bottom-6 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-3 ${
              toast.type === 'success'
                ? 'bg-emerald-700 text-white'
                : toast.type === 'error'
                ? 'bg-rose-700 text-white'
                : 'bg-slate-800 text-white'
            }`}
          >
            <span>{toast.text}</span>
            <button onClick={() => dismissToast(toast.id)} className="opacity-80 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <OfflineIndicator lang={lang} pendingCount={pendingWriteCount} />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <ErpShell />
      </ErpProvider>
    </ErrorBoundary>
  );
}
