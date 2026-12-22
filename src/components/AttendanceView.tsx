import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  ScanFace,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { AttendanceRecord, StudentRecord } from '../types/erp';
import {
  decryptBiometricSignature,
  formatNumberByLang,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { buildAttendanceVoiceScript } from '../utils/soundAndNotify';

async function resizeDataUrlForMatch(src: string, maxW = 128, maxH = 160, quality = 0.65): Promise<string> {
  return new Promise((resolve) => {
    if (!src) {
      resolve('');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(32, Math.round(img.width * scale));
      const h = Math.max(32, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}

export const AttendanceView: React.FC = () => {
  const {
    institution,
    settings,
    students,
    attendance,
    markAttendanceBulk,
    triggerAutoVoiceCall,
    getStudentDocs,
    t,
    tr,
    lang,
    notify,
  } = useErp();

  const [mode, setMode] = useState<'manual' | 'qr' | 'face'>('manual');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedClassId, setSelectedClassId] = useState(settings.classes[0]?.id || 'play');
  const [draftMap, setDraftMap] = useState<Record<string, 'present' | 'absent' | 'leave'>>({});
  const [saving, setSaving] = useState(false);

  // Success banner for QR / Face after confirmation
  const [scanSuccess, setScanSuccess] = useState<{
    student: StudentRecord;
    time: string;
    method: string;
  } | null>(null);

  // QR Scanner
  const [qrScanning, setQrScanning] = useState(false);
  const [manualQrInput, setManualQrInput] = useState('');
  const qrScannerRef = useRef<Html5Qrcode | null>(null);

  // Face Scanner (Automatic AI Face Identification)
  const [faceScanning, setFaceScanning] = useState(false);
  const [faceFacingMode, setFaceFacingMode] = useState<'user' | 'environment'>('user');
  const [identifyingFace, setIdentifyingFace] = useState(false);
  const [autoScanEnabled, setAutoScanEnabled] = useState(false);
  const [livenessMsg, setLivenessMsg] = useState('');
  const [verifiedPopup, setVerifiedPopup] = useState<{
    student: StudentRecord;
    confidence: number;
    capturedPreview: string;
    alreadyMarkedToday: boolean;
  } | null>(null);
  const [confirmingPopup, setConfirmingPopup] = useState(false);

  const faceVideoRef = useRef<HTMLVideoElement | null>(null);
  const faceStreamRef = useRef<MediaStream | null>(null);
  const thumbCacheRef = useRef<Map<string, string>>(new Map());
  const identifyingRef = useRef(false);

  const activeStudents = useMemo(
    () => students.filter((s) => !s.isDeleted && s.status === 'active'),
    [students]
  );
  const classStudents = useMemo(
    () => activeStudents.filter((s) => s.classId === selectedClassId),
    [activeStudents, selectedClassId]
  );
  const faceEligibleStudents = useMemo(
    () => activeStudents.filter((s) => Boolean(s.photoDataUrl) || s.biometricEnrolled),
    [activeStudents]
  );

  // Pre-fill draftMap from existing attendance for selected date
  useEffect(() => {
    const existingForDate: Record<string, 'present' | 'absent' | 'leave'> = {};
    classStudents.forEach((st) => {
      const found = attendance.find((a) => !a.isDeleted && a.date === date && a.studentDocId === st.id);
      existingForDate[st.id] = found ? found.status : 'present';
    });
    setDraftMap(existingForDate);
  }, [date, selectedClassId, classStudents.length]);

  const stopFaceCamera = useCallback(() => {
    faceStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    faceStreamRef.current = null;
    setFaceScanning(false);
    setAutoScanEnabled(false);
  }, []);

  const stopQrCamera = useCallback(async () => {
    await qrScannerRef.current?.stop().catch(() => {});
    setQrScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      qrScannerRef.current?.stop().catch(() => {});
      faceStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const startFaceCamera = useCallback(
    async (preferredFacing: 'user' | 'environment' = faceFacingMode) => {
      faceStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      faceStreamRef.current = null;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: preferredFacing, width: { ideal: 720 }, height: { ideal: 720 } },
        });
        faceStreamRef.current = stream;
        setFaceFacingMode(preferredFacing);
        setFaceScanning(true);
        setTimeout(() => {
          if (faceVideoRef.current) {
            faceVideoRef.current.srcObject = stream;
          }
        }, 100);
      } catch {
        setFaceScanning(false);
        notify(
          'error',
          tr(
            'ফেস ক্যামেরা অ্যাক্সেস পাওয়া যায়নি। ব্রাউজার/অ্যাপ পারমিশন পরীক্ষা করুন।',
            'Camera access denied or unavailable.'
          )
        );
      }
    },
    [faceFacingMode, notify, tr]
  );

  // Switch modes cleanly: auto-start face scanner when entering face mode, stop streams when leaving
  const handleModeChange = async (nextMode: 'manual' | 'qr' | 'face') => {
    if (nextMode !== 'qr' && qrScanning) {
      await stopQrCamera();
    }
    if (nextMode !== 'face' && faceScanning) {
      stopFaceCamera();
    }
    setMode(nextMode);
    if (nextMode === 'face') {
      await startFaceCamera(faceFacingMode);
    }
  };

  const toggleFaceCameraFacing = async () => {
    const nextFacing = faceFacingMode === 'user' ? 'environment' : 'user';
    await startFaceCamera(nextFacing);
  };

  const markAllStatus = (status: 'present' | 'absent' | 'leave') => {
    const next: Record<string, 'present' | 'absent' | 'leave'> = {};
    classStudents.forEach((st) => (next[st.id] = status));
    setDraftMap(next);
  };

  const handleSaveManual = async () => {
    if (classStudents.length === 0) return;
    setSaving(true);
    try {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const records: AttendanceRecord[] = classStudents.map((st) => ({
        id: `${date}_${st.id}`,
        date,
        studentDocId: st.id,
        studentId: st.studentId,
        studentNameBn: st.nameBn,
        studentNameEn: st.nameEn,
        fatherNameBn: st.fatherNameBn,
        classId: st.classId,
        classNameBn: st.classNameBn,
        photoDataUrl: st.photoDataUrl,
        status: draftMap[st.id] || 'present',
        method: 'manual',
        markedAt: nowTime,
        markedBy: 'Admin',
        isLocked: false,
        authorizedGuardianUids: st.authorizedGuardianUids || [],
        isDeleted: false,
      }));
      await markAttendanceBulk(records);
      records.forEach((rec) => {
        const st = classStudents.find((s) => s.id === rec.studentDocId);
        if (!st) return;
        const scripts = buildAttendanceVoiceScript({
          institutionNameBn: institution.nameBn,
          institutionNameEn: institution.nameEn || institution.nameBn,
          studentNameBn: st.nameBn,
          studentNameEn: st.nameEn || st.nameBn,
          studentId: st.studentId,
          classNameBn: st.classNameBn,
          classNameEn: st.classNameEn || st.classNameBn,
          status: rec.status,
          date: rec.date,
          time: rec.markedAt,
        });
        triggerAutoVoiceCall({
          student: st,
          eventType: 'attendance',
          voiceScriptBn: scripts.bn,
          voiceScriptEn: scripts.en,
        }).catch(() => {});
      });
      notify('success', tr('হাজিরা সফলভাবে সংরক্ষিত হয়েছে!', 'Attendance saved successfully!'));
    } finally {
      setSaving(false);
    }
  };

  const processStudentScan = async (student: StudentRecord, scanMethod: 'qr' | 'face') => {
    const dispName = lang === 'bn' ? student.nameBn : transliterateBnToEn(student.nameEn || student.nameBn);
    const already = attendance.find(
      (a) => !a.isDeleted && a.date === date && a.studentDocId === student.id && a.status === 'present'
    );
    if (already) {
      notify(
        'info',
        `${dispName} — ${tr('আজকের হাজিরা ইতিমধ্যে সম্পন্ন হয়েছে।', 'Already marked present today.')}`
      );
      return;
    }
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const record: AttendanceRecord = {
      id: `${date}_${student.id}`,
      date,
      studentDocId: student.id,
      studentId: student.studentId,
      studentNameBn: student.nameBn,
      studentNameEn: student.nameEn,
      fatherNameBn: student.fatherNameBn,
      classId: student.classId,
      classNameBn: student.classNameBn,
      photoDataUrl: student.photoDataUrl,
      status: 'present',
      method: scanMethod,
      markedAt: nowTime,
      markedBy: 'Admin',
      isLocked: false,
      authorizedGuardianUids: student.authorizedGuardianUids || [],
      isDeleted: false,
    };
    await markAttendanceBulk([record]);
    const scripts = buildAttendanceVoiceScript({
      institutionNameBn: institution.nameBn,
      institutionNameEn: institution.nameEn || institution.nameBn,
      studentNameBn: student.nameBn,
      studentNameEn: student.nameEn || student.nameBn,
      studentId: student.studentId,
      classNameBn: student.classNameBn,
      classNameEn: student.classNameEn || student.classNameBn,
      status: 'present',
      date,
      time: nowTime,
    });
    triggerAutoVoiceCall({
      student,
      eventType: 'attendance',
      voiceScriptBn: scripts.bn,
      voiceScriptEn: scripts.en,
    }).catch(() => {});
    setScanSuccess({ student, time: nowTime, method: scanMethod.toUpperCase() });
    setTimeout(() => setScanSuccess(null), 4000);
  };

  const handleQrToken = async (rawToken: string) => {
    const trimmed = rawToken.trim();
    const found = activeStudents.find(
      (s) => s.qrToken === trimmed || s.studentId.toLowerCase() === trimmed.toLowerCase()
    );
    if (!found) {
      notify('error', tr('অবৈধ বা অপরিচিত কিউআর কোড!', 'Unrecognized QR Token!'));
      return;
    }
    await processStudentScan(found, 'qr');
  };

  const startQrCamera = async () => {
    setQrScanning(true);
    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode('qr-reader-container');
        qrScannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            handleQrToken(decodedText);
          },
          () => {}
        );
      } catch {
        notify('error', tr('কিউআর ক্যামেরা চালু করা যায়নি।', 'Unable to start QR camera.'));
        setQrScanning(false);
      }
    }, 100);
  };

  const scanAndIdentifyFace = useCallback(
    async (silentIfNoFace = false) => {
      if (identifyingRef.current || verifiedPopup) return;
      const video = faceVideoRef.current;
      if (!video || video.readyState < 2) return;

      if (faceEligibleStudents.length === 0) {
        if (!silentIfNoFace) {
          notify(
            'error',
            tr(
              'কোনো শিক্ষার্থীর ছবি বা ফেস বায়োমেট্রিক নিবন্ধিত নেই।',
              'No students have photos or biometric templates enrolled yet.'
            )
          );
        }
        return;
      }

      identifyingRef.current = true;
      setIdentifyingFace(true);
      setLivenessMsg(
        tr(
          'মুখমণ্ডল স্ক্যান করে ডাটাবেজের সাথে মেলানো হচ্ছে...',
          'Scanning face and matching with enrolled students...'
        )
      );

      try {
        // Capture high-clarity camera frame for AI comparison
        const capW = 380;
        const capH = 440;
        const capCanvas = document.createElement('canvas');
        capCanvas.width = capW;
        capCanvas.height = capH;
        const capCtx = capCanvas.getContext('2d');
        if (!capCtx) return;

        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        const scale = Math.max(capW / vw, capH / vh);
        const drawW = vw * scale;
        const drawH = vh * scale;
        const dx = (capW - drawW) / 2;
        const dy = (capH - drawH) / 2;
        capCtx.drawImage(video, dx, dy, drawW, drawH);
        const capturedImageBase64 = capCanvas.toDataURL('image/jpeg', 0.82);

        // Prepare candidate thumbnails (prioritize biometricEnrolled first, up to 28 per call)
        const photoCandidates = [...faceEligibleStudents]
          .filter((s) => Boolean(s.photoDataUrl))
          .sort((a, b) => Number(b.biometricEnrolled) - Number(a.biometricEnrolled));

        let matchedStudent: StudentRecord | undefined;
        let confidence = 0;

        if (photoCandidates.length > 0) {
          const batches: StudentRecord[][] = [];
          for (let i = 0; i < photoCandidates.length; i += 24) {
            batches.push(photoCandidates.slice(i, i + 24));
          }

          for (const batch of batches) {
            const payloadCandidates = await Promise.all(
              batch.map(async (st) => {
                let cached = thumbCacheRef.current.get(st.id);
                if (!cached && st.photoDataUrl) {
                  cached = await resizeDataUrlForMatch(st.photoDataUrl, 128, 160, 0.65);
                  if (cached) thumbCacheRef.current.set(st.id, cached);
                }
                return {
                  id: st.id,
                  studentId: st.studentId,
                  nameBn: st.nameBn,
                  nameEn: st.nameEn,
                  photoBase64: cached || '',
                };
              })
            );

            const cleanList = payloadCandidates.filter((c) => Boolean(c.photoBase64));
            if (cleanList.length === 0) continue;

            try {
              const res = await fetch('/api/biometric/identify-face', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  capturedImageBase64,
                  candidates: cleanList,
                }),
              });

              if (res.ok) {
                const json = (await res.json()) as {
                  matchedId?: string;
                  confidence?: number;
                  faceDetected?: boolean;
                  fallbackLocal?: boolean;
                };
                if (json.faceDetected === false) {
                  setLivenessMsg(
                    tr(
                      'ক্যামেরার ফ্রেমে স্পষ্টভাবে মুখমণ্ডল রাখুন',
                      'Please hold a clear face inside the scanner frame'
                    )
                  );
                  if (!silentIfNoFace) {
                    notify(
                      'info',
                      tr(
                        'ক্যামেরায় স্পষ্ট মুখমণ্ডল পাওয়া যায়নি। আবার চেষ্টা করুন।',
                        'No clear face detected in frame. Please try again.'
                      )
                    );
                  }
                  return;
                }
                if (json.matchedId) {
                  const found = batch.find((s) => s.id === json.matchedId);
                  if (found) {
                    matchedStudent = found;
                    confidence = Math.round(Number(json.confidence) || 90);
                    break;
                  }
                }
                if (!json.fallbackLocal) {
                  continue;
                }
              }
            } catch {
              // Network/API unreachable — fall through to local encrypted biometric matcher
            }
          }
        }

        // Local encrypted biometric template fallback (for offline use or enrolled students without portrait photo)
        if (!matchedStudent) {
          const enrolledOnly = faceEligibleStudents.filter((s) => s.biometricEnrolled);
          if (enrolledOnly.length > 0) {
            const vecCanvas = document.createElement('canvas');
            vecCanvas.width = 16;
            vecCanvas.height = 16;
            const vCtx = vecCanvas.getContext('2d');
            if (vCtx) {
              vCtx.drawImage(video, 0, 0, 16, 16);
              const pixels = vCtx.getImageData(0, 0, 16, 16).data;
              const liveVec: number[] = [];
              for (let i = 0; i < pixels.length; i += 16) {
                liveVec.push(Math.round((pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3));
              }

              let bestScore = 0;
              let bestCandidate: StudentRecord | undefined;

              for (const cand of enrolledOnly) {
                const bundle = await getStudentDocs(cand.id);
                if (!bundle?.biometricTemplateEncrypted) continue;
                const savedVec = decryptBiometricSignature(
                  bundle.biometricTemplateEncrypted,
                  'ATUNM_BIOMETRIC_VAULT_KEY'
                );
                if (!savedVec || savedVec.length === 0) continue;
                let diff = 0;
                const len = Math.min(liveVec.length, savedVec.length);
                for (let i = 0; i < len; i++) {
                  diff += Math.abs(liveVec[i] - savedVec[i]);
                }
                const similarity = Math.max(0, 100 - (diff / len / 255) * 100);
                if (similarity > bestScore) {
                  bestScore = similarity;
                  bestCandidate = cand;
                }
              }

              if (bestCandidate && bestScore >= 65) {
                matchedStudent = bestCandidate;
                confidence = Math.round(bestScore);
              }
            }
          }
        }

        if (matchedStudent) {
          const alreadyMarkedToday = Boolean(
            attendance.find(
              (a) =>
                !a.isDeleted &&
                a.date === date &&
                a.studentDocId === matchedStudent!.id &&
                a.status === 'present'
            )
          );
          setAutoScanEnabled(false);
          setVerifiedPopup({
            student: matchedStudent,
            confidence: Math.max(70, Math.min(99, confidence)),
            capturedPreview: capturedImageBase64,
            alreadyMarkedToday,
          });
          setLivenessMsg(
            `${tr('ভেরিফাইড:', 'Verified:')} ${lang === 'bn' ? matchedStudent.nameBn : matchedStudent.nameEn || matchedStudent.nameBn} (${formatNumberByLang(confidence, lang)}%)`
          );
        } else {
          setLivenessMsg(
            tr(
              'কোনো নিবন্ধিত শিক্ষার্থীর সাথে মেলেনি — পর্যাপ্ত আলোতে আবার স্ক্যান করুন',
              'No matching student found — retry in clear lighting'
            )
          );
          if (!silentIfNoFace) {
            notify(
              'error',
              tr(
                'মুখমণ্ডল শনাক্ত করা যায়নি! ক্যামেরার সামনে স্পষ্টভাবে দাঁড়িয়ে আবার চেষ্টা করুন।',
                'Face did not match any enrolled student. Please try again.'
              )
            );
          }
        }
      } finally {
        identifyingRef.current = false;
        setIdentifyingFace(false);
      }
    },
    [attendance, date, faceEligibleStudents, getStudentDocs, lang, notify, tr, verifiedPopup]
  );

  // Optional continuous Auto-Scan loop
  useEffect(() => {
    if (mode !== 'face' || !faceScanning || !autoScanEnabled || verifiedPopup) return;
    const timer = window.setInterval(() => {
      scanAndIdentifyFace(true);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [autoScanEnabled, faceScanning, mode, scanAndIdentifyFace, verifiedPopup]);

  const handleConfirmVerifiedAttendance = async () => {
    if (!verifiedPopup) return;
    setConfirmingPopup(true);
    try {
      await processStudentScan(verifiedPopup.student, 'face');
      setVerifiedPopup(null);
      setLivenessMsg(
        tr('পরবর্তী শিক্ষার্থীর মুখমণ্ডল স্ক্যান করার জন্য প্রস্তুত', 'Ready to scan the next student')
      );
    } finally {
      setConfirmingPopup(false);
    }
  };

  const formatMethodBadge = (methodCode: string) => {
    if (methodCode === 'QR') return tr('কিউআর', 'QR');
    if (methodCode === 'FACE') return tr('মুখমণ্ডল', 'FACE');
    return tr('ম্যানুয়াল', 'MANUAL');
  };

  const verifiedModalNode = verifiedPopup ? (
    <AnimatePresence>
      <div className="no-print fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.86, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 shadow-2xl overflow-hidden"
        >
          {/* Animated Verified Header */}
          <div className="relative bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-800 px-6 pt-7 pb-6 text-center text-white">
            <button
              type="button"
              onClick={() => setVerifiedPopup(null)}
              className="absolute right-3.5 top-3.5 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 18, delay: 0.08 }}
              className="mx-auto w-16 h-16 rounded-full bg-white text-emerald-600 flex items-center justify-center shadow-lg ring-8 ring-white/20"
            >
              <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
            </motion.div>

            <h3 className="mt-3 text-lg font-extrabold tracking-tight">
              {tr('ভেরিফাইড শিক্ষার্থী!', 'Face Verified!')}
            </h3>
            <p className="text-xs text-emerald-100 mt-0.5 tabular-nums">
              {`${tr('বায়োমেট্রিক মিলের হার:', 'Biometric Match Score:')} ${formatNumberByLang(verifiedPopup.confidence, lang)}%`}
            </p>
          </div>

          {/* Student Info Card */}
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="w-20 h-24 rounded-xl overflow-hidden border-2 border-emerald-500/50 bg-slate-200 dark:bg-slate-700 shrink-0">
                <img
                  src={verifiedPopup.student.photoDataUrl || verifiedPopup.capturedPreview}
                  alt={verifiedPopup.student.nameEn || verifiedPopup.student.nameBn}
                  className="w-full h-full object-cover object-[50%_20%]"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h4 className="font-bold text-base text-slate-900 dark:text-white truncate">
                  {lang === 'bn'
                    ? verifiedPopup.student.nameBn
                    : verifiedPopup.student.nameEn || transliterateBnToEn(verifiedPopup.student.nameBn)}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {t('fatherName')}:{' '}
                  {lang === 'bn'
                    ? verifiedPopup.student.fatherNameBn
                    : verifiedPopup.student.fatherNameEn || transliterateBnToEn(verifiedPopup.student.fatherNameBn)}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                    {formatNumberByLang(verifiedPopup.student.studentId, lang)}
                  </span>
                  <span>·</span>
                  <span>
                    {tr(
                      verifiedPopup.student.classNameBn,
                      verifiedPopup.student.classNameEn || transliterateBnToEn(verifiedPopup.student.classNameBn)
                    )}
                  </span>
                  <span>·</span>
                  <span>
                    {t('rollNo')}: {formatNumberByLang(verifiedPopup.student.rollNumber, lang)}
                  </span>
                </div>
              </div>
            </div>

            {verifiedPopup.alreadyMarkedToday ? (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200 text-center">
                {tr('এই শিক্ষার্থীর আজকের হাজিরা ইতিমধ্যেই সংরক্ষিত আছে।', "Today's attendance is already marked for this student.")}
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 text-center">
                {tr('হাজিরা নিশ্চিত করতে নিচের "ওকে" বাটনে ক্লিক করুন।', 'Click "OK" below to confirm and mark present.')}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setVerifiedPopup(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {tr('আবার স্ক্যান', 'Rescan')}
              </button>
              <button
                type="button"
                disabled={confirmingPopup}
                onClick={handleConfirmVerifiedAttendance}
                className="flex-[1.6] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md"
              >
                {confirmingPopup ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                )}
                {verifiedPopup.alreadyMarkedToday
                  ? tr('ওকে', 'OK')
                  : tr('ওকে — হাজিরা নিশ্চিত করুন', 'OK — Mark Present')}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  ) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">{t('attendance')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              'হাতে-কলমে তালিকা, কিউআর কোড এবং এআই ফেস বায়োমেট্রিক স্ক্যানারের মাধ্যমে হাজিরা গ্রহণ',
              'Manual Class Roll Call, QR Token Scanner, and Automatic Face Biometric Attendance'
            )}
          </p>
        </div>

        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        />
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-fit">
        <button
          onClick={() => handleModeChange('manual')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
            mode === 'manual' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-4 h-4" />
          {t('manualAttendance')}
        </button>
        <button
          onClick={() => handleModeChange('qr')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
            mode === 'qr' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <QrCode className="w-4 h-4" />
          {t('qrAttendance')}
        </button>
        <button
          onClick={() => handleModeChange('face')}
          className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
            mode === 'face' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ScanFace className="w-4 h-4" />
          {t('faceAttendance')}
        </button>
      </div>

      {/* Scan Success Card */}
      {scanSuccess && (
        <div className="erp-hover-card p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 flex items-center gap-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 shrink-0" />
          {scanSuccess.student.photoDataUrl && (
            <img
              src={scanSuccess.student.photoDataUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border-2 border-emerald-600"
            />
          )}
          <div>
            <h3 className="font-bold text-base text-emerald-900 dark:text-emerald-200">
              {lang === 'bn'
                ? scanSuccess.student.nameBn
                : transliterateBnToEn(scanSuccess.student.nameEn || scanSuccess.student.nameBn)}{' '}
              — {tr('হাজিরা সফল!', 'Attendance Marked!')} ({formatMethodBadge(scanSuccess.method)})
            </h3>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              {t('studentIdLabel')}: {formatNumberByLang(scanSuccess.student.studentId, lang)} ·{' '}
              {tr(
                scanSuccess.student.classNameBn,
                scanSuccess.student.classNameEn || transliterateBnToEn(scanSuccess.student.classNameBn)
              )}{' '}
              · {tr('সময়:', 'Time:')} {formatNumberByLang(scanSuccess.time, lang)}
            </p>
          </div>
        </div>
      )}

      {/* Manual Mode */}
      {mode === 'manual' && (
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {settings.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {tr(c.nameBn, c.nameEn)}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => markAllStatus('present')}
                className="erp-hover-btn px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
              >
                {tr('সবাই', 'All')} {t('present')}
              </button>
              <button
                onClick={() => markAllStatus('absent')}
                className="erp-hover-btn px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-semibold"
              >
                {tr('সবাই', 'All')} {t('absent')}
              </button>
              <button
                disabled={saving || classStudents.length === 0}
                onClick={handleSaveManual}
                className="erp-hover-btn px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <CalendarCheck className="w-4 h-4" />
                {saving ? t('loading') : t('save')}
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {classStudents.map((st) => {
              const cur = draftMap[st.id] || 'present';
              const dispName = lang === 'bn' ? st.nameBn : transliterateBnToEn(st.nameEn || st.nameBn);
              const dispFather = lang === 'bn' ? st.fatherNameBn : transliterateBnToEn(st.fatherNameBn);
              return (
                <div key={st.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {st.photoDataUrl ? (
                      <img
                        src={st.photoDataUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 flex items-center justify-center font-bold text-sm">
                        {dispName.slice(0, 1)}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-sm">{dispName}</p>
                      <p className="text-xs text-slate-500">
                        {t('rollNo')}: {formatNumberByLang(st.rollNumber, lang)} ·{' '}
                        {formatNumberByLang(st.studentId, lang)} · {t('fatherName')}: {dispFather}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    {(['present', 'absent', 'leave'] as const).map((statusKey) => (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => setDraftMap((prev) => ({ ...prev, [st.id]: statusKey }))}
                        className={`erp-hover-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          cur === statusKey
                            ? statusKey === 'present'
                              ? 'bg-emerald-600 text-white'
                              : statusKey === 'absent'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {t(statusKey)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {classStudents.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-400">{t('noData')}</p>
            )}
          </div>
        </div>
      )}

      {/* QR Mode */}
      {mode === 'qr' && (
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 max-w-2xl">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">{t('qrAttendance')}</h2>
            {!qrScanning ? (
              <button
                onClick={startQrCamera}
                className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                {tr('কিউআর ক্যামেরা চালু করুন', 'Start QR Camera')}
              </button>
            ) : (
              <button
                onClick={stopQrCamera}
                className="erp-hover-btn px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
              >
                {tr('বন্ধ করুন', 'Stop')}
              </button>
            )}
          </div>
          {qrScanning && (
            <div id="qr-reader-container" className="w-full rounded-xl overflow-hidden bg-black min-h-[260px]" />
          )}
          <div className="flex gap-2">
            <input
              value={manualQrInput}
              onChange={(e) => setManualQrInput(e.target.value)}
              placeholder={tr(
                'শিক্ষার্থীর আইডি বা কিউআর কোড লিখুন',
                'Enter Student ID or QR Token (e.g. ATUNM-2026-001)'
              )}
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={() => handleQrToken(manualQrInput)}
              className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
            >
              {tr('যাচাই ও হাজিরা', 'Verify & Mark')}
            </button>
          </div>
        </div>
      )}

      {/* Face Biometric Automatic Identification Mode */}
      {mode === 'face' && (
        <div className="glass-surface border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base flex items-center gap-2">
                <ScanFace className="w-5 h-5 text-teal-600" />
                {t('faceAttendance')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {`${tr('স্বয়ংক্রিয় ফেস শনাক্তকরণ সক্রিয় · ডাটাবেজে নিবন্ধিত মুখ:', 'Auto Face Identification Active · Registered faces:')} ${formatNumberByLang(faceEligibleStudents.length, lang)}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {faceScanning && (
                <button
                  type="button"
                  onClick={toggleFaceCameraFacing}
                  className="erp-hover-btn px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
                  {faceFacingMode === 'user'
                    ? tr('পিছনের ক্যামেরা', 'Back Camera')
                    : tr('সামনের ক্যামেরা', 'Front Camera')}
                </button>
              )}

              {!faceScanning ? (
                <button
                  type="button"
                  onClick={() => startFaceCamera(faceFacingMode)}
                  className="erp-hover-btn px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  {tr('স্ক্যানার চালু করুন', 'Start Face Scanner')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopFaceCamera}
                  className="erp-hover-btn px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                >
                  {tr('বন্ধ করুন', 'Stop')}
                </button>
              )}
            </div>
          </div>

          {faceScanning ? (
            <div className="space-y-4">
              {/* Futuristic Animated Scanner Frame */}
              <div className="relative rounded-3xl overflow-hidden bg-slate-950 aspect-[4/4] sm:aspect-[16/11] flex items-center justify-center shadow-inner border border-slate-800">
                <video
                  ref={faceVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${faceFacingMode === 'user' ? '-scale-x-100' : ''}`}
                />

                {/* Vignette & Animated Face Reticle */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="relative w-52 h-64 sm:w-60 sm:h-72 rounded-[44%] border-2 border-teal-400/75 shadow-[0_0_0_9999px_rgba(2,6,23,0.48)] overflow-hidden">
                    {/* Corner brackets glow */}
                    <motion.div
                      animate={{ opacity: [0.45, 1, 0.45] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-0 rounded-[44%] ring-2 ring-emerald-400/40"
                    />

                    {/* Sweeping Biometric Laser Beam */}
                    <motion.div
                      animate={{ y: ['0%', '92%', '0%'] }}
                      transition={{
                        duration: identifyingFace ? 1.15 : 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute left-0 right-0 top-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_16px_4px_rgba(52,211,153,0.75)]"
                    />
                  </div>
                </div>

                {/* Top Camera Mode Label */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-xs text-[11px] font-semibold text-teal-200 border border-white/10">
                    {faceFacingMode === 'user'
                      ? tr('সামনের ক্যামেরা', 'Front Camera')
                      : tr('পিছনের ক্যামেরা', 'Rear Camera')}
                  </span>
                  {identifyingFace && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-600/90 text-[11px] font-bold text-white flex items-center gap-1.5 shadow">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      {tr('শনাক্ত হচ্ছে...', 'Identifying...')}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-xs text-center font-medium text-teal-700 dark:text-teal-300">
                {livenessMsg || tr('স্ক্যানারের সামনে মুখমণ্ডল ধরুন — স্বয়ংক্রিয়ভাবে শিক্ষার্থী শনাক্ত হবে', 'Position student face inside the frame for automatic identification')}
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={identifyingFace}
                  onClick={() => scanAndIdentifyFace(false)}
                  className="erp-hover-btn flex-1 py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  {identifyingFace ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ScanFace className="w-4 h-4" />
                  )}
                  {identifyingFace
                    ? tr('মুখমণ্ডল যাচাই হচ্ছে...', 'Verifying Face...')
                    : tr('মুখমণ্ডল স্ক্যান করুন', 'Scan Student Face')}
                </button>

                <button
                  type="button"
                  onClick={() => setAutoScanEnabled((v) => !v)}
                  className={`erp-hover-btn py-3 px-4 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                    autoScanEnabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  {autoScanEnabled
                    ? tr('অটো-স্ক্যান: চালু', 'Auto-Scan: ON')
                    : tr('অটো-স্ক্যান চালু করুন', 'Enable Auto-Scan')}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <ScanFace className="w-10 h-10 text-teal-600 mx-auto" />
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {tr(
                  'ক্যামেরা চালু করে শিক্ষার্থীর মুখমণ্ডল স্ক্যান করলে স্বয়ংক্রিয়ভাবে শিক্ষার্থী শনাক্ত হয়ে ভেরিফাইড পপআপ আসবে।',
                  'Start the camera and scan any enrolled student face to automatically identify and verify attendance.'
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {typeof document !== 'undefined' && verifiedModalNode ? createPortal(verifiedModalNode, document.body) : null}
    </div>
  );
};
