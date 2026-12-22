export type LanguageCode = string;
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeConfig {
  mode: ThemeMode;
  styleType: 'single' | 'gradient' | 'image';
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  gradientAngle: number;
  customImageUrl?: string;
  fontSizeScale: number; // 0.85 (small) to 1.2 (large)
  fontFamily?: string;
  reducedMotion: boolean;
}

export interface InstitutionInfo {
  nameBn: string;
  nameEn: string;
  arabicName?: string;
  addressBn: string;
  addressEn: string;
  village: string;
  ward: string;
  union: string;
  upazila: string;
  district: string;
  division: string;
  country: string;
  estYear: string;
  regNo: string;
  eiin: string;
  phone: string;
  email: string;
  website: string;
  typeBn: string;
  typeEn: string;
  founderName: string;
  muhtamimName: string;
  logoDataUrl: string;
  setupCompleted: boolean;
}

export interface SubjectItem {
  id: string;
  code: string;
  nameBn: string;
  nameEn: string;
  fullMarks: number;
  passMarks: number;
  type: 'compulsory' | 'optional';
}

export interface ClassItem {
  id: string;
  code: string;
  serial: number;
  classCodeNumber?: string;
  idSerialStart?: number;
  nameBn: string;
  nameEn: string;
  classType: string;
  active: boolean;
  subjects: SubjectItem[];
}

export interface GradeRule {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gpa: number;
}

export interface ClassFeeConfig {
  admissionFee?: number;
  monthlyFee?: number;
  residentialMonthlyFee?: number;
  nonResidentialMonthlyFee?: number;
  firstTermExamFee?: number;
  secondTermExamFee?: number;
  annualExamFee?: number;
  renewalFee?: number;
  tourFee?: number;
  lateFinePerDay?: number;
  lateFineGraceDay?: number;
}

export interface FeeConfig {
  admissionFee: number;
  monthlyFee: number;
  residentialMonthlyFee: number;
  nonResidentialMonthlyFee: number;
  firstTermExamFee: number;
  secondTermExamFee: number;
  annualExamFee: number;
  renewalFee: number;
  tourFee: number;
  lateFinePerDay: number;
  lateFineGraceDay?: number;
  classFeeConfigs?: Record<string, ClassFeeConfig>;
}

export interface AttendanceConfig {
  sessionStartTime: string;
  lateAfterMinutes: number;
  biometricConfidenceThreshold: number;
  qrAttendanceEnabled: boolean;
  faceAttendanceEnabled: boolean;
}

