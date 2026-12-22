import {
  ClassFeeConfig,
  ClassItem,
  ErpSettings,
  FeeConfig,
  FeeDeadlineRule,
  FeeTransaction,
  GradeRule,
  InstitutionInfo,
  StudentRecord,
} from '../types/erp';
import { generateLifetimeSessions } from '../utils/trilingualCalendar';

export const DEFAULT_INSTITUTION: InstitutionInfo = {
  nameBn: 'আত-তাদরিস উসমানিয়া নিসওয়ান মাদরাসা',
  nameEn: 'At-Tadrees Usmania Niswan Madrasa',
  arabicName: 'المدرسة التدريس عثمانية نسوان',
  addressBn: 'মধ্য তারাপুর, সুন্দরগঞ্জ, গাইবান্ধা, বাংলাদেশ।',
  addressEn: 'Madhya Tarapur, Sundarganj, Gaibandha, Bangladesh.',
  village: 'মধ্য তারাপুর',
  ward: '০৪',
  union: 'তারাপুর',
  upazila: 'সুন্দরগঞ্জ',
  district: 'গাইবান্ধা',
  division: 'রংপুর',
  country: 'বাংলাদেশ',
  estYear: '২০২২',
  regNo: 'ATUNM-GBD-2022',
  eiin: 'Pending / 000000',
  phone: '01700-000000',
  email: 'mdronymia164@gmail.com',
  website: 'https://attadrees.edu.bd',
  typeBn: 'মহিলা ও ছাত্রীদের আবাসিক ইসলামী শিক্ষাপ্রতিষ্ঠান',
  typeEn: 'Residential Islamic Educational Institution for Women & Girls',
  founderName: 'মোঃ রনি মিয়া',
  muhtamimName: 'মুহতামিম, আত-তাদরিস উসমানিয়া নিসওয়ান মাদরাসা',
  logoDataUrl: '/madrasa-logo.png',
  setupCompleted: false,
};

