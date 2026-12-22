import { CurriculumBoardId, OmrColorThemeId, QuestionType } from '../types/erp';

export interface CurriculumBoardMeta {
  id: CurriculumBoardId;
  labelBn: string;
  labelEn: string;
  shortBn: string;
  shortEn: string;
  descriptionBn: string;
  descriptionEn: string;
}

export const CURRICULUM_BOARDS: CurriculumBoardMeta[] = [
  {
    id: 'noorani_chattogram',
    labelBn: 'নূরানী তা’লীমুল কুরআন বোর্ড চট্টগ্রাম (প্লে–৫ম)',
    labelEn: 'Noorani Talimul Quran Board Chattogram (Play–Class 5)',
    shortBn: 'নূরানী বোর্ড চট্টগ্রাম',
    shortEn: 'Noorani Board Chattogram',
    descriptionBn: 'নূরানী তা’লীমুল কুরআন বোর্ড চট্টগ্রাম-এর প্লে থেকে ৫ম শ্রেণি পর্যন্ত পাঠ্যবই ও অনুশীলনীর আদলে প্রশ্নপদ্ধতি',
    descriptionEn: 'Official Noorani Talimul Quran Board Chattogram Play–Class 5 textbook & exercise patterns',
  },
  {
    id: 'nctb_primary',
    labelBn: 'প্রাথমিক বিদ্যালয় ও প্রাক-প্রাথমিক (এনসিটিবি পাঠ্যবই)',
    labelEn: 'NCTB Primary & Pre-Primary Curriculum',
    shortBn: 'প্রাথমিক এনসিটিবি',
    shortEn: 'NCTB Primary',
    descriptionBn: 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড (এনসিটিবি)-এর প্রাক-প্রাথমিক ও ১ম–৫ম শ্রেণির পাঠ্যবই ভিত্তিক প্রশ্নপদ্ধতি',
    descriptionEn: 'Bangladesh NCTB Pre-Primary & Class 1–5 textbook and competency-based question patterns',
  },
];

export interface QuestionTypeMeta {
  id: QuestionType;
  labelBn: string;
  labelEn: string;
  defaultMarks: number;
  defaultCount: number;
  hasOptions?: boolean;
  sectionTitleBn: string;
  sectionTitleEn: string;
}

