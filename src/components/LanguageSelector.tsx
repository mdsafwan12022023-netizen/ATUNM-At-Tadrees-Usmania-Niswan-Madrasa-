import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Globe, Loader2, Search, Sparkles, Wifi, WifiOff, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  getWorldLanguageMeta,
  isLanguageCachedOffline,
  WORLD_LANGUAGES,
} from '../i18n/worldLanguages';
import { CountryFlagIcon } from './CountryFlagIcon';

interface LanguageSelectorProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  compact = true,
  className = '',
}) => {
  const {
    lang,
    setLanguage,
    translatingLanguage,
    isOnline,
    tr,
  } = useErp();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [customLangInput, setCustomLangInput] = useState('');
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const activeMeta = useMemo(() => getWorldLanguageMeta(lang), [lang]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current?.contains(e.target as Node) ||
        triggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        l.countryCode.toLowerCase().includes(q)
    );
  }, [search]);

  const handleSelect = async (code: string, customName?: string) => {
    setOpen(false);
    setSearch('');
    setCustomLangInput('');
    await setLanguage(code, customName);
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customLangInput.trim();
    if (!clean) return;
    // Check if matches any catalog language
    const matched = WORLD_LANGUAGES.find(
      (l) =>
        l.code.toLowerCase() === clean.toLowerCase() ||
        l.englishName.toLowerCase() === clean.toLowerCase() ||
        l.nativeName.toLowerCase() === clean.toLowerCase()
    );
    if (matched) {
      await handleSelect(matched.code);
      return;
    }
    const slug = clean.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 12) || `lang-${Date.now()}`;
    await handleSelect(slug, clean);
  };

  const modalContent = open ? (
    <div className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
      <div
        ref={dropdownRef}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <Globe className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                {tr('বিশ্ব ভাষা নির্বাচন করুন (পতাকাসহ)', 'Select Any World Language')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isOnline
                  ? tr(
                      'অনলাইনে যেকোনো ভাষায় সম্পূর্ণ অ্যাপ অনুবাদ হবে ও অফলাইনের জন্য সেভ থাকবে',
                      'Full app translates instantly online & caches for offline use'
                    )
                  : tr(
                      'অফলাইন মোড — সংরক্ষিত ভাষাগুলোতে তাৎক্ষণিক পরিবর্তন করা যাবে',
                      'Offline mode — cached languages switch instantaneously'
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr(
                'দেশ বা ভাষার নাম লিখুন (যেমন: Arabic, Urdu, Hindi, Malay, Turkish...)',
                'Search language or country (e.g. Arabic, Urdu, Turkish, French...)'
              )}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Custom World Language Input when Online */}
          <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={customLangInput}
              onChange={(e) => setCustomLangInput(e.target.value)}
              placeholder={tr(
                'তালিকার বাইরে অন্য কোনো ভাষা? এখানে নাম লিখুন (যেমন: Kurdish / Yoruba)',
                'Any other language? Type name (e.g. Kurdish, Tajik, Yoruba)...'
              )}
              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={!customLangInput.trim() || !isOnline}
              className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {tr('অনুবাদ', 'Translate')}
            </button>
          </form>
        </div>

        {/* Flag + Language Grid */}
        <div className="p-3.5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredLanguages.map((item) => {
            const isSelected = lang.toLowerCase() === item.code.toLowerCase();
            const cached = item.builtinOffline || isLanguageCachedOffline(item.code);
            const disabledOffline = !isOnline && !cached;

            return (
              <button
                key={item.code}
                type="button"
                disabled={disabledOffline}
                onClick={() => handleSelect(item.code)}
                className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/90 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100'
                    : disabledOffline
                    ? 'border-slate-200/70 dark:border-slate-800/70 opacity-50 cursor-not-allowed'
                    : 'border-slate-200 dark:border-slate-800 hover:border-teal-500 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CountryFlagIcon countryCode={item.countryCode} size={24} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{item.nativeName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.englishName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {cached ? (
                    <span
                      title={tr('অফলাইনে প্রস্তুত', 'Ready Offline')}
                      className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400"
                    >
                      {item.builtinOffline ? tr('অফলাইন', 'Offline') : tr('সংরক্ষিত', 'Cached')}
                    </span>
                  ) : (
                    <span
                      title={tr('অনলাইন অনুবাদ', 'Online Translate')}
                      className="text-[10px] text-slate-400 inline-flex items-center gap-0.5"
                    >
                      {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    </span>
                  )}
                  {isSelected && <Check className="w-4 h-4 text-teal-700 dark:text-teal-400" />}
                </div>
              </button>
            );
          })}
          {filteredLanguages.length === 0 && (
            <div className="sm:col-span-2 py-8 text-center text-xs text-slate-500">
              {tr(
                'তালিকায় পাওয়া যায়নি — উপরের বক্সে ভাষার নাম লিখে "অনুবাদ" চাপুন।',
                'Not in preset list — type the language name above and press Translate.'
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        disabled={Boolean(translatingLanguage)}
        className={`erp-hover-btn px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}
        title={tr('ভাষা পরিবর্তন করুন', 'Change Application Language')}
      >
        {translatingLanguage ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600 shrink-0" />
        ) : (
          <CountryFlagIcon countryCode={activeMeta.countryCode} size={compact ? 18 : 20} />
        )}
        <span className="max-w-[96px] truncate">
          {translatingLanguage ? tr('অনুবাদ হচ্ছে...', 'Translating...') : activeMeta.nativeName}
        </span>
        <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
      </button>

      {typeof document !== 'undefined' && modalContent ? createPortal(modalContent, document.body) : null}
    </>
  );
};
