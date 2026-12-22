import React, { useState } from 'react';
import { Building2, Upload, CheckCircle2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { InstitutionInfo } from '../types/erp';
import { compressImageFile } from '../utils/imageAndExport';
import { MadrasaLogoMark } from './SplashScreen';
import { LanguageSelector } from './LanguageSelector';

export const InitialSetupWizard: React.FC = () => {
  const { institution, saveInstitution, lang, tr } = useErp();
  const [form, setForm] = useState<InstitutionInfo>({ ...institution });
  const [saving, setSaving] = useState(false);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 320, 0.85);
    setForm((prev) => ({ ...prev, logoDataUrl: compressed }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveInstitution({ ...form, setupCompleted: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-8 flex items-center justify-center">
      <form
        onSubmit={handleSubmit}
        className="max-w-4xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">
                {tr('প্রতিষ্ঠান সেটআপ', 'Institution Setup')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr(
                  'এই তথ্যগুলো সকল ডকুমেন্ট, রশিদ ও সনদে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।',
                  'These details automatically populate all official forms, receipts, and certificates.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSelector />
            <MadrasaLogoMark logoDataUrl={form.logoDataUrl} size={52} />
            <label className="cursor-pointer px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              {tr('লোগো আপলোড', 'Upload Logo')}
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠানের নাম (বাংলা) *', 'Institution Name (Bangla) *')}
            </label>
            <input
              required
              value={form.nameBn}
              onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠানের নাম (ইংরেজি) *', 'Institution Name (English) *')}
            </label>
            <input
              required
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠানের আরবি নাম', 'Institution Arabic Name')}
            </label>
            <input
              value={form.arabicName || ''}
              onChange={(e) => setForm({ ...form, arabicName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">
              {tr('পূর্ণ ঠিকানা *', 'Full Address *')}
            </label>
            <input
              required
              value={lang === 'bn' ? form.addressBn : form.addressEn}
              onChange={(e) =>
                setForm(
                  lang === 'bn'
                    ? { ...form, addressBn: e.target.value }
                    : { ...form, addressEn: e.target.value }
                )
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠার সাল', 'Established Year')}
            </label>
            <input
              value={form.estYear}
              onChange={(e) => setForm({ ...form, estYear: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('নিবন্ধন নম্বর', 'Registration Number')}
            </label>
            <input
              value={form.regNo}
              onChange={(e) => setForm({ ...form, regNo: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠান কোড নম্বর', 'EIIN Number')}
            </label>
            <input
              value={form.eiin}
              onChange={(e) => setForm({ ...form, eiin: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('যোগাযোগ নম্বর', 'Contact Phone')}
            </label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠাতা ও পরিচালকের নাম', 'Founder & Director Name')}
            </label>
            <input
              value={form.founderName}
              onChange={(e) => setForm({ ...form, founderName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('মুহতামিমের নাম', 'Principal (Muhtamim) Name')}
            </label>
            <input
              value={form.muhtamimName}
              onChange={(e) => setForm({ ...form, muhtamimName: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('প্রতিষ্ঠানের ধরন', 'Institution Type')}
            </label>
            <input
              value={lang === 'bn' ? form.typeBn : form.typeEn}
              onChange={(e) =>
                setForm(
                  lang === 'bn'
                    ? { ...form, typeBn: e.target.value }
                    : { ...form, typeEn: e.target.value }
                )
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="erp-hover-btn px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center gap-2 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving
              ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
              : tr('সেটআপ সম্পন্ন করে ড্যাশবোর্ডে যান', 'Complete Setup & Open Dashboard')}
          </button>
        </div>
      </form>
    </div>
  );
};