export const QUESTION_TYPE_CATALOG: QuestionTypeMeta[] = [
  {
    id: 'word_meaning',
    labelBn: '১. শব্দার্থ (পাঠ্যবইয়ের অনুশীলনীর শব্দার্থ)',
    labelEn: '1. Word Meaning (Vocabulary)',
    defaultMarks: 1,
    defaultCount: 10,
    sectionTitleBn: 'শব্দার্থ জেনে নিই ও খাতায় লিখি',
    sectionTitleEn: 'Write the Meanings of the Words',
  },
  {
    id: 'fill_blank',
    labelBn: '২. শূন্যস্থান পূরণ (ঘরের ভিতরের শব্দ দিয়ে)',
    labelEn: '2. Fill in the Blanks (From Word Box)',
    defaultMarks: 1,
    defaultCount: 10,
    sectionTitleBn: 'ঘরের ভিতরের শব্দগুলো খালি জায়গায় বসিয়ে বাক্য তৈরি কর',
    sectionTitleEn: 'Fill in the Blanks with Suitable Words from the Box',
  },
  {
    id: 'matching',
    labelBn: '৩. বাম-ডান মিলকরণ (বাক্যাংশ মিল করি)',
    labelEn: '3. Column Matching (Left-Right Phrases)',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'বাম পাশের বাক্যাংশের সাথে ডান পাশের বাক্যাংশ মিল কর',
    sectionTitleEn: 'Match the Phrases of Column A with Column B',
  },
  {
    id: 'juktakkhor',
    labelBn: '৪. যুক্তবর্ণ ভেঙে নতুন শব্দ ও বাক্য গঠন',
    labelEn: '4. Juktakkhor (Letter Breakdown & Word Making)',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'যুক্তবর্ণগুলো চিনে নিই, ভেঙে নতুন শব্দ ও বাক্য তৈরি কর',
    sectionTitleEn: 'Break Down Conjunct Letters and Make Sentences',
  },
  {
    id: 'short',
    labelBn: '৫. মুখে বলি ও খাতায় লিখি (সংক্ষিপ্ত প্রশ্নোত্তর)',
    labelEn: '5. Short Q&A (Textbook Story & Poem Questions)',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'প্রশ্নের উত্তর মুখে বলি ও খাতায় লিখি',
    sectionTitleEn: 'Answer the Questions in Short',
  },
  {
    id: 'rhyme_recitation',
    labelBn: '৬. কবিতা ও ছড়া (চরণ সাজানো ও মুখস্থ লিখন)',
    labelEn: '6. Poem & Rhyme (Reordering Verses & Recitation)',
    defaultMarks: 10,
    defaultCount: 1,
    sectionTitleBn: 'কবিতার চরণগুলো কবির নামসহ সুন্দর করে মুখস্থ লিখ',
    sectionTitleEn: 'Write the Stanzas of the Poem with Poet Name in Correct Order',
  },
  {
    id: 'sentence_making',
    labelBn: '৭. বাক্য রচনা (প্রদত্ত শব্দ দিয়ে বাক্য তৈরি)',
    labelEn: '7. Make Sentences (From Words)',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'নিচের শব্দগুলো দিয়ে অর্থপূর্ণ বাক্য রচনা কর',
    sectionTitleEn: 'Make Meaningful Sentences with Given Words',
  },
  {
    id: 'opposite_word',
    labelBn: '৮. বিপরীত শব্দ ও সমার্থক শব্দ',
    labelEn: '8. Opposite Words & Synonyms',
    defaultMarks: 1,
    defaultCount: 10,
    sectionTitleBn: 'প্রদত্ত শব্দগুলোর বিপরীত শব্দ / সমার্থক শব্দ লিখ',
    sectionTitleEn: 'Write the Opposite Words / Synonyms',
  },
  {
    id: 'one_word',
    labelBn: '৯. এক কথায় প্রকাশ / বাক্য সংকোচন',
    labelEn: '9. One-Word Substitution / Answers',
    defaultMarks: 1,
    defaultCount: 10,
    sectionTitleBn: 'এক কথায় প্রকাশ কর',
    sectionTitleEn: 'Answer in One Word',
  },
  {
    id: 'punctuation',
    labelBn: '১০. বিরামচিহ্ন বসানো (দাঁড়ি, কমা, প্রশ্নবোধক)',
    labelEn: '10. Punctuation Marks in Passage',
    defaultMarks: 5,
    defaultCount: 1,
    sectionTitleBn: 'অনুচ্ছেদটিতে যথাস্থানে বিরামচিহ্ন (কমা, দাঁড়ি, প্রশ্নবোধক ইত্যাদি) বসাও',
    sectionTitleEn: 'Put Punctuation Marks in the Proper Places in the Passage',
  },
  {
    id: 'rearrange',
    labelBn: '১১. এলোমেলো শব্দ/বর্ণ সাজিয়ে সঠিক বাক্য গঠন',
    labelEn: '11. Re-arrange Words to Make Meaningful Sentences',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'এলোমেলো শব্দগুলো সাজিয়ে অর্থপূর্ণ বাক্য তৈরি কর',
    sectionTitleEn: 'Re-arrange the Jumbled Words to Make Meaningful Sentences',
  },
  {
    id: 'wh_question',
    labelBn: '১২. Wh-questions তৈরি করা (English)',
    labelEn: '12. Make Wh-Questions (Who, What, Where, When, Why, How)',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'Make Wh-questions from the given statements with underlined words',
    sectionTitleEn: 'Make Wh-Questions from Given Statements',
  },
  {
    id: 'tajweed_makhraj',
    labelBn: '১৩. হরফ পরিচিতি, তাজবীদ ও মাখরাজের নিয়ম',
    labelEn: '13. Arabic Letters, Tajweed & Makhraj Rules',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'আরবি হরফ, হরকত, তাজবীদ ও মাখরাজের নিয়মাবলি লিখ',
    sectionTitleEn: 'Answer Questions on Arabic Letters, Tajweed & Makhraj',
  },
  {
    id: 'surah_dua',
    labelBn: '১৪. সূরা, কালেমা ও মাসনূন দোয়া লিখন ও অর্থ',
    labelEn: '14. Surah, Kalima & Masnoon Dua Writing',
    defaultMarks: 5,
    defaultCount: 2,
    sectionTitleBn: 'নির্ধারিত সূরা / কালেমা / মাসনূন দোয়া অর্থসহ লিখ',
    sectionTitleEn: 'Write the Prescribed Surah / Kalima / Masnoon Dua with Meaning',
  },
  {
    id: 'number_words',
    labelBn: '১৫. কথায় ও অংকে লিখন, নামতা ও স্থানীয় মান (গণিত)',
    labelEn: '15. Numbers in Words/Figures, Multiplication Tables & Place Value',
    defaultMarks: 2,
    defaultCount: 5,
    sectionTitleBn: 'অংকে ও কথায় লিখ / নামতা ও স্থানীয় মান নির্ণয় কর',
    sectionTitleEn: 'Write Numbers in Words/Figures & Multiplication Tables',
  },
  {
    id: 'math_analytical',
    labelBn: '১৬. গাণিতিক সমস্যা ও কথার অংক (প্রাথমিক গণিত)',
    labelEn: '16. Mathematical Problems & Word Problems',
    defaultMarks: 5,
    defaultCount: 4,
    sectionTitleBn: 'গাণিতিক সমস্যাগুলোর সমাধান কর',
    sectionTitleEn: 'Solve the Mathematical Problems',
  },
  {
    id: 'geometry_drawing',
    labelBn: '১৭. জ্যামিতি: চিত্রসহ সংজ্ঞা ও বৈশিষ্ট্য (গণিত)',
    labelEn: '17. Geometry Definitions, Properties & Drawing',
    defaultMarks: 5,
    defaultCount: 2,
    sectionTitleBn: 'চিত্রসহ জ্যামিতিক সংজ্ঞা ও বৈশিষ্ট্য লিখ',
    sectionTitleEn: 'Define Geometric Shapes with Diagrams and Properties',
  },
  {
    id: 'mcq',
    labelBn: '১৮. বহুনির্বাচনী প্রশ্ন (সঠিক উত্তরে টিক চিহ্ন)',
    labelEn: '18. Multiple Choice Questions (MCQ)',
    defaultMarks: 1,
    defaultCount: 10,
    hasOptions: true,
    sectionTitleBn: 'সঠিক উত্তরটিতে টিক চিহ্ন (✓) দাও',
    sectionTitleEn: 'Choose the Correct Answer (MCQ)',
  },
  {
    id: 'true_false',
    labelBn: '১৯. সত্য অথবা মিথ্যা নির্ণয় কর',
    labelEn: '19. Identify True or False',
    defaultMarks: 1,
    defaultCount: 10,
    hasOptions: true,
    sectionTitleBn: 'বিবৃতিগুলো সত্য হলে "সত্য" এবং মিথ্যা হলে "মিথ্যা" লিখ',
    sectionTitleEn: 'Write True or False for the Following Statements',
  },
  {
    id: 'cloze',
    labelBn: '২০. অনুচ্ছেদের শূন্যস্থান পূরণ (Cloze Passage)',
    labelEn: '20. Cloze Passage Fill-in-Blanks',
    defaultMarks: 1,
    defaultCount: 5,
    sectionTitleBn: 'অনুচ্ছেদের শূন্যস্থানগুলো উপযুক্ত শব্দ দিয়ে পূরণ কর',
    sectionTitleEn: 'Fill in the Blanks of the Passage with Clues',
  },
  {
    id: 'comprehension',
    labelBn: '২১. অনুচ্ছেদ পড়ে প্রশ্নের উত্তর (পঠিত/অপঠিত)',
    labelEn: '21. Reading Comprehension (Seen & Unseen Passage)',
    defaultMarks: 10,
    defaultCount: 1,
    sectionTitleBn: 'অনুচ্ছেদটি ভালো করে পড়ে নিচের প্রশ্নগুলোর উত্তর দাও',
    sectionTitleEn: 'Read the Following Passage and Answer the Questions',
  },
  {
    id: 'creative',
    labelBn: '২২. কাঠামোবদ্ধ সৃজনশীল / যোগ্যতাভিত্তিক প্রশ্ন (CQ)',
    labelEn: '22. Creative & Competency-Based Questions (CQ)',
    defaultMarks: 10,
    defaultCount: 2,
    sectionTitleBn: 'কাঠামোবদ্ধ যোগ্যতাভিত্তিক প্রশ্নের উত্তর দাও',
    sectionTitleEn: 'Answer the Competency-Based Structured Questions',
  },
  {
    id: 'translation',
    labelBn: '২৩. তরজমা ও অনুবাদ (আরবি/ইংরেজি থেকে বাংলা)',
    labelEn: '23. Translation (Arabic/English to Bengali)',
    defaultMarks: 5,
    defaultCount: 2,
    sectionTitleBn: 'নিচের বাক্যগুলো বাংলায় তরজমা / অনুবাদ কর',
    sectionTitleEn: 'Translate the Following into Bengali',
  },
  {
    id: 'knowledge',
    labelBn: '২৪. জ্ঞানমূলক প্রশ্ন (সুনির্দিষ্ট তথ্যভিত্তিক)',
    labelEn: '24. Knowledge-Based Direct Questions',
    defaultMarks: 1,
    defaultCount: 10,
    sectionTitleBn: 'জ্ঞানমূলক প্রশ্নের উত্তর দাও',
    sectionTitleEn: 'Answer Knowledge-Based Questions',
  },
  {
    id: 'descriptive',
    labelBn: '২৫. বর্ণনামূলক ও বিস্তারিত উত্তর প্রশ্ন',
    labelEn: '25. Descriptive & Detailed Questions',
    defaultMarks: 5,
    defaultCount: 2,
    sectionTitleBn: 'বর্ণনামূলক প্রশ্নের বিস্তারিত উত্তর লিখ',
    sectionTitleEn: 'Answer the Descriptive Questions in Detail',
  },
  {
    id: 'letter_application',
    labelBn: '২৬. পত্র ও দরখাস্ত লিখন (আবেদনপত্র / চিঠি)',
    labelEn: '26. Letter & Application Writing',
    defaultMarks: 10,
    defaultCount: 1,
    sectionTitleBn: 'নিচের বিষয়ে একটি পত্র বা আবেদনপত্র লিখ',
    sectionTitleEn: 'Write a Letter / Application on the Given Topic',
  },
  {
    id: 'essay',
    labelBn: '২৭. অনুচ্ছেদ রচনা ও সারসংক্ষেপ লিখন',
    labelEn: '27. Short Composition / Essay Writing',
    defaultMarks: 10,
    defaultCount: 1,
    sectionTitleBn: 'যেকোনো একটি বিষয়ে অনুচ্ছেদ / রচনা লিখ',
    sectionTitleEn: 'Write a Short Composition on Any One Topic',
  },
];

