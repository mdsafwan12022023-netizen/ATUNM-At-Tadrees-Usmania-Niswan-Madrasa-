import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Laptop,
  Loader2,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { ERP_BUILD_TAG } from '../buildInfo';
import { useErp } from '../context/ErpContext';
import { LanguageCode } from '../types/erp';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import {
  ApkPackagingError,
  downloadAndroidApkKit,
  downloadDirectAndroidApk,
  downloadWindowsDesktopKit,
} from '../utils/appPackager';

interface PWAInstallButtonProps {
  lang?: LanguageCode;
  className?: string;
}

type TargetCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'latest' }
  | { status: 'outdated'; remoteTag?: string }
  | { status: 'unreachable' };

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ className = '' }) => {
  const { tr } = useErp();
  const { isInstallable, isInstalled, isIOS, isEmbeddedIframe, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'android' | 'desktop'>(isIOS ? 'android' : 'desktop');
  const [targetUrl, setTargetUrl] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  const [downloadingWin, setDownloadingWin] = useState(false);
  const [buildingApk, setBuildingApk] = useState(false);
  const [downloadingKit, setDownloadingKit] = useState(false);
  const [refreshingCache, setRefreshingCache] = useState(false);
  const [targetCheck, setTargetCheck] = useState<TargetCheckState>({ status: 'idle' });
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(
    null
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!showModal) return;
    const clean = targetUrl.trim().replace(/\/+$/, '');
    if (!clean || !/^https?:\/\//i.test(clean)) {
      setTargetCheck({ status: 'idle' });
      return;
    }

    let cancelled = false;
    setTargetCheck({ status: 'checking' });

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`${clean}/api/version?t=${Date.now()}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(4500),
        });
        if (cancelled) return;
        if (!res.ok) {
          setTargetCheck({ status: 'outdated' });
          return;
        }
        const data = (await res.json()) as { buildTag?: string };
        if (cancelled) return;
        if (data.buildTag === ERP_BUILD_TAG) {
          setTargetCheck({ status: 'latest' });
        } else {
          setTargetCheck({ status: 'outdated', remoteTag: data.buildTag });
        }
      } catch {
        if (!cancelled) {
          setTargetCheck({ status: 'unreachable' });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showModal, targetUrl]);

  // Suppress button automatically when running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const buttonLabel = tr('অ্যাপ ইনস্টল', 'Install App');

  const handleOpenModal = () => {
    if (typeof window !== 'undefined' && !targetUrl) {
      setTargetUrl(window.location.origin);
    }
    setStatusMsg(null);
    setShowModal(true);
  };

  const handleDirectInstall = async () => {
    const accepted = await install();
    if (accepted) {
      setShowModal(false);
    }
  };

  const handleForceCacheRefresh = async () => {
    setRefreshingCache(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } finally {
      window.location.reload();
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl.trim());
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleDownloadDirectApk = async () => {
    setBuildingApk(true);
    setStatusMsg(null);
    try {
      await downloadDirectAndroidApk(targetUrl);
      setStatusMsg({
        type: 'ok',
        text: tr(
          'আসল Madrasa-ERP.apk ফাইল ডাউনলোড সম্পন্ন হয়েছে! এখন এটি ফোনের স্টোরেজে সেভ করে সরাসরি ইনস্টল ও যেকোনো ডিভাইসে শেয়ার করতে পারবেন।',
          'Madrasa-ERP.apk downloaded! Save it to Android storage to install directly or share with any device.'
        ),
      });
    } catch (err) {
      if (err instanceof ApkPackagingError && err.code === 'URL_NOT_PUBLIC') {
        setStatusMsg({
          type: 'warn',
          text: tr(
            'এই লিংকে সরাসরি .APK তৈরি করা যাচ্ছে না। পাবলিক ওয়েবসাইট লিংক উপরে দিয়ে আবার চেষ্টা করুন।',
            'Unable to generate .APK from this link. Paste the published HTTPS link above and try again.'
          ),
        });
      } else {
        setStatusMsg({
          type: 'err',
          text:
            err instanceof Error
              ? err.message
              : tr('.APK তৈরি ব্যর্থ হয়েছে।', 'Failed to generate .APK file.'),
        });
      }
    } finally {
      setBuildingApk(false);
    }
  };

  const handleDownloadWindowsKit = async () => {
    setDownloadingWin(true);
    setStatusMsg(null);
    try {
      await downloadWindowsDesktopKit(targetUrl);
      setStatusMsg({
        type: 'ok',
        text: tr(
          'উইন্ডোজ গ্রাফিক্যাল ইনস্টলার ডাউনলোড হয়েছে! ফাইলটি আনজিপ করে "Madrasa-ERP-Setup.hta" ডাবল-ক্লিক করুন — পুরনো ক্যাশ ক্লিয়ার করে সর্বশেষ ভার্সন ডেস্কটপে ইনস্টল হবে।',
          'Windows GUI Installer downloaded! Extract the ZIP and double-click "Madrasa-ERP-Setup.hta" to install with fresh cache.'
        ),
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : tr('প্যাকেজ তৈরি ব্যর্থ হয়েছে।', 'Failed to generate package.'),
      });
    } finally {
      setDownloadingWin(false);
    }
  };

  const handleDownloadAndroidKit = async () => {
    setDownloadingKit(true);
    setStatusMsg(null);
    try {
      await downloadAndroidApkKit(targetUrl);
      setStatusMsg({
        type: 'ok',
        text: tr(
          'অ্যান্ড্রয়েড প্রজেক্ট ফাইল (ZIP) ডাউনলোড সম্পন্ন হয়েছে।',
          'Android project archive downloaded.'
        ),
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : tr('প্যাকেজ তৈরি ব্যর্থ হয়েছে।', 'Failed to generate package.'),
      });
    } finally {
      setDownloadingKit(false);
    }
  };

  const modalContent = showModal ? (
    <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-teal-800 to-emerald-800 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="App Icon"
              className="w-11 h-11 rounded-xl border border-white/25 shadow-sm shrink-0 bg-white p-0.5 object-contain"
            />
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">
                {tr('অ্যাপ ইনস্টল ও ডাউনলোড', 'Install & Download App')}
              </h3>
              <p className="text-xs text-teal-100 truncate">
                {tr(
                  'সরাসরি Android .APK ও Windows ডেস্কটপ ইনস্টলার',
                  'Direct Android .APK & Windows Desktop installer'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(false)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Direct 1-click native PWA install if supported */}
          {isInstallable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5">
              <div className="flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">
                  {tr(
                    'এই ডিভাইসে ১ ক্লিকেই (কোনো ফাইল বা টার্মিনাল ছাড়াই) সরাসরি ইনস্টল করুন!',
                    'Install directly onto this device in 1 click (no extra files or terminal)!'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDirectInstall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 text-xs font-bold shadow-sm transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {tr('সরাসরি ইনস্টল করুন (১ ক্লিক)', 'Install Directly (1-Click)')}
              </button>
            </div>
          )}

          {/* Embedded iframe notice */}
          {!isInstallable && isEmbeddedIframe && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 p-3.5 text-xs">
              <p className="text-amber-900 dark:text-amber-200 flex-1 min-w-[220px]">
                {tr(
                  'ব্রাউজার থেকে সরাসরি ১-ক্লিক ইনস্টল করতে পূর্ণ ট্যাবে খুলুন, অথবা নিচ থেকে .APK বা ডেস্কটপ ইনস্টলার ডাউনলোড করুন।',
                  'Open in a full browser tab for 1-click install, or download the Android .APK / Windows Desktop installer below.'
                )}
              </p>
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 font-semibold shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {tr('নতুন ট্যাবে খুলুন', 'Open Full Tab')}
              </a>
            </div>
          )}

          {/* Target App URL bar + Live Sync Diagnostic */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {tr('অ্যাপ ওয়েব লিংক', 'App URL')}
              </label>
              {typeof window !== 'undefined' && targetUrl !== window.location.origin && (
                <button
                  type="button"
                  onClick={() => setTargetUrl(window.location.origin)}
                  className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  {tr('বর্তমান লিংক বসান', 'Use Current URL')}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0"
              >
                {copiedUrl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedUrl ? tr('কপি হয়েছে', 'Copied') : tr('কপি', 'Copy')}
              </button>
            </div>

            {targetCheck.status === 'latest' && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {tr('সর্বশেষ সংস্করণ সক্রিয় আছে ✓', 'Latest version is active ✓')}
              </div>
            )}
            {targetCheck.status === 'outdated' && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                {tr(
                  'সতর্কতা: এই লিংকটি এখনো হালনাগাদ করা হয়নি। ইনস্টল করার আগে অ্যাপটি আপডেট করুন।',
                  'Warning: This URL is running an older version. Please update before installing.'
                )}
              </div>
            )}
            {targetCheck.status === 'unreachable' && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                {tr(
                  'ব্রাউজারে পূর্ণ ট্যাবে খুলে সরাসরি ইনস্টল করুন, অথবা পাবলিক ওয়েবসাইট লিংক ব্যবহার করুন।',
                  'Open in a full browser tab to install directly, or use a published HTTPS URL.'
                )}
              </div>
            )}
          </div>

          {/* Two Platform Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab('android');
                setStatusMsg(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                activeTab === 'android'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>{tr('অ্যান্ড্রয়েড (.APK ডাউনলোড)', 'Android (.APK Download)')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('desktop');
                setStatusMsg(null);
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                activeTab === 'desktop'
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Laptop className="w-4 h-4 shrink-0" />
              <span>{tr('ডেস্কটপ (Windows সেটআপ)', 'Desktop (Windows Setup)')}</span>
            </button>
          </div>

          {activeTab === 'android' ? (
            <div className="space-y-3">
              {/* Direct .APK Cloud Compile & Download */}
              <div className="rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/50 dark:bg-teal-950/25 p-4 space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-teal-950 dark:text-teal-100">
                    {tr(
                      'সরাসরি .APK ফাইল তৈরি ও ডাউনলোড করুন',
                      'Build & Download Signed .APK'
                    )}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {tr(
                      'উপরে পাবলিক HTTPS লিংক দিয়ে নিচের বাটনে ক্লিক করলে সরাসরি Madrasa-ERP.apk ডাউনলোড হবে।',
                      'Enter the published HTTPS link above and click below to download Madrasa-ERP.apk directly.'
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={buildingApk}
                  onClick={handleDownloadDirectApk}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white py-3 px-4 text-xs font-bold shadow-sm transition-colors"
                >
                  {buildingApk ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {buildingApk
                    ? tr(
                        'ক্লাউড সার্ভারে .APK কম্পাইল হচ্ছে (৩০–৬০ সেকেন্ড)...',
                        'Compiling Madrasa-ERP.apk in Cloud (30-60s)...'
                      )
                    : tr('সরাসরি Madrasa-ERP.apk ডাউনলোড করুন', 'Download Madrasa-ERP.apk Directly')}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-200/70 dark:border-teal-800/50 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    {tr('অথবা অনলাইনে কাস্টমাইজ করে নিতে চাইলে:', 'Or customize package options online:')}
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href="https://www.pwabuilder.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      PWABuilder
                    </a>
                    <span className="text-slate-400">·</span>
                    <button
                      type="button"
                      disabled={downloadingKit}
                      onClick={handleDownloadAndroidKit}
                      className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:underline disabled:opacity-50"
                    >
                      <FolderArchive className="w-3 h-3" />
                      {tr('প্রজেক্ট সোর্স (.ZIP)', 'Source Kit (.ZIP)')}
                    </button>
                  </div>
                </div>
              </div>

              {/* iOS Safari Helper */}
              {isIOS && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {tr('আইফোন / আইপ্যাড (iOS Safari)', 'iPhone / iPad (iOS Safari)')}
                  </p>
                  <p className="flex flex-wrap items-center gap-1">
                    <Share className="w-3.5 h-3.5 inline" />
                    <span>
                      {tr(
                        'Safari টুলবারের Share বাটনে ট্যাপ করে Add to Home Screen চাপুন।',
                        'Tap Share in Safari and choose Add to Home Screen.'
                      )}
                    </span>
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Primary 1-Click Live Desktop Install Card */}
              {isEmbeddedIframe && !isInstallable && (
                <div className="rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-teal-950 dark:text-teal-100">
                        {tr(
                          'পদ্ধতি ১: সরাসরি ব্রাউজার থেকে ডেস্কটপ অ্যাপ ইনস্টল',
                          'Method 1: Direct Browser Desktop App'
                        )}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {tr(
                          'নিচের বাটনে ক্লিক করে পূর্ণ ব্রাউজার উইন্ডোতে খুলুন এবং ১-ক্লিকে সরাসরি অ্যাপটি ইনস্টল করুন।',
                          'Open in a full browser window and use "Install Directly (1-Click)" to install the app.'
                        )}
                      </p>
                    </div>
                  </div>
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white py-2.5 px-4 text-xs font-bold shadow-sm transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {tr('পূর্ণ উইন্ডোতে খুলে ১-ক্লিকে ইনস্টল করুন', 'Open Full Window for 1-Click Install')}
                  </a>
                </div>
              )}

              {/* Method 2: Windows Graphical Desktop Installer (.ZIP) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-white dark:bg-slate-900">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {tr(
                        'পদ্ধতি ২: Windows ডেস্কটপ সেটআপ (.ZIP)',
                        'Method 2: Windows Desktop Setup (.ZIP)'
                      )}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {tr(
                        'ফাইলটি আনজিপ করে "Madrasa-ERP-Setup.hta" ডাবল-ক্লিক করলে ডেস্কটপ ও স্টার্ট মেনুতে অ্যাপটি ইনস্টল হবে।',
                        'Extract the ZIP and double-click "Madrasa-ERP-Setup.hta" to install the standalone desktop app.'
                      )}
                    </p>
                  </div>
                </div>

                {targetCheck.status === 'outdated' && (
                  <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                    {tr(
                      'সতর্কতা: উপরের লিংকটিতে এখনো পুরনো সংস্করণ রয়েছে। আগে সাইটটি আপডেট করুন অথবা পদ্ধতি ১ ব্যবহার করুন।',
                      'Warning: The URL above is running an older version. Update the published link first or use Method 1.'
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={downloadingWin}
                  onClick={handleDownloadWindowsKit}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-teal-700 dark:hover:bg-teal-800 disabled:opacity-60 text-white py-3 px-4 text-xs font-bold shadow-sm transition-colors"
                >
                  {downloadingWin ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {downloadingWin
                    ? tr('উইন্ডোজ সেটআপ প্যাকেজ তৈরি হচ্ছে...', 'Building Windows Setup Package...')
                    : tr('উইন্ডোজ ডেস্কটপ সেটআপ ডাউনলোড (.ZIP)', 'Download Windows Desktop Setup (.ZIP)')}
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed flex items-start gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : statusMsg.type === 'warn'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshingCache}
              onClick={handleForceCacheRefresh}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingCache ? 'animate-spin' : ''}`} />
              {tr('ক্যাশ ক্লিয়ার ও রিফ্রেশ', 'Clear Cache & Reload')}
            </button>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              {tr('বন্ধ করুন', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={handleOpenModal}
        className={`erp-hover-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
          isInstallable
            ? 'bg-teal-700 hover:bg-teal-800 text-white shadow-sm'
            : 'border border-teal-600/40 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60'
        } ${className}`}
        title={buttonLabel}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      {typeof document !== 'undefined' && modalContent ? createPortal(modalContent, document.body) : null}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang?: LanguageCode; pendingCount?: number }> = ({
  pendingCount = 0,
}) => {
  const { tr } = useErp();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-400/40">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {pendingCount > 0
          ? tr(
              `অফলাইন মোড — ${pendingCount}টি পরিবর্তন সংরক্ষিত (ইন্টারনেট পেলে অটো সিঙ্ক হবে)`,
              `Offline Mode — ${pendingCount} change(s) queued for auto-sync`
            )
          : tr(
              'অফলাইন মোড — সংরক্ষিত ডেটা ও অফলাইন এন্ট্রি সক্রিয়',
              'Offline Mode — Cached data & offline entry active'
            )}
      </span>
    </div>
  );
};