export const DEFAULT_CLASSES: ClassItem[] = [
  {
    id: 'play',
    code: 'PLAY',
    serial: 1,
    nameBn: 'প্লে শ্রেণি',
    nameEn: 'Play Class',
    classType: 'প্রাক-প্রাথমিক',
    active: true,
    subjects: [
      { id: 'play_ar', code: 'PL-101', nameBn: 'প্লে আরবী শিক্ষা', nameEn: 'Play Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'play_bn', code: 'PL-102', nameBn: 'প্লে বাংলা', nameEn: 'Play Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'play_math', code: 'PL-103', nameBn: 'প্লে গণিত', nameEn: 'Play Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'play_en', code: 'PL-104', nameBn: 'প্লে ইংরেজি', nameEn: 'Play English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'nursery',
    code: 'NURSERY',
    serial: 2,
    nameBn: 'নার্সারী শ্রেণি',
    nameEn: 'Nursery Class',
    classType: 'প্রাক-প্রাথমিক',
    active: true,
    subjects: [
      { id: 'nur_ar', code: 'NR-101', nameBn: 'নার্সারী আরবী শিক্ষা', nameEn: 'Nursery Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'nur_bn', code: 'NR-102', nameBn: 'নার্সারী বাংলা', nameEn: 'Nursery Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'nur_math', code: 'NR-103', nameBn: 'নার্সারী গণিত', nameEn: 'Nursery Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'nur_en', code: 'NR-104', nameBn: 'নার্সারী ইংরেজি', nameEn: 'Nursery English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'class_1',
    code: 'CLS-1',
    serial: 3,
    nameBn: 'প্রথম শ্রেণি',
    nameEn: 'Class 1',
    classType: 'প্রাথমিক',
    active: true,
    subjects: [
      { id: 'c1_ar', code: 'C1-101', nameBn: '১ম শ্রেণি আরবী শিক্ষা', nameEn: 'Class 1 Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_quran', code: 'C1-106', nameBn: '১ম শ্রেণি কুরআন মাজিদ ও তাজভিদ', nameEn: 'Class 1 Quran Majid & Tajweed', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_aq', code: 'C1-107', nameBn: '১ম শ্রেণি আকাইদ ও ফিকহ', nameEn: 'Class 1 Aqaid & Fiqh', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_bn', code: 'C1-102', nameBn: '১ম শ্রেণি বাংলা', nameEn: 'Class 1 Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_math', code: 'C1-103', nameBn: '১ম শ্রেণি গণিত', nameEn: 'Class 1 Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_en', code: 'C1-104', nameBn: '১ম শ্রেণি ইংরেজি', nameEn: 'Class 1 English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c1_gk', code: 'C1-105', nameBn: '১ম শ্রেণি সাধারণ জ্ঞান', nameEn: 'Class 1 General Knowledge', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'class_2',
    code: 'CLS-2',
    serial: 4,
    nameBn: 'দ্বিতীয় শ্রেণি',
    nameEn: 'Class 2',
    classType: 'প্রাথমিক',
    active: true,
    subjects: [
      { id: 'c2_quran', code: 'C2-101', nameBn: '২য় শ্রেণি কুরআন মাজিদ ও তাজভিদ', nameEn: 'Class 2 Quran Majid & Tajweed', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_aq', code: 'C2-108', nameBn: '২য় শ্রেণি আকাইদ ও ফিকহ', nameEn: 'Class 2 Aqaid & Fiqh', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_ar', code: 'C2-102', nameBn: '২য় শ্রেণি আরবী শিক্ষা', nameEn: 'Class 2 Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_bn', code: 'C2-103', nameBn: '২য় শ্রেণি বাংলা', nameEn: 'Class 2 Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_math', code: 'C2-104', nameBn: '২য় শ্রেণি গণিত', nameEn: 'Class 2 Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_en', code: 'C2-105', nameBn: '২য় শ্রেণি ইংরেজি', nameEn: 'Class 2 English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_env', code: 'C2-106', nameBn: '২য় শ্রেণি পরিবেশ', nameEn: 'Class 2 Environment', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c2_gk', code: 'C2-107', nameBn: '২য় শ্রেণি সাধারণ জ্ঞান', nameEn: 'Class 2 General Knowledge', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'class_3',
    code: 'CLS-3',
    serial: 5,
    nameBn: 'তৃতীয় শ্রেণি',
    nameEn: 'Class 3',
    classType: 'প্রাথমিক',
    active: true,
    subjects: [
      { id: 'c3_ar', code: 'C3-101', nameBn: '৩য় শ্রেণি আরবী শিক্ষা', nameEn: 'Class 3 Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_aq', code: 'C3-109', nameBn: '৩য় শ্রেণি আকাইদ ও ফিকহ', nameEn: 'Class 3 Aqaid & Fiqh', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_bn', code: 'C3-102', nameBn: '৩য় শ্রেণি বাংলা', nameEn: 'Class 3 Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_math', code: 'C3-103', nameBn: '৩য় শ্রেণি গণিত', nameEn: 'Class 3 Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_en', code: 'C3-104', nameBn: '৩য় শ্রেণি ইংরেজি', nameEn: 'Class 3 English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_soc', code: 'C3-105', nameBn: '৩য় শ্রেণি বাংলাদেশ ও বিশ্বপরিচয়', nameEn: 'Class 3 Bangladesh & Global Studies', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_sci', code: 'C3-106', nameBn: '৩য় শ্রেণি বিজ্ঞান', nameEn: 'Class 3 Science', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_gk', code: 'C3-107', nameBn: '৩য় শ্রেণি সাধারণ জ্ঞান', nameEn: 'Class 3 General Knowledge', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c3_qi', code: 'C3-108', nameBn: '৩য় শ্রেণি কুরআন মাজিদ ও তাজভিদ', nameEn: 'Class 3 Quran Majid & Tajweed', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'class_4',
    code: 'CLS-4',
    serial: 6,
    nameBn: 'চতুর্থ শ্রেণি',
    nameEn: 'Class 4',
    classType: 'প্রাথমিক',
    active: true,
    subjects: [
      { id: 'c4_ar', code: 'C4-101', nameBn: '৪র্থ শ্রেণি আরবি শিক্ষা', nameEn: 'Class 4 Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_quran', code: 'C4-108', nameBn: '৪র্থ শ্রেণি কুরআন মাজিদ ও তাজভিদ', nameEn: 'Class 4 Quran Majid & Tajweed', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_aq', code: 'C4-102', nameBn: '৪র্থ শ্রেণি আকাইদ ও ফিকহ', nameEn: 'Class 4 Aqaid & Fiqh', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_bn', code: 'C4-103', nameBn: '৪র্থ শ্রেণি বাংলা', nameEn: 'Class 4 Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_math', code: 'C4-104', nameBn: '৪র্থ শ্রেণি গণিত', nameEn: 'Class 4 Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_en', code: 'C4-105', nameBn: '৪র্থ শ্রেণি ইংরেজি', nameEn: 'Class 4 English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_soc', code: 'C4-106', nameBn: '৪র্থ শ্রেণি বাংলাদেশ ও বিশ্বপরিচয়', nameEn: 'Class 4 Bangladesh & Global Studies', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c4_sci', code: 'C4-107', nameBn: '৪র্থ শ্রেণি প্রাথমিক বিজ্ঞান', nameEn: 'Class 4 Elementary Science', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
  {
    id: 'class_5',
    code: 'CLS-5',
    serial: 7,
    nameBn: 'পঞ্চম শ্রেণি',
    nameEn: 'Class 5',
    classType: 'প্রাথমিক',
    active: true,
    subjects: [
      { id: 'c5_ar', code: 'C5-101', nameBn: '৫ম শ্রেণি আরবি শিক্ষা', nameEn: 'Class 5 Arabic Education', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_quran', code: 'C5-102', nameBn: '৫ম শ্রেণি কুরআন মাজিদ ও তাজভিদ', nameEn: 'Class 5 Quran Majid & Tajweed', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_aq', code: 'C5-103', nameBn: '৫ম শ্রেণি আকাইদ ও ফিকহ', nameEn: 'Class 5 Aqaid & Fiqh', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_bn', code: 'C5-104', nameBn: '৫ম শ্রেণি বাংলা', nameEn: 'Class 5 Bangla', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_math', code: 'C5-105', nameBn: '৫ম শ্রেণি গণিত', nameEn: 'Class 5 Mathematics', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_en', code: 'C5-106', nameBn: '৫ম শ্রেণি ইংরেজি', nameEn: 'Class 5 English', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_soc', code: 'C5-107', nameBn: '৫ম শ্রেণি বাংলাদেশ ও বিশ্বপরিচয়', nameEn: 'Class 5 Bangladesh & Global Studies', fullMarks: 100, passMarks: 33, type: 'compulsory' },
      { id: 'c5_sci', code: 'C5-108', nameBn: '৫ম শ্রেণি প্রাথমিক বিজ্ঞান', nameEn: 'Class 5 Elementary Science', fullMarks: 100, passMarks: 33, type: 'compulsory' },
    ],
  },
];

export const DEFAULT_GRADING_SCALE: GradeRule[] = [
  { grade: 'A+', minPercent: 80, maxPercent: 100, gpa: 5.0 },
  { grade: 'A', minPercent: 70, maxPercent: 79.99, gpa: 4.0 },
  { grade: 'A-', minPercent: 60, maxPercent: 69.99, gpa: 3.5 },
  { grade: 'B', minPercent: 50, maxPercent: 59.99, gpa: 3.0 },
  { grade: 'C', minPercent: 40, maxPercent: 49.99, gpa: 2.0 },
  { grade: 'D', minPercent: 33, maxPercent: 39.99, gpa: 1.0 },
  { grade: 'F', minPercent: 0, maxPercent: 32.99, gpa: 0.0 },
];

export const DEFAULT_FEE_TYPES = [
  { id: 'monthly_fee', nameBn: 'মাসিক ফি', nameEn: 'Monthly Fee' },
  { id: 'residential_monthly_fee', nameBn: 'আবাসিক মাসিক ফি', nameEn: 'Residential Monthly Fee' },
  { id: 'non_residential_monthly_fee', nameBn: 'অনাবাসিক মাসিক ফি', nameEn: 'Non-Residential Monthly Fee' },
  { id: 'first_term_exam_fee', nameBn: 'প্রথম সাময়িক পরীক্ষার ফি', nameEn: 'First Term Exam Fee' },
  { id: 'second_term_exam_fee', nameBn: 'দ্বিতীয় সাময়িক পরীক্ষার ফি', nameEn: 'Second Term Exam Fee' },
  { id: 'annual_exam_fee', nameBn: 'বার্ষিক পরীক্ষার ফি', nameEn: 'Annual Exam Fee' },
  { id: 'admission_fee', nameBn: 'ভর্তি ফি', nameEn: 'Admission Fee' },
  { id: 'renewal_fee', nameBn: 'নবায়ন ফি', nameEn: 'Renewal Fee' },
  { id: 'tour_fee', nameBn: 'ভ্রমণ ফি', nameEn: 'Study Tour Fee' },
  { id: 'late_fine_fee', nameBn: 'বিলম্ব জরিমানা ফি', nameEn: 'Late Fine Fee' },
  { id: 'other_fee', nameBn: 'অন্যান্য ফি', nameEn: 'Other Fee' },
];

export interface BanglaFontOption {
  id: string;
  nameBn: string;
  nameEn: string;
  styleNoteBn: string;
  styleNoteEn: string;
  cssStack: string;
}

export const BANGLA_FONT_CATALOG: BanglaFontOption[] = [
  {
    id: 'hind_siliguri',
    nameBn: 'হিন্দ শিলিগুড়ি (Hind Siliguri)',
    nameEn: 'Hind Siliguri (Modern Sans)',
    styleNoteBn: 'আধুনিক, স্পষ্ট ও ডিফল্ট',
    styleNoteEn: 'Clean modern default',
    cssStack: "'Hind Siliguri', 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'sonar_bangla',
    nameBn: 'সোনার বাংলা (Sonar Bangla)',
    nameEn: 'Sonar Bangla (Classic Serif)',
    styleNoteBn: 'ক্লাসিক বই ও দলিল স্টাইল',
    styleNoteEn: 'Classic Bengali print',
    cssStack: "'Sonar Bangla', 'Tiro Bangla', 'Noto Serif Bengali', 'Plus Jakarta Sans', serif",
  },
  {
    id: 'kalpurush',
    nameBn: 'কালপুরুষ (Kalpurush)',
    nameEn: 'Kalpurush (Unicode Classic)',
    styleNoteBn: 'জনপ্রিয় বাংলা ইউনিকোড ফন্ট',
    styleNoteEn: 'Popular Bengali Unicode',
    cssStack: "'Kalpurush', 'Anek Bengali', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'sutonnymj',
    nameBn: 'সুতননী এমজে (SutonnyMJ / OMJ)',
    nameEn: 'SutonnyMJ / SutonnyOMJ',
    styleNoteBn: 'ঐতিহ্যবাহী প্রিন্ট ও প্রশ্নপত্র',
    styleNoteEn: 'Traditional print & exam paper',
    cssStack: "'SutonnyOMJ', 'Tiro Bangla', 'Noto Serif Bengali', 'Plus Jakarta Sans', serif",
  },
  {
    id: 'solaiman_lipi',
    nameBn: 'সোলাইমানলিপি (SolaimanLipi)',
    nameEn: 'SolaimanLipi',
    styleNoteBn: 'প্রাঞ্জল পাঠ্য ও নোটিশ ফন্ট',
    styleNoteEn: 'Readable prose & notice style',
    cssStack: "'SolaimanLipi', 'Anek Bengali', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'nikosh',
    nameBn: 'নিকষ (Nikosh)',
    nameEn: 'Nikosh (Official Serif)',
    styleNoteBn: 'সরকারি ও সনদপত্র স্টাইল',
    styleNoteEn: 'Official document & certificate',
    cssStack: "'Nikosh', 'NikoshBAN', 'Noto Serif Bengali', 'Tiro Bangla', serif",
  },
  {
    id: 'siyam_rupali',
    nameBn: 'সিয়াম রূপালী (Siyam Rupali)',
    nameEn: 'Siyam Rupali',
    styleNoteBn: 'আধুনিক প্রকাশনা ও বই',
    styleNoteEn: 'Modern publishing face',
    cssStack: "'Siyam Rupali', 'Hind Siliguri', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'noto_sans_bengali',
    nameBn: 'নোটো স্যান্স বাংলা (Noto Sans)',
    nameEn: 'Noto Sans Bengali',
    styleNoteBn: 'স্ট্যান্ডার্ড ইউনিকোড ফন্ট',
    styleNoteEn: 'Standard clean Unicode',
    cssStack: "'Noto Sans Bengali', 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'noto_serif_bengali',
    nameBn: 'নোটো সেরিফ বাংলা (Noto Serif)',
    nameEn: 'Noto Serif Bengali',
    styleNoteBn: 'বোর্ড প্রশ্নপত্র ও মার্জিত ফন্ট',
    styleNoteEn: 'Board exam & formal serif',
    cssStack: "'Noto Serif Bengali', 'Tiro Bangla', 'Plus Jakarta Sans', serif",
  },
  {
    id: 'baloo_da_2',
    nameBn: 'বালু দা ২ (Baloo Da 2)',
    nameEn: 'Baloo Da 2',
    styleNoteBn: 'বোল্ড ও প্রাণবন্ত শিরোনাম',
    styleNoteEn: 'Rounded bold display',
    cssStack: "'Baloo Da 2', 'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'mina',
    nameBn: 'মিনা (Mina Geometric)',
    nameEn: 'Mina Geometric',
    styleNoteBn: 'জ্যামিতিক পরিষ্কার ফন্ট',
    styleNoteEn: 'Geometric crisp style',
    cssStack: "'Mina', 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'atma',
    nameBn: 'আত্মা (Atma)',
    nameEn: 'Atma',
    styleNoteBn: 'কোমল ও শিশুতোষ বই স্টাইল',
    styleNoteEn: 'Soft playful manuscript',
    cssStack: "'Atma', 'Hind Siliguri', 'Noto Sans Bengali', cursive, sans-serif",
  },
];

export function resolveFontStack(fontId?: string): string {
  const found = BANGLA_FONT_CATALOG.find((f) => f.id === fontId);
  return found ? found.cssStack : BANGLA_FONT_CATALOG[0].cssStack;
}

export const DEFAULT_SETTINGS: ErpSettings = {
  classes: DEFAULT_CLASSES,
  feeConfig: {
    admissionFee: 500,
    monthlyFee: 600,
    residentialMonthlyFee: 2500,
    nonResidentialMonthlyFee: 600,
    firstTermExamFee: 300,
    secondTermExamFee: 300,
    annualExamFee: 400,
    renewalFee: 400,
    tourFee: 500,
    lateFinePerDay: 10,
    lateFineGraceDay: 10,
    classFeeConfigs: {},
  },
  feeDeadlineRules: [],
  gradingScale: DEFAULT_GRADING_SCALE,
  examTypes: [
    { id: 'weekly', nameBn: 'সাপ্তাহিক পরীক্ষা', nameEn: 'Weekly Examination' },
    { id: 'monthly', nameBn: 'মাসিক পরীক্ষা', nameEn: 'Monthly Examination' },
    { id: 'first_term', nameBn: 'প্রথম সাময়িক পরীক্ষা', nameEn: 'First Term Examination' },
    { id: 'second_term', nameBn: 'দ্বিতীয় সাময়িক পরীক্ষা', nameEn: 'Second Term Examination' },
    { id: 'annual', nameBn: 'বার্ষিক পরীক্ষা', nameEn: 'Annual Examination' },
  ],
  sessions: generateLifetimeSessions(),
  currentSession: String(new Date().getFullYear()),
  attendanceConfig: {
    sessionStartTime: '08:00',
    lateAfterMinutes: 20,
    biometricConfidenceThreshold: 82,
    qrAttendanceEnabled: true,
    faceAttendanceEnabled: true,
  },
  language: 'bn',
  themeConfig: {
    mode: 'light',
    styleType: 'single',
    primaryColor: '#0f766e',
    secondaryColor: '#0369a1',
    backgroundColor: '#f8fafc',
    gradientAngle: 135,
    fontSizeScale: 1,
    fontFamily: 'hind_siliguri',
    reducedMotion: false,
  },
};

export const INCOME_CATEGORIES = [
  { id: 'admission_fee', bn: 'ভর্তি ফি', en: 'Admission Fee' },
  { id: 'monthly_fee', bn: 'মাসিক ফি', en: 'Monthly Fee' },
  { id: 'exam_fee', bn: 'পরীক্ষার ফি', en: 'Examination Fee' },
  { id: 'donation', bn: 'অনুদান (দান/সদকা)', en: 'Donation' },
  { id: 'grant', bn: 'সরকারি/বেসরকারি অনুদান', en: 'Grant' },
  { id: 'other_income', bn: 'অন্যান্য আয়', en: 'Other Income' },
];

export const EXPENSE_CATEGORIES = [
  { id: 'teacher_salary', bn: 'শিক্ষক বেতন', en: 'Teacher Salary' },
  { id: 'staff_salary', bn: 'কর্মচারী বেতন', en: 'Staff Salary' },
  { id: 'food_expense', bn: 'খাদ্য খরচ', en: 'Food & Boarding' },
  { id: 'electricity_bill', bn: 'বিদ্যুৎ বিল', en: 'Electricity Bill' },
  { id: 'water_bill', bn: 'পানি বিল', en: 'Water Bill' },
  { id: 'medical_expense', bn: 'চিকিৎসা খরচ', en: 'Medical Expense' },
  { id: 'educational_materials', bn: 'শিক্ষা উপকরণ', en: 'Educational Materials' },
  { id: 'building_maintenance', bn: 'ভবন রক্ষণাবেক্ষণ', en: 'Building Maintenance' },
  { id: 'transport', bn: 'যাতায়াত', en: 'Transport' },
  { id: 'other_expense', bn: 'অন্যান্য ব্যয়', en: 'Other Expense' },
];

export const MONTHS_LIST = [
  { value: 'January', bn: 'জানুয়ারি', en: 'January' },
  { value: 'February', bn: 'ফেব্রুয়ারি', en: 'February' },
  { value: 'March', bn: 'মার্চ', en: 'March' },
  { value: 'April', bn: 'এপ্রিল', en: 'April' },
  { value: 'May', bn: 'মে', en: 'May' },
  { value: 'June', bn: 'জুন', en: 'June' },
  { value: 'July', bn: 'জুলাই', en: 'July' },
  { value: 'August', bn: 'আগস্ট', en: 'August' },
  { value: 'September', bn: 'সেপ্টেম্বর', en: 'September' },
  { value: 'October', bn: 'অক্টোবর', en: 'October' },
  { value: 'November', bn: 'নভেম্বর', en: 'November' },
  { value: 'December', bn: 'ডিসেম্বর', en: 'December' },
];

export interface ResolvedClassFeeConfig {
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
  lateFineGraceDay: number;
  hasClassOverride: boolean;
}

export function resolveClassFeeConfig(feeConfig: FeeConfig, classId?: string): ResolvedClassFeeConfig {
  const override: ClassFeeConfig | undefined =
    classId && feeConfig.classFeeConfigs ? feeConfig.classFeeConfigs[classId] : undefined;
  const pick = (key: keyof ClassFeeConfig, fallback: number): number => {
    const val = override?.[key];
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
  };
  const hasClassOverride = Boolean(
    override &&
      Object.values(override).some((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
  );
  return {
    admissionFee: pick('admissionFee', feeConfig.admissionFee),
    monthlyFee: pick('monthlyFee', feeConfig.monthlyFee),
    residentialMonthlyFee: pick('residentialMonthlyFee', feeConfig.residentialMonthlyFee),
    nonResidentialMonthlyFee: pick('nonResidentialMonthlyFee', feeConfig.nonResidentialMonthlyFee),
    firstTermExamFee: pick('firstTermExamFee', feeConfig.firstTermExamFee),
    secondTermExamFee: pick('secondTermExamFee', feeConfig.secondTermExamFee),
    annualExamFee: pick('annualExamFee', feeConfig.annualExamFee),
    renewalFee: pick('renewalFee', feeConfig.renewalFee),
    tourFee: pick('tourFee', feeConfig.tourFee),
    lateFinePerDay: pick('lateFinePerDay', feeConfig.lateFinePerDay),
    lateFineGraceDay: pick(
      'lateFineGraceDay',
      typeof feeConfig.lateFineGraceDay === 'number' && Number.isFinite(feeConfig.lateFineGraceDay)
        ? feeConfig.lateFineGraceDay
        : 10
    ),
    hasClassOverride,
  };
}

export function getFeeAmountForType(
  feeConfig: FeeConfig,
  feeTypeId: string,
  classId?: string,
  residenceType?: 'residential' | 'non_residential'
): number {
  const resolved = resolveClassFeeConfig(feeConfig, classId);
  switch (feeTypeId) {
    case 'monthly_fee':
      return residenceType === 'residential'
        ? resolved.residentialMonthlyFee
        : residenceType === 'non_residential'
        ? resolved.nonResidentialMonthlyFee
        : resolved.monthlyFee;
    case 'residential_monthly_fee':
      return resolved.residentialMonthlyFee;
    case 'non_residential_monthly_fee':
      return resolved.nonResidentialMonthlyFee;
    case 'first_term_exam_fee':
      return resolved.firstTermExamFee;
    case 'second_term_exam_fee':
      return resolved.secondTermExamFee;
    case 'annual_exam_fee':
      return resolved.annualExamFee;
    case 'admission_fee':
      return resolved.admissionFee;
    case 'renewal_fee':
      return resolved.renewalFee;
    case 'tour_fee':
      return resolved.tourFee;
    case 'late_fine_fee':
      return resolved.lateFinePerDay;
    case 'other_fee':
    default:
      return 0;
  }
}

export function calculateSuggestedLateFine(params: {
  feeConfig: FeeConfig;
  classId?: string;
  feeTypeId: string;
  paymentMonth: string;
  paymentYear: string;
  paymentDate: string;
}): { daysLate: number; lateFineAmount: number; graceDay: number; dailyRate: number } {
  const resolved = resolveClassFeeConfig(params.feeConfig, params.classId);
  const dailyRate = resolved.lateFinePerDay || 0;
  const graceDay = Math.min(28, Math.max(1, resolved.lateFineGraceDay || 10));

  const isMonthly =
    params.feeTypeId === 'monthly_fee' ||
    params.feeTypeId === 'residential_monthly_fee' ||
    params.feeTypeId === 'non_residential_monthly_fee';

  if (!isMonthly || dailyRate <= 0 || !params.paymentDate) {
    return { daysLate: 0, lateFineAmount: 0, graceDay, dailyRate };
  }

  const monthIdx = MONTHS_LIST.findIndex((m) => m.value === params.paymentMonth);
  const yrNum = Number(params.paymentYear);
  if (monthIdx < 0 || !Number.isFinite(yrNum)) {
    return { daysLate: 0, lateFineAmount: 0, graceDay, dailyRate };
  }

  const payDateObj = new Date(`${params.paymentDate}T00:00:00`);
  const dueDateObj = new Date(yrNum, monthIdx, graceDay);
  if (Number.isNaN(payDateObj.getTime()) || Number.isNaN(dueDateObj.getTime())) {
    return { daysLate: 0, lateFineAmount: 0, graceDay, dailyRate };
  }

  const diffDays = Math.floor((payDateObj.getTime() - dueDateObj.getTime()) / (1000 * 60 * 60 * 24));
  const daysLate = Math.max(0, diffDays);
  return {
    daysLate,
    lateFineAmount: daysLate * dailyRate,
    graceDay,
    dailyRate,
  };
}

export type FeeDeadlineWindowState = 'upcoming' | 'active_window' | 'overdue';

export interface FeeDeadlineWindowInfo {
  state: FeeDeadlineWindowState;
  shouldAutoRemind: boolean;
  daysLeft: number;
  daysOverdue: number;
  dueStartDay: number;
  dueEndDay: number;
}

export function getFeeDeadlineWindowState(
  rule: Pick<FeeDeadlineRule, 'session' | 'month' | 'dueStartDay' | 'dueEndDay' | 'enabled'>,
  now: Date = new Date()
): FeeDeadlineWindowInfo {
  const dueStartDay = Math.max(1, Math.min(31, Number(rule.dueStartDay) || 1));
  const dueEndDay = Math.max(dueStartDay, Math.min(31, Number(rule.dueEndDay) || 10));

  const todayYear = now.getFullYear();
  const todayMonthIdx = now.getMonth();
  const todayDay = now.getDate();

  const ruleYear = rule.session === 'all' ? todayYear : Number(rule.session);
  const ruleMonthIdx =
    rule.month === 'all' ? todayMonthIdx : MONTHS_LIST.findIndex((m) => m.value === rule.month);

  if (!Number.isFinite(ruleYear) || ruleMonthIdx < 0) {
    return {
      state: 'active_window',
      shouldAutoRemind: Boolean(rule.enabled),
      daysLeft: Math.max(0, dueEndDay - todayDay),
      daysOverdue: Math.max(0, todayDay - dueEndDay),
      dueStartDay,
      dueEndDay,
    };
  }

  if (ruleYear < todayYear || (ruleYear === todayYear && ruleMonthIdx < todayMonthIdx)) {
    return {
      state: 'overdue',
      shouldAutoRemind: Boolean(rule.enabled),
      daysLeft: 0,
      daysOverdue: Math.max(1, todayDay),
      dueStartDay,
      dueEndDay,
    };
  }

  if (ruleYear > todayYear || (ruleYear === todayYear && ruleMonthIdx > todayMonthIdx)) {
    return {
      state: 'upcoming',
      shouldAutoRemind: false,
      daysLeft: dueEndDay,
      daysOverdue: 0,
      dueStartDay,
      dueEndDay,
    };
  }

  if (todayDay < dueStartDay) {
    return {
      state: 'upcoming',
      shouldAutoRemind: false,
      daysLeft: dueEndDay - todayDay,
      daysOverdue: 0,
      dueStartDay,
      dueEndDay,
    };
  }

  if (todayDay <= dueEndDay) {
    return {
      state: 'active_window',
      shouldAutoRemind: Boolean(rule.enabled),
      daysLeft: dueEndDay - todayDay,
      daysOverdue: 0,
      dueStartDay,
      dueEndDay,
    };
  }

  return {
    state: 'overdue',
    shouldAutoRemind: Boolean(rule.enabled),
    daysLeft: 0,
    daysOverdue: todayDay - dueEndDay,
    dueStartDay,
    dueEndDay,
  };
}

export interface EvaluatedFeeStudentStatus {
  student: StudentRecord;
  isPaid: boolean;
  hasPendingOnline: boolean;
  expectedAmount: number;
  paidAmount: number;
  remainingDue: number;
  latestTx?: FeeTransaction;
  pendingTx?: FeeTransaction;
}

export interface FeeDeadlineEvaluationResult {
  targetStudents: EvaluatedFeeStudentStatus[];
  paidList: EvaluatedFeeStudentStatus[];
  unpaidList: EvaluatedFeeStudentStatus[];
  totalExpectedAmount: number;
  totalCollectedAmount: number;
  totalUnpaidEstimatedAmount: number;
  windowInfo: FeeDeadlineWindowInfo;
}

export function evaluateFeeDeadlineRule(params: {
  students: StudentRecord[];
  feeTransactions: FeeTransaction[];
  feeConfig: FeeConfig;
  rule: Pick<
    FeeDeadlineRule,
    'session' | 'month' | 'classId' | 'feeType' | 'dueStartDay' | 'dueEndDay' | 'matchMonthStrictly' | 'enabled'
  >;
  now?: Date;
}): FeeDeadlineEvaluationResult {
  const { students, feeTransactions, feeConfig, rule, now = new Date() } = params;
  const windowInfo = getFeeDeadlineWindowState(rule, now);

  const matchingFeeTypeIds =
    rule.feeType === 'monthly_fee'
      ? new Set(['monthly_fee', 'residential_monthly_fee', 'non_residential_monthly_fee'])
      : new Set([rule.feeType]);

  const strictMonth = rule.matchMonthStrictly !== false;

  const activeStudents = students
    .filter((s) => !s.isDeleted && s.status === 'active')
    .filter((s) => (rule.classId === 'all' ? true : s.classId === rule.classId))
    .sort((a, b) => {
      const clsCmp = (a.classNameBn || '').localeCompare(b.classNameBn || '');
      if (clsCmp !== 0) return clsCmp;
      return (Number(a.rollNumber) || 0) - (Number(b.rollNumber) || 0);
    });

  const validTxs = feeTransactions.filter((tx) => !tx.isDeleted);

  const targetStudents: EvaluatedFeeStudentStatus[] = activeStudents.map((student) => {
    const studentMatchingTxs = validTxs.filter((tx) => {
      if (tx.studentDocId !== student.id) return false;
      if (rule.feeType !== 'all' && !matchingFeeTypeIds.has(tx.feeType)) return false;
      if (rule.session !== 'all' && tx.paymentYear !== rule.session) return false;
      if (rule.month !== 'all' && strictMonth && tx.paymentMonth !== rule.month) return false;
      return true;
    });

    const completedTxs = studentMatchingTxs
      .filter((tx) => tx.status === 'completed')
      .sort((a, b) => (b.paymentDate || b.createdAt).localeCompare(a.paymentDate || a.createdAt));

    const pendingTxs = studentMatchingTxs
      .filter((tx) => tx.status === 'pending')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const expectedAmount =
      rule.feeType === 'all'
        ? getFeeAmountForType(feeConfig, 'monthly_fee', student.classId, student.residenceType)
        : getFeeAmountForType(feeConfig, rule.feeType, student.classId, student.residenceType);

    const paidAmount = completedTxs.reduce((sum, tx) => sum + (tx.paidAmount || 0), 0);
    const latestTx = completedTxs[0];
    const remainingDue = latestTx ? Math.max(0, latestTx.remainingDue || 0) : expectedAmount;
    const isPaid = completedTxs.length > 0;

    return {
      student,
      isPaid,
      hasPendingOnline: pendingTxs.length > 0,
      expectedAmount,
      paidAmount,
      remainingDue,
      latestTx,
      pendingTx: pendingTxs[0],
    };
  });

  const paidList = targetStudents.filter((item) => item.isPaid);
  const unpaidList = targetStudents.filter((item) => !item.isPaid);

  const totalExpectedAmount = targetStudents.reduce((s, item) => s + item.expectedAmount, 0);
  const totalCollectedAmount = paidList.reduce((s, item) => s + item.paidAmount, 0);
  const totalUnpaidEstimatedAmount = unpaidList.reduce((s, item) => s + item.expectedAmount, 0);

  return {
    targetStudents,
    paidList,
    unpaidList,
    totalExpectedAmount,
    totalCollectedAmount,
    totalUnpaidEstimatedAmount,
    windowInfo,
  };
}