export interface FeeDeadlineRule {
  id: string;
  title: string;
  session: string;
  month: string; // 'January'..'December' or 'all'
  classId: string; // 'all' or ClassItem.id
  feeType: string;
  dueStartDay: number; // 1..31
  dueEndDay: number; // 1..31
  matchMonthStrictly?: boolean;
  noticeNote?: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ErpSettings {
  classes: ClassItem[];
  feeConfig: FeeConfig;
  feeDeadlineRules?: FeeDeadlineRule[];
  gradingScale: GradeRule[];
  examTypes: Array<{ id: string; nameBn: string; nameEn: string }>;
  sessions: string[];
  currentSession: string;
  attendanceConfig: AttendanceConfig;
  language: LanguageCode;
  themeConfig: ThemeConfig;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  serialNo: number;
  rollNumber: string;
  nameBn: string;
  nameEn: string;
  dob: string;
  birthRegNo: string;
  birthPlace: string;
  gender: 'female' | 'male';
  nationality: string;
  bloodGroup: string;
  religion: string;
  studentPhone: string;
  presentAddress: {
    country: string;
    division: string;
    district: string;
    upazila: string;
    union: string;
    village: string;
    ward: string;
    details: string;
  };
  permanentAddress: {
    country: string;
    division: string;
    district: string;
    upazila: string;
    union: string;
    village: string;
    ward: string;
    details: string;
  };
  fatherNameBn: string;
  fatherNameEn: string;
  fatherNid: string;
  fatherPhone: string;
  fatherOccupation: string;
  fatherAddress: string;
  motherNameBn: string;
  motherNameEn: string;
  motherNid: string;
  motherPhone: string;
  motherOccupation: string;
  motherAddress: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  classId: string;
  classNameBn: string;
  classNameEn: string;
  department: string;
  previousInstitution: string;
  previousClass: string;
  previousSession: string;
  admissionDate: string;
  session: string;
  residenceType: 'residential' | 'non_residential';
  status: 'active' | 'inactive' | 'graduated';
  admissionFeeAmount: number;
  admissionFeeDiscount: number;
  admissionFeePaid: number;
  photoDataUrl: string;
  biometricEnrolled: boolean;
  biometricConsent: boolean;
  qrToken: string;
  authorizedGuardianUids: string[];
  history?: Array<{ timestamp: string; changedBy: string; summary: string }>;
  isDeleted: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentDocumentBundle {
  studentDocId: string;
  birthCertImage?: string;
  fatherNidImage?: string;
  motherNidImage?: string;
  biometricTemplateEncrypted?: string;
  biometricUpdatedAt?: string;
}

export interface FeeTransaction {
  id: string;
  receiptNo: string;
  studentDocId: string;
  studentId: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherNameBn: string;
  classId: string;
  classNameBn: string;
  classNameEn: string;
  photoDataUrl?: string;
  feeType: string;
  feeTypeLabelBn: string;
  feeTypeLabelEn: string;
  customDescription?: string;
  paymentMonth: string;
  paymentYear: string;
  amount: number;
  lateFine?: number;
  discount: number;
  previousDue: number;
  totalPayable: number;
  paidAmount: number;
  remainingDue: number;
  paymentDate: string;
  paymentMethod: string;
  customPaymentMethod?: string;
  transactionRef?: string;
  status: 'completed' | 'pending' | 'rejected' | 'refunded';
  submittedByUid?: string;
  authorizedGuardianUids: string[];
  editHistory?: Array<{ timestamp: string; previousPaid: number; newPaid: number; note: string }>;
  isDeleted: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinancialEntry {
  id: string;
  type: 'income' | 'expense';
  category: string;
  title: string;
  description: string;
  amount: number;
  date: string;
  voucherNo: string;
  linkedTxId?: string;
  isDeleted: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  studentDocId: string;
  studentId: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherNameBn: string;
  classId: string;
  classNameBn: string;
  photoDataUrl?: string;
  status: 'present' | 'absent' | 'leave';
  method: 'manual' | 'qr' | 'face';
  markedAt: string;
  markedBy: string;
  isLocked: boolean;
  authorizedGuardianUids: string[];
  isDeleted: boolean;
}

export interface Examination {
  id: string;
  nameBn: string;
  nameEn: string;
  session: string;
  examDate: string;
  scheduleNote: string;
  isDeleted: boolean;
  createdAt: string;
}

export interface ExamRoutineCell {
  subjectId?: string;
  subjectBn: string;
  subjectEn: string;
  customNote?: string;
}

export interface ExamRoutineRow {
  id: string;
  examDate: string;
  timeSlotBn: string;
  timeSlotEn: string;
  cells: Record<string, ExamRoutineCell>;
}

export interface ExamRoutine {
  id: string;
  session: string;
  examTypeId: string;
  examNameBn: string;
  examNameEn: string;
  shiftLabelBn: string;
  shiftLabelEn: string;
  selectedClassIds: string[];
  rows: ExamRoutineRow[];
  instructionsBn: string[];
  instructionsEn?: string[];
  designConfig?: DocumentCustomConfig;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectMark {
  subjectId: string;
  subjectBn: string;
  subjectEn: string;
  fullMarks: number;
  passMarks: number;
  obtainedMarks: number;
  grade: string;
  gpa: number;
}

export interface ExamResult {
  id: string;
  examId: string;
  examNameBn: string;
  examNameEn: string;
  session: string;
  studentDocId: string;
  studentId: string;
  studentNameBn: string;
  studentNameEn: string;
  fatherNameBn: string;
  motherNameBn: string;
  dob: string;
  rollNumber: string;
  classId: string;
  classNameBn: string;
  classNameEn: string;
  photoDataUrl?: string;
  subjects: SubjectMark[];
  totalFullMarks: number;
  totalObtainedMarks: number;
  percentage: number;
  gpa: number;
  grade: string;
  position?: number;
  resultStatus: 'Pass' | 'Fail';
  publishedAt: string;
  authorizedGuardianUids: string[];
  isDeleted: boolean;
  updatedAt: string;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  messageType: string;
  targetClassId: string;
  targetStudentDocId?: string;
  urgent: boolean;
  sentVia: 'portal' | 'whatsapp' | 'sms';
  createdBy: string;
  createdAt: string;
  isDeleted: boolean;
}

export interface GuardianRequest {
  id: string;
  requesterUid: string;
  requesterEmail: string;
  guardianName: string;
  relation: string;
  phone: string;
  studentId: string;
  studentDocId?: string;
  studentNameBn?: string;
  studentPhoto?: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedAt?: string;
}

export interface GuardianLink {
  id: string;
  guardianUid: string;
  guardianEmail: string;
  guardianName: string;
  relation: string;
  phone: string;
  studentDocId: string;
  studentId: string;
  status: 'active' | 'revoked';
  createdAt: string;
}

export interface AdminDevice {
  id: string;
  deviceName: string;
  platform: string;
  userAgent: string;
  status: 'trusted' | 'revoked';
  lastLoginAt: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  timestamp: string;
}

export type CallKind = 'webrtc_audio' | 'webrtc_video' | 'auto_voice';
export type CallStatus = 'ringing' | 'accepted' | 'rejected' | 'ended' | 'missed';
export type AutoVoiceEventType = 'fee' | 'admission' | 'attendance' | '';

export interface CallRecord {
  id: string;
  callKind: CallKind;
  callerRole: 'admin' | 'guardian';
  callerUid: string;
  callerName: string;
  calleeRole: 'admin' | 'guardian';
  studentDocId: string;
  studentId: string;
  studentNameBn: string;
  studentNameEn: string;
  authorizedGuardianUids: string[];
  status: CallStatus;
  offerSdp?: string;
  answerSdp?: string;
  callerIce?: string[];
  calleeIce?: string[];
  voiceEventType?: AutoVoiceEventType;
  voiceScriptBn?: string;
  voiceScriptEn?: string;
  createdAt: string;
  updatedAt: string;
}

export type DocPreviewType =
  | 'admission_form'
  | 'id_card'
  | 'admit_card'
  | 'marksheet'
  | 'certificate'
  | 'receipt'
  | 'transfer_certificate'
  | 'study_certificate'
  | 'testimonial'
  | 'admission_brochure';

export interface VisualElementEdit {
  text?: string;
  fontSizePx?: number;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  letterSpacingPx?: number;
  color?: string;
  bgColor?: string;
  borderColor?: string;
  borderWidthPx?: number;
  borderRadiusPx?: number;
  paddingPx?: number;
  imageWidthPx?: number;
  imageSrc?: string;
  offsetX?: number;
  offsetY?: number;
  hidden?: boolean;
}

export interface CustomDocBlock {
  id: string;
  pageIndex: number;
  kind: 'text' | 'badge' | 'box' | 'image';
  x: number;
  y: number;
  width?: number;
  text?: string;
  imageSrc?: string;
  fontSizePx: number;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  color: string;
  bgColor?: string;
  borderColor?: string;
  borderWidthPx?: number;
  borderRadiusPx?: number;
  paddingPx?: number;
}

export interface DocumentCustomConfig {
  templateVariant?: string;
  primaryColor?: string;
  accentColor?: string;
  headerBg?: string;
  paperBg?: string;
  fontScale?: number;
  showWatermark?: boolean;
  showBorder?: boolean;
  showBleedGuides?: boolean;
  showStudentQr?: boolean;
  customTitle?: string;
  customSubtitle?: string;
  customInstName?: string;
  customInstAddr?: string;
  customPhone?: string;
  customTagline?: string;
  customSession?: string;
  customRegNo?: string;
  customSerialNo?: string;
  customDate?: string;
  customExamName?: string;
  customNote?: string;
  customReason?: string;
  signatoryLeft?: string;
  signatoryRight?: string;
  logoSizePx?: number;
  watermarkSizePx?: number;
  arabicNameFontPx?: number;
  instNameFontPx?: number;
  addressFontPx?: number;
  titleFontPx?: number;
  metaFontPx?: number;
  bodyFontPx?: number;
  signatoryFontPx?: number;
  elementEdits?: Record<string, VisualElementEdit>;
  customBlocks?: CustomDocBlock[];
}

export type NavRoute =
  | 'dashboard'
  | 'admission'
  | 'students'
  | 'student_profile'
  | 'fee_collection'
  | 'fee_report'
  | 'finance'
  | 'attendance'
  | 'attendance_report'
  | 'exams_input'
  | 'exams_report'
  | 'question_bank'
  | 'documents'
  | 'notices'
  | 'guardian_requests'
  | 'calendar'
  | 'recycle_bin'
  | 'settings';

export type CurriculumBoardId = 'noorani_chattogram' | 'nctb_primary';

export type QuestionType =
  | 'mcq'
  | 'short'
  | 'fill_blank'
  | 'cloze'
  | 'true_false'
  | 'descriptive'
  | 'creative'
  | 'math_analytical'
  | 'essay'
  | 'knowledge'
  | 'comprehension'
  | 'one_word'
  | 'translation'
  | 'word_meaning'
  | 'matching'
  | 'juktakkhor'
  | 'sentence_making'
  | 'opposite_word'
  | 'rhyme_recitation'
  | 'punctuation'
  | 'rearrange'
  | 'wh_question'
  | 'tajweed_makhraj'
  | 'surah_dua'
  | 'number_words'
  | 'geometry_drawing'
  | 'letter_application';

export interface TextbookChapter {
  id: string;
  chapterNo: number;
  titleBn: string;
  titleEn: string;
  pageRange?: string;
  topicsSummary?: string;
}

export interface TextbookSource {
  id: string;
  boardId?: CurriculumBoardId;
  classId: string;
  subjectId: string;
  subjectNameBn: string;
  subjectNameEn: string;
  titleBn: string;
  titleEn: string;
  fileName: string;
  session: string;
  chapters: TextbookChapter[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionBankItem {
  id: string;
  boardId?: CurriculumBoardId;
  bookId?: string;
  sourcePage?: number;
  classId: string;
  subjectId: string;
  chapterId: string;
  chapterTitleBn?: string;
  session: string;
  type: QuestionType;
  prompt: string;
  stimulus?: string;
  options?: string[];
  correctOptionIndex?: number;
  answerText: string;
  explanation?: string;
  defaultMarks: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  usedInPaperIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionPaperItem {
  id: string;
  sourceQuestionId?: string;
  type: QuestionType;
  chapterId?: string;
  chapterTitleBn?: string;
  prompt: string;
  stimulus?: string;
  options?: string[];
  correctOptionIndex?: number;
  answerText?: string;
  marks: number;
}

export interface QuestionPaperControlConfig {
  subjectDisplayOverride?: string;
  chapterDisplayOverride?: string;
  paperTitle?: string;
  examInfoNote?: string;
  showWatermark: boolean;
  watermarkText: string;
  setCode: string;
  numberingStyle: 'bn' | 'en' | 'ar';
  paperLanguage: 'bn' | 'en';
  fontSizePx: number;
  columns: 1 | 2;
  showTeacherAnswers: boolean;
  logoSizePx?: number;
  watermarkSizePx?: number;
  instNameFontPx?: number;
  addressFontPx?: number;
  examTitleFontPx?: number;
  metaFontPx?: number;
  instructionFontPx?: number;
  sectionTitleFontPx?: number;
  optionFontPx?: number;
  elementEdits?: Record<string, VisualElementEdit>;
  customBlocks?: CustomDocBlock[];
}

export interface SavedQuestionPaper {
  id: string;
  boardId?: CurriculumBoardId;
  session: string;
  examTypeId: string;
  examNameBn: string;
  examNameEn: string;
  classId: string;
  classNameBn: string;
  classNameEn: string;
  subjectId: string;
  subjectNameBn: string;
  subjectNameEn: string;
  chapterIds: string[];
  chapterSummaryText: string;
  durationText: string;
  totalMarks: number;
  items: QuestionPaperItem[];
  controlConfig: QuestionPaperControlConfig;
  publishedOnline: boolean;
  onlineTimeMinutes?: number;
  createdAt: string;
  updatedAt: string;
}

export type OmrColorThemeId =
  | 'blue'
  | 'green'
  | 'red'
  | 'purple'
  | 'orange'
  | 'teal'
  | 'pink'
  | 'brown';

export interface OmrSheetConfig {
  id: string;
  session: string;
  examName: string;
  classId: string;
  subjectId: string;
  examDate: string;
  questionCount: number;
  optionsCount: 3 | 4 | 5;
  setCodeType: 'none' | 'digits' | 'bn_letters' | 'en_letters';
  rollDigits: number;
  sheetLang: 'bn' | 'en';
  marksPerCorrect: number;
  negativeMarks: number;
  colorTheme: OmrColorThemeId;
  answerKey: Record<string, number>;
  linkedPaperId?: string;
  logoSizePx?: number;
  instNameFontPx?: number;
  addressFontPx?: number;
  examTitleFontPx?: number;
  instructionFontPx?: number;
  labelFontPx?: number;
  questionNumFontPx?: number;
  optionBubbleFontPx?: number;
  elementEdits?: Record<string, VisualElementEdit>;
  customBlocks?: CustomDocBlock[];
  createdAt: string;
  updatedAt: string;
}

export interface OnlineExamAttempt {
  id: string;
  paperId: string;
  session: string;
  classId: string;
  subjectId: string;
  studentDocId: string;
  studentId: string;
  studentNameBn: string;
  rollNumber: string;
  submittedByUid: string;
  answers: Record<string, string | number>;
  mcqScore: number;
  mcqTotal: number;
  totalScore: number;
  totalFullMarks: number;
  status: 'submitted' | 'graded';
  syncedToResult: boolean;
  submittedAt: string;
}

export interface SheetEvaluationBreakdown {
  qNo: number;
  detected?: string;
  expected?: string;
  isCorrect?: boolean;
  awardedMarks: number;
  maxMarks: number;
  note?: string;
}

export interface SheetEvaluationRecord {
  id: string;
  mode: 'omr' | 'written_mcq_cq';
  session: string;
  examTypeId: string;
  examNameBn: string;
  classId: string;
  subjectId: string;
  omrSheetId?: string;
  paperId?: string;
  fileName?: string;
  extractedRoll: string;
  extractedStudentId?: string;
  extractedSetCode?: string;
  matchedStudentDocId?: string;
  matchedStudentId?: string;
  matchedStudentNameBn?: string;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  obtainedMarks: number;
  fullMarks: number;
  questionBreakdown: SheetEvaluationBreakdown[];
  remarks?: string;
  syncedToExamResult: boolean;
  evaluatedAt: string;
}