export function detectClassGradeLevel(
  className: string
): 'pre_primary' | 'primary_1_2' | 'primary_3_4_5' | 'secondary' {
  const norm = (className || '').toLowerCase().trim();
  if (
    norm.includes('প্লে') ||
    norm.includes('play') ||
    norm.includes('নার্সারি') ||
    norm.includes('nursery') ||
    norm.includes('কেজি') ||
    norm.includes('kg') ||
    norm.includes('শিশু') ||
    norm.includes('প্রাক') ||
    norm.includes('আদর্শ') ||
    norm.includes('মক্তব')
  ) {
    return 'pre_primary';
  }
  if (
    norm.includes('প্রথম') ||
    norm.includes('১ম') ||
    norm.includes('class 1') ||
    norm.includes('class-1') ||
    norm.includes('class one') ||
    norm.includes('ওয়ান') ||
    norm.includes('ওয়ান') ||
    norm.includes('দ্বিতীয়') ||
    norm.includes('২য়') ||
    norm.includes('২য়') ||
    norm.includes('class 2') ||
    norm.includes('class-2') ||
    norm.includes('class two') ||
    norm.includes('টু') ||
    /(?:^|\s|-)([12]|১|২)(?:$|\s)/.test(norm)
  ) {
    return 'primary_1_2';
  }
  if (
    norm.includes('তৃতীয়') ||
    norm.includes('৩য়') ||
    norm.includes('৩য়') ||
    norm.includes('class 3') ||
    norm.includes('class-3') ||
    norm.includes('class three') ||
    norm.includes('থ্রি') ||
    norm.includes('চতুর্থ') ||
    norm.includes('৪র্থ') ||
    norm.includes('class 4') ||
    norm.includes('class-4') ||
    norm.includes('class four') ||
    norm.includes('ফোর') ||
    norm.includes('পঞ্চম') ||
    norm.includes('৫ম') ||
    norm.includes('class 5') ||
    norm.includes('class-5') ||
    norm.includes('class five') ||
    norm.includes('ফাইভ') ||
    norm.includes('সমাপনী') ||
    /(?:^|\s|-)([345]|৩|৪|৫)(?:$|\s)/.test(norm)
  ) {
    return 'primary_3_4_5';
  }
  return 'primary_1_2';
}

