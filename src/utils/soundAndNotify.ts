import { formatCurrency, formatNumberByLang, localizeDateStr, localizeMonthLabel } from './imageAndExport';

let sharedAudioCtx: AudioContext | null = null;
let callToneTimer: number | null = null;
let activeOscillators: OscillatorNode[] = [];
let unlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function initAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => {};
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

export function isAudioUnlocked(): boolean {
  return unlocked || sharedAudioCtx?.state === 'running';
}

export function unlockAudioNow(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  unlocked = true;
}

function playToneBurst(
  freqs: number[],
  startOffsetSec: number,
  durationSec: number,
  volume = 0.22,
  type: OscillatorType = 'sine'
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const startAt = ctx.currentTime + startOffsetSec;
  freqs.forEach((freq) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + durationSec + 0.02);
    activeOscillators.push(osc);
    osc.onended = () => {
      activeOscillators = activeOscillators.filter((o) => o !== osc);
    };
  });
}

export function playNoticeChime(): void {
  try {
    // Pleasant Islamic/madrasa-friendly uplifting 4-note chord arpeggio
    playToneBurst([523.25], 0.0, 0.24, 0.22, 'triangle'); // C5
    playToneBurst([659.25], 0.14, 0.24, 0.22, 'triangle'); // E5
    playToneBurst([783.99], 0.28, 0.28, 0.24, 'triangle'); // G5
    playToneBurst([1046.5], 0.44, 0.55, 0.26, 'sine'); // C6
  } catch {
    // Ignore audio context errors when background restricted
  }
}

export function stopCallTones(): void {
  if (callToneTimer !== null) {
    window.clearInterval(callToneTimer);
    callToneTimer = null;
  }
  activeOscillators.forEach((osc) => {
    try {
      osc.stop();
    } catch {
      // already stopped
    }
  });
  activeOscillators = [];
}

export function startIncomingCallRingtone(): void {
  stopCallTones();
  const playPhrase = () => {
    try {
      // Rhythmic double-ring melodic IMO/WhatsApp style chime
      playToneBurst([587.33, 880], 0.0, 0.26, 0.22, 'sine');
      playToneBurst([659.25, 987.77], 0.28, 0.26, 0.22, 'sine');
      playToneBurst([783.99, 1174.66], 0.58, 0.42, 0.24, 'triangle');
      playToneBurst([659.25, 987.77], 1.12, 0.24, 0.18, 'sine');
      playToneBurst([783.99, 1174.66], 1.38, 0.48, 0.22, 'triangle');
    } catch {
      // Ignore audio errors
    }
  };
  playPhrase();
  callToneTimer = window.setInterval(playPhrase, 2400);
}

export function startOutgoingRingback(): void {
  stopCallTones();
  const playRingback = () => {
    try {
      playToneBurst([440, 480], 0.0, 0.9, 0.12, 'sine');
    } catch {
      // Ignore
    }
  };
  playRingback();
  callToneTimer = window.setInterval(playRingback, 3000);
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  unlockAudioNow();
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') {
    playNoticeChime();
    return 'granted';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      playNoticeChime();
    }
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function sendSystemNotification(
  title: string,
  body: string,
  tag: string,
  urgent = true
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    requireInteraction: urgent,
    silent: false,
    vibrate: urgent ? [260, 120, 260, 120, 420] : [180, 100, 180],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // Ignore when blocked in embedded preview context
  }
}

export function speakFallbackText(text: string, lang: string, onEnd?: () => void): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return () => {};
  }
  const speechLocaleMap: Record<string, string> = {
    bn: 'bn-BD',
    en: 'en-US',
    'en-gb': 'en-GB',
    ar: 'ar-SA',
    ur: 'ur-PK',
    hi: 'hi-IN',
    ms: 'ms-MY',
    id: 'id-ID',
    tr: 'tr-TR',
    fa: 'fa-IR',
    fr: 'fr-FR',
    de: 'de-DE',
    es: 'es-ES',
  };
  const code = (lang || 'en').toLowerCase();
  const base = code.split('-')[0];
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      voices[0];
    if (preferred) utter.voice = preferred;
    utter.lang = speechLocaleMap[code] || speechLocaleMap[base] || code;
    utter.rate = 0.94;
    utter.pitch = 1.02;
    utter.onend = () => onEnd?.();
    utter.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utter);
    return () => {
      window.speechSynthesis.cancel();
    };
  } catch {
    onEnd?.();
    return () => {};
  }
}

