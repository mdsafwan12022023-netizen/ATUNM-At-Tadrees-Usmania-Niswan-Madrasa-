import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  Loader2,
  RefreshCw,
  RotateCw,
  Save,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { BANGLADESH_GEO, TARAPUR_VILLAGES } from '../data/bangladeshGeo';
import { computeNextClassStudentId } from '../data/questionBankDefaults';
import { StudentDocumentBundle, StudentRecord } from '../types/erp';
import {
  compressImageFile,
  displayGeoName,
  encryptBiometricSignature,
  formatNumberByLang,
  normalizeStudentId,
  rotateDataUrl,
  transliterateBnToEn,
} from '../utils/imageAndExport';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';

interface StudentEditModalProps {
  open: boolean;
  student: StudentRecord;
  initialDocsBundle: StudentDocumentBundle | null;
  initialTab?: EditTab;
  onClose: () => void;
  onSaved: (updatedDocs?: StudentDocumentBundle) => void;
}

type EditTab = 'personal' | 'parents' | 'address' | 'academic' | 'kyc';
type DocKey = 'birthCertImage' | 'fatherNidImage' | 'motherNidImage';
type OcrTarget = 'birth_certificate' | 'father_nid' | 'mother_nid';

export const StudentEditModal: React.FC<StudentEditModalProps> = ({
  open,
  student,
  initialDocsBundle,
  initialTab = 'personal',
  onClose,
  onSaved,
}) => {
  const { settings, students, updateStudent, t, tr, lang, notify } = useErp();

  const lifetimeSessions = useMemo(
    () => generateLifetimeSessions(settings.sessions),
    [settings.sessions]
  );

  const [activeTab, setActiveTab] = useState<EditTab>(initialTab);
  const [saving, setSaving] = useState(false);

  // 1. Personal & Student ID
  const [studentIdVal, setStudentIdVal] = useState(student.studentId || '');
  const [nameBn, setNameBn] = useState(student.nameBn || '');
  const [nameEn, setNameEn] = useState(student.nameEn || '');
  const [dob, setDob] = useState(student.dob || '');
  const [birthRegNo, setBirthRegNo] = useState(student.birthRegNo || '');
  const [birthPlace, setBirthPlace] = useState(student.birthPlace || '');
  const [gender, setGender] = useState<'female' | 'male'>(student.gender || 'female');
  const [nationality, setNationality] = useState(student.nationality || 'বাংলাদেশী');
  const [bloodGroup, setBloodGroup] = useState(student.bloodGroup || '');
  const [religion, setReligion] = useState(student.religion || 'ইসলাম');
  const [studentPhone, setStudentPhone] = useState(student.studentPhone || '');
  const [photoDataUrl, setPhotoDataUrl] = useState(student.photoDataUrl || '');

  // 2. Parents & Guardian
  const [fatherNameBn, setFatherNameBn] = useState(student.fatherNameBn || '');
  const [fatherNameEn, setFatherNameEn] = useState(student.fatherNameEn || '');
  const [fatherNid, setFatherNid] = useState(student.fatherNid || '');
  const [fatherPhone, setFatherPhone] = useState(student.fatherPhone || '');
  const [fatherOccupation, setFatherOccupation] = useState(student.fatherOccupation || '');
  const [fatherAddress, setFatherAddress] = useState(student.fatherAddress || '');

  const [motherNameBn, setMotherNameBn] = useState(student.motherNameBn || '');
  const [motherNameEn, setMotherNameEn] = useState(student.motherNameEn || '');
  const [motherNid, setMotherNid] = useState(student.motherNid || '');
  const [motherPhone, setMotherPhone] = useState(student.motherPhone || '');
  const [motherOccupation, setMotherOccupation] = useState(student.motherOccupation || '');
  const [motherAddress, setMotherAddress] = useState(student.motherAddress || '');

  const [guardianName, setGuardianName] = useState(student.guardianName || '');
  const [guardianRelation, setGuardianRelation] = useState(student.guardianRelation || '');
  const [guardianPhone, setGuardianPhone] = useState(student.guardianPhone || '');

  // 3. Address
  const [permDivision, setPermDivision] = useState(
    student.permanentAddress?.division || BANGLADESH_GEO[0].name
  );
  const [permDistrict, setPermDistrict] = useState(
    student.permanentAddress?.district || BANGLADESH_GEO[0].districts[0].name
  );
  const [permUpazila, setPermUpazila] = useState(
    student.permanentAddress?.upazila || BANGLADESH_GEO[0].districts[0].upazilas[0].name
  );
  const [permUnion, setPermUnion] = useState(
    student.permanentAddress?.union || BANGLADESH_GEO[0].districts[0].upazilas[0].unions[0]
  );
  const [permVillage, setPermVillage] = useState(student.permanentAddress?.village || '');
  const [permWard, setPermWard] = useState(student.permanentAddress?.ward || '');
  const [permDetails, setPermDetails] = useState(student.permanentAddress?.details || '');
  const [sameAsPermanent, setSameAsPermanent] = useState(
    !student.presentAddress?.details ||
      student.presentAddress?.details === student.permanentAddress?.details
  );
  const [presDetails, setPresDetails] = useState(student.presentAddress?.details || '');

  // 4. Academic & Fees
  const [classId, setClassId] = useState(student.classId || settings.classes[0]?.id || 'play');
  const [rollNumber, setRollNumber] = useState(student.rollNumber || '');
  const [department, setDepartment] = useState(student.department || '');
  const [session, setSession] = useState(student.session || settings.currentSession || '2026');
  const [admissionDate, setAdmissionDate] = useState(student.admissionDate || '');
  const [residenceType, setResidenceType] = useState<'residential' | 'non_residential'>(
    student.residenceType || 'residential'
  );
  const [status, setStatus] = useState<'active' | 'inactive' | 'graduated'>(student.status || 'active');
  const [previousInstitution, setPreviousInstitution] = useState(student.previousInstitution || '');
  const [previousClass, setPreviousClass] = useState(student.previousClass || '');
  const [previousSession, setPreviousSession] = useState(student.previousSession || '');
  const [admissionFeeAmount, setAdmissionFeeAmount] = useState(Number(student.admissionFeeAmount) || 0);
  const [admissionFeeDiscount, setAdmissionFeeDiscount] = useState(Number(student.admissionFeeDiscount) || 0);
  const [admissionFeePaid, setAdmissionFeePaid] = useState(Number(student.admissionFeePaid) || 0);

  // 5. KYC Scans & Biometric
  const [birthCertImage, setBirthCertImage] = useState(initialDocsBundle?.birthCertImage || '');
  const [fatherNidImage, setFatherNidImage] = useState(initialDocsBundle?.fatherNidImage || '');
  const [motherNidImage, setMotherNidImage] = useState(initialDocsBundle?.motherNidImage || '');
  const [biometricEnrolled, setBiometricEnrolled] = useState(Boolean(student.biometricEnrolled));
  const [biometricConsent, setBiometricConsent] = useState(
    student.biometricConsent !== undefined ? Boolean(student.biometricConsent) : true
  );
  const [biometricTemplateEncrypted, setBiometricTemplateEncrypted] = useState(
    initialDocsBundle?.biometricTemplateEncrypted || ''
  );
  const [ocrBusy, setOcrBusy] = useState<OcrTarget | null>(null);

  // Camera state (shared cleanly for Photo, Doc Scan, and Biometric KYC)
  const [cameraMode, setCameraMode] = useState<
    | { kind: 'photo' }
    | { kind: 'doc'; docKey: DocKey; ocrTarget: OcrTarget }
    | { kind: 'biometric' }
    | null
  >(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setStudentIdVal(student.studentId || '');
  }, [student.id, student.studentId]);

  useEffect(() => {
    setBirthCertImage(initialDocsBundle?.birthCertImage || '');
    setFatherNidImage(initialDocsBundle?.fatherNidImage || '');
    setMotherNidImage(initialDocsBundle?.motherNidImage || '');
    setBiometricTemplateEncrypted(initialDocsBundle?.biometricTemplateEncrypted || '');
  }, [initialDocsBundle]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  if (!open) return null;

  const divObj = BANGLADESH_GEO.find((d) => d.name === permDivision) || BANGLADESH_GEO[0];
  const distObj = divObj.districts.find((d) => d.name === permDistrict) || divObj.districts[0];
  const upaObj = distObj.upazilas.find((u) => u.name === permUpazila) || distObj.upazilas[0];

  const rebuildPermDetails = (
    villageVal: string,
    wardVal: string,
    unionVal: string,
    upaVal: string,
    distVal: string
  ) => {
    const cleanUnion = unionVal.split('(')[0].trim();
    const cleanUpa = upaVal.split('(')[0].trim();
    const cleanDist = distVal.split('(')[0].trim();
    const parts = [
      villageVal.trim(),
      wardVal.trim() ? `ওয়ার্ড-${wardVal.trim()}` : '',
      cleanUnion,
      cleanUpa,
      cleanDist,
    ].filter(Boolean);
    return parts.join(', ');
  };

  const launchCamera = async (
    nextMode: NonNullable<typeof cameraMode>,
    preferredFacing: 'user' | 'environment'
  ) => {
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: preferredFacing },
      });
      streamRef.current = stream;
      setFacingMode(preferredFacing);
      setCameraMode(nextMode);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch {
      notify(
        'error',
        tr('ক্যামেরা চালু করা যায়নি। অনুমতি পরীক্ষা করুন।', 'Camera access denied or unavailable.')
      );
    }
  };

  const toggleFacingCamera = async () => {
    if (!cameraMode) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    await launchCamera(cameraMode, nextFacing);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 420, 0.8);
    setPhotoDataUrl(compressed);
  };

  const handleRotatePhoto = async () => {
    if (!photoDataUrl) return;
    const rotated = await rotateDataUrl(photoDataUrl, 90);
    setPhotoDataUrl(rotated);
  };

  const runOcrForDoc = async (imageBase64: string, target: OcrTarget) => {
    setOcrBusy(target);
    try {
      const res = await fetch('/api/ocr/document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, documentType: target }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        extracted?: Record<string, string>;
        error?: string;
      };
      if (!res.ok || !json.extracted) {
        throw new Error(json.error || 'OCR failed');
      }
      const d = json.extracted;
      if (target === 'birth_certificate') {
        if (d.nameBn) setNameBn(d.nameBn);
        if (d.nameEn) setNameEn(d.nameEn);
        if (d.dob) setDob(d.dob);
        if (d.documentNumber) setBirthRegNo(d.documentNumber);
        if (d.fatherNameBn) setFatherNameBn(d.fatherNameBn);
        if (d.fatherNameEn) setFatherNameEn(d.fatherNameEn);
        if (d.motherNameBn) setMotherNameBn(d.motherNameBn);
        if (d.motherNameEn) setMotherNameEn(d.motherNameEn);
        if (d.birthPlace) setBirthPlace(d.birthPlace);
      } else if (target === 'father_nid') {
        if (d.nameBn) setFatherNameBn(d.nameBn);
        if (d.nameEn) setFatherNameEn(d.nameEn);
        if (d.documentNumber) setFatherNid(d.documentNumber);
        if (d.address) setFatherAddress(d.address);
      } else if (target === 'mother_nid') {
        if (d.nameBn) setMotherNameBn(d.nameBn);
        if (d.nameEn) setMotherNameEn(d.nameEn);
        if (d.documentNumber) setMotherNid(d.documentNumber);
        if (d.address) setMotherAddress(d.address);
      }
      notify(
        'success',
        tr('ডকুমেন্ট স্ক্যান করে তথ্য স্বয়ংক্রিয়ভাবে আপডেট করা হয়েছে।', 'Document scanned and fields auto-filled.')
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : tr('ডকুমেন্ট OCR ব্যর্থ হয়েছে।', 'OCR scan failed.')
      );
    } finally {
      setOcrBusy(null);
    }
  };

  const handleDocUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    docKey: DocKey,
    ocrTarget: OcrTarget
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compact = await compressImageFile(file, 720, 0.72);
    if (docKey === 'birthCertImage') setBirthCertImage(compact);
    if (docKey === 'fatherNidImage') setFatherNidImage(compact);
    if (docKey === 'motherNidImage') setMotherNidImage(compact);
    e.target.value = '';
    const hiRes = await compressImageFile(file, 1400, 0.88);
    await runOcrForDoc(hiRes, ocrTarget);
  };

  const captureFromActiveCamera = async () => {
    const video = videoRef.current;
    if (!video || !cameraMode) return;

    if (cameraMode.kind === 'photo') {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, 400, 480);
        setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.82));
      }
      stopCamera();
      setCameraMode(null);
      return;
    }

    if (cameraMode.kind === 'doc') {
      const rawW = video.videoWidth || 1280;
      const rawH = video.videoHeight || 720;
      const scale = Math.min(1, 1400 / Math.max(rawW, rawH));
      const hiCanvas = document.createElement('canvas');
      hiCanvas.width = Math.round(rawW * scale);
      hiCanvas.height = Math.round(rawH * scale);
      const hiCtx = hiCanvas.getContext('2d');
      if (!hiCtx) return;
      hiCtx.drawImage(video, 0, 0, hiCanvas.width, hiCanvas.height);
      const hiRes = hiCanvas.toDataURL('image/jpeg', 0.88);

      const compactScale = Math.min(1, 720 / Math.max(rawW, rawH));
      const cCanvas = document.createElement('canvas');
      cCanvas.width = Math.round(rawW * compactScale);
      cCanvas.height = Math.round(rawH * compactScale);
      const cCtx = cCanvas.getContext('2d');
      if (cCtx) {
        cCtx.drawImage(video, 0, 0, cCanvas.width, cCanvas.height);
        const compact = cCanvas.toDataURL('image/jpeg', 0.72);
        if (cameraMode.docKey === 'birthCertImage') setBirthCertImage(compact);
        if (cameraMode.docKey === 'fatherNidImage') setFatherNidImage(compact);
        if (cameraMode.docKey === 'motherNidImage') setMotherNidImage(compact);
      }
      const ocrTarget = cameraMode.ocrTarget;
      stopCamera();
      setCameraMode(null);
      await runOcrForDoc(hiRes, ocrTarget);
      return;
    }

    if (cameraMode.kind === 'biometric') {
      const vecCanvas = document.createElement('canvas');
      vecCanvas.width = 16;
      vecCanvas.height = 16;
      const vCtx = vecCanvas.getContext('2d');
      const vector: number[] = [];
      if (vCtx) {
        vCtx.drawImage(video, 0, 0, 16, 16);
        const pixels = vCtx.getImageData(0, 0, 16, 16).data;
        for (let i = 0; i < pixels.length; i += 16) {
          vector.push(Math.round((pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3));
        }
      }
      if (!photoDataUrl) {
        const pCanvas = document.createElement('canvas');
        pCanvas.width = 400;
        pCanvas.height = 480;
        const pCtx = pCanvas.getContext('2d');
        if (pCtx) {
          pCtx.drawImage(video, 0, 0, 400, 480);
          setPhotoDataUrl(pCanvas.toDataURL('image/jpeg', 0.82));
        }
      }
      const encrypted = encryptBiometricSignature(vector, 'ATUNM_BIOMETRIC_VAULT_KEY');
      setBiometricTemplateEncrypted(encrypted);
      setBiometricEnrolled(true);
      setBiometricConsent(true);
      stopCamera();
      setCameraMode(null);
      notify(
        'success',
        tr('ফেস বায়োমেট্রিক টেমপ্লেট আপডেট হয়েছে।', 'Face Biometric template updated.')
      );
    }
  };

  const handleGenerateNextClassId = () => {
    const cIdx = Math.max(0, settings.classes.findIndex((c) => c.id === classId));
    const clsObj = settings.classes[cIdx];
    const generated = computeNextClassStudentId({
      session,
      classItem: clsObj,
      classIndex: cIdx,
      existingStudents: students.filter((s) => s.id !== student.id),
    });
    setStudentIdVal(generated);
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = studentIdVal.trim();
    if (!trimmedId) {
      setActiveTab('academic');
      notify('error', tr('শিক্ষার্থীর আইডি নম্বর আবশ্যক।', 'Student ID is required.'));
      return;
    }
    const duplicate = students.find(
      (s) =>
        !s.isDeleted &&
        s.id !== student.id &&
        normalizeStudentId(s.studentId) === normalizeStudentId(trimmedId)
    );
    if (duplicate) {
      setActiveTab('academic');
      notify(
        'error',
        tr(
          `এই আইডি নম্বর (${trimmedId}) ইতোমধ্যে ${duplicate.nameBn}-এর জন্য ব্যবহৃত হচ্ছে।`,
          `Student ID ${trimmedId} is already assigned to ${duplicate.nameEn || duplicate.nameBn}.`
        )
      );
      return;
    }
    if (!nameBn.trim()) {
      setActiveTab('personal');
      notify('error', tr('শিক্ষার্থীর বাংলা নাম আবশ্যক।', 'Student Name (Bangla) is required.'));
      return;
    }
    if (!fatherNameBn.trim() || !fatherPhone.trim()) {
      setActiveTab('parents');
      notify(
        'error',
        tr('পিতার নাম ও মোবাইল নম্বর আবশ্যক।', "Father's Name and Phone are required.")
      );
      return;
    }

    setSaving(true);
    try {
      const classObj = settings.classes.find((c) => c.id === classId);
      const finalPermDetails =
        permDetails.trim() ||
        rebuildPermDetails(permVillage, permWard, permUnion, permUpazila, permDistrict);

      const permAddr = {
        country: student.permanentAddress?.country || 'বাংলাদেশ',
        division: permDivision,
        district: permDistrict,
        upazila: permUpazila,
        union: permUnion,
        village: permVillage.trim(),
        ward: permWard.trim(),
        details: finalPermDetails,
      };

      const presAddr = sameAsPermanent
        ? permAddr
        : {
            ...permAddr,
            details: presDetails.trim() || finalPermDetails,
          };

      const patch: Partial<StudentRecord> = {
        studentId: trimmedId,
        qrToken: `ATUNM_QR:${trimmedId}:${student.id}`,
        nameBn: nameBn.trim(),
        nameEn: nameEn.trim() || transliterateBnToEn(nameBn.trim()),
        dob: dob.trim(),
        birthRegNo: birthRegNo.trim(),
        birthPlace: birthPlace.trim(),
        gender,
        nationality: nationality.trim(),
        bloodGroup: bloodGroup.trim(),
        religion: religion.trim(),
        studentPhone: studentPhone.trim(),
        photoDataUrl,
        fatherNameBn: fatherNameBn.trim(),
        fatherNameEn: fatherNameEn.trim(),
        fatherNid: fatherNid.trim(),
        fatherPhone: fatherPhone.trim(),
        fatherOccupation: fatherOccupation.trim(),
        fatherAddress: fatherAddress.trim() || finalPermDetails,
        motherNameBn: motherNameBn.trim(),
        motherNameEn: motherNameEn.trim(),
        motherNid: motherNid.trim(),
        motherPhone: motherPhone.trim(),
        motherOccupation: motherOccupation.trim(),
        motherAddress: motherAddress.trim() || finalPermDetails,
        guardianName: guardianName.trim() || fatherNameBn.trim(),
        guardianRelation: guardianRelation.trim() || tr('পিতা', 'Father'),
        guardianPhone: guardianPhone.trim() || fatherPhone.trim(),
        permanentAddress: permAddr,
        presentAddress: presAddr,
        classId,
        classNameBn: classObj ? classObj.nameBn : student.classNameBn,
        classNameEn: classObj ? classObj.nameEn : student.classNameEn,
        rollNumber: rollNumber.trim(),
        department: department.trim(),
        session: session.trim(),
        admissionDate: admissionDate.trim(),
        residenceType,
        status,
        previousInstitution: previousInstitution.trim(),
        previousClass: previousClass.trim(),
        previousSession: previousSession.trim(),
        admissionFeeAmount: Math.max(0, Number(admissionFeeAmount) || 0),
        admissionFeeDiscount: Math.max(0, Number(admissionFeeDiscount) || 0),
        admissionFeePaid: Math.max(0, Number(admissionFeePaid) || 0),
        biometricEnrolled,
        biometricConsent,
      };

      const docBundle: Partial<StudentDocumentBundle> | undefined =
        initialDocsBundle !== null ||
        birthCertImage ||
        fatherNidImage ||
        motherNidImage ||
        biometricTemplateEncrypted
          ? {
              studentDocId: student.id,
              ...(birthCertImage || initialDocsBundle?.birthCertImage ? { birthCertImage: birthCertImage || '' } : {}),
              ...(fatherNidImage || initialDocsBundle?.fatherNidImage ? { fatherNidImage: fatherNidImage || '' } : {}),
              ...(motherNidImage || initialDocsBundle?.motherNidImage ? { motherNidImage: motherNidImage || '' } : {}),
              ...(biometricEnrolled || initialDocsBundle?.biometricTemplateEncrypted
                ? {
                    biometricTemplateEncrypted: biometricEnrolled ? biometricTemplateEncrypted : '',
                    biometricUpdatedAt: new Date().toISOString(),
                  }
                : {}),
            }
          : undefined;

      await updateStudent(
        student.id,
        patch,
        tr('অ্যাডমিন কর্তৃক সম্পূর্ণ প্রোফাইল ও আইডি সম্পাদিত', 'Full profile updated by Admin'),
        docBundle
      );

      notify('success', tr('শিক্ষার্থীর সকল তথ্য সফলভাবে আপডেট হয়েছে!', 'All student details updated!'));
      onSaved({ studentDocId: student.id, ...docBundle });
      onClose();
    } catch {
      notify('error', tr('তথ্য সংরক্ষণে সমস্যা হয়েছে।', 'Failed to save changes.'));
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600';
  const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1';

  const modalNode = (
    <div className="no-print fixed inset-0 z-[110] flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4">
      <form
        onSubmit={handleSaveAll}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-teal-800 to-emerald-800 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold truncate">
              {tr('শিক্ষার্থীর সম্পূর্ণ তথ্য সম্পাদনা', 'Edit Complete Student Profile')}
            </h2>
            <p className="text-xs text-teal-100 truncate tabular-nums">
              {lang === 'bn' ? student.nameBn : student.nameEn || student.nameBn} · {formatNumberByLang(student.studentId, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            aria-label={tr('বন্ধ করুন', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 bg-slate-50 dark:bg-slate-900/80 shrink-0">
          {[
            { id: 'personal', label: tr('১. ব্যক্তিগত ও ছবি', '1. Personal & Photo') },
            { id: 'parents', label: tr('২. পিতা-মাতা ও অভিভাবক', '2. Parents & Guardian') },
            { id: 'address', label: tr('৩. ঠিকানা ব্যবস্থাপনা', '3. Address') },
            { id: 'academic', label: tr('৪. একাডেমিক ও ফি', '4. Academic & Fees') },
            { id: 'kyc', label: tr('৫. ডকুমেন্টস ও বায়োমেট্রিক', '5. Docs & Biometric') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as EditTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Active Inline Camera Panel */}
          {cameraMode && (
            <div className="rounded-2xl border-2 border-teal-500 bg-slate-950 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-white">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-teal-400" />
                  {cameraMode.kind === 'biometric'
                    ? tr('লাইভ ফেস বায়োমেট্রিক ক্যাপচার', 'Live Face Biometric Capture')
                    : cameraMode.kind === 'photo'
                    ? tr('শিক্ষার্থীর ছবি তুলুন', 'Capture Student Photo')
                    : tr('ডকুমেন্ট ক্যামেরা স্ক্যান', 'Document Camera Scan')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleFacingCamera}
                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {tr('ক্যামেরা বদলান', 'Switch Camera')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setCameraMode(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                  >
                    {t('cancel')}
                  </button>
                </div>
              </div>
              <div className="relative rounded-xl overflow-hidden bg-black max-h-72 flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className={`w-full max-h-72 object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                />
                {cameraMode.kind === 'biometric' && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-44 h-52 rounded-full border-2 border-dashed border-emerald-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={captureFromActiveCamera}
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                {cameraMode.kind === 'biometric'
                  ? tr('ফেস ক্যাপচার ও এনরোল করুন', 'Capture & Enroll Face')
                  : tr('ছবি ক্যাপচার করুন', 'Capture Photo')}
              </button>
            </div>
          )}

          {/* TAB 1: PERSONAL & PHOTO */}
          {activeTab === 'personal' && (
            <div className="space-y-5">
              {/* Photo bar */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <div className="w-24 h-28 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center shrink-0">
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt={nameEn || nameBn}
                      className="w-full h-full object-cover object-[50%_20%]"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">{tr('ছবি নেই', 'No Photo')}</span>
                  )}
                </div>
                <div className="space-y-2 flex-1 min-w-[200px]">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {tr('শিক্ষার্থীর পাসপোর্ট/এনআইডি স্টাইল ছবি', 'Student Portrait Photo')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      {tr('ছবি আপলোড', 'Upload Photo')}
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() => launchCamera({ kind: 'photo' }, 'user')}
                      className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {tr('লাইভ ক্যামেরা', 'Live Camera')}
                    </button>
                    {photoDataUrl && (
                      <>
                        <button
                          type="button"
                          onClick={handleRotatePhoto}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          {tr('ঘোরান', 'Rotate')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoDataUrl('')}
                          className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {tr('মুছুন', 'Remove')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>
                    {tr('শিক্ষার্থীর আইডি নম্বর *', 'Student ID Number *')}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      value={studentIdVal}
                      onChange={(e) => setStudentIdVal(e.target.value)}
                      className={`${inputCls} font-mono font-bold`}
                    />
                    <button
                      type="button"
                      onClick={handleGenerateNextClassId}
                      title={tr('স্বয়ংক্রিয় শ্রেণিভিত্তিক আইডি তৈরি করুন', 'Auto-generate Class ID')}
                      className="px-2.5 py-2 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-semibold shrink-0"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>
                    {tr('শিক্ষার্থীর নাম (বাংলা) *', 'Student Name (Bangla) *')}
                  </label>
                  <input value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>
                    {tr('শিক্ষার্থীর নাম (ইংরেজি)', 'Student Name (English)')}
                  </label>
                  <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('জন্ম তারিখ', 'Date of Birth')}</label>
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>
                    {tr('জন্ম নিবন্ধন নম্বর', 'Birth Registration No.')}
                  </label>
                  <input value={birthRegNo} onChange={(e) => setBirthRegNo(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('জন্মস্থান', 'Birth Place')}</label>
                  <input value={birthPlace} onChange={(e) => setBirthPlace(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('লিঙ্গ', 'Gender')}</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'female' | 'male')}
                    className={inputCls}
                  >
                    <option value="female">{tr('ছাত্রী (নারী)', 'Female')}</option>
                    <option value="male">{tr('ছাত্র (পুরুষ)', 'Male')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{tr('জাতীয়তা', 'Nationality')}</label>
                  <input value={nationality} onChange={(e) => setNationality(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('রক্তের গ্রুপ', 'Blood Group')}</label>
                  <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className={inputCls}>
                    <option value="">{tr('-- নির্বাচন করুন --', '-- Select --')}</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{tr('ধর্ম', 'Religion')}</label>
                  <input value={religion} onChange={(e) => setReligion(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>
                    {tr('শিক্ষার্থীর মোবাইল (যদি থাকে)', 'Student Phone (Optional)')}
                  </label>
                  <input value={studentPhone} onChange={(e) => setStudentPhone(e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PARENTS & GUARDIAN */}
          {activeTab === 'parents' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  {tr('পিতার তথ্য', "Father's Information")}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{tr('পিতার নাম (বাংলা) *', "Father's Name (Bn) *")}</label>
                    <input value={fatherNameBn} onChange={(e) => setFatherNameBn(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('পিতার নাম (ইংরেজি)', "Father's Name (En)")}</label>
                    <input value={fatherNameEn} onChange={(e) => setFatherNameEn(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('পিতার এনআইডি নম্বর', "Father's NID No.")}</label>
                    <input value={fatherNid} onChange={(e) => setFatherNid(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('পিতার মোবাইল নম্বর *', "Father's Phone *")}</label>
                    <input value={fatherPhone} onChange={(e) => setFatherPhone(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('পিতার পেশা', "Father's Occupation")}</label>
                    <input value={fatherOccupation} onChange={(e) => setFatherOccupation(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('পিতার ঠিকানা', "Father's Address")}</label>
                    <input value={fatherAddress} onChange={(e) => setFatherAddress(e.target.value)} className={inputCls} />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  {tr('মাতার তথ্য', "Mother's Information")}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{tr('মাতার নাম (বাংলা)', "Mother's Name (Bn)")}</label>
                    <input value={motherNameBn} onChange={(e) => setMotherNameBn(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('মাতার নাম (ইংরেজি)', "Mother's Name (En)")}</label>
                    <input value={motherNameEn} onChange={(e) => setMotherNameEn(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('মাতার এনআইডি নম্বর', "Mother's NID No.")}</label>
                    <input value={motherNid} onChange={(e) => setMotherNid(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('মাতার মোবাইল নম্বর', "Mother's Phone")}</label>
                    <input value={motherPhone} onChange={(e) => setMotherPhone(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('মাতার পেশা', "Mother's Occupation")}</label>
                    <input value={motherOccupation} onChange={(e) => setMotherOccupation(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('মাতার ঠিকানা', "Mother's Address")}</label>
                    <input value={motherAddress} onChange={(e) => setMotherAddress(e.target.value)} className={inputCls} />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  {tr('আইনগত অভিভাবকের তথ্য', 'Local / Legal Guardian')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{tr('অভিভাবকের নাম', 'Guardian Name')}</label>
                    <input value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('সম্পর্ক', 'Relation')}</label>
                    <input value={guardianRelation} onChange={(e) => setGuardianRelation(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('অভিভাবকের মোবাইল', 'Guardian Phone')}</label>
                    <input value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className={inputCls} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ADDRESS */}
          {activeTab === 'address' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  {tr('স্থায়ী ঠিকানা', 'Permanent Address')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{tr('বিভাগ', 'Division')}</label>
                    <select
                      value={permDivision}
                      onChange={(e) => {
                        const div = BANGLADESH_GEO.find((d) => d.name === e.target.value) || BANGLADESH_GEO[0];
                        const dist = div.districts[0];
                        const upa = dist.upazilas[0];
                        const uni = upa.unions[0];
                        setPermDivision(div.name);
                        setPermDistrict(dist.name);
                        setPermUpazila(upa.name);
                        setPermUnion(uni);
                        setPermDetails(rebuildPermDetails(permVillage, permWard, uni, upa.name, dist.name));
                      }}
                      className={inputCls}
                    >
                      {BANGLADESH_GEO.map((d) => (
                        <option key={d.name} value={d.name}>
                          {displayGeoName(d.name, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{tr('জেলা', 'District')}</label>
                    <select
                      value={permDistrict}
                      onChange={(e) => {
                        const dist = divObj.districts.find((d) => d.name === e.target.value) || divObj.districts[0];
                        const upa = dist.upazilas[0];
                        const uni = upa.unions[0];
                        setPermDistrict(dist.name);
                        setPermUpazila(upa.name);
                        setPermUnion(uni);
                        setPermDetails(rebuildPermDetails(permVillage, permWard, uni, upa.name, dist.name));
                      }}
                      className={inputCls}
                    >
                      {divObj.districts.map((d) => (
                        <option key={d.name} value={d.name}>
                          {displayGeoName(d.name, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{tr('উপজেলা / থানা', 'Upazila')}</label>
                    <select
                      value={permUpazila}
                      onChange={(e) => {
                        const upa = distObj.upazilas.find((u) => u.name === e.target.value) || distObj.upazilas[0];
                        const uni = upa.unions[0];
                        setPermUpazila(upa.name);
                        setPermUnion(uni);
                        setPermDetails(rebuildPermDetails(permVillage, permWard, uni, upa.name, permDistrict));
                      }}
                      className={inputCls}
                    >
                      {distObj.upazilas.map((u) => (
                        <option key={u.name} value={u.name}>
                          {displayGeoName(u.name, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{tr('ইউনিয়ন / পৌরসভা', 'Union / Pourashava')}</label>
                    <select
                      value={permUnion}
                      onChange={(e) => {
                        setPermUnion(e.target.value);
                        setPermDetails(
                          rebuildPermDetails(permVillage, permWard, e.target.value, permUpazila, permDistrict)
                        );
                      }}
                      className={inputCls}
                    >
                      {!upaObj.unions.includes(permUnion) && permUnion && (
                        <option value={permUnion}>{displayGeoName(permUnion, lang)}</option>
                      )}
                      {upaObj.unions.map((un) => (
                        <option key={un} value={un}>
                          {displayGeoName(un, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{tr('গ্রাম / মহল্লা', 'Village / Area')}</label>
                    <input
                      list="edit-village-presets"
                      value={permVillage}
                      onChange={(e) => {
                        setPermVillage(e.target.value);
                        setPermDetails(
                          rebuildPermDetails(e.target.value, permWard, permUnion, permUpazila, permDistrict)
                        );
                      }}
                      className={inputCls}
                    />
                    <datalist id="edit-village-presets">
                      {TARAPUR_VILLAGES.map((v) => (
                        <option key={v} value={v} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className={labelCls}>{tr('ওয়ার্ড নং', 'Ward No.')}</label>
                    <input
                      value={permWard}
                      onChange={(e) => {
                        setPermWard(e.target.value);
                        setPermDetails(
                          rebuildPermDetails(permVillage, e.target.value, permUnion, permUpazila, permDistrict)
                        );
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>
                    {tr('পূর্ণ স্থায়ী ঠিকানা (বিস্তারিত)', 'Full Permanent Address Summary')}
                  </label>
                  <input value={permDetails} onChange={(e) => setPermDetails(e.target.value)} className={inputCls} />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsPermanent}
                    onChange={(e) => setSameAsPermanent(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  {tr('বর্তমান ঠিকানা স্থায়ী ঠিকানার অনুরূপ', 'Present address same as permanent address')}
                </label>
                {!sameAsPermanent && (
                  <div>
                    <label className={labelCls}>{tr('বর্তমান ঠিকানা', 'Present Address')}</label>
                    <input
                      value={presDetails}
                      onChange={(e) => setPresDetails(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: ACADEMIC & FEES */}
          {activeTab === 'academic' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>{tr('শিক্ষার্থী আইডি নম্বর *', 'Student ID Number *')}</label>
                  <div className="flex gap-1.5">
                    <input
                      value={studentIdVal}
                      onChange={(e) => setStudentIdVal(e.target.value)}
                      className={`${inputCls} font-mono font-bold`}
                    />
                    <button
                      type="button"
                      onClick={handleGenerateNextClassId}
                      title={tr('স্বয়ংক্রিয় শ্রেণিভিত্তিক আইডি', 'Auto Class ID')}
                      className="px-2.5 py-2 rounded-xl border border-teal-600/40 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-semibold shrink-0"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>{t('className')}</label>
                  <select value={classId} onChange={(e) => setClassId(e.target.value)} className={inputCls}>
                    {settings.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(c.nameBn, c.nameEn)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{t('rollNo')}</label>
                  <input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('বিভাগ', 'Department')}</label>
                  <input value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('শিক্ষাবর্ষ', 'Session')}</label>
                  <select value={session} onChange={(e) => setSession(e.target.value)} className={inputCls}>
                    {lifetimeSessions.map((s) => (
                      <option key={s} value={s}>
                        {formatNumberByLang(s, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{tr('ভর্তির তারিখ', 'Admission Date')}</label>
                  <input
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{tr('আবাসিক অবস্থা', 'Residence Type')}</label>
                  <select
                    value={residenceType}
                    onChange={(e) => setResidenceType(e.target.value as 'residential' | 'non_residential')}
                    className={inputCls}
                  >
                    <option value="residential">{t('residential')}</option>
                    <option value="non_residential">{t('nonResidential')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{t('statusLabel')}</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'active' | 'inactive' | 'graduated')}
                    className={inputCls}
                  >
                    <option value="active">{t('active')}</option>
                    <option value="inactive">{t('inactive')}</option>
                    <option value="graduated">{t('graduated')}</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{tr('পূর্বের প্রতিষ্ঠান', 'Previous Institution')}</label>
                  <input
                    value={previousInstitution}
                    onChange={(e) => setPreviousInstitution(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{tr('পূর্বের শ্রেণি', 'Previous Class')}</label>
                  <input value={previousClass} onChange={(e) => setPreviousClass(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>{tr('পূর্বের শিক্ষাবর্ষ', 'Previous Session')}</label>
                  <input
                    value={previousSession}
                    onChange={(e) => setPreviousSession(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  {tr('ভর্তি ফি তথ্য', 'Admission Fee Details')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{tr('ভর্তি ফি (৳)', 'Admission Fee')}</label>
                    <input
                      type="number"
                      min={0}
                      value={admissionFeeAmount}
                      onChange={(e) => setAdmissionFeeAmount(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('ছাড় (৳)', 'Discount')}</label>
                    <input
                      type="number"
                      min={0}
                      value={admissionFeeDiscount}
                      onChange={(e) => setAdmissionFeeDiscount(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{tr('জমাকৃত ভর্তি ফি (৳)', 'Fee Paid')}</label>
                    <input
                      type="number"
                      min={0}
                      value={admissionFeePaid}
                      onChange={(e) => setAdmissionFeePaid(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: KYC DOCS & BIOMETRIC */}
          {activeTab === 'kyc' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(
                  [
                    {
                      key: 'birthCertImage',
                      ocrTarget: 'birth_certificate',
                      title: tr('জন্ম নিবন্ধন সনদ', 'Birth Certificate'),
                      val: birthCertImage,
                      clear: () => setBirthCertImage(''),
                    },
                    {
                      key: 'fatherNidImage',
                      ocrTarget: 'father_nid',
                      title: tr('পিতার এনআইডি', "Father's NID"),
                      val: fatherNidImage,
                      clear: () => setFatherNidImage(''),
                    },
                    {
                      key: 'motherNidImage',
                      ocrTarget: 'mother_nid',
                      title: tr('মাতার এনআইডি', "Mother's NID"),
                      val: motherNidImage,
                      clear: () => setMotherNidImage(''),
                    },
                  ] as const
                ).map((docItem) => (
                  <div
                    key={docItem.key}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{docItem.title}</span>
                      {docItem.val && (
                        <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                          <FileCheck2 className="w-3.5 h-3.5" />
                          {tr('সংযুক্ত', 'Saved')}
                        </span>
                      )}
                    </div>
                    <div className="h-32 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center">
                      {ocrBusy === docItem.ocrTarget ? (
                        <div className="flex items-center gap-2 text-xs text-teal-600 font-semibold">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {tr('OCR স্ক্যান হচ্ছে...', 'Scanning OCR...')}
                        </div>
                      ) : docItem.val ? (
                        <img src={docItem.val} alt={docItem.title} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-xs text-slate-400">
                          {tr('কোনো স্ক্যান নেই', 'No scan attached')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <label className="cursor-pointer flex-1 py-1.5 px-2 rounded-lg bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1">
                        <Upload className="w-3 h-3" />
                        {tr('আপলোড + OCR', 'Upload')}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleDocUpload(e, docItem.key, docItem.ocrTarget)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          launchCamera(
                            { kind: 'doc', docKey: docItem.key, ocrTarget: docItem.ocrTarget },
                            'environment'
                          )
                        }
                        className="flex-1 py-1.5 px-2 rounded-lg bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Camera className="w-3 h-3" />
                        {tr('ক্যামেরা', 'Camera')}
                      </button>
                      {docItem.val && (
                        <button
                          type="button"
                          onClick={docItem.clear}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600"
                          title={tr('মুছুন', 'Remove')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Biometric Face KYC Enrollment / Re-enrollment */}
              <div className="p-4 rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center">
                      <ScanFace className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {tr('ফেস বায়োমেট্রিক যাচাই (KYC এনরোলমেন্ট)', 'Face Biometric KYC Enrollment')}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {biometricEnrolled
                          ? tr(
                              '✓ ফেস বায়োমেট্রিক নিবন্ধিত আছে — চাইলে আবার নতুন করে আপডেট করতে পারবেন',
                              '✓ Face Biometric Enrolled — you can re-capture anytime'
                            )
                          : tr(
                              'এখনো ফেস বায়োমেট্রিক নিবন্ধন করা হয়নি',
                              'Not yet enrolled for Face Biometric Attendance'
                            )}
                      </p>
                    </div>
                  </div>

                  {biometricEnrolled && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      {tr('নিবন্ধিত', 'Enrolled')}
                    </span>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={biometricConsent}
                    onChange={(e) => setBiometricConsent(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />
                  {tr(
                    'হাজিরা যাচাইয়ের জন্য শিক্ষার্থীর ফেস বায়োমেট্রিক সংরক্ষণে অভিভাবকের সম্মতি রয়েছে',
                    'Guardian consent granted for storing student face biometric attendance verification'
                  )}
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!biometricConsent) {
                        notify(
                          'error',
                          tr('আগে বায়োমেট্রিক সম্মতি চেকবক্সে টিক দিন।', 'Please check biometric consent first.')
                        );
                        return;
                      }
                      launchCamera({ kind: 'biometric' }, 'user');
                    }}
                    className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ScanFace className="w-4 h-4" />
                    {biometricEnrolled
                      ? tr('নতুন করে ফেস বায়োমেট্রিক নিন', 'Re-Enroll Face Biometric')
                      : tr('ফেস বায়োমেট্রিক এনরোল করুন', 'Enroll Face Biometric')}
                  </button>
                  {biometricEnrolled && (
                    <button
                      type="button"
                      onClick={() => {
                        setBiometricEnrolled(false);
                        setBiometricTemplateEncrypted('');
                      }}
                      className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 text-xs font-semibold"
                    >
                      {tr('বায়োমেট্রিক রিসেট', 'Reset Biometric')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500">
            {tr('সকল ট্যাবের পরিবর্তিত তথ্য একসাথে সংরক্ষিত হবে।', 'All changes across tabs are saved together.')}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? tr('সংরক্ষণ হচ্ছে...', 'Saving...') : tr('সব তথ্য সংরক্ষণ করুন', 'Save All Changes')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null;
};