export function detectSubjectCategory(
  subjectName: string
): 'bangla' | 'english' | 'math' | 'islamic_arabic' | 'science_bgs' | 'general' {
  const norm = (subjectName || '').toLowerCase().trim();
  if (
    norm.includes('বাংলা') ||
    norm.includes('bangla') ||
    norm.includes('bengali') ||
    norm.includes('সাহিত্য') ||
    norm.includes('আমার বাংলা বই') ||
    norm.includes('ছড়া') ||
    norm.includes('ছড়া') ||
    norm.includes('ব্যাকরণ')
  ) {
    return 'bangla';
  }
  if (
    norm.includes('ইংরেজি') ||
    norm.includes('ইংরেজী') ||
    norm.includes('english') ||
    norm.includes('eft') ||
    norm.includes('গ্রামার') ||
    norm.includes('grammar') ||
    norm.includes('active')
  ) {
    return 'english';
  }
  if (
    norm.includes('গণিত') ||
    norm.includes('গনিত') ||
    norm.includes('math') ||
    norm.includes('অঙ্ক') ||
    norm.includes('অংক') ||
    norm.includes('প্রাথমিক গণিত') ||
    norm.includes('হিসাব') ||
    norm.includes('নামতা')
  ) {
    return 'math';
  }
  if (
    norm.includes('আরবি') ||
    norm.includes('আরবী') ||
    norm.includes('arabic') ||
    norm.includes('কুরআন') ||
    norm.includes('কোরআন') ||
    norm.includes('quran') ||
    norm.includes('তাজবীদ') ||
    norm.includes('তাজবিদ') ||
    norm.includes('মাখরাজ') ||
    norm.includes('দ্বীন') ||
    norm.includes('ইসলাম') ||
    norm.includes('আকাইদ') ||
    norm.includes('ফিকহ') ||
    norm.includes('হাদিস') ||
    norm.includes('হাদীস') ||
    norm.includes('নাজেরা') ||
    norm.includes('আমপারা') ||
    norm.includes('দুরুস') ||
    norm.includes('কায়দা') ||
    norm.includes('কায়দা') ||
    norm.includes('মাসআলা') ||
    norm.includes('মাসায়েল') ||
    norm.includes('নূরানী')
  ) {
    return 'islamic_arabic';
  }
  if (
    norm.includes('বিজ্ঞান') ||
    norm.includes('science') ||
    norm.includes('বিশ্বপরিচয়') ||
    norm.includes('bgs') ||
    norm.includes('সমাজ') ||
    norm.includes('পরিবেশ') ||
    norm.includes('সাধারণ জ্ঞান') ||
    norm.includes('জ্ঞান')
  ) {
    return 'science_bgs';
  }
  return 'general';
}

/**
 * Returns authentic Board + Class + Subject curriculum question types tailored dynamically
 * for Noorani Talimul Quran Board Chattogram & NCTB Primary (Play to Class 5).
 */
