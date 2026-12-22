import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Megaphone,
  MessageCircle,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { Examination, NoticeRecord } from '../types/erp';
import {
  exportElementAsPng,
  exportElementsAsPdf,
  formatCurrency,
  formatNumberByLang,
  localizeDateStr,
  matchStudentById,
} from '../utils/imageAndExport';
import {
  GREGORIAN_MONTHS,
  WEEKDAYS_SHORT,
  generateLifetimeSessions,
  getTrilingualMonthDays,
  getTrilingualMonthHeaderSpan,
  toArDigits,
  toBnDigits,
} from '../utils/trilingualCalendar';
import { MadrasaLogoMark } from './SplashScreen';
import { ExamRoutineBuilderView } from './ExamRoutineBuilderView';

interface NoticeTemplateDef {
  id: string;
  labelBn: string;
  labelEn: string;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
}

const NOTICE_TEMPLATES: NoticeTemplateDef[] = [
  {
    id: 'monthly_fee',
    labelBn: 'মাসিক বেতন পরিশোধ',
    labelEn: 'Monthly Fee Reminder',
    titleBn: 'মাসিক বেতন পরিশোধের অনুরোধ',
    titleEn: 'Monthly Tuition Fee Reminder',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, আপনার সন্তান {studentName} (আইডি: {studentId}, শ্রেণি: {class})-এর চলতি মাসের বেতন পরিশোধের জন্য অনুরোধ করা হচ্ছে। বকেয়া পরিমাণ: {dueAmount}। তারিখ: {date}।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, kindly pay the monthly fee for {studentName} (ID: {studentId}, Class: {class}). Due amount: {dueAmount}. Date: {date}.',
  },
  {
    id: 'absent_alert',
    labelBn: 'অনুপস্থিতির সতর্কবার্তা',
    labelEn: 'Absent Alert',
    titleBn: 'শিক্ষার্থীর অনুপস্থিতির নোটিশ',
    titleEn: 'Student Absence Alert',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, আপনার সন্তান {studentName} (আইডি: {studentId}, শ্রেণি: {class}) আজ ({date}) মাদরাসায় অনুপস্থিত রয়েছে। অনুপস্থিতির কারণ জানাতে অনুরোধ করা হলো।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, {studentName} (ID: {studentId}, Class: {class}) is absent today ({date}). Please inform the Madrasa office.',
  },
  {
    id: 'exam_schedule',
    labelBn: 'পরীক্ষার সময়সূচী',
    labelEn: 'Exam Schedule',
    titleBn: 'আসন্ন পরীক্ষার সময়সূচী বিজ্ঞপ্তি',
    titleEn: 'Upcoming Examination Notice',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, {studentName} (শ্রেণি: {class})-এর আসন্ন পরীক্ষা আগামী {date} তারিখ থেকে শুরু হবে। সকল বকেয়া ({dueAmount}) পরিশোধ করে প্রবেশপত্র সংগ্রহ করার অনুরোধ রইলো।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, upcoming exams for {studentName} (Class: {class}) start on {date}. Please clear dues ({dueAmount}) and collect the Admit Card.',
  },
  {
    id: 'result_publish',
    labelBn: 'ফলাফল প্রকাশ',
    labelEn: 'Result Published',
    titleBn: 'পরীক্ষার ফলাফল প্রকাশিত হয়েছে',
    titleEn: 'Examination Results Published',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, {studentName} (আইডি: {studentId}, শ্রেণি: {class})-এর পরীক্ষার ফলাফল প্রকাশিত হয়েছে। অভিভাবক পোর্টাল থেকে মার্কশিট সংগ্রহ করতে পারবেন।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, examination results for {studentName} (ID: {studentId}, Class: {class}) are now published in the Guardian Portal.',
  },
  {
    id: 'holiday_notice',
    labelBn: 'ছুটির বিজ্ঞপ্তি',
    labelEn: 'Holiday Notice',
    titleBn: 'মাদরাসা ছুটির নোটিশ',
    titleEn: 'Madrasa Holiday Announcement',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, আগামী {date} তারিখ উপলক্ষে মাদরাসার সকল শ্রেণির পাঠদান বন্ধ থাকবে। যথাসময়ে শ্রেণি কার্যক্রম পুনরায় শুরু হবে ইনশাআল্লাহ।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, Madrasa classes will remain closed on {date} for scheduled holiday.',
  },
  {
    id: 'guardian_meeting',
    labelBn: 'অভিভাবক সমাবেশ',
    labelEn: 'Guardian Meeting',
    titleBn: 'অভিভাবক সমাবেশের আমন্ত্রণ',
    titleEn: 'Guardian Conference Invitation',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, {studentName} (শ্রেণি: {class})-এর পড়াশোনা ও আচরণগত অগ্রগতি নিয়ে আলোচনার জন্য আগামী {date} তারিখে অভিভাবক সমাবেশে উপস্থিত থাকার অনুরোধ করছি।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, you are invited to the Guardian Meeting on {date} to discuss progress of {studentName} (Class: {class}).',
  },
  {
    id: 'admission_confirm',
    labelBn: 'ভর্তি নিশ্চয়তা',
    labelEn: 'Admission Confirmation',
    titleBn: 'মাদরাসায় ভর্তি সম্পন্ন হয়েছে',
    titleEn: 'Admission Confirmed',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, আত-তাদরিস উসমানিয়া নিসওয়ান মাদরাসায় {studentName} (আইডি: {studentId}, শ্রেণি: {class})-এর ভর্তি সফলভাবে সম্পন্ন হয়েছে। তারিখ: {date}।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, admission of {studentName} (ID: {studentId}, Class: {class}) at At-Tadrees Usmania Niswan Madrasa is confirmed on {date}.',
  },
  {
    id: 'due_warning',
    labelBn: 'বকেয়া পরিশোধের জরুরি তাগিদ',
    labelEn: 'Due Fee Urgent Reminder',
    titleBn: 'বকেয়া বেতন পরিশোধের জরুরি বিজ্ঞপ্তি',
    titleEn: 'Urgent Fee Due Reminder',
    bodyBn:
      'আসসালামু আলাইকুম {guardianName}, {studentName} (আইডি: {studentId}, শ্রেণি: {class})-এর মোট বকেয়া {dueAmount} দ্রুত পরিশোধ করার জন্য বিশেষভাবে অনুরোধ করা হলো।',
    bodyEn:
      'Assalamu Alaikum {guardianName}, please clear the outstanding due of {dueAmount} for {studentName} (ID: {studentId}, Class: {class}) at your earliest convenience.',
  },
  {
    id: 'custom_notice',
    labelBn: 'কাস্টম বিজ্ঞপ্তি',
    labelEn: 'Custom Announcement',
    titleBn: 'গুরুত্বপূর্ণ বিজ্ঞপ্তি',
    titleEn: 'Important Announcement',
    bodyBn: '',
    bodyEn: '',
  },
];

