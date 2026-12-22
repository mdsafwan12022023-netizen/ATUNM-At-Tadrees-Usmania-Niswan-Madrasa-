export interface WorldLanguageOption {
  code: string;
  countryCode: string;
  nativeName: string;
  englishName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  builtinOffline?: boolean;
}

export const WORLD_LANGUAGES: WorldLanguageOption[] = [
  { code: 'bn', countryCode: 'BD', nativeName: 'বাংলা', englishName: 'Bengali (Bangladesh)', locale: 'bn-BD', dir: 'ltr', builtinOffline: true },
  { code: 'en', countryCode: 'US', nativeName: 'English', englishName: 'English (International)', locale: 'en-US', dir: 'ltr', builtinOffline: true },
  { code: 'ar', countryCode: 'SA', nativeName: 'العربية', englishName: 'Arabic', locale: 'ar-SA', dir: 'rtl' },
  { code: 'ur', countryCode: 'PK', nativeName: 'اردو', englishName: 'Urdu', locale: 'ur-PK', dir: 'rtl' },
  { code: 'hi', countryCode: 'IN', nativeName: 'हिन्दी', englishName: 'Hindi', locale: 'hi-IN', dir: 'ltr' },
  { code: 'ms', countryCode: 'MY', nativeName: 'Bahasa Melayu', englishName: 'Malay', locale: 'ms-MY', dir: 'ltr' },
  { code: 'id', countryCode: 'ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', locale: 'id-ID', dir: 'ltr' },
  { code: 'tr', countryCode: 'TR', nativeName: 'Türkçe', englishName: 'Turkish', locale: 'tr-TR', dir: 'ltr' },
  { code: 'fa', countryCode: 'IR', nativeName: 'فارسی', englishName: 'Persian (Farsi)', locale: 'fa-IR', dir: 'rtl' },
  { code: 'fr', countryCode: 'FR', nativeName: 'Français', englishName: 'French', locale: 'fr-FR', dir: 'ltr' },
  { code: 'de', countryCode: 'DE', nativeName: 'Deutsch', englishName: 'German', locale: 'de-DE', dir: 'ltr' },
  { code: 'es', countryCode: 'ES', nativeName: 'Español', englishName: 'Spanish', locale: 'es-ES', dir: 'ltr' },
  { code: 'pt', countryCode: 'PT', nativeName: 'Português', englishName: 'Portuguese', locale: 'pt-PT', dir: 'ltr' },
  { code: 'it', countryCode: 'IT', nativeName: 'Italiano', englishName: 'Italian', locale: 'it-IT', dir: 'ltr' },
  { code: 'ru', countryCode: 'RU', nativeName: 'Русский', englishName: 'Russian', locale: 'ru-RU', dir: 'ltr' },
  { code: 'zh', countryCode: 'CN', nativeName: '中文', englishName: 'Chinese (Simplified)', locale: 'zh-CN', dir: 'ltr' },
  { code: 'ja', countryCode: 'JP', nativeName: '日本語', englishName: 'Japanese', locale: 'ja-JP', dir: 'ltr' },
  { code: 'ko', countryCode: 'KR', nativeName: '한국어', englishName: 'Korean', locale: 'ko-KR', dir: 'ltr' },
  { code: 'th', countryCode: 'TH', nativeName: 'ไทย', englishName: 'Thai', locale: 'th-TH', dir: 'ltr' },
  { code: 'vi', countryCode: 'VN', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', locale: 'vi-VN', dir: 'ltr' },
  { code: 'uz', countryCode: 'UZ', nativeName: 'Oʻzbekcha', englishName: 'Uzbek', locale: 'uz-UZ', dir: 'ltr' },
  { code: 'ps', countryCode: 'AF', nativeName: 'پښتو', englishName: 'Pashto', locale: 'ps-AF', dir: 'rtl' },
  { code: 'ne', countryCode: 'NP', nativeName: 'नेपाली', englishName: 'Nepali', locale: 'ne-NP', dir: 'ltr' },
  { code: 'si', countryCode: 'LK', nativeName: 'සිංහල', englishName: 'Sinhala', locale: 'si-LK', dir: 'ltr' },
  { code: 'my', countryCode: 'MM', nativeName: 'မြန်မာဘာသာ', englishName: 'Burmese', locale: 'my-MM', dir: 'ltr' },
  { code: 'so', countryCode: 'SO', nativeName: 'Soomaali', englishName: 'Somali', locale: 'so-SO', dir: 'ltr' },
  { code: 'sw', countryCode: 'KE', nativeName: 'Kiswahili', englishName: 'Swahili', locale: 'sw-KE', dir: 'ltr' },
  { code: 'ha', countryCode: 'NG', nativeName: 'Hausa', englishName: 'Hausa', locale: 'ha-NG', dir: 'ltr' },
  { code: 'am', countryCode: 'ET', nativeName: 'አማርኛ', englishName: 'Amharic', locale: 'am-ET', dir: 'ltr' },
  { code: 'nl', countryCode: 'NL', nativeName: 'Nederlands', englishName: 'Dutch', locale: 'nl-NL', dir: 'ltr' },
  { code: 'sv', countryCode: 'SE', nativeName: 'Svenska', englishName: 'Swedish', locale: 'sv-SE', dir: 'ltr' },
  { code: 'pl', countryCode: 'PL', nativeName: 'Polski', englishName: 'Polish', locale: 'pl-PL', dir: 'ltr' },
  { code: 'uk', countryCode: 'UA', nativeName: 'Українська', englishName: 'Ukrainian', locale: 'uk-UA', dir: 'ltr' },
  { code: 'ro', countryCode: 'RO', nativeName: 'Română', englishName: 'Romanian', locale: 'ro-RO', dir: 'ltr' },
  { code: 'el', countryCode: 'GR', nativeName: 'Ελληνικά', englishName: 'Greek', locale: 'el-GR', dir: 'ltr' },
  { code: 'az', countryCode: 'AZ', nativeName: 'Azərbaycanca', englishName: 'Azerbaijani', locale: 'az-AZ', dir: 'ltr' },
  { code: 'kk', countryCode: 'KZ', nativeName: 'Қазақша', englishName: 'Kazakh', locale: 'kk-KZ', dir: 'ltr' },
  { code: 'fil', countryCode: 'PH', nativeName: 'Filipino', englishName: 'Filipino (Tagalog)', locale: 'fil-PH', dir: 'ltr' },
  { code: 'en-GB', countryCode: 'GB', nativeName: 'English (UK)', englishName: 'English (United Kingdom)', locale: 'en-GB', dir: 'ltr', builtinOffline: true },
];

const RTL_LANGS = new Set(['ar', 'ur', 'fa', 'ps', 'he', 'ku', 'sd', 'dv']);

export function getWorldLanguageMeta(code: string): WorldLanguageOption {
  const clean = (code || 'bn').trim();
  const found = WORLD_LANGUAGES.find(
    (l) => l.code.toLowerCase() === clean.toLowerCase()
  );
  if (found) return found;

  // Check custom cached metadata in localStorage if user added another language
  try {
    const raw = localStorage.getItem(`atunm_lang_meta_${clean.toLowerCase()}`);
    if (raw) {
      return JSON.parse(raw) as WorldLanguageOption;
    }
  } catch {
    // ignore
  }

  const baseCode = clean.split('-')[0].toLowerCase();
  return {
    code: clean,
    countryCode: baseCode.toUpperCase().slice(0, 2) || 'UN',
    nativeName: clean.toUpperCase(),
    englishName: clean,
    locale: clean,
    dir: RTL_LANGS.has(baseCode) ? 'rtl' : 'ltr',
  };
}

export function isLanguageCachedOffline(code: string): boolean {
  const clean = (code || 'bn').trim().toLowerCase();
  if (clean === 'bn' || clean === 'en' || clean === 'en-gb') return true;
  try {
    const raw = localStorage.getItem(`atunm_lang_pack_${clean}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return Object.keys(parsed).length >= 25;
  } catch {
    return false;
  }
}