export function getClassSubjectQuestionTypes(
  className: string,
  subjectName: string,
  boardId: CurriculumBoardId = 'noorani_chattogram'
): QuestionTypeMeta[] {
  const grade = detectClassGradeLevel(className);
  const subj = detectSubjectCategory(subjectName);

  const getByIds = (ids: QuestionType[]): QuestionTypeMeta[] => {
    return ids
      .map((id) => QUESTION_TYPE_CATALOG.find((q) => q.id === id))
      .filter((q): q is QuestionTypeMeta => Boolean(q));
  };

  // =========================================================================
  // BOARD 1: নূরানী তা’লীমুল কুরআন বোর্ড চট্টগ্রাম (প্লে থেকে ৫ম শ্রেণি)
  // =========================================================================
  if (boardId === 'noorani_chattogram') {
    if (subj === 'islamic_arabic') {
      if (grade === 'pre_primary') {
        return getByIds([
          'tajweed_makhraj', // হরফ চেনা, মাখরাজ ও নুকতা
          'surah_dua', // কালেমা ও মাসনূন দোয়া
          'one_word', // এক কথায় উত্তর
          'matching', // হরফ ও ছবির মিলকরণ
          'word_meaning', // সহজ আরবি শব্দার্থ
          'short', // মৌখিক ও লিখিত প্রশ্ন
        ]);
      }
      if (grade === 'primary_1_2') {
        return getByIds([
          'tajweed_makhraj', // হরকত, তানভীন, তাশদীদ, মাখরাজ ও তাজবীদ
          'surah_dua', // নির্ধারিত সূরা, কালেমা ও মাসনূন দোয়া
          'word_meaning', // আরবি শব্দার্থ লিখন
          'fill_blank', // শূন্যস্থান পূরণ
          'matching', // বাম ও ডান পাশের মিলকরণ
          'short', // দ্বীনি ও মাসআলা সংক্ষিপ্ত প্রশ্নোত্তর
          'one_word', // এক কথায় উত্তর
          'true_false', // সত্য ও মিথ্যা নির্ণয়
          'mcq', // বহুনির্বাচনী
        ]);
      }
      return getByIds([
        'tajweed_makhraj', // তাজবীদ, মাখরাজ ও কুরআনের নিয়মাবলি
        'surah_dua', // সূরা, দোয়া ও অর্থসহ লিখন
        'translation', // আরবি থেকে বাংলা তরজমা ও অনুবাদ
        'word_meaning', // আরবি শব্দার্থ লিখন
        'short', // দ্বীনিয়াত ও ফিকহ সংক্ষিপ্ত প্রশ্নোত্তর
        'descriptive', // আকাইদ ও মাসআলা বর্ণনামূলক প্রশ্ন
        'fill_blank', // শূন্যস্থান পূরণ
        'matching', // বাম-ডান মিলকরণ
        'one_word', // এক কথায় উত্তর
        'true_false', // সত্য ও মিথ্যা নির্ণয়
        'mcq', // সঠিক উত্তরে টিক চিহ্ন
      ]);
    }

    if (subj === 'bangla') {
      if (grade === 'pre_primary') {
        return getByIds([
          'one_word', // বর্ণ লেখা ও এক কথায় উত্তর
          'fill_blank', // খালি ঘরে সঠিক বর্ণ/শব্দ বসানো
          'word_meaning', // সহজ শব্দার্থ
          'rhyme_recitation', // ছড়া ও কবিতা মুখে বলা ও লিখন
          'matching', // ছবির সাথে বর্ণ/শব্দ মিলকরণ
          'short', // সংক্ষিপ্ত প্রশ্নোত্তর
          'mcq', // সঠিক বর্ণ/শব্দে টিক চিহ্ন
        ]);
      }
      if (grade === 'primary_1_2') {
        return getByIds([
          'word_meaning', // ১. শব্দার্থ জেনে নিই ও লিখি
          'fill_blank', // ২. শূন্যস্থান পূরণ
          'rhyme_recitation', // ৩. কবিতা ও ছড়া মুখস্থ লিখন (কবির নামসহ)
          'short', // ৪. গল্পের সংক্ষিপ্ত প্রশ্নোত্তর (মুখে বলি ও খাতায় লিখি)
          'matching', // ৫. বাম-ডান মিলকরণ
          'juktakkhor', // ৬. যুক্তবর্ণ ভেঙে নতুন শব্দ গঠন
          'sentence_making', // ৭. প্রদত্ত শব্দ দিয়ে বাক্য রচনা
          'opposite_word', // ৮. বিপরীত শব্দ লিখন
          'mcq', // ৯. সঠিক উত্তরে টিক চিহ্ন
          'true_false', // ১০. সত্য/মিথ্যা নির্ণয়
        ]);
      }
      return getByIds([
        'word_meaning', // ১. শব্দার্থ লিখন
        'fill_blank', // ২. ঘরের ভিতরের শব্দ দিয়ে শূন্যস্থান পূরণ
        'rhyme_recitation', // ৩. কবিতার চরণ ও মূলভাব লিখন
        'short', // ৪. গল্প ও প্রবন্ধের সংক্ষিপ্ত প্রশ্নোত্তর
        'matching', // ৫. বাম-ডান বাক্যাংশ মিলকরণ
        'juktakkhor', // ৬. যুক্তবর্ণ বিশ্লেষণ ও বাক্য তৈরি
        'sentence_making', // ৭. বাক্য রচনা
        'opposite_word', // ৮. বিপরীত ও সমার্থক শব্দ
        'one_word', // ৯. এক কথায় প্রকাশ
        'punctuation', // ১০. বিরামচিহ্ন বসানো
        'comprehension', // ১১. অনুচ্ছেদ পড়ে প্রশ্নোত্তর
        'letter_application', // ১২. পত্র / দরখাস্ত লিখন
        'essay', // ১৩. অনুচ্ছেদ / রচনা লিখন
        'mcq', // ১৪. বহুনির্বাচনী
        'true_false', // ১৫. সত্য/মিথ্যা
      ]);
    }

    if (subj === 'math') {
      if (grade === 'pre_primary') {
        return getByIds([
          'number_words', // সংখ্যা লেখা, কথায় লিখন ও নামতা
          'fill_blank', // খালি ঘরে সংখ্যা বসানো
          'matching', // সংখ্যা ও ছবির মিলকরণ
          'math_analytical', // সহজ যোগ ও বিয়োগ
          'short', // ছোট-বড় সংখ্যা ও সংক্ষিপ্ত অংক
          'mcq',
        ]);
      }
      if (grade === 'primary_1_2') {
        return getByIds([
          'number_words', // অংকে ও কথায় লিখন, নামতা ও স্থানীয় মান
          'short', // সংক্ষিপ্ত অংক (যোগ, বিয়োগ, গুণ, ভাগ)
          'fill_blank', // খালি ঘর পূরণ কর
          'math_analytical', // কথার অংক (পাঠ্যবইয়ের অনুশীলনী)
          'matching', // সংখ্যার সাথে কথায় মিলকরণ
          'geometry_drawing', // জ্যামিতিক আকৃতি চেনা ও আঁকা
          'mcq',
        ]);
      }
      return getByIds([
        'short', // সংক্ষিপ্ত উত্তর প্রশ্ন (১/২ নম্বরের মৌলিক অংক)
        'number_words', // কথায়/অংকে লিখন, গুণনীয়ক ও ভগ্নাংশ পরিচিতি
        'math_analytical', // কথার অংক ও চার প্রক্রিয়ার সমস্যা
        'creative', // কাঠামোবদ্ধ যোগ্যতাভিত্তিক অংক
        'fill_blank', // খালি ঘর ও সূত্র পূরণ
        'geometry_drawing', // জ্যামিতি: চিত্রসহ সংজ্ঞা ও বৈশিষ্ট্য
        'mcq',
      ]);
    }

    if (subj === 'english') {
      if (grade === 'pre_primary') {
        return getByIds([
          'one_word', // Capital & Small letters writing
          'fill_blank', // Fill in the missing letters
          'word_meaning', // Word Meaning (English to Bangla)
          'matching', // Match Letter/Word with Picture
          'rhyme_recitation', // Rhyme writing
          'mcq',
        ]);
      }
      if (grade === 'primary_1_2') {
        return getByIds([
          'word_meaning', // Word Meaning (English to Bengali)
          'translation', // Translate into Bengali / English
          'fill_blank', // Fill in the blanks with clues
          'matching', // Match Column A with Column B
          'short', // Answer Short Questions
          'rearrange', // Re-arrange letters/words
          'sentence_making', // Make Sentences
          'rhyme_recitation', // Rhyme / Poem
          'mcq',
          'true_false',
        ]);
      }
      return getByIds([
        'word_meaning', // Word Meaning
        'translation', // Translate into English / Bengali
        'fill_blank', // Fill in the blanks
        'matching', // Column Matching
        'short', // Answering Short Questions
        'wh_question', // Make Wh-Questions
        'rearrange', // Re-arrange words
        'comprehension', // Read passage & answer
        'letter_application', // Letter / Application
        'essay', // Short Paragraph / Composition
        'true_false',
        'mcq',
      ]);
    }

    return getByIds([
      'word_meaning',
      'fill_blank',
      'short',
      'matching',
      'rhyme_recitation',
      'one_word',
      'true_false',
      'mcq',
    ]);
  }

  // =========================================================================
  // BOARD 2: প্রাথমিক বিদ্যালয় ও প্রাক-প্রাথমিক (এনসিটিবি পাঠ্যবই)
  // =========================================================================
  if (grade === 'pre_primary') {
    if (subj === 'bangla') {
      return getByIds([
        'one_word',
        'fill_blank',
        'word_meaning',
        'rhyme_recitation',
        'matching',
        'short',
        'mcq',
      ]);
    }
    if (subj === 'english') {
      return getByIds([
        'one_word',
        'fill_blank',
        'matching',
        'word_meaning',
        'rhyme_recitation',
        'mcq',
      ]);
    }
    if (subj === 'math') {
      return getByIds([
        'number_words',
        'fill_blank',
        'matching',
        'math_analytical',
        'short',
        'mcq',
      ]);
    }
    if (subj === 'islamic_arabic') {
      return getByIds(['tajweed_makhraj', 'surah_dua', 'one_word', 'matching', 'word_meaning', 'short']);
    }
    return getByIds(['one_word', 'fill_blank', 'matching', 'rhyme_recitation', 'short', 'mcq']);
  }

  if (grade === 'primary_1_2') {
    if (subj === 'bangla') {
      return getByIds([
        'word_meaning',
        'fill_blank',
        'matching',
        'juktakkhor',
        'short',
        'rhyme_recitation',
        'sentence_making',
        'opposite_word',
        'mcq',
        'true_false',
      ]);
    }
    if (subj === 'english') {
      return getByIds([
        'word_meaning',
        'fill_blank',
        'matching',
        'short',
        'rearrange',
        'sentence_making',
        'rhyme_recitation',
        'mcq',
        'true_false',
      ]);
    }
    if (subj === 'math') {
      return getByIds([
        'number_words',
        'short',
        'fill_blank',
        'math_analytical',
        'matching',
        'geometry_drawing',
        'mcq',
      ]);
    }
    if (subj === 'islamic_arabic') {
      return getByIds([
        'tajweed_makhraj',
        'surah_dua',
        'word_meaning',
        'fill_blank',
        'matching',
        'short',
        'one_word',
        'true_false',
        'mcq',
      ]);
    }
    return getByIds([
      'word_meaning',
      'fill_blank',
      'matching',
      'short',
      'sentence_making',
      'rhyme_recitation',
      'mcq',
      'true_false',
    ]);
  }

  if (grade === 'primary_3_4_5') {
    if (subj === 'bangla') {
      return getByIds([
        'comprehension',
        'word_meaning',
        'fill_blank',
        'short',
        'rhyme_recitation',
        'matching',
        'juktakkhor',
        'sentence_making',
        'opposite_word',
        'one_word',
        'punctuation',
        'letter_application',
        'essay',
        'mcq',
        'true_false',
      ]);
    }
    if (subj === 'english') {
      return getByIds([
        'comprehension',
        'mcq',
        'matching',
        'fill_blank',
        'short',
        'true_false',
        'wh_question',
        'rearrange',
        'letter_application',
        'essay',
        'word_meaning',
      ]);
    }
    if (subj === 'math') {
      return getByIds([
        'short',
        'creative',
        'math_analytical',
        'number_words',
        'fill_blank',
        'geometry_drawing',
        'mcq',
      ]);
    }
    if (subj === 'islamic_arabic') {
      return getByIds([
        'tajweed_makhraj',
        'surah_dua',
        'word_meaning',
        'fill_blank',
        'matching',
        'short',
        'translation',
        'descriptive',
        'one_word',
        'mcq',
        'true_false',
      ]);
    }
    if (subj === 'science_bgs') {
      return getByIds([
        'mcq',
        'fill_blank',
        'matching',
        'short',
        'creative',
        'true_false',
      ]);
    }
  }

  return getByIds([
    'word_meaning',
    'fill_blank',
    'short',
    'matching',
    'rhyme_recitation',
    'creative',
    'mcq',
    'true_false',
    'descriptive',
    'essay',
  ]);
}

