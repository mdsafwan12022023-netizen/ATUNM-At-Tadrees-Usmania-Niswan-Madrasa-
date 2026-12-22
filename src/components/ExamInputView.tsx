import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ExamResult, SubjectMark } from '../types/erp';
import { formatNumberByLang, transliterateBnToEn } from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';

interface ExamInputViewProps {
  preselectedStudentDocId?: string;
}

export const ExamInputView: React.FC<ExamInputViewProps> = ({ preselectedStudentDocId }) => {
  const { settings, students, examinations, examResults, saveExamination, saveExamResult, t, tr, lang, notify } = useErp();

  const activeStudents = useMemo(() => students.filter((s) => !s.isDeleted), [students]);
  const preStudent = activeStudents.find((s) => s.id === preselectedStudentDocId);

  const [classId, setClassId] = useState(preStudent?.classId || settings.classes[0]?.id || 'play');
  const [examTypeId, setExamTypeId] = useState(settings.examTypes[0]?.id || 'first_term');
  const [customExamName, setCustomExamName] = useState('');
  const [session, setSession] = useState(settings.currentSession || '2026');
  const [studentDocId, setStudentDocId] = useState(preStudent?.id || '');
  const [marksMap, setMarksMap] = useState<Record<string, { fullMarks: number; obtainedMarks: number }>>({});
  const [saving, setSaving] = useState(false);
  const lifetimeSessions = useMemo(() => generateLifetimeSessions(settings.sessions), [settings.sessions]);

  const classObj = settings.classes.find((c) => c.id === classId) || settings.classes[0];
  const classStudents = useMemo(
    () => activeStudents.filter((s) => s.classId === classId && s.session === session),
    [activeStudents, classId, session]
  );
  const selectedStudent = activeStudents.find((s) => s.id === studentDocId) || classStudents[0];

  const resolveGrade = (pct: number) => {
    const rule =
      settings.gradingScale.find((g) => pct >= g.minPercent && pct <= g.maxPercent) ||
      settings.gradingScale[settings.gradingScale.length - 1];
    return { grade: rule?.grade || 'F', gpa: rule?.gpa ?? 0 };
  };

  useEffect(() => {
    if (!classObj) return;
    const examObj = settings.examTypes.find((e) => e.id === examTypeId);
    const examId = `ex_${examTypeId}_${session}`;
    const existingResult = selectedStudent
      ? examResults.find((r) => !r.isDeleted && r.examId === examId && r.studentDocId === selectedStudent.id)
      : undefined;

    const next: Record<string, { fullMarks: number; obtainedMarks: number }> = {};
    classObj.subjects.forEach((sub) => {
      const prevSub = existingResult?.subjects.find((s) => s.subjectId === sub.id);
      next[sub.id] = {
        fullMarks: prevSub?.fullMarks ?? sub.fullMarks,
        obtainedMarks: prevSub?.obtainedMarks ?? 0,
      };
    });
    setMarksMap(next);
    if (examObj && !examinations.some((e) => e.id === examId)) {
      // Exam record will be created on save
    }
  }, [classId, examTypeId, session, selectedStudent?.id]);

  const calculated = useMemo(() => {
    if (!classObj) return { subjects: [] as SubjectMark[], totalFull: 0, totalObtained: 0, pct: 0, gpa: 0, grade: 'F', pass: false };
    let totalFull = 0;
    let totalObtained = 0;
    let totalGpa = 0;
    let anyFail = false;

    const subjects: SubjectMark[] = classObj.subjects.map((sub) => {
      const entry = marksMap[sub.id] || { fullMarks: sub.fullMarks, obtainedMarks: 0 };
      const full = Math.max(1, entry.fullMarks);
      const obt = Math.min(full, Math.max(0, entry.obtainedMarks));
      const subPct = (obt / full) * 100;
      const g = resolveGrade(subPct);
      if (obt < sub.passMarks || g.grade === 'F') anyFail = true;
      totalFull += full;
      totalObtained += obt;
      totalGpa += g.gpa;
      return {
        subjectId: sub.id,
        subjectBn: sub.nameBn,
        subjectEn: sub.nameEn,
        fullMarks: full,
        passMarks: sub.passMarks,
        obtainedMarks: obt,
        grade: g.grade,
        gpa: g.gpa,
      };
    });

    const pct = totalFull > 0 ? Number(((totalObtained / totalFull) * 100).toFixed(2)) : 0;
    const avgGpa = subjects.length > 0 ? Number((anyFail ? 0 : totalGpa / subjects.length).toFixed(2)) : 0;
    const overallGrade = anyFail ? 'F' : resolveGrade(pct).grade;

    return {
      subjects,
      totalFull,
      totalObtained,
      pct,
      gpa: avgGpa,
      grade: overallGrade,
      pass: !anyFail,
    };
  }, [classObj, marksMap, settings.gradingScale]);

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !classObj) {
      notify('error', tr('শিক্ষার্থী নির্বাচন করুন।', 'Please select a student.'));
      return;
    }

    const examTypeObj = settings.examTypes.find((ex) => ex.id === examTypeId);
    const examNameBn = examTypeId === 'custom' ? customExamName.trim() || 'বিশেষ পরীক্ষা' : examTypeObj?.nameBn || 'পরীক্ষা';
    const examNameEn = examTypeId === 'custom' ? customExamName.trim() || 'Custom Exam' : examTypeObj?.nameEn || 'Examination';
    const examId = `ex_${examTypeId === 'custom' ? examNameEn.replace(/\W+/g, '_') : examTypeId}_${session}`;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await saveExamination({
        id: examId,
        nameBn: examNameBn,
        nameEn: examNameEn,
        session,
        examDate: now.slice(0, 10),
        scheduleNote: '',
        isDeleted: false,
        createdAt: now,
      });

      const resultId = `${examId}_${selectedStudent.id}`;
      const result: ExamResult = {
        id: resultId,
        examId,
        examNameBn,
        examNameEn,
        session,
        studentDocId: selectedStudent.id,
        studentId: selectedStudent.studentId,
        studentNameBn: selectedStudent.nameBn,
        studentNameEn: selectedStudent.nameEn,
        fatherNameBn: selectedStudent.fatherNameBn,
        motherNameBn: selectedStudent.motherNameBn,
        dob: selectedStudent.dob,
        rollNumber: selectedStudent.rollNumber,
        classId: classObj.id,
        classNameBn: classObj.nameBn,
        classNameEn: classObj.nameEn,
        photoDataUrl: selectedStudent.photoDataUrl,
        subjects: calculated.subjects,
        totalFullMarks: calculated.totalFull,
        totalObtainedMarks: calculated.totalObtained,
        percentage: calculated.pct,
        gpa: calculated.gpa,
        grade: calculated.grade,
        resultStatus: calculated.pass ? 'Pass' : 'Fail',
        publishedAt: now.slice(0, 10),
        authorizedGuardianUids: selectedStudent.authorizedGuardianUids || [],
        isDeleted: false,
        updatedAt: now,
      };

      await saveExamResult(result);
      const dispName = lang === 'bn' ? selectedStudent.nameBn : transliterateBnToEn(selectedStudent.nameEn || selectedStudent.nameBn);
      notify('success', `${dispName} — ${tr('ফলাফল সংরক্ষিত হয়েছে!', 'Marks saved!')}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveMarks} className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold">{t('examsInput')}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            'শ্রেণি, পরীক্ষা ও শিক্ষার্থী নির্বাচন করে বিষয়ভিত্তিক নম্বর ইনপুট করুন',
            'Dynamic subject-wise marks entry with automatic Grade, GPA, and Pass/Fail calculation'
          )}
        </p>
      </div>

      {/* Step 1-4 Selectors */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">
            {formatNumberByLang(1, lang)}. {t('className')}
          </label>
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setStudentDocId('');
            }}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {settings.classes.map((c) => (
              <option key={c.id} value={c.id}>{tr(c.nameBn, c.nameEn)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            {formatNumberByLang(2, lang)}. {tr('পরীক্ষা', 'Examination')}
          </label>
          <select
            value={examTypeId}
            onChange={(e) => setExamTypeId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {settings.examTypes.map((ex) => (
              <option key={ex.id} value={ex.id}>{tr(ex.nameBn, ex.nameEn)}</option>
            ))}
            <option value="custom">{tr('+ বিশেষ পরীক্ষা', '+ Custom Examination')}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            {formatNumberByLang(3, lang)}. {tr('শিক্ষাবর্ষ', 'Session')}
          </label>
          <select
            value={session}
            onChange={(e) => setSession(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {lifetimeSessions.map((s) => (
              <option key={s} value={s}>{formatNumberByLang(s, lang)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            {formatNumberByLang(4, lang)}. {t('studentName')} *
          </label>
          <select
            value={selectedStudent?.id || ''}
            onChange={(e) => setStudentDocId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {classStudents.length === 0 && <option value="">{t('noData')}</option>}
            {classStudents.map((st) => (
              <option key={st.id} value={st.id}>
                {lang === 'bn' ? st.nameBn : transliterateBnToEn(st.nameEn || st.nameBn)} ({t('rollNo')} {formatNumberByLang(st.rollNumber, lang)})
              </option>
            ))}
          </select>
        </div>

        {examTypeId === 'custom' && (
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-semibold mb-1 flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> {tr('বিশেষ পরীক্ষার নাম', 'Custom Examination Title')}
            </label>
            <input
              value={customExamName}
              onChange={(e) => setCustomExamName(e.target.value)}
              placeholder={tr('যেমন: অর্ধ-বার্ষিক মূল্যায়ন পরীক্ষা', 'e.g. Special Assessment Exam')}
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        )}
      </div>

      {/* Step 5 Subject Marks Table */}
      <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">{tr('বিষয়', 'Subject')}</th>
                <th className="py-2 pr-3 w-32">{tr('পূর্ণমান', 'Full Marks')}</th>
                <th className="py-2 pr-3 w-36">{tr('প্রাপ্ত নম্বর', 'Obtained Marks')}</th>
                <th className="py-2 pr-3">{tr('গ্রেড', 'Grade')}</th>
                <th className="py-2 text-right">{tr('জিপিএ', 'GPA')}</th>
              </tr>
            </thead>
            <tbody>
              {calculated.subjects.map((sub) => (
                <tr key={sub.subjectId} className="border-b border-slate-100 dark:border-slate-800/50">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">
                      {tr(sub.subjectBn, sub.subjectEn || transliterateBnToEn(sub.subjectBn))}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <input
                      type="number"
                      min={1}
                      value={marksMap[sub.subjectId]?.fullMarks ?? sub.fullMarks}
                      onChange={(e) =>
                        setMarksMap((prev) => ({
                          ...prev,
                          [sub.subjectId]: {
                            fullMarks: Math.max(1, Number(e.target.value)),
                            obtainedMarks: prev[sub.subjectId]?.obtainedMarks ?? 0,
                          },
                        }))
                      }
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 pr-3">
                    <input
                      type="number"
                      min={0}
                      max={marksMap[sub.subjectId]?.fullMarks ?? sub.fullMarks}
                      value={marksMap[sub.subjectId]?.obtainedMarks ?? 0}
                      onChange={(e) => {
                        const maxVal = marksMap[sub.subjectId]?.fullMarks ?? sub.fullMarks;
                        const clamped = Math.min(maxVal, Math.max(0, Number(e.target.value)));
                        setMarksMap((prev) => ({
                          ...prev,
                          [sub.subjectId]: {
                            fullMarks: maxVal,
                            obtainedMarks: clamped,
                          },
                        }));
                      }}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-teal-500 bg-white dark:bg-slate-900 font-bold tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 pr-3 font-bold">{formatNumberByLang(sub.grade, lang)}</td>
                  <td className="py-2.5 text-right tabular-nums">{formatNumberByLang(sub.gpa.toFixed(2), lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Auto-calculated Result Summary */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div className="flex flex-wrap gap-6 tabular-nums">
            <span>
              {tr('মোট নম্বর:', 'Total Marks:')}{' '}
              <strong>{formatNumberByLang(calculated.totalObtained, lang)} / {formatNumberByLang(calculated.totalFull, lang)}</strong>
            </span>
            <span>
              {tr('শতকরা:', 'Percentage:')}{' '}
              <strong>{formatNumberByLang(calculated.pct, lang)}%</strong>
            </span>
            <span>
              {tr('গ্রেড:', 'Grade:')}{' '}
              <strong>{formatNumberByLang(calculated.grade, lang)}</strong>
            </span>
            <span>
              {tr('জিপিএ:', 'GPA:')}{' '}
              <strong>{formatNumberByLang(calculated.gpa.toFixed(2), lang)}</strong>
            </span>
            <span className={calculated.pass ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
              {calculated.pass ? t('passStatus') : t('failStatus')}
            </span>
          </div>

          <button
            type="submit"
            disabled={saving || !selectedStudent}
            className="erp-hover-btn px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? t('loading') : t('save')}
          </button>
        </div>
      </div>
    </form>
  );
};
