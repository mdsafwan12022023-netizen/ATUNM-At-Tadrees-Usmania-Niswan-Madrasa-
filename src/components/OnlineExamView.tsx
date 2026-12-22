import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Send,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { formatQuestionNumber, getOptionLabels, QUESTION_TYPE_CATALOG } from '../data/questionBankDefaults';
import { OnlineExamAttempt, SavedQuestionPaper, StudentRecord } from '../types/erp';
import { formatNumberByLang } from '../utils/imageAndExport';
import { playNoticeChime } from '../utils/soundAndNotify';

interface OnlineExamViewProps {
  paper: SavedQuestionPaper;
  studentsList: StudentRecord[];
  defaultStudentDocId?: string;
  isModal?: boolean;
  onClose?: () => void;
}

export const OnlineExamView: React.FC<OnlineExamViewProps> = ({
  paper,
  studentsList,
  defaultStudentDocId,
  isModal = false,
  onClose,
}) => {
  const {
    user,
    adminVerified,
    submitOnlineExamAttempt,
    syncSubjectMarksToExamResult,
    tr,
    lang,
    notify,
  } = useErp();

  const eligibleStudents = useMemo(
    () =>
      studentsList.filter(
        (s) => !s.isDeleted && (s.classId === paper.classId || !paper.classId)
      ),
    [studentsList, paper.classId]
  );

  const [selectedStudentDocId, setSelectedStudentDocId] = useState<string>(
    defaultStudentDocId || eligibleStudents[0]?.id || studentsList[0]?.id || ''
  );
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [secondsLeft, setSecondsLeft] = useState((paper.onlineTimeMinutes || 30) * 60);
  const [submittedAttempt, setSubmittedAttempt] = useState<OnlineExamAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingResult, setSyncingResult] = useState(false);

  const student =
    studentsList.find((s) => s.id === selectedStudentDocId) ||
    eligibleStudents[0] ||
    studentsList[0];

  const optLabels = getOptionLabels(paper.controlConfig.paperLanguage, 5);

  useEffect(() => {
    if (submittedAttempt) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [submittedAttempt]);

  const handleSubmit = async () => {
    if (!student || !user) {
      notify('error', tr('শিক্ষার্থী নির্বাচন করুন।', 'Please select a student.'));
      return;
    }
    setSubmitting(true);
    try {
      let mcqScore = 0;
      let mcqTotal = 0;
      let fullMarks = 0;

      paper.items.forEach((item) => {
        const m = Number(item.marks) || 1;
        fullMarks += m;
        if (item.correctOptionIndex !== undefined && item.options && item.options.length > 0) {
          mcqTotal += m;
          if (answers[item.id] === item.correctOptionIndex) {
            mcqScore += m;
          }
        }
      });

      const safePart = (val: string) => (val || 'x').replace(/[^a-zA-Z0-9_-]/g, '_');
      const attempt: OnlineExamAttempt = {
        id: `att_${safePart(paper.id)}_${safePart(student.id)}_${Date.now()}`,
        paperId: paper.id,
        session: paper.session,
        classId: paper.classId,
        subjectId: paper.subjectId,
        studentDocId: student.id,
        studentId: student.studentId,
        studentNameBn: student.nameBn,
        rollNumber: student.rollNumber,
        submittedByUid: user.uid,
        answers,
        mcqScore: Number(mcqScore.toFixed(2)),
        mcqTotal: Number(mcqTotal.toFixed(2)),
        totalScore: Number(mcqScore.toFixed(2)),
        totalFullMarks: Number(fullMarks.toFixed(2)),
        status: mcqTotal === fullMarks ? 'graded' : 'submitted',
        syncedToResult: false,
        submittedAt: new Date().toISOString(),
      };

      await submitOnlineExamAttempt(attempt);
      setSubmittedAttempt(attempt);
      playNoticeChime();
      notify('success', tr('অনলাইন পরীক্ষা জমা সম্পন্ন হয়েছে!', 'Online exam submitted!'));
    } finally {
      setSubmitting(false);
    }
  };

  // Auto submit when timer reaches 0
  useEffect(() => {
    if (secondsLeft === 0 && !submittedAttempt && !submitting && student && user) {
      handleSubmit();
    }
  }, [secondsLeft]);

  const handleSyncToResult = async () => {
    if (!submittedAttempt) return;
    setSyncingResult(true);
    try {
      await syncSubjectMarksToExamResult({
        studentDocId: submittedAttempt.studentDocId,
        examTypeId: paper.examTypeId || 'custom',
        examNameBn: paper.examNameBn,
        examNameEn: paper.examNameEn,
        session: paper.session,
        classId: paper.classId,
        subjectId: paper.subjectId,
        obtainedMarks: submittedAttempt.totalScore,
        fullMarks: submittedAttempt.totalFullMarks,
        attemptId: submittedAttempt.id,
      });
      setSubmittedAttempt((prev) => (prev ? { ...prev, syncedToResult: true } : prev));
      notify('success', tr('ফলাফলে নম্বর স্বয়ংক্রিয়ভাবে যুক্ত হয়েছে!', 'Marks synced to Exam Results!'));
    } finally {
      setSyncingResult(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const body = (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col max-h-[92vh]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/50">
        <div>
          <h3 className="font-bold text-base">
            {paper.examNameBn} — {paper.subjectNameBn}
          </h3>
          <p className="text-xs text-slate-500">
            {paper.classNameBn} · {tr('মোট প্রশ্ন:', 'Questions:')} {formatNumberByLang(paper.items.length, lang)} ·{' '}
            {tr('পূর্ণমান:', 'Full Marks:')} {formatNumberByLang(paper.totalMarks, lang)}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!submittedAttempt && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono text-sm font-bold tabular-nums">
              <Clock className="w-4 h-4" />
              {mins}:{secs}
            </div>
          )}
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Student Picker */}
        {!submittedAttempt && (
          <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex flex-wrap items-center justify-between gap-3">
            <label className="text-xs font-bold text-teal-900 dark:text-teal-200">
              {tr('পরীক্ষার্থী নির্বাচন করুন:', 'Select Examinee Student:')}
            </label>
            <select
              value={student?.id || ''}
              onChange={(e) => setSelectedStudentDocId(e.target.value)}
              className="flex-1 max-w-sm px-3 py-2 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              {(eligibleStudents.length > 0 ? eligibleStudents : studentsList).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameBn} ({tr('রোল', 'Roll')}: {formatNumberByLang(s.rollNumber, lang)} · {s.studentId})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Result Scorecard */}
        {submittedAttempt && (
          <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <h4 className="font-bold text-lg text-emerald-900 dark:text-emerald-200">
                  {tr('পরীক্ষা সম্পন্ন হয়েছে!', 'Exam Completed!')}
                </h4>
                <p className="text-sm text-emerald-800 dark:text-emerald-300 tabular-nums">
                  {submittedAttempt.studentNameBn} ({tr('রোল', 'Roll')}: {submittedAttempt.rollNumber}) —{' '}
                  <strong>
                    {tr('স্বয়ংক্রিয় স্কোর:', 'Auto Score:')}{' '}
                    {formatNumberByLang(submittedAttempt.totalScore, lang)} / {formatNumberByLang(submittedAttempt.mcqTotal || submittedAttempt.totalFullMarks, lang)}
                  </strong>
                </p>
              </div>
            </div>

            {adminVerified && (
              <button
                type="button"
                disabled={syncingResult || submittedAttempt.syncedToResult}
                onClick={handleSyncToResult}
                className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submittedAttempt.syncedToResult
                  ? tr('রেজাল্টে যুক্ত হয়েছে ✓', 'Synced to Results ✓')
                  : syncingResult
                  ? tr('সিঙ্ক হচ্ছে...', 'Syncing...')
                  : tr('স্বয়ংক্রিয়ভাবে রেজাল্টে নম্বর বসান', 'Sync Marks to Exam Results')}
              </button>
            )}
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-4">
          {paper.items.map((item, idx) => {
            const userVal = answers[item.id];
            const isMcq = Array.isArray(item.options) && item.options.length > 0;
            const meta = QUESTION_TYPE_CATALOG.find((m) => m.id === item.type);
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                      {tr(meta?.labelBn || '', meta?.labelEn || '')}
                    </span>
                    {item.stimulus && (
                      <p className="mt-1 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs italic">
                        {item.stimulus}
                      </p>
                    )}
                    <p className="font-semibold text-sm mt-1 whitespace-pre-wrap">
                      {formatQuestionNumber(idx + 1, paper.controlConfig.numberingStyle)}. {item.prompt}
                    </p>
                  </div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 shrink-0 tabular-nums">
                    {formatNumberByLang(item.marks, lang)} {tr('নম্বর', 'Marks')}
                  </span>
                </div>

                {isMcq ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.options!.map((opt, oIdx) => {
                      const selected = userVal === oIdx;
                      const isCorrect = item.correctOptionIndex === oIdx;
                      let cls =
                        'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
                      if (submittedAttempt) {
                        if (isCorrect) {
                          cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold';
                        } else if (selected && !isCorrect) {
                          cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                        }
                      } else if (selected) {
                        cls = 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 font-semibold';
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={Boolean(submittedAttempt)}
                          onClick={() => setAnswers((prev) => ({ ...prev, [item.id]: oIdx }))}
                          className={`p-3 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-colors ${cls}`}
                        >
                          <span>
                            ({optLabels[oIdx] || oIdx + 1}) {opt}
                          </span>
                          {submittedAttempt && isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {submittedAttempt && selected && !isCorrect && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    disabled={Boolean(submittedAttempt)}
                    value={typeof userVal === 'string' ? userVal : ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder={tr('এখানে উত্তর লিখুন...', 'Write your answer here...')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                )}

                {submittedAttempt && item.answerText && (
                  <div className="p-2.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs">
                    <strong>{tr('সঠিক উত্তর:', 'Model Answer:')}</strong> {item.answerText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Submit */}
      {!submittedAttempt && (
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
          <span className="text-xs text-slate-500 tabular-nums">
            {tr('উত্তর দেওয়া হয়েছে:', 'Answered:')}{' '}
            {formatNumberByLang(Object.keys(answers).length, lang)} / {formatNumberByLang(paper.items.length, lang)}
          </span>
          <button
            type="button"
            disabled={submitting || !student}
            onClick={handleSubmit}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting ? tr('জমা হচ্ছে...', 'Submitting...') : tr('পরীক্ষা জমা দিন', 'Submit Exam')}
          </button>
        </div>
      )}
    </div>
  );

  if (!isModal) return body;

  return (
    <div className="fixed inset-0 z-[55] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl">{body}</div>
    </div>
  );
};