export function getClassSubjectCurriculumBadge(
  className: string,
  subjectName: string,
  boardId: CurriculumBoardId = 'noorani_chattogram'
): { labelBn: string; labelEn: string; icon: string } {
  const grade = detectClassGradeLevel(className);
  const subj = detectSubjectCategory(subjectName);
  const boardMeta = CURRICULUM_BOARDS.find((b) => b.id === boardId) || CURRICULUM_BOARDS[0];

  const gradeNames: Record<string, { bn: string; en: string }> = {
    pre_primary: { bn: 'প্রাক-প্রাথমিক (প্লে/নার্সারি/কেজি)', en: 'Pre-Primary (Play/Nursery/KG)' },
    primary_1_2: { bn: '১ম ও ২য় শ্রেণি', en: 'Class 1 & 2' },
    primary_3_4_5: { bn: '৩য়–৫ম শ্রেণি', en: 'Class 3–5' },
    secondary: { bn: 'মাধ্যমিক ও সমমান', en: 'Secondary & General' },
  };

  const subjNames: Record<string, { bn: string; en: string }> = {
    bangla: { bn: 'বাংলা', en: 'Bangla' },
    english: { bn: 'ইংরেজি', en: 'English' },
    math: { bn: 'গণিত', en: 'Mathematics' },
    islamic_arabic: { bn: 'আরবি ও দ্বীনিয়াত', en: 'Arabic & Islamic Studies' },
    science_bgs: { bn: 'বিজ্ঞান ও বিশ্বপরিচয়', en: 'Science & BGS' },
    general: { bn: 'সাধারণ বিষয়', en: 'General' },
  };

  const g = gradeNames[grade] || gradeNames.primary_1_2;
  const s = subjNames[subj] || subjNames.general;

  return {
    labelBn: `${boardMeta.shortBn} · ${g.bn} · ${s.bn}`,
    labelEn: `${boardMeta.shortEn} · ${g.en} · ${s.en}`,
    icon: 'BookOpen',
  };
}

/**
 * Automatically enables 5-6 core curriculum question types for the chosen Board/Class/Subject
 * and distributes counts and marks so that sum(count * marksEach) === targetMarks EXACTLY.
 */