export const NoticesView: React.FC = () => {
  const { settings, students, feeTransactions, notices, sendNotice, softDeleteRecord, user, t, tr, lang, notify } =
    useErp();

  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);

  const [templateId, setTemplateId] = useState(NOTICE_TEMPLATES[0].id);
  const [targetClassId, setTargetClassId] = useState('all');
  const [targetStudentDocId, setTargetStudentDocId] = useState('');
  const [title, setTitle] = useState(tr(NOTICE_TEMPLATES[0].titleBn, NOTICE_TEMPLATES[0].titleEn));
  const [body, setBody] = useState(tr(NOTICE_TEMPLATES[0].bodyBn, NOTICE_TEMPLATES[0].bodyEn));
  const [urgent, setUrgent] = useState(false);
  const [sending, setSending] = useState(false);

  const scopedStudents = useMemo(
    () => activeStudents.filter((s) => (targetClassId === 'all' ? true : s.classId === targetClassId)),
    [activeStudents, targetClassId]
  );

  const selectedStudent = useMemo(
    () => scopedStudents.find((s) => s.id === targetStudentDocId) || scopedStudents[0],
    [scopedStudents, targetStudentDocId]
  );

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const tpl = NOTICE_TEMPLATES.find((x) => x.id === id);
    if (!tpl) return;
    setTitle(tr(tpl.titleBn, tpl.titleEn));
    setBody(tr(tpl.bodyBn, tpl.bodyEn));
  };

  const resolveVariables = (raw: string, st = selectedStudent) => {
    const today = localizeDateStr(new Date().toISOString().slice(0, 10), lang);
    if (!st) {
      return raw
        .replace(/\{guardianName\}/g, tr('সম্মানিত অভিভাবক', 'Respected Guardian'))
        .replace(/\{studentName\}/g, tr('শিক্ষার্থী', 'Student'))
        .replace(/\{studentId\}/g, '-')
        .replace(/\{class\}/g, targetClassId === 'all' ? tr('সকল শ্রেণি', 'All Classes') : targetClassId)
        .replace(/\{dueAmount\}/g, formatCurrency(0, lang))
        .replace(/\{date\}/g, today);
    }
    const due = feeTransactions
      .filter((f) => !f.isDeleted && f.status === 'completed' && f.studentDocId === st.id)
      .reduce((sum, f) => sum + (f.remainingDue || 0), 0);

    return raw
      .replace(/\{guardianName\}/g, st.guardianName || (lang === 'bn' ? st.fatherNameBn : st.fatherNameEn || st.fatherNameBn) || tr('অভিভাবক', 'Guardian'))
      .replace(/\{studentName\}/g, lang === 'bn' ? st.nameBn : st.nameEn || st.nameBn)
      .replace(/\{studentId\}/g, formatNumberByLang(st.studentId, lang))
      .replace(/\{class\}/g, tr(st.classNameBn, st.classNameEn || st.classNameBn))
      .replace(/\{dueAmount\}/g, formatCurrency(due, lang))
      .replace(/\{date\}/g, today);
  };

  const resolvedPreview = resolveVariables(body);
  const rawPhone = (selectedStudent?.fatherPhone || selectedStudent?.guardianPhone || '').replace(/[^0-9]/g, '');
  const waPhone = rawPhone ? (rawPhone.startsWith('88') ? rawPhone : `88${rawPhone}`) : '';

  const handlePublish = async (via: 'portal' | 'whatsapp' | 'sms') => {
    if (!title.trim() || !resolvedPreview.trim()) {
      notify('error', tr('শিরোনাম ও বার্তা লিখুন।', 'Enter title and message body.'));
      return;
    }
    setSending(true);
    try {
      const rec: NoticeRecord = {
        id: `ntc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim(),
        body: resolvedPreview.trim(),
        messageType: templateId,
        targetClassId,
        ...(targetStudentDocId ? { targetStudentDocId } : {}),
        urgent,
        sentVia: via,
        createdBy: user?.email || 'Admin',
        createdAt: new Date().toISOString(),
        isDeleted: false,
      };
      await sendNotice(rec);
      notify('success', tr('নোটিশ প্রকাশিত ও সংরক্ষিত হয়েছে।', 'Notice published & saved.'));
    } finally {
      setSending(false);
    }
  };

  const viaLabel = (via: string) => {
    if (via === 'whatsapp') return tr('হোয়াটসঅ্যাপ', 'WHATSAPP');
    if (via === 'sms') return tr('এসএমএস', 'SMS');
    return tr('পোর্টাল', 'PORTAL');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('notices')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'প্রস্তুতকৃত টেমপ্লেট, স্বয়ংক্রিয় তথ্য সংযোজন এবং অভিভাবক পোর্টালে নোটিশ প্রেরণ',
            'Smart Notice Templates with dynamic student variables and WhatsApp / SMS / Portal dispatch'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr('বার্তা টেমপ্লেট', 'Template')}</label>
              <select
                value={templateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {NOTICE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tr(tpl.labelBn, tpl.labelEn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('className')}</label>
              <select
                value={targetClassId}
                onChange={(e) => {
                  setTargetClassId(e.target.value);
                  setTargetStudentDocId('');
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">{t('allClasses')}</option>
                {settings.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tr(c.nameBn, c.nameEn)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr('নির্দিষ্ট শিক্ষার্থী (ঐচ্ছিক)', 'Specific Student (Optional)')}
              </label>
              <select
                value={targetStudentDocId}
                onChange={(e) => setTargetStudentDocId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">{tr('সকল / শ্রেণিভিত্তিক', 'Broadcast to Scope')}</option>
                {scopedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'bn' ? s.nameBn : s.nameEn || s.nameBn} ({formatNumberByLang(s.studentId, lang)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{tr('নোটিশের শিরোনাম', 'Notice Title')}</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold">{tr('বার্তা', 'Message Body')}</label>
            </div>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
            <p className="text-[11px] font-bold text-slate-500 uppercase">
              {tr('চূড়ান্ত বার্তা প্রিভিউ', 'Live Variable Preview')}
            </p>
            <p className="text-xs whitespace-pre-wrap leading-relaxed">{resolvedPreview || '-'}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={urgent}
                onChange={(e) => setUrgent(e.target.checked)}
                className="w-4 h-4 rounded"
              />
              {tr('জরুরি নোটিশ হিসেবে চিহ্নিত করুন', 'Mark as Urgent Notice')}
            </label>

            <div className="flex flex-wrap gap-2">
              {waPhone && (
                <a
                  href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`${title}\n\n${resolvedPreview}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handlePublish('whatsapp')}
                  className="erp-hover-btn px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {tr('হোয়াটসঅ্যাপ', 'WhatsApp')}
                </a>
              )}
              {rawPhone && (
                <a
                  href={`sms:${rawPhone}?body=${encodeURIComponent(`${title}: ${resolvedPreview}`)}`}
                  onClick={() => handlePublish('sms')}
                  className="erp-hover-btn px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {tr('এসএমএস', 'SMS')}
                </a>
              )}
              <button
                type="button"
                disabled={sending}
                onClick={() => handlePublish('portal')}
                className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {t('sendNotice')}
              </button>
            </div>
          </div>
        </div>

        {/* Notice History */}
        <div className="lg:col-span-5 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-teal-600" />
              {tr('প্রকাশিত নোটিশ ইতিহাস', 'Published Notice History')}
            </h2>
            <span className="text-xs text-slate-400 tabular-nums">
              {formatNumberByLang(notices.filter((n) => !n.isDeleted).length, lang)}
            </span>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {notices
              .filter((n) => !n.isDeleted)
              .map((n) => (
                <div
                  key={n.id}
                  className="erp-hover-card p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-xs">
                      {n.urgent && (
                        <span className="text-rose-600 mr-1">
                          [{tr('জরুরি', 'URGENT')}]
                        </span>
                      )}
                      {n.title}
                    </h3>
                    <button
                      onClick={() => softDeleteRecord('notices', n.id, n.title)}
                      className="text-rose-500 hover:text-rose-700 shrink-0"
                      title={t('delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{n.body}</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {localizeDateStr(n.createdAt, lang)} · {tr('মাধ্যম:', 'via')} {viaLabel(n.sentVia)}
                  </p>
                </div>
              ))}
            {notices.filter((n) => !n.isDeleted).length === 0 && (
              <p className="text-center text-xs text-slate-400 py-8">{t('noData')}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GuardianApprovalsView: React.FC = () => {
  const { guardianRequests, guardianLinks, students, reviewGuardianRequest, t, tr, lang, notify } = useErp();
  const [manualMatchMap, setManualMatchMap] = useState<Record<string, string>>({});

  const pending = guardianRequests.filter((r) => r.status === 'pending');
  const reviewed = guardianRequests.filter((r) => r.status !== 'pending');
  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);

  const statusText = (s: string) => {
    return s === 'approved' ? tr('অনুমোদিত', 'APPROVED') : tr('প্রত্যাখ্যাত', 'REJECTED');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('guardianRequests')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'অভিভাবক পোর্টাল প্রবেশের আবেদন যাচাই করে অনুমোদন বা প্রত্যাখ্যান করুন',
            'Verify Guardian Portal access requests against Student IDs and approve or reject'
          )}
        </p>
      </div>

      {/* Pending Queue */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-sm flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-500" />
          {tr('অপেক্ষমাণ আবেদনসমূহ', 'Pending Approval Queue')} ({formatNumberByLang(pending.length, lang)})
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pending.map((req) => {
            const autoMatched = matchStudentById(activeStudents, req.studentId);
            const manualId = manualMatchMap[req.id];
            const matched =
              autoMatched || (manualId ? activeStudents.find((s) => s.id === manualId) : undefined);

            return (
              <div
                key={req.id}
                className="erp-hover-card p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm">{req.guardianName}</h3>
                    <p className="text-xs text-slate-500">
                      {req.relation} · {formatNumberByLang(req.phone, lang)} · {req.requesterEmail}
                    </p>
                    <p className="text-xs mt-1 text-teal-700 dark:text-teal-400 font-semibold">
                      {tr('আবেদনকৃত শিক্ষার্থী আইডি:', 'Requested Student ID:')}{' '}
                      {formatNumberByLang(req.studentId, lang)}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {localizeDateStr(req.createdAt, lang)}
                  </span>
                </div>

                {matched ? (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 text-xs">
                    {matched.photoDataUrl ? (
                      <img src={matched.photoDataUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold">
                        {(lang === 'bn' ? matched.nameBn : matched.nameEn || matched.nameBn).slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-emerald-900 dark:text-emerald-200 truncate">
                        {lang === 'bn' ? matched.nameBn : matched.nameEn || matched.nameBn}{' '}
                        <span className="font-mono text-[11px] opacity-80">
                          ({formatNumberByLang(matched.studentId, lang)})
                        </span>
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                        {tr(matched.classNameBn, matched.classNameEn)} · {t('fatherName')}:{' '}
                        {lang === 'bn' ? matched.fatherNameBn : matched.fatherNameEn || matched.fatherNameBn}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                    <p>
                      {tr(
                        'সতর্কতা: এই আইডির কোনো শিক্ষার্থী পাওয়া যায়নি। নিচে থেকে সঠিক শিক্ষার্থী নির্বাচন করতে পারেন:',
                        'Warning: No matching student found. You can manually pick the student below:'
                      )}
                    </p>
                    {activeStudents.length > 0 && (
                      <select
                        value={manualMatchMap[req.id] || ''}
                        onChange={(e) =>
                          setManualMatchMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                      >
                        <option value="">
                          {tr('-- ম্যানুয়ালি শিক্ষার্থী নির্বাচন করুন --', '-- Manually select student --')}
                        </option>
                        {activeStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {lang === 'bn' ? s.nameBn : s.nameEn || s.nameBn} ({formatNumberByLang(s.studentId, lang)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={async () => {
                      await reviewGuardianRequest(req, false);
                      notify('info', tr('আবেদন প্রত্যাখ্যান করা হয়েছে।', 'Request rejected.'));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    {t('reject')}
                  </button>
                  <button
                    disabled={!matched}
                    onClick={async () => {
                      await reviewGuardianRequest(req, true, matched?.id);
                      notify('success', tr('অভিভাবক অনুমোদন সম্পন্ন!', 'Guardian approved!'));
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t('approve')}
                  </button>
                </div>
              </div>
            );
          })}
          {pending.length === 0 && <p className="text-xs text-slate-400 py-4">{t('noData')}</p>}
        </div>
      </div>

      {/* Active Guardian Links & History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-teal-600" />
            {tr('সক্রিয় সংযুক্ত অভিভাবক', 'Active Linked Guardians')} (
            {formatNumberByLang(guardianLinks.length, lang)})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {guardianLinks.map((lk) => (
              <div key={lk.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">
                    {lk.guardianName} ({lk.relation})
                  </p>
                  <p className="text-slate-500">
                    {lk.guardianEmail} · {formatNumberByLang(lk.phone, lang)}
                  </p>
                </div>
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {formatNumberByLang(lk.studentId, lang)}
                </span>
              </div>
            ))}
            {guardianLinks.length === 0 && <p className="text-slate-400 py-4">{t('noData')}</p>}
          </div>
        </div>

        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-sm">{tr('আবেদনের ইতিহাস', 'Reviewed Requests')}</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {reviewed.slice(0, 12).map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {r.guardianName} · {formatNumberByLang(r.studentId, lang)}
                  </p>
                  <p className="text-slate-500">{r.requesterEmail}</p>
                </div>
                <span className={r.status === 'approved' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                  {statusText(r.status)}
                </span>
              </div>
            ))}
            {reviewed.length === 0 && <p className="text-slate-400 py-4">{t('noData')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   TRILINGUAL ACADEMIC CALENDAR STUDIO (Bangla + Arabic Hijri + English)
   + Admission Marketing Footer + App Download QR + High-Res PNG & PDF Export
   ============================================================================ */
export const AcademicCalendarView: React.FC = () => {
  const { institution, settings, examinations, saveExamination, softDeleteRecord, t, tr, lang, notify } = useErp();

  const [calendarSection, setCalendarSection] = useState<'calendar' | 'exam_routine'>('calendar');
  const currentGregYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentGregYear);
  const [viewMode, setViewMode] = useState<'full_year' | 'single_month'>('full_year');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [appQrUrl, setAppQrUrl] = useState('');
  const [exporting, setExporting] = useState(false);

  const posterRef = useRef<HTMLDivElement | null>(null);

  // Add event form
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [scheduleNote, setScheduleNote] = useState('');

  useEffect(() => {
    const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://attadrees.edu.bd';
    QRCode.toDataURL(appUrl, { width: 180, margin: 1 })
      .then(setAppQrUrl)
      .catch(() => {});
  }, []);

  const lifetimeYears = useMemo(
    () =>
      generateLifetimeSessions(settings.sessions, 2020, 20).map((y) => Number(y)).filter((n) => !Number.isNaN(n)),
    [settings.sessions]
  );

  const yearEvents = useMemo(
    () =>
      examinations
        .filter((ex) => !ex.isDeleted && ex.examDate.startsWith(String(selectedYear)))
        .sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [examinations, selectedYear]
  );

  const eventMap = useMemo(() => {
    const map = new Map<string, Examination[]>();
    examinations
      .filter((ex) => !ex.isDeleted)
      .forEach((ex) => {
        const list = map.get(ex.examDate) || [];
        list.push(ex);
        map.set(ex.examDate, list);
      });
    return map;
  }, [examinations]);

  const monthsToRender = useMemo(
    () => (viewMode === 'full_year' ? Array.from({ length: 12 }, (_, i) => i) : [selectedMonth]),
    [viewMode, selectedMonth]
  );

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameBn.trim() && !nameEn.trim()) return;
    const item: Examination = {
      id: `cal_${Date.now()}`,
      nameBn: nameBn.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameBn.trim(),
      session: String(examDate.slice(0, 4) || selectedYear),
      examDate,
      scheduleNote: scheduleNote.trim(),
      isDeleted: false,
      createdAt: new Date().toISOString(),
    };
    await saveExamination(item);
    setNameBn('');
    setNameEn('');
    setScheduleNote('');
    notify('success', tr('ইভেন্ট সংরক্ষিত হয়েছে।', 'Event saved.'));
  };

  const handleDownloadPosterPng = async () => {
    if (!posterRef.current) return;
    setExporting(true);
    try {
      await exportElementAsPng(
        posterRef.current,
        `Academic_Calendar_${selectedYear}${viewMode === 'single_month' ? `_${selectedMonth + 1}` : ''}.png`
      );
      notify('success', tr('ক্যালেন্ডার ছবি (পিএনজি) ডাউনলোড হয়েছে।', 'Calendar PNG downloaded!'));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPosterPdf = async () => {
    if (!posterRef.current) return;
    setExporting(true);
    try {
      await exportElementsAsPdf(
        [posterRef.current],
        `Academic_Calendar_${selectedYear}${viewMode === 'single_month' ? `_${selectedMonth + 1}` : ''}.pdf`,
        viewMode === 'single_month' ? 'landscape' : 'portrait'
      );
      notify('success', tr('ক্যালেন্ডার পিডিএফ ডাউনলোড হয়েছে।', 'Calendar PDF downloaded!'));
    } finally {
      setExporting(false);
    }
  };

  const activeClassesSummary = settings.classes
    .filter((c) => c.active)
    .map((c) => tr(c.nameBn, c.nameEn))
    .join(' · ');

  return (
    <div className="space-y-6">
      {/* Sub-Navigation: Trilingual Academic Calendar vs Exam Routine Builder Studio */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold">{t('calendar')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {calendarSection === 'exam_routine'
              ? tr(
                  'শ্রেণি ও বিষয় তালিকা অনুযায়ী পরীক্ষার রুটিন তৈরি, প্রিভিউ এডিট ও প্রিন্ট/পিডিএফ ডাউনলোড',
                  'Create exam routines from configured classes & subjects with editable premium preview'
                )
              : tr(
                  'আরবি (হিজরি), বাংলা (বঙ্গাব্দ) ও ইংরেজি সমন্বিত আজীবন একাডেমিক ক্যালেন্ডার ও ভর্তি ব্যানার',
                  'Lifetime Trilingual Academic Calendar (Gregorian, Bangla & Hijri) with Admission Poster & QR'
                )}
          </p>
        </div>

        <div className="flex p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold shadow-2xs">
          <button
            type="button"
            onClick={() => setCalendarSection('calendar')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors ${
              calendarSection === 'calendar'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{tr('একাডেমিক ক্যালেন্ডার', 'Academic Calendar')}</span>
          </button>
          <button
            type="button"
            onClick={() => setCalendarSection('exam_routine')}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-colors ${
              calendarSection === 'exam_routine'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{tr('পরীক্ষার রুটিন তৈরি', 'Exam Routine Builder')}</span>
          </button>
        </div>
      </div>

      {calendarSection === 'exam_routine' ? (
        <ExamRoutineBuilderView />
      ) : (
        <>
          {/* Calendar Year Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Lifetime Year Stepper */}
          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => Math.max(1950, y - 1))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={tr('পূর্বের বছর', 'Previous Year')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2 py-1.5 text-xs font-bold bg-transparent tabular-nums focus:outline-none"
            >
              {Array.from(new Set([...lifetimeYears, selectedYear]))
                .sort((a, b) => a - b)
                .map((yr) => (
                  <option key={yr} value={yr}>
                    {formatNumberByLang(yr, lang)}
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => Math.min(2150, y + 1))}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label={tr('পরবর্তী বছর', 'Next Year')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('full_year')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                viewMode === 'full_year' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('পূর্ণ বছর (১২ মাস)', 'Full Year (12 Months)')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single_month')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                viewMode === 'single_month' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr('একক মাস', 'Single Month')}
            </button>
          </div>

          {viewMode === 'single_month' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {GREGORIAN_MONTHS.map((m, idx) => (
                <option key={m.en} value={idx}>
                  {tr(m.bn, m.en)}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPosterPng}
            className="erp-hover-btn px-3.5 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 bg-white dark:bg-slate-900"
          >
            <Download className="w-3.5 h-3.5" />
            {t('downloadPng')}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPosterPdf}
            className="erp-hover-btn px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {t('downloadPdf')}
          </button>
        </div>

      {/* PRINTABLE / SHAREABLE TRILINGUAL CALENDAR POSTER */}
      <div className="overflow-x-auto pb-2">
        <div
          ref={posterRef}
          className="bg-white text-slate-900 mx-auto border-[3px] border-teal-800 rounded-2xl overflow-hidden shadow-md"
          style={{
            width: viewMode === 'full_year' ? '1060px' : '880px',
            fontFamily: 'var(--erp-font-family)',
          }}
        >
          {/* Poster Institution Header */}
          <div
            className="px-6 py-4 text-white flex items-center justify-between gap-4 border-b-4 border-amber-400"
            style={{
              background: `linear-gradient(120deg, ${settings.themeConfig?.primaryColor || '#0f766e'} 0%, ${settings.themeConfig?.secondaryColor || '#0369a1'} 100%)`,
            }}
          >
            <div className="flex items-center gap-4">
              <div className="bg-white p-1.5 rounded-2xl shadow-sm shrink-0">
                <MadrasaLogoMark logoDataUrl={institution.logoDataUrl} size={62} />
              </div>
              <div>
                <p className="text-sm font-bold text-amber-200 leading-tight">
                  {institution.arabicName || 'المدرسة التدريس عثمانية نسوان'}
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight leading-tight mt-0.5">
                  {tr(institution.nameBn, institution.nameEn)}
                </h2>
                <p className="text-xs text-white/90 mt-0.5">
                  {tr(institution.addressBn, institution.addressEn)}
                </p>
                <p className="text-[11px] text-amber-100 mt-0.5 tabular-nums">
                  {t('estYear')}: {formatNumberByLang(institution.estYear, lang)} · {t('regNo')}:{' '}
                  {institution.regNo} · {t('phoneLabel')}: {formatNumberByLang(institution.phone, lang)}
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-amber-200 font-bold">
                {tr('আজীবন ত্রিভাষিক একাডেমিক ক্যালেন্ডার', 'Trilingual Academic Calendar')}
              </p>
              <p className="text-3xl font-extrabold tabular-nums leading-none mt-1">
                {formatNumberByLang(selectedYear, lang)}
              </p>
              <p className="text-[11px] text-white/90 mt-1">
                {tr('ইংরেজি · বাংলা (বঙ্গাব্দ) · আরবি (হিজরি)', 'Gregorian · Bangla · Arabic Hijri')}
              </p>
            </div>
          </div>

          {/* Calendar Month Grid */}
          <div
            className={`p-4 bg-slate-50/60 ${
              viewMode === 'full_year' ? 'grid grid-cols-3 gap-3.5' : 'grid grid-cols-1'
            }`}
          >
            {monthsToRender.map((mIdx) => {
              const days = getTrilingualMonthDays(selectedYear, mIdx);
              const headerSpan = getTrilingualMonthHeaderSpan(days, lang);
              const startOffset = days[0]?.weekdayIndex || 0;
              const blankSlots = Array.from({ length: startOffset });
              const weekdays = lang === 'bn' ? WEEKDAYS_SHORT.bn : WEEKDAYS_SHORT.en;
              const isSingle = viewMode === 'single_month';

              return (
                <div
                  key={mIdx}
                  className="bg-white border border-slate-300 rounded-xl overflow-hidden flex flex-col"
                >
                  {/* Trilingual Month Title Header */}
                  <div className="px-3 py-2 bg-teal-50 border-b border-teal-200 flex items-center justify-between gap-2">
                    <div>
                      <h3 className={`${isSingle ? 'text-lg' : 'text-xs'} font-extrabold text-teal-900`}>
                        {headerSpan.gregorianTitle}
                      </h3>
                      <p className={`${isSingle ? 'text-xs' : 'text-[9.5px]'} font-semibold text-emerald-700`}>
                        {headerSpan.banglaSpan}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`${isSingle ? 'text-sm' : 'text-[10px]'} font-bold text-amber-800`} dir="rtl">
                        {headerSpan.hijriArabicSpan}
                      </p>
                      <p className={`${isSingle ? 'text-[11px]' : 'text-[9px]'} text-slate-600`}>
                        {headerSpan.hijriSpan}
                      </p>
                    </div>
                  </div>

                  {/* Weekday Headers */}
                  <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200 text-center">
                    {weekdays.map((wd, idx) => (
                      <div
                        key={wd}
                        className={`py-1 ${isSingle ? 'text-xs' : 'text-[9.5px]'} font-bold ${
                          idx === 5 ? 'text-emerald-700 bg-emerald-50/70' : 'text-slate-700'
                        }`}
                      >
                        {wd}
                      </div>
                    ))}
                  </div>

                  {/* Day Cells */}
                  <div className="grid grid-cols-7 flex-1">
                    {blankSlots.map((_, bIdx) => (
                      <div
                        key={`blank_${bIdx}`}
                        className={`${isSingle ? 'min-h-[68px]' : 'min-h-[38px]'} border-b border-r border-slate-100 bg-slate-50/40`}
                      />
                    ))}
                    {days.map((d) => {
                      const dayEvents = eventMap.get(d.isoDate) || [];
                      const isFriday = d.weekdayIndex === 5;
                      const hasEvent = dayEvents.length > 0;
                      const gStr = lang === 'bn' ? toBnDigits(d.gregDay) : String(d.gregDay);
                      const bStr = lang === 'bn' ? toBnDigits(d.bangla.day) : String(d.bangla.day);
                      const hStr = toArDigits(d.hijri.day);

                      return (
                        <div
                          key={d.isoDate}
                          className={`${isSingle ? 'min-h-[68px] p-1.5' : 'min-h-[40px] p-1'} border-b border-r border-slate-100 flex flex-col justify-between ${
                            hasEvent
                              ? 'bg-rose-50/85'
                              : isFriday
                              ? 'bg-emerald-50/60'
                              : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between leading-none">
                            <span
                              className={`${isSingle ? 'text-base' : 'text-[11px]'} font-extrabold tabular-nums ${
                                hasEvent ? 'text-rose-700' : isFriday ? 'text-emerald-800' : 'text-slate-900'
                              }`}
                            >
                              {gStr}
                            </span>
                            <span
                              className={`${isSingle ? 'text-[11px]' : 'text-[8px]'} font-bold text-amber-800`}
                              title={`${d.hijri.monthAr}`}
                            >
                              {hStr}
                            </span>
                          </div>

                          {isSingle && hasEvent && (
                            <p className="text-[9.5px] font-bold text-rose-700 leading-tight truncate my-0.5">
                              {tr(dayEvents[0].nameBn, dayEvents[0].nameEn)}
                            </p>
                          )}

                          <div className="flex items-end justify-between leading-none">
                            <span className={`${isSingle ? 'text-[10.5px]' : 'text-[8px]'} font-semibold text-emerald-700 tabular-nums`}>
                              {bStr}
                            </span>
                            {!isSingle && hasEvent && (
                              <span className="text-[7px] font-bold text-rose-700">★</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Year Events & Holidays Summary */}
          {yearEvents.length > 0 && (
            <div className="px-5 py-2.5 bg-amber-50/70 border-t border-amber-200">
              <p className="text-[11px] font-extrabold text-amber-900 mb-1">
                {`${formatNumberByLang(selectedYear, lang)} — ${tr('নির্ধারিত পরীক্ষা, ছুটি ও অনুষ্ঠানসমূহ:', 'Scheduled Examinations, Holidays & Events:')}`}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-slate-800">
                {yearEvents.map((ev) => (
                  <span key={ev.id} className="font-semibold">
                    ★ {localizeDateStr(ev.examDate, lang)} — {tr(ev.nameBn, ev.nameEn)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Admission Marketing Banner + App Download QR Code */}
          <div
            className="px-6 py-4 text-white flex items-center justify-between gap-5 border-t-4 border-amber-400"
            style={{
              background: `linear-gradient(110deg, ${settings.themeConfig?.secondaryColor || '#0369a1'} 0%, ${settings.themeConfig?.primaryColor || '#0f766e'} 100%)`,
            }}
          >
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2">
                <span className="bg-amber-400 text-slate-950 font-extrabold text-xs px-3 py-0.5 rounded-md">
                  {tr('ভর্তি চলছে!', 'ADMISSIONS OPEN!')}
                </span>
                <span className="text-xs font-bold text-amber-200">
                  {`${tr('শিক্ষাবর্ষ', 'Academic Session')} ${formatNumberByLang(selectedYear, lang)} · ${tr('আবাসিক ও অনাবাসিক', 'Residential & Non-Residential')}`}
                </span>
              </div>
              <p className="text-sm font-bold text-white leading-snug">
                {tr(institution.typeBn, institution.typeEn)}
              </p>
              <p className="text-[11px] text-white/90 leading-relaxed">
                <strong>{tr('শ্রেণিসমূহ:', 'Classes Offered:')}</strong> {activeClassesSummary}
              </p>
              <p className="text-xs font-bold text-amber-200 pt-0.5 tabular-nums">
                {tr('যোগাযোগ ও ভর্তির তথ্য:', 'Admission Helpline:')}{' '}
                {formatNumberByLang(institution.phone, lang)} ·{' '}
                {tr(institution.addressBn, institution.addressEn)}
              </p>
            </div>

            {appQrUrl && (
              <div className="bg-white text-slate-900 p-2 rounded-xl flex flex-col items-center shrink-0 shadow">
                <img src={appQrUrl} alt={t('downloadApp')} className="w-16 h-16" />
                <span className="text-[9.5px] font-extrabold text-teal-900 mt-0.5">{t('downloadApp')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Events & Class Curriculum Below */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddEvent}
          className="lg:col-span-4 glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 h-fit"
        >
          <h2 className="font-bold text-sm flex items-center gap-2">
            <Calendar className="w-4 h-4 text-teal-600" />
            {tr('নতুন পরীক্ষা / ছুটির ইভেন্ট যোগ করুন', 'Add Exam / Holiday Event')}
          </h2>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('শিরোনাম (বাংলা) *', 'Event Title (Bangla) *')}
            </label>
            <input
              required
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              placeholder={tr('প্রথম সাময়িক পরীক্ষা / ঈদুল ফিতর ছুটি', 'e.g. First Term Exam / Holiday')}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('শিরোনাম (ইংরেজি)', 'Event Title (English)')}
            </label>
            <input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{t('dateLabel')}</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              {tr('বিবরণ / সময়সূচী', 'Schedule Note')}
            </label>
            <textarea
              rows={2}
              value={scheduleNote}
              onChange={(e) => setScheduleNote(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <button type="submit" className="erp-hover-btn w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold">
            {t('save')}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-5">
          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600" />
              {tr('নির্ধারিত পরীক্ষা ও ইভেন্টসমূহ', 'Scheduled Exams & Events')}
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {examinations
                .filter((ex) => !ex.isDeleted)
                .map((ex) => (
                  <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-sm">{tr(ex.nameBn, ex.nameEn)}</p>
                      <p className="text-slate-500 tabular-nums">
                        {localizeDateStr(ex.examDate, lang)} · {formatNumberByLang(ex.session, lang)}{' '}
                        {ex.scheduleNote ? `· ${ex.scheduleNote}` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => softDeleteRecord('examinations', ex.id, ex.nameBn)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              {examinations.filter((ex) => !ex.isDeleted).length === 0 && (
                <p className="text-slate-400 py-4">{t('noData')}</p>
              )}
            </div>
          </div>

          <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm">
              {tr('শ্রেণিভিত্তিক পাঠ্যক্রম তালিকা', 'Class Curriculum Overview')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {settings.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="erp-hover-card p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="font-bold text-xs">{tr(cls.nameBn, cls.nameEn)}</h3>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {`${formatNumberByLang(cls.subjects.length, lang)} ${tr('টি বিষয়', 'Subjects')}`}
                    </span>
                  </div>
                  <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 list-disc list-inside">
                    {cls.subjects.map((sub) => (
                      <li key={sub.id}>{tr(sub.nameBn, sub.nameEn)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};

export const RecycleBinView: React.FC = () => {
  const {
    students,
    feeTransactions,
    financialEntries,
    examinations,
    notices,
    restoreRecord,
    permanentlyDeleteRecord,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const [confirmItem, setConfirmItem] = useState<{
    col: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices';
    id: string;
    title: string;
  } | null>(null);

  const deletedItems = useMemo(() => {
    const items: Array<{
      col: 'students' | 'feeTransactions' | 'financialEntries' | 'examinations' | 'notices';
      id: string;
      typeLabel: string;
      title: string;
      deletedAt: string;
    }> = [];

    students
      .filter((s) => s.isDeleted)
      .forEach((s) =>
        items.push({
          col: 'students',
          id: s.id,
          typeLabel: tr('শিক্ষার্থী', 'Student'),
          title: `${lang === 'bn' ? s.nameBn : s.nameEn || s.nameBn} (${formatNumberByLang(s.studentId, lang)})`,
          deletedAt: s.deletedAt || s.updatedAt,
        })
      );
    feeTransactions
      .filter((f) => f.isDeleted)
      .forEach((f) =>
        items.push({
          col: 'feeTransactions',
          id: f.id,
          typeLabel: tr('ফি রশিদ', 'Fee Receipt'),
          title: `${formatNumberByLang(f.receiptNo, lang)} - ${
            lang === 'bn' ? f.studentNameBn : f.studentNameEn || f.studentNameBn
          } (${formatCurrency(f.paidAmount, lang)})`,
          deletedAt: f.deletedAt || f.updatedAt,
        })
      );
    financialEntries
      .filter((e) => e.isDeleted)
      .forEach((e) =>
        items.push({
          col: 'financialEntries',
          id: e.id,
          typeLabel: e.type === 'income' ? tr('আয়', 'Income') : tr('ব্যয়', 'Expense'),
          title: `${e.title} (${formatCurrency(e.amount, lang)})`,
          deletedAt: e.deletedAt || e.updatedAt,
        })
      );
    examinations
      .filter((ex) => ex.isDeleted)
      .forEach((ex) =>
        items.push({
          col: 'examinations',
          id: ex.id,
          typeLabel: tr('পরীক্ষা', 'Exam'),
          title: tr(ex.nameBn, ex.nameEn || ex.nameBn),
          deletedAt: ex.createdAt,
        })
      );
    notices
      .filter((n) => n.isDeleted)
      .forEach((n) =>
        items.push({
          col: 'notices',
          id: n.id,
          typeLabel: tr('নোটিশ', 'Notice'),
          title: n.title,
          deletedAt: n.createdAt,
        })
      );

    return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
  }, [students, feeTransactions, financialEntries, examinations, notices, lang, tr]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('recycleBin')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'মুছে ফেলা তথ্য পুনরুদ্ধার করুন অথবা স্থায়ীভাবে মুছে ফেলুন',
            'Restore soft-deleted records or permanently remove them from database'
          )}
        </p>
      </div>

      {confirmItem && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
            {`${tr('স্থায়ীভাবে মুছে ফেলতে চান?', 'Permanently delete?')} "${confirmItem.title}" — ${tr('এটি আর ফেরত আনা যাবে না।', 'This cannot be undone.')}`}
          </p>
          <div className="flex gap-2">
            <button onClick={() => setConfirmItem(null)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300">
              {t('cancel')}
            </button>
            <button
              onClick={async () => {
                await permanentlyDeleteRecord(confirmItem.col, confirmItem.id, confirmItem.title);
                setConfirmItem(null);
                notify('info', tr('স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Permanently deleted.'));
              }}
              className="px-3 py-1.5 text-xs rounded-lg bg-rose-600 text-white font-semibold"
            >
              {t('permanentDelete')}
            </button>
          </div>
        </div>
      )}

      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
              <th className="py-2 pr-3">{tr('ধরন', 'Type')}</th>
              <th className="py-2 pr-3">{tr('বিবরণ', 'Record')}</th>
              <th className="py-2 pr-3">{t('dateLabel')}</th>
              <th className="py-2 text-right">{t('actionsLabel')}</th>
            </tr>
          </thead>
          <tbody>
            {deletedItems.map((it) => (
              <tr key={`${it.col}_${it.id}`} className="border-b border-slate-100 dark:border-slate-800/50">
                <td className="py-2.5 pr-3 font-semibold text-slate-600 dark:text-slate-300">{it.typeLabel}</td>
                <td className="py-2.5 pr-3 font-medium">{it.title}</td>
                <td className="py-2.5 pr-3 tabular-nums text-xs text-slate-400">
                  {localizeDateStr(it.deletedAt, lang)}
                </td>
                <td className="py-2.5 text-right space-x-2">
                  <button
                    onClick={async () => {
                      await restoreRecord(it.col, it.id, it.title);
                      notify('success', tr('পুনরুদ্ধার সম্পন্ন!', 'Restored!'));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t('restore')}
                  </button>
                  <button
                    onClick={() => setConfirmItem({ col: it.col, id: it.id, title: it.title })}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('permanentDelete')}
                  </button>
                </td>
              </tr>
            ))}
            {deletedItems.length === 0 && (
              <tr>
                <td colSpan={4} className="py-10 text-center text-slate-400">
                  {t('noData')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