export function buildFeeVoiceScript(params: {
  institutionNameBn: string;
  institutionNameEn: string;
  studentNameBn: string;
  studentNameEn: string;
  studentId: string;
  classNameBn: string;
  classNameEn: string;
  feeTypeLabelBn: string;
  feeTypeLabelEn: string;
  paymentMonth: string;
  paidAmount: number;
  remainingDue: number;
  receiptNo: string;
}): { bn: string; en: string } {
  const monthBn = localizeMonthLabel(params.paymentMonth, 'bn');
  const monthEn = localizeMonthLabel(params.paymentMonth, 'en');
  const paidBn = formatNumberByLang(params.paidAmount, 'bn');
  const dueBn = formatNumberByLang(params.remainingDue, 'bn');
  const receiptBn = formatNumberByLang(params.receiptNo, 'bn');
  const dueLineBn =
    params.remainingDue > 0
      ? `অবশিষ্ট বকেয়া ${dueBn} টাকা।`
      : 'কোনো বকেয়া অবশিষ্ট নেই।';
  const dueLineEn =
    params.remainingDue > 0
      ? `Remaining due is ${params.remainingDue} Taka.`
      : 'No remaining due balances.';

  return {
    bn: `আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহি ওয়া বারাকাতুহু। ${params.institutionNameBn}-এর পক্ষ থেকে আপনাকে আন্তরিক শুভেচ্ছা ও স্বাগতম। প্রিয় অভিভাবক, আপনার সন্তান ${params.studentNameBn}, আইডি নম্বর ${formatNumberByLang(params.studentId, 'bn')}, শ্রেণি ${params.classNameBn}-এর ${monthBn} মাসের ${params.feeTypeLabelBn} বাবদ ${paidBn} টাকা সফলভাবে জমা হয়েছে। রশিদ নম্বর ${receiptBn}। ${dueLineBn} জাযাকাল্লাহু খাইরান, আপনার সন্তানের উজ্জ্বল ভবিষ্যৎ ও ইলমি উন্নতির জন্য দোয়া রইলো।`,
    en: `Assalamu Alaikum Wa Rahmatullahi Wa Barakatuh. Warm greetings and welcome from ${params.institutionNameEn}. Dear Guardian, the ${params.feeTypeLabelEn} for your child ${params.studentNameEn}, Student ID ${params.studentId}, Class ${params.classNameEn}, for ${monthEn} of amount ${formatCurrency(params.paidAmount, 'en')} has been received successfully. Receipt number ${params.receiptNo}. ${dueLineEn} JazakAllahu Khairan.`,
  };
}

export function buildAdmissionVoiceScript(params: {
  institutionNameBn: string;
  institutionNameEn: string;
  studentNameBn: string;
  studentNameEn: string;
  studentId: string;
  classNameBn: string;
  classNameEn: string;
  rollNumber: string;
  session: string;
  paidAmount: number;
}): { bn: string; en: string } {
  return {
    bn: `আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহি ওয়া বারাকাতুহু। ${params.institutionNameBn}-এর পক্ষ থেকে আপনাকে আন্তরিক মোবারকবাদ ও স্বাগতম। প্রিয় অভিভাবক, আনন্দের সাথে জানানো যাচ্ছে যে আপনার সন্তান ${params.studentNameBn}-এর ${params.classNameBn} শ্রেণিতে, ${formatNumberByLang(params.session, 'bn')} শিক্ষাবর্ষে ভর্তি কার্যক্রম সফলভাবে সম্পন্ন হয়েছে। তার শিক্ষার্থী আইডি নম্বর ${formatNumberByLang(params.studentId, 'bn')} এবং রোল নম্বর ${formatNumberByLang(params.rollNumber, 'bn')}। ভর্তি ফি বাবদ ${formatNumberByLang(params.paidAmount, 'bn')} টাকা জমা হয়েছে। আমরা তার উত্তম আখলাক ও দ্বীনি শিক্ষার সাফল্য কামনা করি। জাযাকাল্লাহু খাইরান।`,
    en: `Assalamu Alaikum Wa Rahmatullahi Wa Barakatuh. Warm congratulations and welcome from ${params.institutionNameEn}. Dear Guardian, admission of your child ${params.studentNameEn} into Class ${params.classNameEn} for session ${params.session} is successfully completed. Student ID is ${params.studentId} and Roll number is ${params.rollNumber}. Admission fee paid: ${formatCurrency(params.paidAmount, 'en')}. JazakAllahu Khairan.`,
  };
}

export function buildAttendanceVoiceScript(params: {
  institutionNameBn: string;
  institutionNameEn: string;
  studentNameBn: string;
  studentNameEn: string;
  studentId: string;
  classNameBn: string;
  classNameEn: string;
  status: 'present' | 'absent' | 'leave';
  date: string;
  time: string;
}): { bn: string; en: string } {
  const statusBn =
    params.status === 'present'
      ? 'উপস্থিত রয়েছে'
      : params.status === 'absent'
      ? 'অনুপস্থিত রয়েছে'
      : 'ছুটিতে রয়েছে';
  const statusEn =
    params.status === 'present'
      ? 'marked Present'
      : params.status === 'absent'
      ? 'marked Absent'
      : 'marked On Leave';

  return {
    bn: `আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহি ওয়া বারাকাতুহু। ${params.institutionNameBn}-এর পক্ষ থেকে আপনাকে স্বাগতম ও আন্তরিক সালাম। প্রিয় অভিভাবক, আপনার সন্তান ${params.studentNameBn}, আইডি ${formatNumberByLang(params.studentId, 'bn')}, শ্রেণি ${params.classNameBn} আজ ${localizeDateStr(params.date, 'bn')} তারিখে সময় ${formatNumberByLang(params.time, 'bn')}-এ মাদরাসায় ${statusBn}। সন্তানের নিয়মিত উপস্থিতি ও পড়াশোনায় আপনার সহযোগিতার জন্য ধন্যবাদ। আল্লাহ হাফেজ।`,
    en: `Assalamu Alaikum Wa Rahmatullahi Wa Barakatuh. Warm greetings from ${params.institutionNameEn}. Dear Guardian, your child ${params.studentNameEn}, Student ID ${params.studentId}, Class ${params.classNameEn} has been ${statusEn} today on ${localizeDateStr(params.date, 'en')} at ${params.time}. Thank you for your cooperation.`,
  };
}