export function allocateCurriculumMarks(
  recommendedTypes: QuestionTypeMeta[],
  targetMarks: number
): Record<QuestionType, { enabled: boolean; count: number; marksEach: number }> {
  const safeTarget = Math.max(5, Math.round(targetMarks || 100));
  const result = {} as Record<QuestionType, { enabled: boolean; count: number; marksEach: number }>;

  QUESTION_TYPE_CATALOG.forEach((qt) => {
    result[qt.id] = {
      enabled: false,
      count: qt.defaultCount,
      marksEach: qt.defaultMarks,
    };
  });

  if (recommendedTypes.length === 0) return result;

  // Pick a clean subset of core question types depending on target marks
  const maxActive = safeTarget >= 80 ? 6 : safeTarget >= 40 ? 4 : safeTarget >= 20 ? 3 : 2;
  const chosen = recommendedTypes.slice(0, Math.min(maxActive, recommendedTypes.length));

  // Distribute budgets cleanly in multiples of 5 when target is divisible by 5
  const budgets: number[] = [];
  if (safeTarget % 5 === 0 && safeTarget >= chosen.length * 5) {
    const totalUnits = safeTarget / 5;
    const baseUnits = Math.floor(totalUnits / chosen.length);
    let remUnits = totalUnits - baseUnits * chosen.length;
    for (let i = 0; i < chosen.length; i++) {
      const extra = remUnits > 0 ? 1 : 0;
      if (remUnits > 0) remUnits--;
      budgets.push((baseUnits + extra) * 5);
    }
  } else {
    const base = Math.floor(safeTarget / chosen.length);
    let rem = safeTarget - base * chosen.length;
    for (let i = 0; i < chosen.length; i++) {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem--;
      budgets.push(base + extra);
    }
  }

  chosen.forEach((qt, idx) => {
    const budget = Math.max(1, budgets[idx]);
    // Pick clean marksEach that divides budget evenly and matches qt.defaultMarks closely
    const candidates = [10, 5, 2.5, 2, 1];
    let bestMarks = 1;
    let bestDiff = Infinity;
    for (const m of candidates) {
      const count = budget / m;
      if (Number.isInteger(count) && count >= 1 && count <= 25) {
        const diff = Math.abs(m - qt.defaultMarks);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestMarks = m;
        }
      }
    }
    const finalCount = Math.max(1, Math.round(budget / bestMarks));
    result[qt.id] = {
      enabled: true,
      count: finalCount,
      marksEach: bestMarks,
    };
  });

  return result;
}

export const EXAM_NAME_PRESETS = [
  { id: 'first_term', bn: 'প্রথম বার্ষিক পরীক্ষা', en: 'First Annual Examination' },
  { id: 'second_term', bn: 'দ্বিতীয় বার্ষিক পরীক্ষা', en: 'Second Annual Examination' },
  { id: 'third_term', bn: 'তৃতীয় বার্ষিক পরীক্ষা', en: 'Third Annual Examination' },
  { id: 'weekly', bn: 'সাপ্তাহিক পরীক্ষা', en: 'Weekly Examination' },
  { id: 'monthly', bn: 'মাসিক পরীক্ষা', en: 'Monthly Examination' },
  { id: 'annual', bn: 'বার্ষিক চূড়ান্ত পরীক্ষা', en: 'Annual Final Examination' },
];

export interface OmrThemePalette {
  id: OmrColorThemeId;
  labelBn: string;
  labelEn: string;
  accentHex: string;
  lightTintHex: string;
  borderHex: string;
}

export const OMR_COLOR_THEMES: OmrThemePalette[] = [
  { id: 'blue', labelBn: 'ক্লাসিক নীল', labelEn: 'Classic Blue', accentHex: '#1d4ed8', lightTintHex: '#eff6ff', borderHex: '#2563eb' },
  { id: 'green', labelBn: 'সবুজ', labelEn: 'Green', accentHex: '#047857', lightTintHex: '#ecfdf5', borderHex: '#059669' },
  { id: 'red', labelBn: 'লাল', labelEn: 'Red', accentHex: '#be123c', lightTintHex: '#fff1f2', borderHex: '#e11d48' },
  { id: 'purple', labelBn: 'বেগুনি', labelEn: 'Purple', accentHex: '#6d28d9', lightTintHex: '#f5f3ff', borderHex: '#7c3aed' },
  { id: 'orange', labelBn: 'কমলা', labelEn: 'Orange', accentHex: '#c2410c', lightTintHex: '#fff7ed', borderHex: '#ea580c' },
  { id: 'teal', labelBn: 'ফিরোজা', labelEn: 'Teal', accentHex: '#0f766e', lightTintHex: '#f0fdfa', borderHex: '#0d9488' },
  { id: 'pink', labelBn: 'গোলাপি', labelEn: 'Pink', accentHex: '#be185d', lightTintHex: '#fdf2f8', borderHex: '#db2777' },
  { id: 'brown', labelBn: 'বাদামি', labelEn: 'Brown', accentHex: '#78350f', lightTintHex: '#fffbeb', borderHex: '#92400e' },
];

export const BN_OPTION_LABELS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ'];
export const EN_OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];

export function getOptionLabels(sheetLang: 'bn' | 'en', count: number): string[] {
  const base = sheetLang === 'bn' ? BN_OPTION_LABELS : EN_OPTION_LABELS;
  return base.slice(0, Math.min(5, Math.max(2, count)));
}

export function getSetCodeLabels(setCodeType: 'none' | 'digits' | 'bn_letters' | 'en_letters', sheetLang: 'bn' | 'en'): string[] {
  if (setCodeType === 'none') return [];
  if (setCodeType === 'digits') return sheetLang === 'bn' ? ['১', '২', '৩', '৪'] : ['1', '2', '3', '4'];
  if (setCodeType === 'bn_letters') return ['ক', 'খ', 'গ', 'ঘ'];
  return ['A', 'B', 'C', 'D'];
}

