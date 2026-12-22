import React, { useState } from 'react';
import { ShieldCheck, Users, Moon, Sun, Lock, CheckCircle2, Clock, AlertCircle, LogOut } from 'lucide-react';
import { useErp, AUTHORIZED_ADMIN_EMAIL } from '../context/ErpContext';
import { MadrasaLogoMark } from './SplashScreen';
import { PWAInstallButton } from './PWAInstallUI';
import { LanguageSelector } from './LanguageSelector';
import { formatNumberByLang, normalizeStudentId, transliterateBnToEn } from '../utils/imageAndExport';

export const AuthGate: React.FC = () => {
  const {
    institution,
    user,
    portalMode,
    setPortalMode,
    authChecking,
    authError,
    isOnline,
    signInAdminWithGoogle,
    signInGuardianWithGoogle,
    logoutUser,
    guardianRequests,
    submitGuardianRequest,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const [selectedTab, setSelectedTab] = useState<'admin' | 'guardian'>(
    portalMode === 'guardian' ? 'guardian' : 'admin'
  );
  const [studentId, setStudentId] = useState('');
  const [guardianName, setGuardianName] = useState(user?.displayName || '');
  const [relation, setRelation] = useState('Father');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', !isDark);
  };

  const handleSubmitGuardianRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId.trim() || !guardianName.trim() || !phone.trim()) {
      notify('error', tr('সকল আবশ্যক তথ্য পূরণ করুন।', 'Please fill all required fields.'));
      return;
    }
    setSubmitting(true);
    try {
      const normalizedId = normalizeStudentId(studentId);
      await submitGuardianRequest({
        studentId: normalizedId || studentId.trim(),
        guardianName: guardianName.trim(),
        relation: relation.trim(),
        phone: phone.trim(),
        note: note.trim(),
      });
      notify('success', t('pendingApprovalTitle'));
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  const myPendingReq = guardianRequests.find((r) => r.status === 'pending');
  const myRejectedReq = guardianRequests.find((r) => r.status === 'rejected');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top utility bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={36} className="shrink-0" />
            <span className="font-bold text-base truncate">
              {tr(institution.nameBn, transliterateBnToEn(institution.nameEn || institution.nameBn))}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton lang={lang} />
            <LanguageSelector />
            <button
              onClick={toggleTheme}
              aria-label={tr('থিম পরিবর্তন', 'Toggle theme')}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Sun className="w-4 h-4 hidden dark:block" />
              <Moon className="w-4 h-4 block dark:hidden" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Institutional Summary */}
          <div className="lg:col-span-5 bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-900 text-white rounded-2xl p-7 flex flex-col justify-between shadow-sm">
            <div>
              <div className="flex items-center gap-4 mb-6">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={64} />
                <div>
                  {institution.arabicName && <p className="text-xs text-teal-200 font-medium">{institution.arabicName}</p>}
                  <h1 className="text-xl font-bold leading-snug">
                    {tr(institution.nameBn, transliterateBnToEn(institution.nameEn || institution.nameBn))}
                  </h1>
                </div>
              </div>

              <div className="space-y-3 text-sm text-teal-50/90 border-t border-white/15 pt-5">
                <p>{tr(institution.addressBn, transliterateBnToEn(institution.addressEn || institution.addressBn))}</p>
                <p className="text-xs text-teal-200">
                  {t('estYear')}: {formatNumberByLang(institution.estYear, lang)} · {t('regNo')}: {formatNumberByLang(institution.regNo, lang)}
                </p>
                <p className="text-xs text-teal-200">
                  {tr(institution.typeBn, transliterateBnToEn(institution.typeEn || institution.typeBn))}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-white/15 space-y-2 text-xs text-teal-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t('authorizedAdminOnly')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-300 shrink-0" />
                <span>{t('guardianApplyDesc')}</span>
              </div>
            </div>
          </div>

          {/* Right Authentication Card */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-center shadow-sm">
            {/* Portal Selector Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setSelectedTab('admin');
                  setPortalMode('admin');
                }}
                className={`py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  selectedTab === 'admin'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                {t('adminPanel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTab('guardian');
                  setPortalMode('guardian');
                }}
                className={`py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  selectedTab === 'guardian'
                    ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                {t('guardianPanel')}
              </button>
            </div>

            {selectedTab === 'admin' ? (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-bold">{t('adminPanel')}</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {tr(
                      `শুধুমাত্র অনুমোদিত অ্যাডমিন (${AUTHORIZED_ADMIN_EMAIL}) গুগল একাউন্ট দিয়ে লগইন ও ক্লাউড সিঙ্ক করতে পারবেন।`,
                      `Only authorized Administrator (${AUTHORIZED_ADMIN_EMAIL}) can authenticate and sync institutional cloud records.`
                    )}
                  </p>
                </div>

                {authError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm space-y-1">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{authError}</span>
                    </div>
                    {authError.includes('unauthorized-domain') && (
                      <p className="text-xs pl-6 text-rose-600 dark:text-rose-400">
                        {tr(
                          'এই ডোমেইনটি সাইন-ইনের জন্য অনুমোদিত নয়। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
                          'This domain is not authorized for sign-in. Please contact the administrator.'
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                    <Lock className="w-3.5 h-3.5 text-teal-600" />
                    <span>{tr('সুরক্ষিত অ্যাকাউন্ট প্রবেশাধিকার', 'Verified Account Access')}</span>
                  </div>
                  <p>
                    {tr(
                      'শুধুমাত্র অনুমোদিত গুগল অ্যাকাউন্ট দিয়েই প্রতিষ্ঠানের ড্যাশবোর্ডে প্রবেশ করা যাবে।',
                      'Only authorized Google accounts can access institutional records.'
                    )}
                  </p>
                </div>

                {!isOnline && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
                    {tr(
                      'প্রথমবার লগইনের জন্য ইন্টারনেট সংযোগ প্রয়োজন; পরবর্তীতে অফলাইনেও কাজ করা যাবে।',
                      'Internet is required for the first sign-in; subsequent sessions work offline.'
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authChecking || !isOnline}
                  onClick={signInAdminWithGoogle}
                  className="w-full py-3 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-3 transition-colors"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#fff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" opacity="0.85" />
                    <path fill="#fff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" opacity="0.7" />
                    <path fill="#fff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" opacity="0.9" />
                  </svg>
                  {authChecking
                    ? t('loading')
                    : !isOnline
                    ? tr('প্রথম লগইনের জন্য ইন্টারনেট প্রয়োজন', 'Internet Required for First Login')
                    : t('signInWithGoogle')}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {!user ? (
                  <>
                    <div>
                      <h2 className="text-xl font-bold">{t('guardianPanel')}</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {tr(
                          'প্রথমে আপনার গুগল একাউন্ট দিয়ে পরিচয় যাচাই করুন, এরপর শিক্ষার্থীর আইডি দিয়ে অনুমোদনের আবেদন করুন।',
                          'First verify your identity with Google Sign-In, then submit your Student ID for Admin approval.'
                        )}
                      </p>
                    </div>
                    {authError && (
                      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm space-y-1">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                          <span>{authError}</span>
                        </div>
                        {authError.includes('unauthorized-domain') && (
                          <p className="text-xs pl-6 text-rose-600 dark:text-rose-400">
                            {tr(
                              'এই ডোমেইনটি সাইন-ইনের জন্য অনুমোদিত নয়। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।',
                              'This domain is not authorized for sign-in. Please contact the administrator.'
                            )}
                          </p>
                        )}
                      </div>
                    )}
                    {!isOnline && (
                      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
                        {tr(
                          'প্রথমবার লগইনের জন্য ইন্টারনেট সংযোগ প্রয়োজন; অনুমোদনের পর অফলাইনেও পোর্টাল ব্যবহার করা যাবে।',
                          'Internet is required for initial sign-in; once approved, you can open offline anytime.'
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={signInGuardianWithGoogle}
                      className="erp-hover-btn w-full py-3 px-5 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                    >
                      <Users className="w-4 h-4" />
                      {!isOnline
                        ? tr('প্রথম লগইনের জন্য ইন্টারনেট প্রয়োজন', 'Internet Required for First Login')
                        : `${t('signInWithGoogle')} — ${t('guardianPanel')}`}
                    </button>
                  </>
                ) : myPendingReq ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                      <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="font-semibold text-amber-900 dark:text-amber-200">{t('pendingApprovalTitle')}</h3>
                        <p className="text-sm text-amber-800 dark:text-amber-300 mt-1">{t('pendingApprovalDesc')}</p>
                        <p className="text-xs text-amber-700 dark:text-amber-400 mt-2 font-mono">
                          {t('studentIdLabel')}: {formatNumberByLang(myPendingReq.studentId, lang)} · {myPendingReq.guardianName}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={logoutUser}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {t('logout')}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitGuardianRequest} className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-bold">{t('guardianApplyTitle')}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={logoutUser}
                        className="text-xs text-rose-600 hover:underline flex items-center gap-1"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        {t('logout')}
                      </button>
                    </div>

                    {myRejectedReq && (
                      <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                        {tr(
                          `পূর্বের আবেদন (${myRejectedReq.studentId}) প্রত্যাখ্যান করা হয়েছে। সঠিক তথ্য দিয়ে পুনরায় আবেদন করুন।`,
                          `Previous request for ${myRejectedReq.studentId} was rejected. Please verify Student ID and retry.`
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">{t('studentIdLabel')} *</label>
                        <input
                          required
                          value={studentId}
                          onChange={(e) => setStudentId(e.target.value)}
                          placeholder={tr('যেমন: ২০২৬-০০১', 'ATUNM-2026-001')}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">{t('guardianNameLabel')} *</label>
                        <input
                          required
                          value={guardianName}
                          onChange={(e) => setGuardianName(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">{t('relationLabel')} *</label>
                        <select
                          value={relation}
                          onChange={(e) => setRelation(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="Father">{tr('পিতা', 'Father')}</option>
                          <option value="Mother">{tr('মাতা', 'Mother')}</option>
                          <option value="Legal Guardian">{tr('আইনি অভিভাবক', 'Legal Guardian')}</option>
                          <option value="Sibling">{tr('ভাই/বোন', 'Sibling')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">{t('phoneLabel')} *</label>
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={tr('০১৭XXXXXXXX', '017XXXXXXXX')}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {tr('অতিরিক্ত পরিচিতি (ঐচ্ছিক)', 'Verification Note (Optional)')}
                      </label>
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {submitting ? t('loading') : t('submitRequest')}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