export function formatQuestionNumber(num: number, style: 'bn' | 'en' | 'ar'): string {
  const str = String(num);
  if (style === 'bn') {
    const map: Record<string, string> = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' };
    return str.replace(/[0-9]/g, (d) => map[d] ?? d);
  }
  if (style === 'ar') {
    const map: Record<string, string> = { '0': '٠', '1': '١', '2': '٢', '3': '٣', '4': '٤', '5': '٥', '6': '٦', '7': '٧', '8': '٨', '9': '٩' };
    return str.replace(/[0-9]/g, (d) => map[d] ?? d);
  }
  return str;
}

/**
 * Parse one-line answer key shortcut like:
 * "ক খ গ ঘ ক খ গ ঘ" or "A B C D A B" or "1:ক 2:খ 3:গ" or "ABCDABCD"
 */
export function parseAnswerKeyShortcut(
  rawText: string,
  questionCount: number,
  optionsCount: number
): Record<string, number> {
  const result: Record<string, number> = {};
  const tokenMap: Record<string, number> = {
    'ক': 0, 'খ': 1, 'গ': 2, 'ঘ': 3, 'ঙ': 4,
    'a': 0, 'b': 1, 'c': 2, 'd': 3, 'e': 4,
    '1': 0, '2': 1, '3': 2, '4': 3, '5': 4,
    '১': 0, '২': 1, '৩': 2, '৪': 3, '৫': 4,
  };

  const cleaned = rawText.trim();
  if (!cleaned) return result;

  // Check explicit numbered pairs like "1:A 2:B" or "১.ক ২.খ"
  const pairRegex = /([0-9০-৯]+)\s*[:.\-=\s]+\s*([কখগঘঙa-eA-E১-৫1-5])/g;
  const pairMatches = Array.from(cleaned.matchAll(pairRegex));
  if (pairMatches.length >= 2 && /[:.\-=]/.test(cleaned)) {
    for (const m of pairMatches) {
      const qNoRaw = m[1].replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      const qNo = Number(qNoRaw);
      const optIdx = tokenMap[m[2].toLowerCase()];
      if (qNo >= 1 && qNo <= questionCount && optIdx !== undefined && optIdx < optionsCount) {
        result[String(qNo)] = optIdx;
      }
    }
    return result;
  }

  // Otherwise extract option tokens sequentially
  const rawTokens = cleaned.includes(' ') || cleaned.includes(',')
    ? cleaned.split(/[\s,;]+/).filter(Boolean)
    : cleaned.split('');

  let qIdx = 1;
  for (const tok of rawTokens) {
    if (qIdx > questionCount) break;
    const ch = tok.trim().toLowerCase();
    const mapped = tokenMap[ch];
    if (mapped !== undefined && mapped < optionsCount) {
      result[String(qIdx)] = mapped;
      qIdx++;
    }
  }
  return result;
}

/**
 * Fisher-Yates shuffle for MCQ / True-False options so the correct answer
 * is randomly distributed across ক, খ, গ, ঘ (or A, B, C, D) and never repeats predictably.
 */
export function shuffleMcqOptions<
  T extends {
    options?: string[];
    correctOptionIndex?: number;
    answerText?: string;
  }
>(item: T): T {
  if (!Array.isArray(item.options) || item.options.length < 2) {
    return item;
  }
  const indexed = item.options.map((opt, idx) => ({
    opt,
    isCorrect: idx === item.correctOptionIndex,
  }));

  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }

  const nextCorrectIdx = indexed.findIndex((x) => x.isCorrect);
  return {
    ...item,
    options: indexed.map((x) => x.opt),
    ...(nextCorrectIdx >= 0 ? { correctOptionIndex: nextCorrectIdx } : {}),
  };
}

/**
 * Resolve 2-digit Class Code (e.g. '01', '02') and 4-digit zero-padded serial ('0001'..'9999')
 * into strict 10-digit Student ID: YYYY + CC + SSSS (e.g. 2026010001, 2026010010).
 */
export function resolveClassTwoDigitCode(classItem: { serial?: number; classCodeNumber?: string } | undefined, fallbackIdx = 0): string {
  const raw = String(classItem?.classCodeNumber || '').replace(/\D/g, '');
  if (raw) {
    return raw.slice(-2).padStart(2, '0');
  }
  const ser = Number(classItem?.serial) || fallbackIdx + 1;
  return String(Math.max(1, ser)).padStart(2, '0').slice(-2);
}

export function formatClassStudentId(session: string, classCode2: string, serialNum: number): string {
  const yearDigits = String(session || new Date().getFullYear())
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/\D/g, '')
    .slice(0, 4)
    .padStart(4, '2');
  const cc = String(classCode2).replace(/\D/g, '').padStart(2, '0').slice(-2);
  const seq = String(Math.max(1, serialNum)).padStart(4, '0');
  return `${yearDigits}${cc}${seq}`;
}

export function computeNextClassStudentId(params: {
  session: string;
  classItem?: { id: string; serial?: number; classCodeNumber?: string; idSerialStart?: number };
  classIndex?: number;
  existingStudents: Array<{ studentId: string; classId: string; session: string; isDeleted?: boolean }>;
}): string {
  const { session, classItem, classIndex = 0, existingStudents } = params;
  const cc = resolveClassTwoDigitCode(classItem, classIndex);
  const yearDigits = String(session || new Date().getFullYear())
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/\D/g, '')
    .slice(0, 4)
    .padStart(4, '2');
  const prefix = `${yearDigits}${cc}`;
  const startFrom = Math.max(1, Number(classItem?.idSerialStart) || 1);

  let maxSerial = startFrom - 1;
  const usedIds = new Set<string>();
  existingStudents
    .filter((s) => !s.isDeleted)
    .forEach((s) => {
      const sid = String(s.studentId || '')
        .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
        .trim();
      usedIds.add(sid);
      if (sid.startsWith(prefix) && sid.length >= prefix.length + 4) {
        const tail = Number.parseInt(sid.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSerial) {
          maxSerial = tail;
        }
      }
    });

  let nextSeq = maxSerial + 1;
  let candidate = formatClassStudentId(yearDigits, cc, nextSeq);
  while (usedIds.has(candidate)) {
    nextSeq++;
    candidate = formatClassStudentId(yearDigits, cc, nextSeq);
  }
  return candidate;
}

