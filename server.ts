import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { PDFDocument } from 'pdf-lib';
import { ERP_BUILD_TAG } from './src/buildInfo.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTHORIZED_ADMIN_EMAILS = ['mdronymia164@gmail.com', 'mdsafwan12022023@gmail.com'];

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    firebaseApiKey = cfg.apiKey || '';
  } catch {
    firebaseApiKey = '';
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function toAsciiDigits(val: string): string {
  const bnMap: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return val.replace(/[০-৯]/g, (ch) => bnMap[ch] ?? ch);
}

function normalizeDateToIso(raw: string): string {
  const s = toAsciiDigits(raw).replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '';

  // Already YYYY-MM-DD (or YYYY/MM/DD)
  const ymd = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${ymd[1]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY (Bangladesh official standard)
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${dmy[3]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Textual months e.g. "15 Aug 1985" or "12 May 2014" or Bangla months
  const months: Record<string, string> = {
    jan: '01', january: '01', 'জানুয়ারি': '01', 'জানুয়ারি': '01',
    feb: '02', february: '02', 'ফেব্রুয়ারি': '02', 'ফেব্রুয়ারি': '02',
    mar: '03', march: '03', 'মার্চ': '03',
    apr: '04', april: '04', 'এপ্রিল': '04',
    may: '05', 'মে': '05',
    jun: '06', june: '06', 'জুন': '06',
    jul: '07', july: '07', 'জুলাই': '07',
    aug: '08', august: '08', 'আগস্ট': '08',
    sep: '09', sept: '09', september: '09', 'সেপ্টেম্বর': '09',
    oct: '10', october: '10', 'অক্টোবর': '10',
    nov: '11', november: '11', 'নভেম্বর': '11',
    dec: '12', december: '12', 'ডিসেম্বর': '12',
  };
  const dMonthY = s.match(/^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})$/);
  if (dMonthY) {
    const d = Number(dMonthY[1]);
    const mCode = months[dMonthY[2].toLowerCase()];
    const y = Number(dMonthY[3]);
    if (mCode && y >= 1900 && y <= 2100 && d >= 1 && d <= 31) {
      return `${dMonthY[3]}-${mCode}-${String(d).padStart(2, '0')}`;
    }
  }

  return '';
}

function stripLabelPrefix(val: string): string {
  return val
    .replace(
      /^(?:নাম|নিবন্ধিত ব্যক্তির নাম|পিতার নাম|পিতা|মাতার নাম|মাতা|জন্মস্থান|ঠিকানা|জন্ম নিবন্ধন নম্বর|জন্ম তারিখ|Name|Father'?s?\s*Name|Mother'?s?\s*Name|Place of Birth|Address|NID\s*No\.?|ID\s*NO\.?|Date of Birth|Birth Registration Number)\s*[:ঃ\-]?\s*/i,
      ''
    )
    .trim();
}

function parseApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error ?? 'OCR processing failed.');
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error) {
      const code = Number(parsed.error.code) || 500;
      const msg = parsed.error.message || raw;
      return { status: code, message: msg };
    }
  } catch {
    // Not a JSON-wrapped error
  }
  const statusMatch = raw.match(/\b(400|401|403|404|408|429|500|503|504)\b/);
  return {
    status: statusMatch ? Number(statusMatch[1]) : 500,
    message: raw,
  };
}

function safeParseOcrJson(text: string): Record<string, string> {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let obj: Record<string, unknown> = {};
  try {
    obj = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error('Could not read structured fields from this document image. Please capture a clearer photo.');
    }
    obj = JSON.parse(match[0]) as Record<string, unknown>;
  }

  const keys = [
    'nameBn',
    'nameEn',
    'dob',
    'documentNumber',
    'fatherNameBn',
    'fatherNameEn',
    'motherNameBn',
    'motherNameEn',
    'birthPlace',
    'address',
  ];

  const out: Record<string, string> = {};
  for (const k of keys) {
    const rawVal = obj[k];
    let str = typeof rawVal === 'string' ? rawVal.trim() : rawVal != null ? String(rawVal).trim() : '';
    str = stripLabelPrefix(str);

    if (k === 'documentNumber') {
      // Strictly digits for BD Birth Registration (17 digits) & NID (10/13/17 digits)
      str = toAsciiDigits(str).replace(/\D/g, '');
    } else if (k === 'dob') {
      str = normalizeDateToIso(str);
    }
    out[k] = str;
  }
  return out;
}

// Track temporary overload on primary model so subsequent scans respond in ~1-2s instead of waiting repeatedly on 503s
let primaryCooldownUntil = 0;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '100mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({
      buildTag: ERP_BUILD_TAG,
      features: ['full-student-edit', 'webrtc-calls', 'face-biometric', 'qr-sheet-pdf'],
      timestamp: new Date().toISOString(),
    });
  });

  // Server-side Admin Gmail Allowlist verification via Firebase Auth REST lookup
  app.post('/api/auth/verify-admin', async (req, res) => {
    try {
      const { idToken } = req.body as { idToken?: string };
      if (!idToken || typeof idToken !== 'string') {
        return res.status(400).json({ authorized: false, error: 'Missing Firebase ID token.' });
      }
      if (!firebaseApiKey) {
        return res.status(500).json({ authorized: false, error: 'Firebase configuration missing on server.' });
      }

      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );

      if (!verifyRes.ok) {
        return res.status(401).json({ authorized: false, error: 'Invalid or expired authentication token.' });
      }

      const data = (await verifyRes.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean; localId?: string; displayName?: string }>;
      };
      const user = data.users?.[0];
      if (!user || !user.email) {
        return res.status(401).json({ authorized: false, error: 'User record not found.' });
      }

      const emailLower = user.email.trim().toLowerCase();
      const isAuthorized = AUTHORIZED_ADMIN_EMAILS.includes(emailLower) && Boolean(user.emailVerified);

      if (!isAuthorized) {
        return res.status(403).json({
          authorized: false,
          email: user.email,
          error: `Unauthorized account (${user.email}). Access denied.`,
        });
      }

      return res.json({
        authorized: true,
        email: user.email,
        uid: user.localId,
        displayName: user.displayName || 'Administrator',
      });
    } catch (error) {
      console.error('Admin verification error:', error);
      return res.status(500).json({ authorized: false, error: 'Failed to verify administrator identity.' });
    }
  });

  // Server-side Bangla & English Document OCR (Birth Certificate & NID)
  app.post('/api/ocr/document', async (req, res) => {
    try {
      const { imageBase64, mimeType, documentType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        documentType?: 'birth_certificate' | 'father_nid' | 'mother_nid';
      };

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in server environment secrets.' });
      }
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Image data is required for OCR.' });
      }

      const dataUrlMatch = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
      const resolvedMime = (dataUrlMatch?.[1] || mimeType || 'image/jpeg').trim();
      const cleanBase64 = (dataUrlMatch?.[2] || imageBase64).trim();

      const isBirthCert = documentType === 'birth_certificate';
      const systemInstruction = `You are a forensic-grade bilingual Bangla and English OCR engine specialized exclusively in Bangladesh Government BDRIS Birth Registration Certificates (জন্ম নিবন্ধন সনদ) and Bangladesh Election Commission NID / Smart Cards (জাতীয় পরিচয়পত্র).
CRITICAL ACCURACY RULES:
1. Read EVERY character verbatim directly from the pixels of the image. NEVER guess, autocomplete, or hallucinate missing letters.
2. Preserve exact Bangla Unicode spelling, matras (ি, ী, ু, ূ, ৃ, ে, ৈ, ো, ৌ, ং, ঃ, ঁ), and juktakkhors (যুক্তবর্ণ). Double-check lookalike Bangla characters (ব/র/ক, ত/ন/ল, ম/য/স, দ/ধ, প/ফ, গ/শ).
3. Strip field labels (do NOT include "নাম:", "পিতা:", "মাতা:", "Name:", "NID No:", etc.) and do NOT put nationality ("বাংলাদেশী"/"Bangladeshi") into name fields.
4. Convert Bengali digits (০-৯) in "documentNumber" and "dob" strictly into ASCII digits (0-9).
5. Output "" for any field not clearly visible in the image.`;

      const prompt = isBirthCert
        ? `Extract fields from this Bangladesh Birth Registration Certificate (জন্ম নিবন্ধন সনদ):
- documentNumber: Read the 17-digit "জন্ম নিবন্ধন নম্বর / Birth Registration Number" digit-by-digit carefully. Do NOT confuse with "সনদ নং / Certificate No." or dates.
- dob: Read "জন্ম তারিখ / Date of Birth" (NOT "নিবন্ধনের তারিখ / Date of Registration" and NOT "সনদ প্রদানের তারিখ / Date of Issuance"). Cross-check the DD/MM/YYYY digits against the written words ("কথায় / In Word") printed right below Date of Birth! Return strictly YYYY-MM-DD (Bangladesh uses DD/MM/YYYY: first number is DAY, second is MONTH).
- nameBn: Registered person's name in Bangla ("নিবন্ধিত ব্যক্তির নাম").
- nameEn: Registered person's name in English ("Name").
- fatherNameBn: Father's name in Bangla ("পিতার নাম").
- fatherNameEn: Father's name in English ("Father's Name").
- motherNameBn: Mother's name in Bangla ("মাতার নাম").
- motherNameEn: Mother's name in English ("Mother's Name").
- birthPlace: Place of birth ("জন্মস্থান / Place of Birth").
- address: Permanent address ("স্থায়ী ঠিকানা") if printed.`
        : `Extract fields from this Bangladesh National ID / Smart NID Card (জাতীয় পরিচয়পত্র):
- documentNumber: Read the 10-digit, 13-digit, or 17-digit "NID No" / "ID NO" / "জাতীয় পরিচিতি নং" digit-by-digit without spaces.
- nameBn: Cardholder's Bangla name ("নাম:").
- nameEn: Cardholder's English name ("Name:").
- dob: Date of Birth ("Date of Birth" / "জন্ম তারিখ") formatted strictly YYYY-MM-DD (e.g. "15 Aug 1985" -> "1985-08-15").
- fatherNameBn: Only if clearly labeled "পিতা:" (leave "" if labeled "স্বামী:").
- motherNameBn: Only if clearly labeled "মাতা:".
- address: Full Bangla address ("ঠিকানা:") if visible on the card (especially back side).`;

      const ocrSchema = {
        type: Type.OBJECT,
        properties: {
          nameBn: { type: Type.STRING, description: 'Exact Bangla name verbatim from document' },
          nameEn: { type: Type.STRING, description: 'Exact English name verbatim from document' },
          dob: { type: Type.STRING, description: 'Date of Birth strictly in YYYY-MM-DD ASCII format' },
          documentNumber: { type: Type.STRING, description: 'Exact digits only: 17-digit Birth Reg No or 10/13/17-digit NID No' },
          fatherNameBn: { type: Type.STRING, description: 'Exact Father Bangla name if present' },
          fatherNameEn: { type: Type.STRING, description: 'Exact Father English name if present' },
          motherNameBn: { type: Type.STRING, description: 'Exact Mother Bangla name if present' },
          motherNameEn: { type: Type.STRING, description: 'Exact Mother English name if present' },
          birthPlace: { type: Type.STRING, description: 'Place of birth if present' },
          address: { type: Type.STRING, description: 'Full address if visible' },
        },
      };

      const callModel = async (model: string, level: ThinkingLevel) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: resolvedMime,
                  data: cleanBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: level },
            responseMimeType: 'application/json',
            responseSchema: ocrSchema,
          },
        });

      const usePrimaryFirst = Date.now() >= primaryCooldownUntil;
      const attempts: Array<{ model: string; level: ThinkingLevel; timeoutMs?: number }> = usePrimaryFirst
        ? [
            { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW, timeoutMs: 3500 },
            { model: 'gemini-3.5-flash-lite', level: ThinkingLevel.LOW },
            { model: 'gemini-3.5-flash-lite', level: ThinkingLevel.LOW },
          ]
        : [
            { model: 'gemini-3.5-flash-lite', level: ThinkingLevel.LOW },
            { model: 'gemini-3.5-flash-lite', level: ThinkingLevel.LOW },
          ];

      let responseText = '';
      let lastErr: unknown = null;

      for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        try {
          if (i > 0 && attempt.model === attempts[i - 1].model) {
            await new Promise((r) => setTimeout(r, 400));
          }
          const modelPromise = callModel(attempt.model, attempt.level);
          if (attempt.timeoutMs) {
            modelPromise.catch(() => {});
          }
          const response = attempt.timeoutMs
            ? await Promise.race([
                modelPromise,
                new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('503 Primary model timeout')), attempt.timeoutMs)
                ),
              ])
            : await modelPromise;
          responseText = response.text ?? '';
          if (responseText.trim()) {
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
          const info = parseApiError(err);
          if (attempt.model === 'gemini-4-hydrogen' && (info.status === 503 || info.status === 429)) {
            primaryCooldownUntil = Date.now() + 180_000;
            continue;
          }
          if (info.status >= 400 && info.status < 429) {
            break;
          }
        }
      }

      if (lastErr) {
        const info = parseApiError(lastErr);
        const httpStatus = info.status >= 400 && info.status < 600 ? info.status : 500;
        if (httpStatus === 400 || httpStatus === 403) {
          return res.status(httpStatus).json({
            error: 'Gemini API key permission denied or invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
          });
        }
        if (httpStatus === 429 || httpStatus === 503) {
          return res.status(httpStatus).json({
            error: 'OCR service is temporarily busy. Please try scanning again in a few seconds.',
          });
        }
        return res.status(httpStatus).json({ error: info.message });
      }

      const extracted = safeParseOcrJson(responseText || '{}');
      return res.json({ success: true, extracted });
    } catch (error) {
      console.error('OCR processing error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message,
      });
    }
  });

  // Server-side Expressive Bangla & English Automated Voice Call Synthesis (Gemini 3.8 TTS)
  app.post('/api/tts/voice-call', async (req, res) => {
    try {
      const { text, lang } = req.body as { text?: string; lang?: 'bn' | 'en' };
      const cleanText = (text || '').trim().slice(0, 2600);
      if (!cleanText) {
        return res.status(400).json({ error: 'Voice script text is required.' });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ fallbackTts: true });
      }

      const stylePrompt =
        lang === 'en'
          ? 'Warm, respectful, welcoming Madrasa representative speaking clearly'
          : 'Warm, respectful, melodic Bengali Madrasa representative greeting guardians politely';

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: { style: stylePrompt },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.json({ fallbackTts: true });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (error) {
      console.warn('Voice TTS fallback triggered:', error instanceof Error ? error.message : error);
      return res.json({ fallbackTts: true });
    }
  });

  // Server-side AI Face Biometric Identification (matches live camera frame against student portraits)
  app.post('/api/biometric/identify-face', async (req, res) => {
    try {
      const { capturedImageBase64, candidates } = req.body as {
        capturedImageBase64?: string;
        candidates?: Array<{
          id: string;
          studentId: string;
          nameBn: string;
          nameEn?: string;
          photoBase64: string;
        }>;
      };

      if (!capturedImageBase64 || typeof capturedImageBase64 !== 'string') {
        return res.status(400).json({ error: 'Captured camera image is required.' });
      }
      if (!Array.isArray(candidates) || candidates.length === 0) {
        return res.status(400).json({ error: 'No enrolled student face photos available.' });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ fallbackLocal: true, matchedId: '', confidence: 0, faceDetected: true });
      }

      const stripDataUrl = (val: string): { mimeType: string; data: string } | null => {
        const m = val.match(/^data:([^;]+);base64,(.+)$/);
        if (m) return { mimeType: m[1].trim(), data: m[2].trim() };
        if (val.length > 50 && !val.startsWith('http')) return { mimeType: 'image/jpeg', data: val.trim() };
        return null;
      };

      const liveImg = stripDataUrl(capturedImageBase64);
      if (!liveImg) {
        return res.status(400).json({ error: 'Invalid camera capture format.' });
      }

      const validCandidates = candidates
        .slice(0, 28)
        .map((c) => {
          const img = stripDataUrl(c.photoBase64);
          return img ? { ...c, img } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (validCandidates.length === 0) {
        return res.json({ fallbackLocal: true, matchedId: '', confidence: 0, faceDetected: true });
      }

      const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [
        {
          text: 'IMAGE 0 (LIVE CAMERA CAPTURE): Inspect the human face in this live camera photo and compare it carefully against the reference student portraits below.',
        },
        { inlineData: liveImg },
      ];

      validCandidates.forEach((cand, index) => {
        parts.push({
          text: `CANDIDATE #${index + 1} | id="${cand.id}" | studentId="${cand.studentId}" | name="${cand.nameBn}"`,
        });
        parts.push({ inlineData: cand.img });
      });

      parts.push({
        text: `Determine if the live camera face (IMAGE 0) matches ONE of the reference student portraits above.
Rules:
1. Set faceDetected=true only if a human face is clearly visible in IMAGE 0; otherwise false and matchedId="".
2. Compare key facial landmarks (eyes, eyebrows, nose bridge, mouth, chin, jawline, cheeks) while tolerating lighting/camera angle/headscarf/cap differences.
3. Only return a non-empty matchedId (using the exact candidate id="..." string) when you are genuinely confident (>= 68/100) it is the SAME person.
4. If no candidate clearly matches, set matchedId="" and confidence below 60.`,
      });

      const faceSchema = {
        type: Type.OBJECT,
        properties: {
          faceDetected: { type: Type.BOOLEAN, description: 'Whether a clear human face is visible in IMAGE 0' },
          matchedId: { type: Type.STRING, description: 'Exact id="..." of the matching candidate, or empty string if no match' },
          confidence: { type: Type.NUMBER, description: 'Confidence percentage from 0 to 100' },
          reason: { type: Type.STRING, description: 'Brief matching observation' },
        },
      };

      const callModel = (model: string) =>
        ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            systemInstruction:
              'You are a precision student face verification assistant for an educational institution attendance scanner. Never guess when uncertain.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: faceSchema,
          },
        });

      const models = Date.now() >= primaryCooldownUntil
        ? ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']
        : ['gemini-3.5-flash-lite'];

      let rawText = '';
      let lastErr: unknown = null;

      for (const mdl of models) {
        try {
          const resp = await callModel(mdl);
          rawText = resp.text ?? '';
          if (rawText.trim()) {
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
          const info = parseApiError(err);
          if (mdl === 'gemini-4-hydrogen' && (info.status === 503 || info.status === 429)) {
            primaryCooldownUntil = Date.now() + 180_000;
            continue;
          }
          if (info.status >= 400 && info.status < 429) break;
        }
      }

      if (lastErr && !rawText) {
        return res.json({ fallbackLocal: true, matchedId: '', confidence: 0, faceDetected: true });
      }

      const parsed = JSON.parse(
        rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim() || '{}'
      ) as {
        faceDetected?: boolean;
        matchedId?: string;
        confidence?: number;
        reason?: string;
      };

      const matchedId = validCandidates.some((c) => c.id === parsed.matchedId) ? String(parsed.matchedId) : '';
      return res.json({
        faceDetected: parsed.faceDetected !== false,
        matchedId,
        confidence: Number(parsed.confidence) || 0,
        reason: parsed.reason || '',
      });
    } catch (error) {
      console.warn('Face identification fallback triggered:', error instanceof Error ? error.message : error);
      return res.json({ fallbackLocal: true, matchedId: '', confidence: 0, faceDetected: true });
    }
  });

  function extractApkFromZipBuffer(zipBuf: Buffer): { filename: string; data: Buffer } | null {
    const minOffset = Math.max(0, zipBuf.length - 65558);
    let eocdOffset = -1;
    for (let i = zipBuf.length - 22; i >= minOffset; i--) {
      if (zipBuf.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) return null;

    const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
    let pos = zipBuf.readUInt32LE(eocdOffset + 16);
    const candidates: Array<{ filename: string; data: Buffer }> = [];

    for (let idx = 0; idx < totalEntries && pos + 46 <= eocdOffset; idx++) {
      if (zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
      const method = zipBuf.readUInt16LE(pos + 10);
      const compSize = zipBuf.readUInt32LE(pos + 20);
      const nameLen = zipBuf.readUInt16LE(pos + 28);
      const extraLen = zipBuf.readUInt16LE(pos + 30);
      const commentLen = zipBuf.readUInt16LE(pos + 32);
      const localOffset = zipBuf.readUInt32LE(pos + 42);
      const entryName = zipBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
      pos += 46 + nameLen + extraLen + commentLen;

      if (!entryName.toLowerCase().endsWith('.apk')) continue;
      if (localOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localOffset) !== 0x04034b50) continue;

      const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const compressed = zipBuf.subarray(dataStart, dataStart + compSize);

      let data: Buffer;
      if (method === 0) {
        data = Buffer.from(compressed);
      } else if (method === 8) {
        data = zlib.inflateRawSync(compressed);
      } else {
        continue;
      }
      candidates.push({ filename: path.basename(entryName), data });
    }

    if (candidates.length === 0) return null;
    return candidates.find((c) => c.filename.toLowerCase().includes('signed')) || candidates[0];
  }

  // Direct Android .APK Generator Proxy (via PWABuilder CloudAPK)
  app.post('/api/package/android-apk', async (req, res) => {
    try {
      const { targetUrl, appName, shortName } = req.body as {
        targetUrl?: string;
        appName?: string;
        shortName?: string;
      };

      if (!targetUrl || typeof targetUrl !== 'string') {
        return res.status(400).json({ error: 'Target HTTPS URL is required.' });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(targetUrl.trim());
      } catch {
        return res.status(400).json({ error: 'Invalid App URL format.' });
      }

      if (parsedUrl.protocol !== 'https:') {
        return res.status(400).json({
          code: 'HTTPS_REQUIRED',
          error: 'Android APK compilation requires a publicly accessible HTTPS URL.',
        });
      }

      const origin = parsedUrl.origin;
      const iconUrl = `${origin}/pwa-512x512.png`;
      const maskableIconUrl = `${origin}/pwa-maskable-512x512.png`;
      const manifestUrl = `${origin}/manifest.webmanifest`;

      // Fast pre-flight: ensure the URL is publicly reachable without AI Studio dev cookies
      try {
        const probe = await fetch(iconUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(8000),
        });
        const ctype = probe.headers.get('content-type') || '';
        if (probe.status !== 200 || !ctype.startsWith('image/')) {
          return res.status(400).json({
            code: 'URL_NOT_PUBLIC',
            error:
              'This preview URL is private or not yet published, so the cloud APK compiler cannot reach it.',
          });
        }
      } catch {
        return res.status(400).json({
          code: 'URL_NOT_PUBLIC',
          error:
            'Could not reach the target URL publicly over HTTPS. Publish/Share the app first so the APK compiler can access it.',
        });
      }

      const safeAppName = (appName || 'At-Tadrees Usmania Niswan Madrasa ERP').trim();
      const safeShortName = (shortName || 'Madrasa ERP').trim().slice(0, 12);

      const cloudRes = await fetch('https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(115_000),
        body: JSON.stringify({
          additionalTrustedOrigins: [],
          appVersion: '1.0.0.0',
          appVersionCode: 1,
          backgroundColor: '#0f172a',
          display: 'standalone',
          enableNotifications: true,
          enableSiteSettingsShortcut: true,
          fallbackType: 'customtabs',
          features: {
            locationDelegation: { enabled: false },
            playBilling: { enabled: false },
          },
          host: parsedUrl.host,
          iconUrl,
          maskableIconUrl,
          includeSourceCode: false,
          isChromeOSOnly: false,
          launcherName: safeShortName,
          name: safeAppName,
          navigationColor: '#0f766e',
          navigationColorDark: '#0f172a',
          navigationDividerColor: '#0f766e',
          navigationDividerColorDark: '#0f172a',
          orientation: 'default',
          packageId: 'com.attadrees.madrasaerp',
          pwaUrl: `${origin}/`,
          signing: {
            file: null,
            alias: 'madrasaerp',
            fullName: 'At-Tadrees Madrasa',
            organization: safeAppName,
            organizationalUnit: 'IT',
            countryCode: 'BD',
            keyPassword: '',
            storePassword: '',
          },
          signingMode: 'new',
          splashScreenFadeOutDuration: 300,
          startUrl: '/',
          themeColor: '#0f766e',
          webManifestUrl: manifestUrl,
        }),
      });

      if (!cloudRes.ok) {
        const errText = await cloudRes.text().catch(() => '');
        return res.status(502).json({
          code: 'CLOUD_BUILD_FAILED',
          error: errText.slice(0, 240) || 'Cloud APK builder returned an error.',
        });
      }

      const arrayBuf = await cloudRes.arrayBuffer();
      const zipBuf = Buffer.from(arrayBuf);
      const apkFile = extractApkFromZipBuffer(zipBuf);

      if (!apkFile) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="Madrasa-ERP-Android-APK.zip"');
        return res.send(zipBuf);
      }

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="Madrasa-ERP.apk"');
      return res.send(apkFile.data);
    } catch (error) {
      console.error('Android APK packaging error:', error);
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to build Android APK.',
      });
    }
  });

  // In-memory cache of translated phrase pairs per language code
  const serverLangCache = new Map<string, Record<string, string>>();

  // Server-side World Language Pack & UI Phrase Translator (Gemini API)
  app.post('/api/i18n/translate-pack', async (req, res) => {
    try {
      const { targetLangCode, targetLangName, entries } = req.body as {
        targetLangCode?: string;
        targetLangName?: string;
        entries?: Array<{ key: string; text: string }>;
      };

      const cleanCode = (targetLangCode || '').trim().toLowerCase();
      const cleanName = (targetLangName || cleanCode).trim();
      if (!cleanCode || !Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'targetLangCode and non-empty entries array are required.' });
      }

      const cachedForLang = serverLangCache.get(cleanCode) || {};
      const missingEntries: Array<{ key: string; text: string }> = [];
      const resultMap: Record<string, string> = {};

      for (const item of entries) {
        if (!item || typeof item.key !== 'string' || typeof item.text !== 'string') continue;
        const hit = cachedForLang[item.key];
        if (hit) {
          resultMap[item.key] = hit;
        } else {
          missingEntries.push(item);
        }
      }

      if (missingEntries.length === 0) {
        return res.json({ translations: resultMap, cached: true });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Translation API key not configured on server.' });
      }

      const translationSchema = {
        type: Type.OBJECT,
        properties: {
          translations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                key: { type: Type.STRING },
                text: { type: Type.STRING },
              },
              required: ['key', 'text'],
            },
          },
        },
        required: ['translations'],
      };

      // Chunk entries into batches of 75 so responses stay fast and accurate
      const chunkSize = 75;
      for (let i = 0; i < missingEntries.length; i += chunkSize) {
        const chunk = missingEntries.slice(i, i + chunkSize);
        const prompt = `Translate EVERY entry's "text" accurately and naturally into "${cleanName}" (language code: "${cleanCode}") for an Islamic educational institution (Madrasa) ERP software interface.
RULES:
1. Keep every "key" field 100% identical to the input.
2. Preserve punctuation, placeholders, numbers, currency markers, and technical identifiers (like PDF, PNG, QR, NID, ATUNM, GPA, BDT) appropriately.
3. For proper institution names, preserve phonetic pronunciation naturally in the target script.
4. Translate completely — do NOT leave English words untranslated unless they are universally used technical terms in that language.
5. Return strictly JSON matching the schema.

Input entries:
${JSON.stringify(chunk)}`;

        const models = Date.now() >= primaryCooldownUntil
          ? ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']
          : ['gemini-3.5-flash-lite'];

        let rawText = '';
        let lastErr: unknown = null;

        for (const mdl of models) {
          try {
            const resp = await ai.models.generateContent({
              model: mdl,
              contents: prompt,
              config: {
                systemInstruction:
                  'You are a precision multilingual software localization engine. Always return complete translations in the requested target language with exact key preservation.',
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
                responseSchema: translationSchema,
              },
            });
            rawText = resp.text ?? '';
            if (rawText.trim()) {
              lastErr = null;
              break;
            }
          } catch (err) {
            lastErr = err;
            const info = parseApiError(err);
            if (mdl === 'gemini-4-hydrogen' && (info.status === 503 || info.status === 429)) {
              primaryCooldownUntil = Date.now() + 180_000;
              continue;
            }
            if (info.status >= 400 && info.status < 429) break;
          }
        }

        if (lastErr && !rawText) {
          throw lastErr;
        }

        const parsed = JSON.parse(
          rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim() || '{}'
        ) as { translations?: Array<{ key: string; text: string }> };

        for (const row of parsed.translations || []) {
          if (row?.key && typeof row.text === 'string' && row.text.trim()) {
            resultMap[row.key] = row.text.trim();
            cachedForLang[row.key] = row.text.trim();
          }
        }
      }

      serverLangCache.set(cleanCode, cachedForLang);
      return res.json({ translations: resultMap });
    } catch (error) {
      console.error('Translation pack error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to translate language pack.',
      });
    }
  });

  const verifiedAdminTokenCache = new Map<string, { email: string; cachedUntil: number }>();

  // Shared helper to verify Admin Firebase ID Token on protected AI routes
  async function verifyAdminRequest(req: express.Request): Promise<{ ok: true; email: string } | { ok: false; status: number; error: string }> {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const bodyToken = typeof (req.body as { idToken?: string })?.idToken === 'string'
      ? (req.body as { idToken?: string }).idToken!.trim()
      : '';
    const idToken = bearerToken || bodyToken;
    if (!idToken) {
      return { ok: false, status: 401, error: 'Missing Administrator authentication token.' };
    }

    const now = Date.now();
    const cached = verifiedAdminTokenCache.get(idToken);
    if (cached && now < cached.cachedUntil) {
      return { ok: true, email: cached.email };
    }

    if (!firebaseApiKey) {
      return { ok: false, status: 500, error: 'Firebase API key missing on server.' };
    }
    try {
      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!verifyRes.ok) {
        return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
      }
      const data = (await verifyRes.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean }>;
      };
      const usr = data.users?.[0];
      const emailLower = (usr?.email || '').trim().toLowerCase();
      if (!usr?.email || !usr.emailVerified || !AUTHORIZED_ADMIN_EMAILS.includes(emailLower)) {
        return { ok: false, status: 403, error: 'Unauthorized: Administrator access required.' };
      }

      if (verifiedAdminTokenCache.size > 50) {
        verifiedAdminTokenCache.clear();
      }
      verifiedAdminTokenCache.set(idToken, {
        email: usr.email,
        cachedUntil: now + 180_000,
      });

      return { ok: true, email: usr.email };
    } catch {
      return { ok: false, status: 500, error: 'Failed to verify administrator token.' };
    }
  }

  function safeParseStructuredJson(rawText: string): Record<string, unknown> {
    const cleaned = (rawText || '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    if (!cleaned) {
      throw new Error('Empty AI response.');
    }
    try {
      return JSON.parse(cleaned) as Record<string, unknown>;
    } catch {
      const m = cleaned.match(/\{[\s\S]*\}/);
      if (m) {
        try {
          return JSON.parse(m[0]) as Record<string, unknown>;
        } catch {
          // Proceed to truncation salvage below
        }
      }

      // Salvage partial JSON if output truncated mid-array
      const extractJsonObjectsFromArray = (source: string, keyName: string): Array<Record<string, unknown>> => {
        const keyIdx = source.indexOf(`"${keyName}"`);
        if (keyIdx === -1) return [];
        const bracketIdx = source.indexOf('[', keyIdx);
        if (bracketIdx === -1) return [];

        const items: Array<Record<string, unknown>> = [];
        let inStr = false;
        let escape = false;
        let depth = 0;
        let objStart = -1;

        for (let i = bracketIdx + 1; i < source.length; i++) {
          const ch = source[i];
          if (inStr) {
            if (escape) {
              escape = false;
            } else if (ch === '\\') {
              escape = true;
            } else if (ch === '"') {
              inStr = false;
            }
            continue;
          }
          if (ch === '"') {
            inStr = true;
          } else if (ch === '{') {
            if (depth === 0) objStart = i;
            depth++;
          } else if (ch === '}') {
            depth--;
            if (depth === 0 && objStart !== -1) {
              const slice = source.slice(objStart, i + 1);
              try {
                items.push(JSON.parse(slice) as Record<string, unknown>);
              } catch {
                // Skip malformed item
              }
              objStart = -1;
            }
          } else if (ch === ']' && depth === 0) {
            break;
          }
        }
        return items;
      };

      const salvagedQuestions = extractJsonObjectsFromArray(cleaned, 'questions');
      const salvagedChapters = extractJsonObjectsFromArray(cleaned, 'chapters');
      if (salvagedQuestions.length > 0 || salvagedChapters.length > 0) {
        const titleBnMatch = cleaned.match(/"bookTitleBn"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        const titleEnMatch = cleaned.match(/"bookTitleEn"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        return {
          ...(titleBnMatch ? { bookTitleBn: titleBnMatch[1] } : {}),
          ...(titleEnMatch ? { bookTitleEn: titleEnMatch[1] } : {}),
          chapters: salvagedChapters,
          questions: salvagedQuestions,
        };
      }

      throw new Error('Could not parse structured AI response.');
    }
  }

  // Helper to invoke Gemini structured JSON with fast fallback & timeout protection
  async function callGeminiStructured(params: {
    parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
    thinkingLevel?: ThinkingLevel;
    primaryTimeoutMs?: number;
    preferLite?: boolean;
    skipSecondAttemptOnTimeout?: boolean;
  }): Promise<Record<string, unknown>> {
    const requestedLevel = params.thinkingLevel ?? ThinkingLevel.LOW;
    const usePrimaryFirst = !params.preferLite && Date.now() >= primaryCooldownUntil;
    const baseTimeout = params.primaryTimeoutMs ?? 65000;

    const attempts = usePrimaryFirst
      ? [
          { model: 'gemini-4-hydrogen', timeoutMs: baseTimeout, level: requestedLevel },
          { model: 'gemini-3.5-flash-lite', timeoutMs: Math.max(baseTimeout, 75000), level: undefined },
        ]
      : [
          { model: 'gemini-3.5-flash-lite', timeoutMs: baseTimeout, level: undefined },
          { model: 'gemini-4-hydrogen', timeoutMs: Math.max(baseTimeout, 75000), level: requestedLevel },
        ];

    let rawText = '';
    let lastErr: unknown = null;

    for (const attempt of attempts) {
      try {
        const config: Record<string, unknown> = {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        };
        if (attempt.level !== undefined) {
          config.thinkingConfig = { thinkingLevel: attempt.level };
        }

        const callPromise = ai.models.generateContent({
          model: attempt.model,
          contents: { parts: params.parts },
          config,
        });

        if (attempt.timeoutMs > 0) {
          callPromise.catch(() => {});
        }
        const response =
          attempt.timeoutMs > 0
            ? await Promise.race([
                callPromise,
                new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error('504 Model timeout')), attempt.timeoutMs)
                ),
              ])
            : await callPromise;
        rawText = response.text ?? '';
        if (rawText.trim()) {
          lastErr = null;
          break;
        }
      } catch (err) {
        lastErr = err;
        const info = parseApiError(err);
        if (
          attempt.model === 'gemini-4-hydrogen' &&
          (info.status === 503 || info.status === 429 || info.status === 504)
        ) {
          primaryCooldownUntil = Date.now() + 180_000;
        }
        // If it's a 4xx client validation error (except 429 rate limit or 408 timeout), do not retry
        if (info.status >= 400 && info.status < 429 && info.status !== 408) break;
      }
    }

    if (lastErr && !rawText.trim()) {
      throw lastErr;
    }

    return safeParseStructuredJson(rawText);
  }

  const PDF_UPLOAD_TMP_DIR = path.join(os.tmpdir(), 'atunm_pdf_uploads');
  if (!fs.existsSync(PDF_UPLOAD_TMP_DIR)) {
    fs.mkdirSync(PDF_UPLOAD_TMP_DIR, { recursive: true });
  }

  function cleanupOldTmpPdfs() {
    try {
      const now = Date.now();
      for (const name of fs.readdirSync(PDF_UPLOAD_TMP_DIR)) {
        const full = path.join(PDF_UPLOAD_TMP_DIR, name);
        const st = fs.statSync(full);
        if (now - st.mtimeMs > 3600_000) {
          fs.rmSync(full, { recursive: true, force: true });
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  function cleanupUploadArtifacts(safeId: string) {
    if (!safeId) return;
    try {
      fs.rmSync(path.join(PDF_UPLOAD_TMP_DIR, safeId), { recursive: true, force: true });
      fs.rmSync(path.join(PDF_UPLOAD_TMP_DIR, `${safeId}.pdf`), { force: true });
    } catch {
      // Ignore cleanup errors
    }
  }

  function assembleUploadedPdf(safeId: string, totalChunks?: number, expectedBytes?: number): Buffer {
    const chunkDir = path.join(PDF_UPLOAD_TMP_DIR, safeId);
    let pdfBuffer: Buffer | null = null;

    if (fs.existsSync(chunkDir) && fs.statSync(chunkDir).isDirectory()) {
      const chunkCount =
        typeof totalChunks === 'number' && totalChunks > 0
          ? totalChunks
          : fs
              .readdirSync(chunkDir)
              .filter((f) => /^chunk_\d+\.bin$/.test(f))
              .length;
      if (chunkCount <= 0) {
        throw new Error('No uploaded PDF chunks found. Please try uploading again.');
      }
      const buffers: Buffer[] = [];
      for (let i = 0; i < chunkCount; i++) {
        const chunkPath = path.join(chunkDir, `chunk_${i}.bin`);
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`Missing PDF chunk #${i + 1}. Please retry upload.`);
        }
        buffers.push(fs.readFileSync(chunkPath));
      }
      pdfBuffer = Buffer.concat(buffers);
    } else {
      const legacyTmpPath = path.join(PDF_UPLOAD_TMP_DIR, `${safeId}.pdf`);
      if (fs.existsSync(legacyTmpPath)) {
        pdfBuffer = fs.readFileSync(legacyTmpPath);
      }
    }

    if (!pdfBuffer || pdfBuffer.length === 0) {
      throw new Error('Uploaded PDF session expired or missing. Please try again.');
    }
    if (expectedBytes && pdfBuffer.length !== expectedBytes) {
      throw new Error(`PDF upload incomplete (${pdfBuffer.length}/${expectedBytes} bytes). Please retry upload.`);
    }
    return pdfBuffer;
  }

  async function buildFittedSubPdfBase64(
    srcDoc: PDFDocument,
    rawIndices: number[],
    maxBytes = 9.0 * 1024 * 1024
  ): Promise<string> {
    const total = srcDoc.getPageCount();
    let indices = Array.from(new Set(rawIndices.filter((i) => i >= 0 && i < total)));
    if (indices.length === 0) return '';

    while (indices.length > 0) {
      const subDoc = await PDFDocument.create();
      const copied = await subDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => subDoc.addPage(p));
      const bytes = await subDoc.save();
      if (bytes.length <= maxBytes || indices.length === 1) {
        return Buffer.from(bytes).toString('base64');
      }
      const nextLen = Math.max(1, Math.floor(indices.length * 0.6));
      indices = indices.slice(0, nextLen);
    }
    return '';
  }

  async function buildAdaptivePageBatches(
    srcDoc: PDFDocument,
    maxBytes = 8.5 * 1024 * 1024,
    maxPagesPerBatch = 14
  ): Promise<Array<{ startPage: number; endPage: number; indices: number[]; base64: string }>> {
    const total = srcDoc.getPageCount();
    const batches: Array<{ startPage: number; endPage: number; indices: number[]; base64: string }> = [];
    let cursor = 0;

    while (cursor < total) {
      let span = Math.min(maxPagesPerBatch, total - cursor);
      let fittedBase64 = '';
      let fittedIndices: number[] = [];

      while (span >= 1) {
        const candidate = Array.from({ length: span }, (_, idx) => cursor + idx);
        const subDoc = await PDFDocument.create();
        const copied = await subDoc.copyPages(srcDoc, candidate);
        copied.forEach((p) => subDoc.addPage(p));
        const bytes = await subDoc.save();
        if (bytes.length <= maxBytes || span === 1) {
          fittedBase64 = Buffer.from(bytes).toString('base64');
          fittedIndices = candidate;
          break;
        }
        span = Math.max(1, Math.floor(span / 2));
      }

      if (fittedIndices.length > 0 && fittedBase64) {
        batches.push({
          startPage: fittedIndices[0] + 1,
          endPage: fittedIndices[fittedIndices.length - 1] + 1,
          indices: fittedIndices,
          base64: fittedBase64,
        });
        cursor += fittedIndices.length;
      } else {
        cursor += 1;
      }
      await new Promise((r) => setTimeout(r, 0));
    }

    return batches;
  }

  const ALL_QUESTION_TYPES = [
    'word_meaning',
    'fill_blank',
    'matching',
    'juktakkhor',
    'short',
    'sentence_making',
    'opposite_word',
    'rhyme_recitation',
    'one_word',
    'punctuation',
    'rearrange',
    'wh_question',
    'tajweed_makhraj',
    'surah_dua',
    'number_words',
    'geometry_drawing',
    'letter_application',
    'mcq',
    'true_false',
    'cloze',
    'comprehension',
    'math_analytical',
    'creative',
    'translation',
    'knowledge',
    'descriptive',
    'essay',
  ];

  const QUESTION_RULES_TEXT = `   - "word_meaning" (শব্দার্থ — পাঠ্যবইয়ের গল্প/কবিতার শেষে থাকা 'শব্দার্থ জেনে নিই ও খাতায় লিখি' বা বইয়ের শব্দকোষের হুবহু শব্দ ও অর্থ, defaultMarks: 1)
   - "fill_blank" (শূন্যস্থান পূরণ — পাঠ্যবইয়ের অনুশীলনীতে থাকা শব্দবক্স বা গল্প/কবিতার লাইনের হুবহু শূন্যস্থান, defaultMarks: 1)
   - "matching" (বাম পাশের বাক্যাংশের সাথে ডান পাশের বাক্যাংশ মিলকরণ — পাঠ্যবইয়ের অনুশীলনী অনুযায়ী মিলকরণ জোড়া, prompt: "বাম পাশ: ক. ..., খ. ... | ডান পাশ: ১. ..., ২. ...", answerText: "ক-২, খ-১...", defaultMarks: 5)
   - "juktakkhor" (যুক্তবর্ণ বিশ্লেষণ — পাঠ্যবইয়ে ব্যবহৃত যুক্তবর্ণ ভেঙে ২টি শব্দ তৈরি ও বাক্যে প্রয়োগ, defaultMarks: 2)
   - "short" (সংক্ষিপ্ত প্রশ্ন — পাঠ্যবইয়ের গল্প/কবিতার শেষে থাকা 'মুখে বলি ও খাতায় লিখি' অনুশীলনীর প্রশ্নের হুবহু উত্তর, defaultMarks: 2)
   - "sentence_making" (বাক্য রচনা — পাঠ্যবইয়ের অনুশীলনীর প্রদত্ত শব্দ দিয়ে অর্থপূর্ণ বাক্য রচনা, defaultMarks: 2)
   - "opposite_word" (বিপরীত ও সমার্থক শব্দ — পাঠ্যবইয়ের অনুশীলনীতে থাকা প্রদত্ত শব্দের বিপরীত বা সমার্থক শব্দ, defaultMarks: 1)
   - "rhyme_recitation" (কবিতা / ছড়া লিখন — পাঠ্যবইয়ের কবিতা বা ছড়ার নাম ও কবির নামসহ প্রথম ৮/৬/৪ চরণ বা পরবর্তী চরণ সাজিয়ে লেখা, defaultMarks: 6)
   - "one_word" (এক কথায় প্রকাশ — পাঠ্যবইয়ের অনুশীলনী ও পাঠভিত্তিক বাক্য সংকোচন, defaultMarks: 1)
   - "punctuation" (বিরামচিহ্ন বসানো — পাঠ্যবইয়ের অনুচ্ছেদে যথাযথ স্থানে দাঁড়ি, কমা, প্রশ্নবোধক বসানো, defaultMarks: 5)
   - "rearrange" (শব্দ/বাক্য সাজিয়ে লেখা — পাঠ্যবইয়ের এলোমেলো বর্ণ/শব্দ/বাক্য সাজিয়ে সঠিক গঠন, defaultMarks: 2)
   - "wh_question" (Wh-questions তৈরি — English For Today অনুশীলনীভিত্তিক Who, What, Where, When, Why, How দিয়ে প্রশ্ন তৈরি, defaultMarks: 2)
   - "tajweed_makhraj" (তাজবীদ, হরকত, তানভীন, মাদ ও মাখরাজ — নূরানী কায়দা/তাজবীদ বইয়ের নিয়ম ও হরফের মাখরাজ/উদাহরণ, defaultMarks: 2)
   - "surah_dua" (সূরা, দোয়া, কালিমা ও মাসনুন আমল — নূরানী/ইসলাম শিক্ষা বইয়ের সূরা, আয়াত বা দোয়া ও তার বাংলা অর্থ, defaultMarks: 5)
   - "number_words" (অংকে ও কথায় লিখন / স্থানীয় মান — প্রাথমিক গণিত পাঠ্যবইয়ের সংখ্যাকে কথায় বা অংকে লেখা ও জোড়-বিজোড়, defaultMarks: 2)
   - "geometry_drawing" (জ্যামিতি: চিত্রসহ সংজ্ঞা — ত্রিভুজ, চতুর্ভুজ, বৃত্ত, কোণ, রেখা ইত্যাদির সংজ্ঞা ও বৈশিষ্ট্য, defaultMarks: 4)
   - "letter_application" (দরখাস্ত / পত্র লিখন — প্রধান শিক্ষকের নিকট ছুটির আবেদন বা বন্ধুর নিকট পত্র, defaultMarks: 8)
   - "mcq" (বহুনির্বাচনী প্রশ্ন — 4 options in "options", 0-based "correctOptionIndex", and exact "answerText", defaultMarks: 1)
   - "true_false" (সত্য/মিথ্যা নির্ণয় — পাঠ্যবইয়ের বিবৃতি + options ["সত্য","মিথ্যা"] + correctOptionIndex 0 or 1 + answerText, defaultMarks: 1)
   - "cloze" (অনুচ্ছেদের শূন্যস্থান — paragraph with numbered blanks + word bank in stimulus + answers in answerText, defaultMarks: 5)
   - "comprehension" (পাঠ্যবইয়ের অনুচ্ছেদ পড়ে প্রশ্নোত্তর — গল্প/কবিতার অংশ উদ্দীপক হিসেবে দিয়ে প্রশ্ন ও উত্তর, defaultMarks: 10)
   - "math_analytical" (কথার অংক ও গাণিতিক সমস্যা — প্রাথমিক গণিত পাঠ্যবইয়ের অনুশীলনীর যোগ, বিয়োগ, গুণ, ভাগ ও কথার অংক, defaultMarks: 5)
   - "creative" (যোগ্যতাভিত্তিক সৃজনশীল প্রশ্ন — উদ্দীপক + ক,খ,গ প্রশ্ন + উত্তর, defaultMarks: 8)
   - "translation" (তরজমা ও অনুবাদ — আরবি/ইংরেজি থেকে বাংলায় বা বাংলা থেকে আরবি/ইংরেজিতে অনুবাদ, defaultMarks: 2)
   - "knowledge" (জ্ঞানমূলক প্রশ্ন — পাঠ্যবইয়ের তথ্যনির্ভর সরাসরি প্রশ্ন + উত্তর, defaultMarks: 1)
   - "descriptive" (বর্ণনামূলক / রচনামূলক প্রশ্ন — পাঠ্যবইয়ের অধ্যায়ভিত্তিক বিস্তারিত উত্তর, defaultMarks: 5)
   - "essay" (অনুচ্ছেদ / রচনা লিখন — পাঠ্যবইয়ের পাঠভিত্তিক ছোট অনুচ্ছেদ/রচনা, defaultMarks: 10)`;

  function buildBoardRuleText(boardType?: string): string {
    if (boardType === 'noorani_chattogram') {
      return 'CURRICULUM BOARD: নূরানী তা’লীমুল কুরআন বোর্ড চট্টগ্রাম (প্লে থেকে ৫ম শ্রেণি)। Follow authentic Noorani Qaida, Ampara, Tajweed, Makhraj, Masnun Dua, Kalima, Namaz, and Noorani Bangla/Math/English/Arabic exercise style.';
    }
    return 'CURRICULUM BOARD: প্রাথমিক বিদ্যালয় ও প্রাক-প্রাথমিক (জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড — NCTB, প্লে থেকে ৫ম শ্রেণি)। Follow authentic NCTB textbook ending exercises (অনুশীলনী: শব্দার্থ, শূন্যস্থান, যুক্তবর্ণ, মিলকরণ, মুখে বলি ও খাতায় লিখি, কবিতা/ছড়া, কথায় ও অংকে লিখন, কথার অংক, জ্যামিতি, Wh-questions).';
  }

  type PdfProgressInfo = {
    percent: number;
    stageBn: string;
    stageEn: string;
    totalPages?: number;
    scannedPages?: number;
    extractedCount?: number;
  };

  async function processTextbookPdf(params: {
    pdfBuffer: Buffer;
    tmpFilePath?: string;
    fileName?: string;
    boardType?: 'noorani_chattogram' | 'nctb_primary';
    classNameBn?: string;
    classNameEn?: string;
    subjectNameBn?: string;
    subjectNameEn?: string;
    extraHint?: string;
    onProgress?: (info: PdfProgressInfo) => void;
  }) {
    const {
      pdfBuffer,
      tmpFilePath,
      fileName,
      boardType,
      classNameBn,
      classNameEn,
      subjectNameBn,
      subjectNameEn,
      extraHint,
      onProgress,
    } = params;

    const allowedTypes = ALL_QUESTION_TYPES;
    const boardRule = buildBoardRuleText(boardType);

    const fullScanSchema = {
      type: Type.OBJECT,
      properties: {
        bookTitleBn: { type: Type.STRING },
        bookTitleEn: { type: Type.STRING },
        chapters: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              chapterNo: { type: Type.NUMBER },
              titleBn: { type: Type.STRING },
              titleEn: { type: Type.STRING },
              pageRange: { type: Type.STRING },
              topicsSummary: { type: Type.STRING },
            },
            required: ['chapterNo', 'titleBn', 'titleEn'],
          },
        },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              chapterNo: { type: Type.NUMBER },
              sourcePage: { type: Type.NUMBER },
              type: { type: Type.STRING, enum: allowedTypes },
              prompt: { type: Type.STRING },
              stimulus: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctOptionIndex: { type: Type.NUMBER },
              answerText: { type: Type.STRING },
              defaultMarks: { type: Type.NUMBER },
              difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
            },
            required: ['chapterNo', 'type', 'prompt', 'answerText', 'defaultMarks'],
          },
        },
      },
      required: ['bookTitleBn', 'chapters', 'questions'],
    };

    const questionRulesText = QUESTION_RULES_TEXT;

    let totalPages = 1;
    try {
      const quickDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
      totalPages = Math.max(1, quickDoc.getPageCount());
    } catch {
      totalPages = 1;
    }

    let effectiveTmpPath = tmpFilePath || '';
    let createdTmpForFilesApi = false;
    if (!effectiveTmpPath || !fs.existsSync(effectiveTmpPath)) {
      effectiveTmpPath = path.join(PDF_UPLOAD_TMP_DIR, `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.pdf`);
      fs.writeFileSync(effectiveTmpPath, pdfBuffer);
      createdTmpForFilesApi = true;
    }

    onProgress?.({
      percent: 15,
      totalPages,
      scannedPages: 0,
      stageBn: `গুগল ক্লাউড এআই-তে সংক্ষিপ্ত পিডিএফ (${totalPages} পৃষ্ঠা) আপলোড হচ্ছে...`,
      stageEn: `Uploading compact PDF (${totalPages} pages) to Cloud AI...`,
    });

    let uploadedFile: { name?: string; uri?: string; mimeType?: string; state?: string } | null = null;
    try {
      uploadedFile = await ai.files.upload({
        file: effectiveTmpPath,
        config: { mimeType: 'application/pdf' },
      });

      let currentFile = uploadedFile;
      let waitAttempts = 0;
      while (currentFile.state === 'PROCESSING' && waitAttempts < 15) {
        await new Promise((r) => setTimeout(r, 1200));
        waitAttempts++;
        if (currentFile.name) {
          try {
            currentFile = await ai.files.get({ name: currentFile.name });
          } catch {
            break;
          }
        }
      }

      const runFilesPrompt = async (promptText: string, schema: Record<string, unknown>, sysInstr: string) => {
        const models = Date.now() >= primaryCooldownUntil
          ? ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']
          : ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
        let lastErr: unknown = null;
        for (const m of models) {
          try {
            const resp = await ai.models.generateContent({
              model: m,
              contents: [
                {
                  fileData: {
                    fileUri: uploadedFile!.uri!,
                    mimeType: uploadedFile!.mimeType || 'application/pdf',
                  },
                },
                promptText,
              ],
              config: {
                systemInstruction: sysInstr,
                responseMimeType: 'application/json',
                responseSchema: schema,
                ...(m === 'gemini-4-hydrogen' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
              },
            });
            return safeParseStructuredJson(resp.text ?? '{}');
          } catch (err) {
            lastErr = err;
            const info = parseApiError(err);
            if (m === 'gemini-4-hydrogen' && (info.status === 503 || info.status === 429 || info.status === 504)) {
              primaryCooldownUntil = Date.now() + 180_000;
            }
          }
        }
        throw lastErr || new Error('Failed to parse PDF via Cloud AI.');
      };

      onProgress?.({
        percent: 40,
        totalPages,
        scannedPages: 0,
        stageBn: `সূচিপত্র ও প্রশ্ন-অনুশীলনী পৃষ্ঠাসমূহ (${totalPages} পৃষ্ঠা) বিশ্লেষণ চলছে...`,
        stageEn: `Extracting TOC & exercise questions across ${totalPages} pages...`,
      });

      if (totalPages <= 14) {
        const prompt = `Analyze this compact textbook PDF (${fileName || 'Textbook.pdf'}, ${totalPages} pages, ${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}):
This PDF has been specially compiled by the teacher to contain ONLY the Table of Contents (সূচিপত্র) pages and the Exercise/Question pages from the textbook.
${extraHint ? `Special teacher instruction: ${extraHint}` : ''}

STRICT 100% VERBATIM EXTRACTION RULES (ZERO INVENTION):
1. Extract ALL Table of Contents ("সূচিপত্র" / Contents / فهرس) chapters in proper sequence with chapterNo, titleBn, titleEn, pageRange, and topicsSummary ("chapters").
2. EXTRACT EVERY SINGLE QUESTION & EXERCISE PRINTED ACROSS ALL ${totalPages} PAGES ("questions"):
   - Word meanings (শব্দার্থ), fill-in-the-blanks (শূন্যস্থান), matching (মিলকরণ), juktakkhor (যুক্তবর্ণ), opposite words (বিপরীত শব্দ), sentence making (বাক্য গঠন), poems/rhymes (কবিতা/ছড়া), Tajweed/Makhraj rules, Surahs/Duas, math problems (কথার অংক), number-in-words, geometry, comprehension, short/creative questions, and MCQs.
   - Map each question accurately to its "chapterNo" from the Table of Contents and set "sourcePage" to the 1-based PDF page number.
   - Derive a 100% textbook-accurate verified "answerText" (উত্তরপত্র সহ) for EVERY question.
   - Do NOT skip questions on later pages; extract every printed item!
${questionRulesText}`;

        const parsed = await runFilesPrompt(
          prompt,
          fullScanSchema,
          'You are a strict 100% verbatim textbook digitization engine. Extract ALL Table of Contents chapters and EVERY exercise printed in this compact PDF with verified answers.'
        );

        const rawChapters = Array.isArray(parsed.chapters) && parsed.chapters.length > 0
          ? (parsed.chapters as Array<{ chapterNo?: number; titleBn?: string; titleEn?: string; pageRange?: string; topicsSummary?: string }>)
          : [{ chapterNo: 1, titleBn: subjectNameBn || 'প্রথম অধ্যায়', titleEn: subjectNameEn || 'Chapter 1' }];
        const rawQs = Array.isArray(parsed.questions) ? parsed.questions : [];

        onProgress?.({
          percent: 98,
          totalPages,
          scannedPages: totalPages,
          extractedCount: rawQs.length,
          stageBn: `বিশ্লেষণ সম্পন্ন! (${rawChapters.length}টি অধ্যায় ও ${rawQs.length}টি প্রশ্ন পাওয়া গেছে)`,
          stageEn: `Scan complete! (${rawChapters.length} chapters & ${rawQs.length} questions extracted)`,
        });

        return {
          bookTitleBn: parsed.bookTitleBn || subjectNameBn || fileName || 'পাঠ্যবই',
          bookTitleEn: parsed.bookTitleEn || subjectNameEn || fileName || 'Textbook',
          chapters: rawChapters,
          questions: rawQs,
          totalPages,
          scannedPages: totalPages,
        };
      }

      // Multi-window processing for compact PDFs > 14 pages using the single uploaded Cloud File URI
      const tocSchema = {
        type: Type.OBJECT,
        properties: {
          bookTitleBn: { type: Type.STRING },
          bookTitleEn: { type: Type.STRING },
          chapters: fullScanSchema.properties.chapters,
        },
        required: ['bookTitleBn', 'chapters'],
      };
      const tocParsed = await runFilesPrompt(
        `Examine the first 6 pages (Table of Contents / সূচিপত্র) of "${fileName || 'Textbook.pdf'}" (${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}). Extract the exact book title and EVERY chapter listed in the Table of Contents ("chapters").`,
        tocSchema,
        'You are a strict textbook TOC extractor. Extract all chapters listed in the Table of Contents.'
      );
      const rawChapters = Array.isArray(tocParsed.chapters) && tocParsed.chapters.length > 0
        ? (tocParsed.chapters as Array<{ chapterNo?: number; titleBn?: string; titleEn?: string; pageRange?: string; topicsSummary?: string }>)
        : [{ chapterNo: 1, titleBn: subjectNameBn || 'প্রথম অধ্যায়', titleEn: subjectNameEn || 'Chapter 1' }];

      const chaptersSummary = rawChapters
        .map((c, idx) => `Chapter ${c.chapterNo || idx + 1}: ${c.titleBn || ''}${c.pageRange ? ` (p. ${c.pageRange})` : ''}`)
        .join('\n');

      const qOnlySchema = {
        type: Type.OBJECT,
        properties: {
          questions: fullScanSchema.properties.questions,
        },
        required: ['questions'],
      };

      const windowSize = 10;
      const windows: Array<{ start: number; end: number }> = [];
      for (let p = 1; p <= totalPages; p += windowSize) {
        windows.push({ start: p, end: Math.min(totalPages, p + windowSize - 1) });
      }

      const allQs: Array<Record<string, unknown>> = [];
      let completedWindows = 0;

      for (let i = 0; i < windows.length; i += 2) {
        const pair = windows.slice(i, i + 2);
        const batchResults = await Promise.all(
          pair.map((w) =>
            runFilesPrompt(
              `Scan ONLY PDF pages ${w.start} to ${w.end} (out of ${totalPages}) of "${fileName || 'Textbook.pdf'}" (${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}).
${extraHint ? `Special instruction: ${extraHint}` : ''}
CHAPTERS LIST FOR MAPPING "chapterNo":
${chaptersSummary}

Extract EVERY printed question, word meaning, fill-in-the-blank, matching, juktakkhor, opposite word, sentence making, poem/rhyme, Tajweed/Surah/Dua, math problem, comprehension, and MCQ on PDF pages ${w.start}–${w.end} with 100% textbook-accurate "answerText" and "sourcePage". Return [] if no exercises on those pages.
${questionRulesText}`,
              qOnlySchema,
              'You are a strict 100% verbatim textbook exercise extractor. Output all exercises printed on the requested page range with verified answer keys.'
            ).catch(() => ({ questions: [] }))
          )
        );

        for (const r of batchResults) {
          if (Array.isArray(r.questions)) {
            allQs.push(...(r.questions as Array<Record<string, unknown>>));
          }
        }
        completedWindows += pair.length;
        const scannedSoFar = Math.min(totalPages, completedWindows * windowSize);
        const pct = Math.min(96, 45 + Math.round((completedWindows / windows.length) * 50));
        onProgress?.({
          percent: pct,
          totalPages,
          scannedPages: scannedSoFar,
          extractedCount: allQs.length,
          stageBn: `পৃষ্ঠা ${scannedSoFar}/${totalPages} স্ক্যান সম্পন্ন (${allQs.length}টি প্রশ্ন সংগৃহীত)...`,
          stageEn: `Scanned ${scannedSoFar}/${totalPages} pages (${allQs.length} questions extracted)...`,
        });
      }

      onProgress?.({
        percent: 98,
        totalPages,
        scannedPages: totalPages,
        extractedCount: allQs.length,
        stageBn: `বিশ্লেষণ সম্পন্ন! (${rawChapters.length}টি অধ্যায় ও ${allQs.length}টি প্রশ্ন পাওয়া গেছে)`,
        stageEn: `Scan complete! (${rawChapters.length} chapters & ${allQs.length} questions extracted)`,
      });

      return {
        bookTitleBn: tocParsed.bookTitleBn || subjectNameBn || fileName || 'পাঠ্যবই',
        bookTitleEn: tocParsed.bookTitleEn || subjectNameEn || fileName || 'Textbook',
        chapters: rawChapters,
        questions: allQs,
        totalPages,
        scannedPages: totalPages,
      };
    } catch (filesErr) {
      console.warn('Files API scan failed, falling back to compact sub-scan:', filesErr);

      let srcDoc: PDFDocument | null = null;
      try {
        srcDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
      } catch {
        srcDoc = null;
      }
      const fallbackTotalPages = srcDoc ? srcDoc.getPageCount() : totalPages;
      const subBase64 = srcDoc
        ? await buildFittedSubPdfBase64(srcDoc, Array.from({ length: Math.min(12, fallbackTotalPages) }, (_, i) => i), 4.5 * 1024 * 1024)
        : pdfBuffer.toString('base64');

      const fallbackPrompt = `Analyze this compact textbook PDF (${fileName || 'Textbook.pdf'}, ${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}):
1. Extract ALL Table of Contents chapters ("chapters").
2. Extract ALL authentic textbook exercises with verified answers ("questions"):
${questionRulesText}`;

      const fallbackRes = await callGeminiStructured({
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: subBase64 } },
          { text: fallbackPrompt },
        ],
        systemInstruction: 'You are a strict 100% verbatim textbook digitization engine. Extract chapters and authentic exercises.',
        responseSchema: fullScanSchema,
        primaryTimeoutMs: 65000,
        preferLite: true,
      });

      return {
        ...fallbackRes,
        totalPages: fallbackTotalPages,
        scannedPages: Math.min(12, fallbackTotalPages),
      };
    } finally {
      if (uploadedFile?.name) {
        await ai.files.delete({ name: uploadedFile.name }).catch(() => {});
      }
      if (createdTmpForFilesApi && fs.existsSync(effectiveTmpPath)) {
        fs.unlink(effectiveTmpPath, () => {});
      }
    }
  }

  type PdfJobState = {
    jobId: string;
    status: 'processing' | 'done' | 'error';
    percent: number;
    stageBn: string;
    stageEn: string;
    totalPages: number;
    scannedPages: number;
    extractedCount: number;
    result?: Record<string, unknown>;
    error?: string;
    updatedAt: number;
  };
  const pdfJobStore = new Map<string, PdfJobState>();

  function cleanupExpiredPdfJobs() {
    const now = Date.now();
    for (const [id, job] of pdfJobStore.entries()) {
      if (now - job.updatedAt > 1800_000) {
        pdfJobStore.delete(id);
      }
    }
  }

  // 1A-Direct) High-Speed Single-Stream Direct Upload for PDFs up to 150MB (Bypasses chunking & Base64 entirely)
  app.post(
    '/api/question-bank/upload-pdf-direct',
    express.raw({ type: ['application/pdf', 'application/octet-stream', '*/*'], limit: '150mb' }),
    async (req, res) => {
      try {
        const authCheck = await verifyAdminRequest(req);
        if (!authCheck.ok) {
          return res.status(authCheck.status).json({ error: authCheck.error });
        }

        const rawId = String(req.headers['x-upload-id'] || `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-zA-Z0-9_-]/g, '');
        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

        if (bodyBuf.length === 0) {
          return res.status(400).json({ error: 'Empty PDF payload.' });
        }

        cleanupOldTmpPdfs();
        const outPath = path.join(PDF_UPLOAD_TMP_DIR, `${rawId}.pdf`);
        fs.writeFileSync(outPath, bodyBuf);

        return res.json({ ok: true, uploadId: rawId, bytes: bodyBuf.length });
      } catch (error) {
        console.error('Direct PDF upload error:', error);
        return res.status(500).json({ error: 'Failed to upload PDF directly.' });
      }
    }
  );

  // 1A) Idempotent Chunked Upload for Any PDF Size (supports both JSON base64 and raw binary chunks)
  app.post(
    '/api/question-bank/upload-pdf-chunk',
    express.raw({ type: ['application/octet-stream', 'application/pdf', '*/*'], limit: '16mb' }),
    async (req, res) => {
      try {
        const authCheck = await verifyAdminRequest(req);
        if (!authCheck.ok) {
          return res.status(authCheck.status).json({ error: authCheck.error });
        }

        const isJsonBody = !Buffer.isBuffer(req.body) && req.body && typeof req.body === 'object';
        const jsonBody = isJsonBody ? (req.body as { uploadId?: string; chunkIndex?: number; chunkBase64?: string }) : {};

        const rawId = String(req.headers['x-upload-id'] || jsonBody.uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        const chunkIndexHeader = req.headers['x-chunk-index'];
        const chunkIndex = Number(chunkIndexHeader !== undefined ? chunkIndexHeader : jsonBody.chunkIndex);
        if (!rawId || !Number.isInteger(chunkIndex) || chunkIndex < 0) {
          return res.status(400).json({ error: 'Invalid upload chunk metadata.' });
        }

        let bodyBuf: Buffer;
        if (Buffer.isBuffer(req.body)) {
          bodyBuf = req.body;
        } else if (typeof jsonBody.chunkBase64 === 'string' && jsonBody.chunkBase64.length > 0) {
          bodyBuf = Buffer.from(jsonBody.chunkBase64, 'base64');
        } else {
          bodyBuf = Buffer.alloc(0);
        }

        if (bodyBuf.length === 0) {
          return res.status(400).json({ error: 'Empty upload chunk.' });
        }

        if (chunkIndex === 0) {
          cleanupOldTmpPdfs();
        }

        const chunkDir = path.join(PDF_UPLOAD_TMP_DIR, rawId);
        if (!fs.existsSync(chunkDir)) {
          fs.mkdirSync(chunkDir, { recursive: true });
        }
        const chunkPath = path.join(chunkDir, `chunk_${chunkIndex}.bin`);
        fs.writeFileSync(chunkPath, bodyBuf);

        return res.json({ ok: true, chunkIndex, bytes: bodyBuf.length });
      } catch (error) {
        console.error('Chunk upload error:', error);
        return res.status(500).json({ error: 'Failed to store PDF chunk.' });
      }
    }
  );

  // 1A-Fast-TOC) Extract Book Title & Table of Contents from a compact client-sliced TOC mini-PDF
  app.post('/api/question-bank/scan-pdf-toc', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        pdfBase64,
        totalPages,
        fileName,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      } = req.body as {
        pdfBase64?: string;
        totalPages?: number;
        fileName?: string;
        boardType?: 'noorani_chattogram' | 'nctb_primary';
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        extraHint?: string;
      };

      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        return res.status(400).json({ error: 'TOC PDF data is required.' });
      }
      const cleanBase64 = pdfBase64.replace(/^data:[^;]+;base64,/, '').trim();
      const boardRule = buildBoardRuleText(boardType);

      const tocSchema = {
        type: Type.OBJECT,
        properties: {
          bookTitleBn: { type: Type.STRING },
          bookTitleEn: { type: Type.STRING },
          chapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                chapterNo: { type: Type.NUMBER },
                titleBn: { type: Type.STRING },
                titleEn: { type: Type.STRING },
                pageRange: { type: Type.STRING },
                topicsSummary: { type: Type.STRING },
              },
              required: ['chapterNo', 'titleBn', 'titleEn'],
            },
          },
        },
        required: ['bookTitleBn', 'chapters'],
      };

      const tocPrompt = `You are inspecting the opening and closing pages (including "সূচিপত্র" / Table of Contents / فهرس) of an uploaded textbook (${totalPages || 'unknown'} total pages).
- File Name: ${fileName || 'Textbook.pdf'}
- ${boardRule}
- Class: ${classNameBn || ''} (${classNameEn || ''})
- Subject: ${subjectNameBn || ''} (${subjectNameEn || ''})
${extraHint ? `- Teacher Instruction: ${extraHint}` : ''}

TASK:
Extract the exact book title and EVERY chapter listed in the Table of Contents ("সূচিপত্র" / Contents / فهرس) in proper order:
- chapterNo (1, 2, 3...)
- titleBn (exact Bangla/Arabic chapter title printed in TOC)
- titleEn (English translation/transliteration)
- pageRange (exact printed page numbers if visible, e.g. "1-12")
- topicsSummary (short summary of the lesson/topic if visible)`;

      const tocResult = (await callGeminiStructured({
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: cleanBase64 } },
          { text: tocPrompt },
        ],
        systemInstruction:
          'You are a strict textbook digitization engine. Extract exact Table of Contents chapters verbatim from the uploaded PDF pages.',
        responseSchema: tocSchema,
        thinkingLevel: ThinkingLevel.LOW,
        primaryTimeoutMs: 45000,
        preferLite: true,
      })) as {
        bookTitleBn?: string;
        bookTitleEn?: string;
        chapters?: Array<{
          chapterNo: number;
          titleBn: string;
          titleEn: string;
          pageRange?: string;
          topicsSummary?: string;
        }>;
      };

      const chapters =
        Array.isArray(tocResult.chapters) && tocResult.chapters.length > 0
          ? tocResult.chapters
          : [{ chapterNo: 1, titleBn: subjectNameBn || 'প্রথম অধ্যায়', titleEn: subjectNameEn || 'Chapter 1' }];

      return res.json({
        bookTitleBn: tocResult.bookTitleBn || subjectNameBn || fileName || 'পাঠ্যবই',
        bookTitleEn: tocResult.bookTitleEn || subjectNameEn || fileName || 'Textbook',
        chapters,
      });
    } catch (error) {
      console.error('TOC scan error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to scan Table of Contents.',
      });
    }
  });

  // 1A-Fast-Batch) Scan a compact client-sliced page batch (with auto split-in-half fallback)
  app.post('/api/question-bank/scan-pdf-batch', async (req, res) => {
    let safeUploadId = '';
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        pdfBase64,
        uploadId,
        totalChunks,
        expectedBytes,
        startPage,
        endPage,
        totalPages,
        chapters,
        bookTitleBn,
        fileName,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
      } = req.body as {
        pdfBase64?: string;
        uploadId?: string;
        totalChunks?: number;
        expectedBytes?: number;
        startPage?: number;
        endPage?: number;
        totalPages?: number;
        chapters?: Array<{ chapterNo: number; titleBn: string; pageRange?: string }>;
        bookTitleBn?: string;
        fileName?: string;
        boardType?: 'noorani_chattogram' | 'nctb_primary';
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
      };

      let cleanBase64 = '';
      if (pdfBase64 && typeof pdfBase64 === 'string') {
        cleanBase64 = pdfBase64.replace(/^data:[^;]+;base64,/, '').trim();
      } else if (uploadId) {
        safeUploadId = String(uploadId).replace(/[^a-zA-Z0-9_-]/g, '');
        const buf = assembleUploadedPdf(safeUploadId, totalChunks, expectedBytes);
        cleanBase64 = buf.toString('base64');
      }

      if (!cleanBase64) {
        return res.status(400).json({ error: 'Batch PDF data is required.' });
      }

      const boardRule = buildBoardRuleText(boardType);
      const qSchema = {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                chapterNo: { type: Type.NUMBER },
                sourcePage: { type: Type.NUMBER },
                type: { type: Type.STRING, enum: ALL_QUESTION_TYPES },
                prompt: { type: Type.STRING },
                stimulus: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctOptionIndex: { type: Type.NUMBER },
                answerText: { type: Type.STRING },
                defaultMarks: { type: Type.NUMBER },
                difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
              },
              required: ['chapterNo', 'type', 'prompt', 'answerText', 'defaultMarks'],
            },
          },
        },
        required: ['questions'],
      };

      const sPage = Number(startPage) || 1;
      const ePage = Number(endPage) || sPage;
      const tPages = Number(totalPages) || ePage;
      const chaptersText = (Array.isArray(chapters) ? chapters : [])
        .map((c) => `  Chapter ${c.chapterNo}: ${c.titleBn}${c.pageRange ? ` (p. ${c.pageRange})` : ''}`)
        .join('\n');

      const buildPrompt = (pStart: number, pEnd: number) => `You are scanning ONLY pages ${pStart} to ${pEnd} (of ${tPages}) of the textbook "${bookTitleBn || subjectNameBn || fileName || 'Textbook'}".
- ${boardRule}
- Class: ${classNameBn || ''} (${classNameEn || ''})
- Subject: ${subjectNameBn || ''} (${subjectNameEn || ''})

BOOK CHAPTERS LIST (map "chapterNo" to the chapter shown on pages ${pStart}–${pEnd}):
${chaptersText || '  Chapter 1'}

STRICT 100% VERBATIM EXTRACTION RULES:
1. Extract ONLY real questions, exercises (অনুশীলনী), word meanings (শব্দার্থ), fill-in-the-blanks (শূন্যস্থান), left-right matching (মিলকরণ), juktakkhor (যুক্তবর্ণ), opposite words (বিপরীত শব্দ), sentence-making (বাক্য গঠন), rhymes/poems (কবিতা/ছড়া), Tajweed/Makhraj rules, Surahs/Duas, math word problems (কথার অংক), number-in-words, geometry, MCQs, and True/False ACTUALLY PRINTED on pages ${pStart}–${pEnd}.
2. Keep the exact printed wording 100% verbatim! NEVER invent, guess, or bring questions from outside these pages.
3. If pages ${pStart}–${pEnd} contain ONLY cover/preface/TOC/prose with NO exercises, poems, or questions, return an EMPTY array "questions": []. NEVER fabricate questions!
4. Derive "answerText" strictly from the text/poem/story/answer-key printed on these pages. Set "sourcePage" to the 1-based PDF page number (${pStart}–${pEnd}).

SUPPORTED TYPES:
${QUESTION_RULES_TEXT}`;

      const scanMiniPdf = async (
        b64: string,
        pStart: number,
        pEnd: number,
        allowSplit: boolean
      ): Promise<Array<Record<string, unknown>>> => {
        const canSplitPages = allowSplit && pEnd > pStart;
        try {
          const resBatch = (await callGeminiStructured({
            parts: [
              { inlineData: { mimeType: 'application/pdf', data: b64 } },
              { text: buildPrompt(pStart, pEnd) },
            ],
            systemInstruction:
              'You are a strict 100% verbatim textbook extractor. Only output exercises, poems, word meanings, blanks, and questions visibly printed in the attached PDF pages. Return [] if none appear.',
            responseSchema: qSchema,
            primaryTimeoutMs: canSplitPages ? 45000 : 75000,
            preferLite: true,
          })) as { questions?: Array<Record<string, unknown>> };
          return Array.isArray(resBatch.questions) ? resBatch.questions : [];
        } catch (err) {
          if (canSplitPages) {
            try {
              const miniDoc = await PDFDocument.load(Buffer.from(b64, 'base64'), { ignoreEncryption: true });
              const count = miniDoc.getPageCount();
              if (count > 1) {
                const mid = Math.ceil(count / 2);
                const leftB64 = await buildFittedSubPdfBase64(
                  miniDoc,
                  Array.from({ length: mid }, (_, idx) => idx),
                  3.5 * 1024 * 1024
                );
                const rightB64 = await buildFittedSubPdfBase64(
                  miniDoc,
                  Array.from({ length: count - mid }, (_, idx) => mid + idx),
                  3.5 * 1024 * 1024
                );
                const [leftQs, rightQs] = await Promise.all([
                  leftB64 ? scanMiniPdf(leftB64, pStart, pStart + mid - 1, false) : Promise.resolve([]),
                  rightB64 ? scanMiniPdf(rightB64, pStart + mid, pEnd, false) : Promise.resolve([]),
                ]);
                return [...leftQs, ...rightQs];
              }
            } catch {
              // Ignore mini-split error and rethrow below
            }
          }
          throw err;
        }
      };

      const questions = await scanMiniPdf(cleanBase64, sPage, ePage, true);
      // Clean up temporary chunks ONLY after successful extraction so retries never lose chunks
      cleanupUploadArtifacts(safeUploadId);
      return res.json({ questions });
    } catch (error) {
      console.error('Batch scan error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to scan textbook pages.',
      });
    }
  });

  // 1D) AI Compose Paper exclusively from Saved Question Bank
  app.post('/api/question-bank/ai-compose-paper', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        boardId,
        classNameBn,
        subjectNameBn,
        targetMarks,
        typeConfig,
        bankQuestions,
      } = req.body as {
        boardId?: string;
        classNameBn?: string;
        subjectNameBn?: string;
        targetMarks?: number;
        typeConfig?: Record<string, { enabled: boolean; count: number; marksEach: number }>;
        bankQuestions?: Array<Record<string, unknown>>;
      };

      const pool = Array.isArray(bankQuestions) ? bankQuestions : [];
      if (pool.length === 0) {
        return res.status(400).json({ error: 'No saved questions available in the question bank for this subject.' });
      }

      const tMarks = Number(targetMarks) || 100;
      const prompt = `You are an expert Madrasa & school exam paper composer. Compose a balanced examination paper strictly from the provided list of saved Question Bank items.
CONSTRAINTS:
1. Target Full Marks: exactly ${tMarks}.
2. Use ONLY question IDs from the provided pool — NEVER invent, fabricate, or write external questions not in the pool!
3. Respect enabled section types and counts from typeConfig: ${JSON.stringify(typeConfig || {})}
4. Return a JSON object with a list of selected question IDs and their assigned marks.`;

      const composeSchema = {
        type: Type.OBJECT,
        properties: {
          selectedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                assignedMarks: { type: Type.NUMBER },
              },
              required: ['id', 'assignedMarks'],
            },
          },
        },
        required: ['selectedItems'],
      };

      const resp = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: [
          { text: `QUESTION BANK POOL:\n${JSON.stringify(pool.map(q => ({ id: q.id, type: q.type, chapterTitleBn: q.chapterTitleBn, prompt: q.prompt, defaultMarks: q.defaultMarks })))}` },
          { text: prompt },
        ],
        config: {
          systemInstruction: 'You are a strict 100% verbatim textbook question paper curator. Select ONLY from the provided pool to hit target marks.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: composeSchema,
        },
      });

      const parsed = safeParseStructuredJson(resp.text ?? '{}');
      const selected = Array.isArray(parsed.selectedItems) ? parsed.selectedItems : [];
      const validMap = new Map(pool.map(q => [String(q.id), q]));
      const composedItems: Array<Record<string, unknown>> = [];

      for (const sel of selected) {
        const qId = String(sel?.id || '');
        const qObj = validMap.get(qId);
        if (qObj) {
          composedItems.push({
            ...qObj,
            sourceQuestionId: qObj.id,
            marks: Number(sel.assignedMarks) || Number(qObj.defaultMarks) || 1,
          });
        }
      }

      return res.json({ success: true, items: composedItems });
    } catch (error) {
      console.error('AI compose paper error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to compose AI paper from bank.',
      });
    }
  });

  // 1D-ChapterAI) Generate Full Exam Question Paper directly from Uploaded Chapter Photos & PDFs via Interactions API
  app.post('/api/question-bank/ai-generate-paper-from-chapters', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        files,
        boardId,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        chapterLabel,
        targetMarks,
        patternMode,
        typeConfig,
        extraInstruction,
        paperLanguage,
      } = req.body as {
        files?: Array<{
          name?: string;
          mimeType?: string;
          base64?: string;
          kind?: 'image' | 'pdf';
        }>;
        boardId?: string;
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        chapterLabel?: string;
        targetMarks?: number;
        patternMode?: 'auto' | 'custom';
        typeConfig?: Record<string, { enabled: boolean; count: number; marksEach: number; labelBn?: string }>;
        extraInstruction?: string;
        paperLanguage?: 'bn' | 'en';
      };

      const rawFiles = Array.isArray(files) ? files : [];
      if (rawFiles.length === 0) {
        return res.status(400).json({ error: 'Please upload at least one chapter photo or PDF page.' });
      }
      if (rawFiles.length > 25) {
        return res.status(400).json({ error: 'Maximum 25 chapter images/PDFs can be processed per request.' });
      }

      const tMarks = Math.max(5, Math.min(500, Math.round(Number(targetMarks) || 100)));
      const langCode = paperLanguage === 'en' ? 'en' : 'bn';
      const boardRule = buildBoardRuleText(boardId);

      const contentBlocks: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      for (const f of rawFiles) {
        if (!f || typeof f.base64 !== 'string' || !f.base64.trim()) continue;
        const dataUrlMatch = f.base64.match(/^data:([^;]+);base64,(.+)$/);
        const detectedMime = (dataUrlMatch?.[1] || f.mimeType || '').trim().toLowerCase();
        const cleanBase64 = (dataUrlMatch?.[2] || f.base64).trim();
        if (!cleanBase64) continue;

        if (detectedMime === 'application/pdf' || f.kind === 'pdf' || (f.name || '').toLowerCase().endsWith('.pdf')) {
          contentBlocks.push({
            type: 'document',
            mime_type: 'application/pdf',
            data: cleanBase64,
          });
        } else {
          const safeImgMime = detectedMime.startsWith('image/') ? detectedMime : 'image/jpeg';
          contentBlocks.push({
            type: 'image',
            mime_type: safeImgMime,
            data: cleanBase64,
          });
        }
      }

      if (contentBlocks.length === 0) {
        return res.status(400).json({ error: 'Uploaded chapter files could not be decoded.' });
      }

      const customSections = Object.entries(typeConfig || {})
        .filter(([, cfg]) => cfg && cfg.enabled && Number(cfg.count) > 0 && Number(cfg.marksEach) > 0)
        .map(([typeKey, cfg]) => ({
          type: typeKey,
          count: Math.max(1, Math.round(Number(cfg.count) || 1)),
          marksEach: Number(cfg.marksEach) || 1,
          labelBn: cfg.labelBn || typeKey,
          subtotal: Math.round((Number(cfg.count) || 1) * (Number(cfg.marksEach) || 1) * 100) / 100,
        }));

      const blueprintInstruction =
        patternMode === 'custom' && customSections.length > 0
          ? `EXACT SECTION DISTRIBUTION REQUIRED BY TEACHER (Sum MUST equal ${tMarks} marks):
${customSections
  .map(
    (s) =>
      `- Type "${s.type}" (${s.labelBn}): Generate EXACTLY ${s.count} question item(s), each worth ${s.marksEach} mark(s) (subtotal = ${s.subtotal}).`
  )
  .join('\n')}`
          : `AUTO SMART DISTRIBUTION (Total MUST equal EXACTLY ${tMarks} marks):
- Inspect the uploaded chapter content and subject (${subjectNameBn || subjectNameEn || ''}) and design a well-balanced, authentic board-standard question paper for Class "${classNameBn || classNameEn || ''}".
- Combine appropriate question types from the allowed list below (for example: শব্দার্থ word_meaning, শূন্যস্থান fill_blank, মিলকরণ matching, যুক্তবর্ণ juktakkhor, সংক্ষিপ্ত প্রশ্ন short, বহুনির্বাচনী mcq, সত্য/মিথ্যা true_false, অনুচ্ছেদ/সৃজনশীল comprehension/creative, গণিত math_analytical/number_words, তাজবীদ/সূরা tajweed_makhraj/surah_dua, রচনা/পত্র essay/letter_application, etc.) suitable for the uploaded pages.
- Choose item counts and "marks" per item carefully so that SUM(item.marks) = ${tMarks} EXACTLY.`;

      const promptText = `Analyze ALL ${contentBlocks.length} uploaded chapter photo(s)/PDF document(s) and compose a complete, classroom-ready exam question paper with an accurate Teacher Answer Key.

EXAM & CURRICULUM CONTEXT:
- ${boardRule}
- Class: ${classNameBn || ''} (${classNameEn || ''})
- Subject: ${subjectNameBn || ''} (${subjectNameEn || ''})
- Chapter Focus: ${chapterLabel || 'Detect directly from the uploaded chapter pages'}
- Paper Output Language: ${langCode === 'en' ? 'English (preserve Bangla/Arabic terms verbatim if from Bangla/Arabic text)' : 'Bengali / বাংলা (keep English Subject questions in English and Arabic Quran/Dua lines in Arabic script with Bangla translation where appropriate)'}
- TARGET FULL MARKS (পূর্ণমান): EXACTLY ${tMarks}
${extraInstruction ? `- Teacher Special Instruction: ${extraInstruction}` : ''}

${blueprintInstruction}

STRICT CONTENT & QUALITY RULES:
1. Ground EVERY question strictly in the text, stories, poems, lessons, vocabulary, rules, exercises, and examples shown inside the uploaded chapter files. Do NOT bring unrelated topics from outside chapters.
2. You may include both direct exercises visible in the chapter AND freshly crafted competency/short/MCQ/fill-in-blank/creative questions derived directly from the uploaded chapter lessons so that total marks hits EXACTLY ${tMarks}.
3. Every single item MUST include a complete, accurate "answerText" (উত্তরপত্র) verified against the uploaded chapter material.
4. For "mcq" items: provide 4 distinct choices in "options", 0-based "correctOptionIndex" (0..3), and exact answer text in "answerText".
5. For "true_false" items: provide 2 choices in "options" (${langCode === 'en' ? '["True", "False"]' : '["সত্য", "মিথ্যা"]'}), 0-based "correctOptionIndex" (0 or 1), and exact answer in "answerText".
6. Check your arithmetic before returning: the sum of "marks" across all items in "items" MUST equal ${tMarks}.

SUPPORTED QUESTION TYPES ("type" field enum):
${QUESTION_RULES_TEXT}`;

      contentBlocks.push({ type: 'text', text: promptText });

      const paperGenSchema = {
        type: 'object',
        properties: {
          chapterTitleBn: { type: 'string' },
          chapterTitleEn: { type: 'string' },
          summaryNote: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ALL_QUESTION_TYPES },
                chapterTitleBn: { type: 'string' },
                prompt: { type: 'string' },
                stimulus: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctOptionIndex: { type: 'number' },
                answerText: { type: 'string' },
                marks: { type: 'number' },
              },
              required: ['type', 'prompt', 'answerText', 'marks'],
            },
          },
        },
        required: ['chapterTitleBn', 'items'],
      };

      const systemInstruction =
        'You are a senior curriculum assessment specialist and exam paper setter for Bangladesh Madrasa (Noorani) and NCTB Primary schools. Generate authentic, crystal-clear, chapter-faithful exam papers with verified answer keys totaling the exact requested marks.';

      const usePrimaryFirst = Date.now() >= primaryCooldownUntil;
      const modelOrder = usePrimaryFirst
        ? [
            { model: 'gemini-4-hydrogen', thinkingLevel: 'low' as const, timeoutMs: 95000 },
            { model: 'gemini-3.5-flash-lite', thinkingLevel: undefined, timeoutMs: 95000 },
          ]
        : [
            { model: 'gemini-3.5-flash-lite', thinkingLevel: undefined, timeoutMs: 95000 },
            { model: 'gemini-4-hydrogen', thinkingLevel: 'low' as const, timeoutMs: 95000 },
          ];

      let rawOutputText = '';
      let lastErr: unknown = null;

      for (const candidate of modelOrder) {
        try {
          const interactionPromise = ai.interactions.create({
            model: candidate.model,
            input: contentBlocks as never,
            system_instruction: systemInstruction,
            ...(candidate.thinkingLevel
              ? { generation_config: { thinking_level: candidate.thinkingLevel } }
              : {}),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: paperGenSchema,
            },
            store: false,
          });
          interactionPromise.catch(() => {});

          const interaction = await Promise.race([
            interactionPromise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('504 Model timeout')), candidate.timeoutMs)
            ),
          ]);

          rawOutputText = interaction.output_text ?? '';
          if (rawOutputText.trim()) {
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
          const info = parseApiError(err);
          if (
            candidate.model === 'gemini-4-hydrogen' &&
            (info.status === 503 || info.status === 429 || info.status === 504)
          ) {
            primaryCooldownUntil = Date.now() + 180_000;
          }
          if (info.status >= 400 && info.status < 429 && info.status !== 408) {
            break;
          }
        }
      }

      if (lastErr && !rawOutputText.trim()) {
        throw lastErr;
      }

      const parsed = safeParseStructuredJson(rawOutputText);
      const rawItems = Array.isArray(parsed.items) ? (parsed.items as Array<Record<string, unknown>>) : [];
      const detectedChapterBn =
        (typeof parsed.chapterTitleBn === 'string' && parsed.chapterTitleBn.trim()) ||
        (chapterLabel || '').trim() ||
        subjectNameBn ||
        'নির্বাচিত অধ্যায়';
      const detectedChapterEn =
        (typeof parsed.chapterTitleEn === 'string' && parsed.chapterTitleEn.trim()) ||
        subjectNameEn ||
        'Selected Chapter';

      const validTypeSet = new Set(ALL_QUESTION_TYPES);
      const normalizedItems = rawItems
        .filter((it) => it && typeof it.prompt === 'string' && String(it.prompt).trim().length > 0)
        .map((it) => {
          const rawType = typeof it.type === 'string' ? it.type.trim() : 'short';
          const safeType = validTypeSet.has(rawType) ? rawType : 'short';
          const rawMarks = Number(it.marks);
          const safeMarks = Number.isFinite(rawMarks) && rawMarks > 0 ? Math.round(rawMarks * 2) / 2 : 1;

          let options: string[] | undefined;
          let correctOptionIndex: number | undefined;
          if (safeType === 'mcq' || safeType === 'true_false') {
            const rawOpts = Array.isArray(it.options)
              ? it.options.map((o) => String(o ?? '').trim()).filter(Boolean)
              : [];
            if (safeType === 'true_false') {
              options = rawOpts.length >= 2 ? rawOpts.slice(0, 2) : langCode === 'en' ? ['True', 'False'] : ['সত্য', 'মিথ্যা'];
              const idx = Number(it.correctOptionIndex);
              correctOptionIndex = idx === 1 ? 1 : 0;
            } else {
              options = rawOpts.length >= 2 ? rawOpts.slice(0, 4) : ['ক', 'খ', 'গ', 'ঘ'];
              const idx = Number(it.correctOptionIndex);
              correctOptionIndex =
                Number.isInteger(idx) && idx >= 0 && idx < options.length ? idx : 0;
            }
          }

          return {
            type: safeType,
            chapterTitleBn:
              (typeof it.chapterTitleBn === 'string' && it.chapterTitleBn.trim()) || detectedChapterBn,
            prompt: String(it.prompt).trim(),
            stimulus: typeof it.stimulus === 'string' && it.stimulus.trim() ? it.stimulus.trim() : undefined,
            options,
            correctOptionIndex,
            answerText: typeof it.answerText === 'string' ? it.answerText.trim() : '',
            marks: safeMarks,
          };
        });

      if (normalizedItems.length === 0) {
        return res.status(422).json({
          error: 'Could not extract or generate readable questions from the uploaded chapter files. Please upload clearer photos or a readable PDF.',
        });
      }

      // Deterministic marks reconciliation so small drift aligns to exact targetMarks
      let currentSum = normalizedItems.reduce((sum, item) => sum + item.marks, 0);
      let diff = Math.round((tMarks - currentSum) * 2) / 2;
      if (Math.abs(diff) > 0 && Math.abs(diff) <= 15) {
        const adjustableIndices = normalizedItems
          .map((item, idx) => ({ item, idx }))
          .filter(({ item }) => item.type !== 'mcq' && item.type !== 'true_false')
          .map(({ idx }) => idx);
        const poolIndices = adjustableIndices.length > 0 ? adjustableIndices : normalizedItems.map((_, idx) => idx);
        let guard = 0;
        while (Math.abs(diff) >= 0.5 && guard < 100) {
          guard++;
          const step = diff > 0 ? (diff >= 1 ? 1 : 0.5) : (diff <= -1 ? -1 : -0.5);
          let changed = false;
          for (let k = poolIndices.length - 1; k >= 0; k--) {
            const idx = poolIndices[k];
            if (normalizedItems[idx].marks + step >= 1) {
              normalizedItems[idx].marks = Math.round((normalizedItems[idx].marks + step) * 2) / 2;
              diff = Math.round((diff - step) * 2) / 2;
              changed = true;
              if (Math.abs(diff) < 0.5) break;
            }
          }
          if (!changed) break;
        }
      }

      return res.json({
        success: true,
        chapterTitleBn: detectedChapterBn,
        chapterTitleEn: detectedChapterEn,
        summaryNote: typeof parsed.summaryNote === 'string' ? parsed.summaryNote.trim() : '',
        items: normalizedItems,
      });
    } catch (error) {
      console.error('AI chapter paper generation error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to generate question paper from uploaded chapters.',
      });
    }
  });

  // 1E-TextExtract) Format 2: Full Textbook TOC + Chapter Exercises Importer (.txt file upload or pasted text)
  app.post('/api/question-bank/extract-from-text', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const { rawText, fileName, boardType, classNameBn, classNameEn, subjectNameBn, subjectNameEn, extraHint } = req.body as {
        rawText?: string;
        fileName?: string;
        boardType?: string;
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        extraHint?: string;
      };

      const cleanText = (rawText || '').trim();
      if (!cleanText) {
        return res.status(400).json({ error: 'Textbook TOC & exercise text is required.' });
      }

      const boardRule = buildBoardRuleText(boardType);

      const chapterSchemaObj = {
        type: 'object',
        properties: {
          chapterNo: { type: 'number' },
          titleBn: { type: 'string' },
          titleEn: { type: 'string' },
          pageRange: { type: 'string' },
          topicsSummary: { type: 'string' },
        },
        required: ['chapterNo', 'titleBn', 'titleEn'],
      };

      const questionSchemaObj = {
        type: 'object',
        properties: {
          chapterNo: { type: 'number' },
          type: { type: 'string', enum: ALL_QUESTION_TYPES },
          prompt: { type: 'string' },
          stimulus: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctOptionIndex: { type: 'number' },
          answerText: { type: 'string' },
          defaultMarks: { type: 'number' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
        },
        required: ['chapterNo', 'type', 'prompt', 'answerText', 'defaultMarks'],
      };

      const fullTextSchema = {
        type: 'object',
        properties: {
          bookTitleBn: { type: 'string' },
          bookTitleEn: { type: 'string' },
          chapters: { type: 'array', items: chapterSchemaObj },
          questions: { type: 'array', items: questionSchemaObj },
        },
        required: ['bookTitleBn', 'chapters', 'questions'],
      };

      const tocOnlySchema = {
        type: 'object',
        properties: {
          bookTitleBn: { type: 'string' },
          bookTitleEn: { type: 'string' },
          chapters: { type: 'array', items: chapterSchemaObj },
        },
        required: ['bookTitleBn', 'chapters'],
      };

      const qOnlySchema = {
        type: 'object',
        properties: {
          questions: { type: 'array', items: questionSchemaObj },
        },
        required: ['questions'],
      };

      const runFastTextInteraction = async (params: {
        prompt: string;
        systemInstruction: string;
        schema: Record<string, unknown>;
        timeoutMs?: number;
      }): Promise<Record<string, unknown>> => {
        const timeoutMs = params.timeoutMs ?? 55000;
        const models: Array<{ model: string; thinkingLevel?: 'low' }> = [
          { model: 'gemini-3.5-flash-lite' },
          { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
        ];

        let lastErr: unknown = null;
        for (const m of models) {
          try {
            const p = ai.interactions.create({
              model: m.model,
              input: params.prompt,
              system_instruction: params.systemInstruction,
              ...(m.thinkingLevel ? { generation_config: { thinking_level: m.thinkingLevel } } : {}),
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: params.schema,
              },
              store: false,
            });
            p.catch(() => {});

            const interaction = await Promise.race([
              p,
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('504 Model timeout')), timeoutMs)
              ),
            ]);

            const rawOut = interaction.output_text ?? '';
            if (rawOut.trim()) {
              return safeParseStructuredJson(rawOut);
            }
          } catch (err) {
            lastErr = err;
            const info = parseApiError(err);
            if (info.status >= 400 && info.status < 429 && info.status !== 408) {
              break;
            }
          }
        }
        throw lastErr || new Error('504 Model timeout');
      };

      const splitTextByLines = (source: string, maxChars: number): string[] => {
        const lines = source.split('\n');
        const out: string[] = [];
        let buf = '';
        for (const line of lines) {
          if (line.length > maxChars) {
            if (buf.trim()) {
              out.push(buf);
              buf = '';
            }
            for (let k = 0; k < line.length; k += maxChars) {
              out.push(line.slice(k, k + maxChars));
            }
            continue;
          }
          if (buf.length + line.length + 1 > maxChars && buf.length > 0) {
            out.push(buf);
            buf = line;
          } else {
            buf += (buf ? '\n' : '') + line;
          }
        }
        if (buf.trim()) {
          out.push(buf);
        }
        return out;
      };

      // Fast single call ONLY for short texts (<= 6,500 characters)
      if (cleanText.length <= 6500) {
        const textPrompt = `You are a strict 100% verbatim textbook digitization engine.
Curriculum Context:
- ${boardRule}
- Class: ${classNameBn || ''} (${classNameEn || ''})
- Subject: ${subjectNameBn || ''} (${subjectNameEn || ''})
- Source File Name: ${fileName || 'Pasted Textbook Text'}
${extraHint ? `- Teacher instruction: ${extraHint}` : ''}

SOURCE TEXT (CONTAINS TABLE OF CONTENTS / সূচিপত্র + CHAPTER EXERCISES & QUESTIONS):
"""
${cleanText}
"""

TASK:
1. Extract ALL chapters from the Table of Contents ("সূচিপত্র" / Contents / অধ্যায় তালিকা) or chapter headings into "chapters" in sequential order (chapterNo, titleBn, titleEn, pageRange, topicsSummary). If no explicit TOC exists, infer clear sequential chapters from headings or create Chapter 1.
2. Extract EVERY SINGLE authentic question and exercise present in the source text into "questions", mapping each question to its exact "chapterNo" from "chapters":
   - Keep the exact printed wording verbatim (zero fabrication!).
   - Derive a 100% accurate textbook-verified "answerText" (উত্তরপত্র) for EVERY single item.
   - Supported types: word_meaning (শব্দার্থ), fill_blank (শূন্যস্থান), matching (বাম-ডান মিলকরণ), juktakkhor (যুক্তবর্ণ), opposite_word (বিপরীত শব্দ), sentence_making (বাক্য গঠন), short (সংক্ষিপ্ত প্রশ্নোত্তর), creative / descriptive, rhyme_recitation / poem, tajweed_makhraj, surah_dua, number_words, math_analytical, comprehension, mcq, true_false.
${QUESTION_RULES_TEXT}`;

        try {
          const parsed = await runFastTextInteraction({
            prompt: textPrompt,
            systemInstruction:
              'You are a strict 100% verbatim textbook TOC and question-answer digitizer. Extract every chapter from the Table of Contents and every authentic exercise in the text with verified answers.',
            schema: fullTextSchema,
            timeoutMs: 55000,
          });

          const rawChapters =
            Array.isArray(parsed.chapters) && parsed.chapters.length > 0
              ? parsed.chapters
              : [{ chapterNo: 1, titleBn: subjectNameBn || 'প্রথম অধ্যায়', titleEn: subjectNameEn || 'Chapter 1' }];
          const rawQs = Array.isArray(parsed.questions) ? parsed.questions : [];

          return res.json({
            bookTitleBn: parsed.bookTitleBn || subjectNameBn || fileName || 'পাঠ্যবই',
            bookTitleEn: parsed.bookTitleEn || subjectNameEn || fileName || 'Textbook',
            chapters: rawChapters,
            questions: rawQs,
          });
        } catch (singleErr) {
          // If even a <=6,500-char dense block timed out, fall through to split-chunk pipeline below
          console.warn('Single short text call failed, falling back to chunked extraction:', singleErr);
        }
      }

      // Fast chunked processing for medium & full-book text files (> 6,500 chars or dense short fallback)
      const tocExcerpt = cleanText.slice(0, 10000);
      let tocParsed: Record<string, unknown> = {};
      try {
        tocParsed = await runFastTextInteraction({
          prompt: `Extract the book title and ALL chapters from the Table of Contents ("সূচিপত্র" / অধ্যায় তালিকা / পাঠ তালিকা) in this textbook text (${fileName || 'Textbook.txt'}, ${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}):
"""
${tocExcerpt}
"""`,
          systemInstruction: 'Extract the exact Table of Contents chapters sequentially. If no TOC is explicit, infer chapter headings.',
          schema: tocOnlySchema,
          timeoutMs: 40000,
        });
      } catch {
        tocParsed = {};
      }

      const rawChapters =
        Array.isArray(tocParsed.chapters) && tocParsed.chapters.length > 0
          ? (tocParsed.chapters as Array<{ chapterNo?: number; titleBn?: string; titleEn?: string; pageRange?: string; topicsSummary?: string }>)
          : [{ chapterNo: 1, titleBn: subjectNameBn || 'প্রথম অধ্যায়', titleEn: subjectNameEn || 'Chapter 1' }];

      const chaptersSummary = rawChapters
        .map((c, idx) => `Chapter ${c.chapterNo || idx + 1}: ${c.titleBn || ''}`)
        .join('\n');

      // Use compact 6,000-char chunks so each call completes quickly (~6-15s) without timeouts
      const textChunks = splitTextByLines(cleanText.slice(0, 260000), 6000);

      const extractChunkWithSplit = async (
        chunkText: string,
        label: string,
        allowSplit: boolean
      ): Promise<Array<Record<string, unknown>>> => {
        try {
          const resChunk = await runFastTextInteraction({
            prompt: `Extract EVERY authentic exercise/question present in ${label} from "${fileName || 'Textbook.txt'}" (${boardRule}, Class: ${classNameBn || ''}, Subject: ${subjectNameBn || ''}).
${extraHint ? `Teacher instruction: ${extraHint}` : ''}
CHAPTERS LIST (map "chapterNo" accurately):
${chaptersSummary}

TEXT SECTION:
"""
${chunkText}
"""

RULES:
- Extract EVERY printed exercise, word meaning, fill-in-the-blank, matching, juktakkhor, opposite word, sentence making, poem, Tajweed, Surah/Dua, math problem, short/creative question, and MCQ in this section verbatim.
- Derive 100% textbook-accurate verified "answerText" for every item.
- Return [] in "questions" if this section only contains Table of Contents or plain story without exercises.
${QUESTION_RULES_TEXT}`,
            systemInstruction: 'You are a strict 100% verbatim textbook exercise digitizer. Output clean JSON with verified answers.',
            schema: qOnlySchema,
            timeoutMs: 50000,
          });
          return Array.isArray(resChunk.questions) ? (resChunk.questions as Array<Record<string, unknown>>) : [];
        } catch (err) {
          if (allowSplit && chunkText.length > 1500) {
            const subParts = splitTextByLines(chunkText, Math.ceil(chunkText.length / 2));
            if (subParts.length > 1) {
              const splitResults = await Promise.all(
                subParts.map((sub, sIdx) => extractChunkWithSplit(sub, `${label} (part ${sIdx + 1})`, false))
              );
              return splitResults.flat();
            }
          }
          throw err;
        }
      };

      const allQs: Array<Record<string, unknown>> = [];
      let succeededChunks = 0;
      let lastChunkErr: unknown = null;

      for (let i = 0; i < textChunks.length; i += 4) {
        const batch = textChunks.slice(i, i + 4);
        const settled = await Promise.allSettled(
          batch.map((chunkText, bIdx) =>
            extractChunkWithSplit(chunkText, `Section ${i + bIdx + 1} of ${textChunks.length}`, true)
          )
        );
        for (const r of settled) {
          if (r.status === 'fulfilled') {
            succeededChunks++;
            allQs.push(...r.value);
          } else {
            lastChunkErr = r.reason;
          }
        }
      }

      if (succeededChunks === 0 && allQs.length === 0 && lastChunkErr) {
        throw lastChunkErr;
      }

      return res.json({
        bookTitleBn: tocParsed.bookTitleBn || subjectNameBn || fileName || 'পাঠ্যবই',
        bookTitleEn: tocParsed.bookTitleEn || subjectNameEn || fileName || 'Textbook',
        chapters: rawChapters,
        questions: allQs,
      });
    } catch (error) {
      console.error('Extract from text error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to extract questions from text.',
      });
    }
  });

  // 1F-CurriculumChapter) Alternative Method: Instant Curriculum Questions for Selected Chapter & Subject
  app.post('/api/question-bank/generate-curriculum-chapter-questions', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const { boardType, classNameBn, subjectNameBn, chapterTitle, chapterNo } = req.body as {
        boardType?: string;
        classNameBn?: string;
        subjectNameBn?: string;
        chapterTitle?: string;
        chapterNo?: number;
      };

      const boardRule = buildBoardRuleText(boardType);
      const prompt = `Generate authentic, 100% textbook-accurate exercise questions and solutions for:
- ${boardRule}
- Class: ${classNameBn || ''}
- Subject: ${subjectNameBn || ''}
- Chapter: ${chapterNo ? `Chapter ${chapterNo}: ` : ''}${chapterTitle || 'Standard Lesson'}

CRITICAL REQUIREMENTS:
Generate a balanced, high-yield set of real textbook exercises for this specific lesson:
1. "word_meaning" (৪-৬টি আসল শব্দার্থ ও অর্থ)
2. "fill_blank" (৩-৫টি পাঠ্যবই বাক্যভিত্তিক শূন্যস্থান)
3. "short" (৩-৫টি সংক্ষিপ্ত প্রশ্নোত্তর)
4. "matching" বা "sentence_making" বা "opposite_word" বা "juktakkhor"
5. যদি কুরআন/ইসলামিক হয়: "tajweed_makhraj", "surah_dua"
6. যদি গণিত হয়: "number_words", "math_analytical"
7. যদি বাংলা/ইংরেজি হয়: "rhyme_recitation", "creative", "wh_question"

Ensure EVERY single item has a complete, verified "answerText". Return JSON matching the schema.`;

      const qSchema = {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ALL_QUESTION_TYPES },
                prompt: { type: Type.STRING },
                stimulus: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctOptionIndex: { type: Type.NUMBER },
                answerText: { type: Type.STRING },
                defaultMarks: { type: Type.NUMBER },
                difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
              },
              required: ['type', 'prompt', 'answerText', 'defaultMarks'],
            },
          },
        },
        required: ['questions'],
      };

      const resp = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          systemInstruction: 'You are an expert textbook curriculum author. Generate authentic, standard textbook exercise items with complete answers.',
          responseMimeType: 'application/json',
          responseSchema: qSchema,
        },
      });

      const parsed = safeParseStructuredJson(resp.text ?? '{}');
      return res.json({ questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
    } catch (error) {
      console.error('Generate curriculum chapter questions error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to generate curriculum questions.',
      });
    }
  });

  // 1B-Async) Start Background PDF Analysis Job (returns 202 immediately -> eliminates proxy/request timeouts)
  app.post('/api/question-bank/start-pdf-job', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        uploadId,
        totalChunks,
        fileName,
        expectedBytes,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      } = req.body as {
        uploadId?: string;
        totalChunks?: number;
        fileName?: string;
        expectedBytes?: number;
        boardType?: 'noorani_chattogram' | 'nctb_primary';
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        extraHint?: string;
      };

      const safeId = String(uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeId) {
        return res.status(400).json({ error: 'Missing uploadId.' });
      }

      // Quick synchronous validation that chunks exist before returning 202
      const chunkDir = path.join(PDF_UPLOAD_TMP_DIR, safeId);
      const legacyTmpPath = path.join(PDF_UPLOAD_TMP_DIR, `${safeId}.pdf`);
      if (!fs.existsSync(chunkDir) && !fs.existsSync(legacyTmpPath)) {
        return res.status(404).json({ error: 'Uploaded PDF session expired or missing. Please try again.' });
      }

      cleanupExpiredPdfJobs();
      const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const job: PdfJobState = {
        jobId,
        status: 'processing',
        percent: 2,
        stageBn: 'পিডিএফ ফাইল প্রস্তুত করা হচ্ছে...',
        stageEn: 'Preparing PDF file for analysis...',
        totalPages: 0,
        scannedPages: 0,
        extractedCount: 0,
        updatedAt: Date.now(),
      };
      pdfJobStore.set(jobId, job);

      res.status(202).json({ jobId });

      // Run assembly + multi-batch extraction asynchronously in background
      void (async () => {
        try {
          const pdfBuffer = assembleUploadedPdf(safeId, totalChunks, expectedBytes);
          const result = await processTextbookPdf({
            pdfBuffer,
            fileName,
            boardType,
            classNameBn,
            classNameEn,
            subjectNameBn,
            subjectNameEn,
            extraHint,
            onProgress: (info) => {
              job.percent = info.percent;
              job.stageBn = info.stageBn;
              job.stageEn = info.stageEn;
              if (typeof info.totalPages === 'number') job.totalPages = info.totalPages;
              if (typeof info.scannedPages === 'number') job.scannedPages = info.scannedPages;
              if (typeof info.extractedCount === 'number') job.extractedCount = info.extractedCount;
              job.updatedAt = Date.now();
            },
          });
          job.status = 'done';
          job.percent = 100;
          job.result = result as Record<string, unknown>;
          job.updatedAt = Date.now();
        } catch (err) {
          console.error('Background PDF job error:', err);
          const info = parseApiError(err);
          job.status = 'error';
          job.error = info.message || 'Failed to scan textbook PDF.';
          job.updatedAt = Date.now();
        } finally {
          cleanupUploadArtifacts(safeId);
        }
      })();
    } catch (error) {
      console.error('Start PDF job error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to start PDF analysis.',
      });
    }
  });

  // 1B-Poll) Fast Job Status Polling Endpoint
  app.get('/api/question-bank/pdf-job/:jobId', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      const jobId = String(req.params.jobId || '');
      const job = pdfJobStore.get(jobId);
      if (!job) {
        return res.status(404).json({ error: 'PDF analysis job expired or not found.' });
      }
      if (job.status === 'done') {
        const payload = {
          jobId: job.jobId,
          status: job.status,
          percent: 100,
          stageBn: job.stageBn,
          stageEn: job.stageEn,
          totalPages: job.totalPages,
          scannedPages: job.scannedPages,
          extractedCount: job.extractedCount,
          result: job.result,
        };
        // Keep briefly for 30s in case client retries response read, then auto-expire
        job.updatedAt = Date.now() - 1770_000;
        return res.json(payload);
      }
      if (job.status === 'error') {
        const errMsg = job.error || 'Failed to scan textbook PDF.';
        pdfJobStore.delete(jobId);
        return res.json({
          jobId: job.jobId,
          status: 'error',
          error: errMsg,
        });
      }
      return res.json({
        jobId: job.jobId,
        status: job.status,
        percent: job.percent,
        stageBn: job.stageBn,
        stageEn: job.stageEn,
        totalPages: job.totalPages,
        scannedPages: job.scannedPages,
        extractedCount: job.extractedCount,
      });
    } catch (error) {
      console.error('Poll PDF job error:', error);
      return res.status(500).json({ error: 'Failed to check PDF analysis status.' });
    }
  });

  // 1B-SyncFallback) Process Chunk-Assembled PDF synchronously if directly invoked
  app.post('/api/question-bank/process-pdf', async (req, res) => {
    let safeId = '';
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        uploadId,
        totalChunks,
        fileName,
        expectedBytes,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      } = req.body as {
        uploadId?: string;
        totalChunks?: number;
        fileName?: string;
        expectedBytes?: number;
        boardType?: 'noorani_chattogram' | 'nctb_primary';
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        extraHint?: string;
      };

      safeId = String(uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!safeId) {
        return res.status(400).json({ error: 'Missing uploadId.' });
      }

      const pdfBuffer = assembleUploadedPdf(safeId, totalChunks, expectedBytes);

      const result = await processTextbookPdf({
        pdfBuffer,
        fileName,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      });

      return res.json(result);
    } catch (error) {
      console.error('Process PDF error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to scan textbook PDF.',
      });
    } finally {
      cleanupUploadArtifacts(safeId);
    }
  });

  // 1C) Direct Scan Textbook PDF (legacy / small base64 endpoint)
  app.post('/api/question-bank/scan-pdf', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        pdfBase64,
        fileName,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      } = req.body as {
        pdfBase64?: string;
        fileName?: string;
        boardType?: 'noorani_chattogram' | 'nctb_primary';
        classNameBn?: string;
        classNameEn?: string;
        subjectNameBn?: string;
        subjectNameEn?: string;
        extraHint?: string;
      };

      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        return res.status(400).json({ error: 'Textbook PDF file data is required.' });
      }

      const dataUrlMatch = pdfBase64.match(/^data:([^;]+);base64,(.+)$/);
      const cleanBase64 = (dataUrlMatch?.[2] || pdfBase64).trim();
      const pdfBuffer = Buffer.from(cleanBase64, 'base64');

      const parsed = await processTextbookPdf({
        pdfBuffer,
        fileName,
        boardType,
        classNameBn,
        classNameEn,
        subjectNameBn,
        subjectNameEn,
        extraHint,
      });

      return res.json(parsed);
    } catch (error) {
      console.error('PDF scan error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to scan textbook PDF.',
      });
    }
  });

  // 3) Evaluate Scanned OMR Sheet OR Written MCQ/CQ Answer Sheet Image -> Auto Marks & Student Match
  app.post('/api/question-bank/evaluate-sheet', async (req, res) => {
    try {
      const authCheck = await verifyAdminRequest(req);
      if (!authCheck.ok) {
        return res.status(authCheck.status).json({ error: authCheck.error });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const {
        mode,
        imageBase64,
        mimeType,
        omrConfig,
        questionPaper,
        studentsRoster,
      } = req.body as {
        mode?: 'omr' | 'written_mcq_cq';
        imageBase64?: string;
        mimeType?: string;
        omrConfig?: {
          questionCount: number;
          optionsCount: number;
          rollDigits: number;
          sheetLang: 'bn' | 'en';
          marksPerCorrect: number;
          negativeMarks: number;
          answerKey: Record<string, number>;
        };
        questionPaper?: {
          items: Array<{
            qNo: number;
            type: string;
            prompt: string;
            options?: string[];
            correctOptionIndex?: number;
            answerText?: string;
            marks: number;
          }>;
        };
        studentsRoster?: Array<{
          id: string;
          studentId: string;
          rollNumber: string;
          nameBn: string;
          nameEn?: string;
        }>;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'Answer sheet image is required.' });
      }

      const dataUrlMatch = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
      const resolvedMime = (dataUrlMatch?.[1] || mimeType || 'image/jpeg').trim();
      const cleanBase64 = (dataUrlMatch?.[2] || imageBase64).trim();
      const roster = Array.isArray(studentsRoster) ? studentsRoster : [];

      const matchStudentByRollOrId = (rawRoll: string, rawStudentId?: string, rawName?: string) => {
        const cleanSidDigits = toAsciiDigits(rawStudentId || '').trim().toUpperCase().replace(/\s+/g, '');
        const cleanRoll = toAsciiDigits(rawRoll || '').replace(/\D/g, '');
        const cleanRollNoZero = cleanRoll.replace(/^0+/, '');

        // 1. Exact Student ID match (either in detectedStudentId or if 8-12 digit ID was written in roll)
        if (cleanSidDigits) {
          const byId = roster.find(
            (s) => toAsciiDigits(s.studentId).trim().toUpperCase().replace(/\s+/g, '') === cleanSidDigits
          );
          if (byId) return byId;
          const sidNumOnly = cleanSidDigits.replace(/\D/g, '');
          if (sidNumOnly.length >= 6) {
            const byIdNum = roster.find((s) => toAsciiDigits(s.studentId).replace(/\D/g, '') === sidNumOnly);
            if (byIdNum) return byIdNum;
          }
        }
        if (cleanRoll.length >= 8) {
          const byRollAsId = roster.find((s) => toAsciiDigits(s.studentId).replace(/\D/g, '') === cleanRoll);
          if (byRollAsId) return byRollAsId;
        }

        // 2. Exact Roll Number match within class roster
        if (cleanRoll) {
          const exact = roster.find((s) => {
            const sr = toAsciiDigits(s.rollNumber || '').replace(/\D/g, '');
            return sr && (sr === cleanRoll || (cleanRollNoZero && sr.replace(/^0+/, '') === cleanRollNoZero));
          });
          if (exact) return exact;
        }

        // 3. Name match (Bangla or English) within class roster
        if (rawName && rawName.trim().length >= 3) {
          const nm = rawName.trim().toLowerCase();
          const byName = roster.find(
            (s) =>
              s.nameBn.toLowerCase().includes(nm) ||
              nm.includes(s.nameBn.toLowerCase()) ||
              (s.nameEn && (s.nameEn.toLowerCase().includes(nm) || nm.includes(s.nameEn.toLowerCase())))
          );
          if (byName) return byName;
        }
        return undefined;
      };

      if (mode === 'omr' && omrConfig) {
        const qCount = Math.min(200, Math.max(1, Number(omrConfig.questionCount) || 20));
        const optCount = Math.min(5, Math.max(3, Number(omrConfig.optionsCount) || 4));
        const optionLetters =
          omrConfig.sheetLang === 'bn'
            ? ['ক', 'খ', 'গ', 'ঘ', 'ঙ'].slice(0, optCount)
            : ['A', 'B', 'C', 'D', 'E'].slice(0, optCount);

        const omrSchema = {
          type: Type.OBJECT,
          properties: {
            detectedStudentId: { type: Type.STRING, description: '10-digit or alphanumeric Student ID written in the ID NO boxes if present, else empty string' },
            detectedRoll: { type: Type.STRING, description: 'ASCII digits of Roll Number read from filled bubbles or written roll box' },
            detectedName: { type: Type.STRING, description: 'Handwritten student name in Section 1 if legible, else empty string' },
            detectedSetCode: { type: Type.STRING, description: 'Set code bubble darkened if present, else empty string' },
            answers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  qNo: { type: Type.NUMBER },
                  selectedOptionIndex: {
                    type: Type.NUMBER,
                    description: `0-based bubble index (0 to ${optCount - 1}), -1 if NO bubble is filled/darkened, -2 if MULTIPLE bubbles are filled`,
                  },
                },
                required: ['qNo', 'selectedOptionIndex'],
              },
            },
          },
          required: ['detectedRoll', 'answers'],
        };

        const prompt = `You are a high-precision Optical Mark Recognition (OMR) scanner inspecting a student's filled OMR answer sheet photo/scan.
SHEET SPECIFICATION:
- Corner alignment marks: 4 black corner squares frame the answer area.
- Student Name & ID: Read handwritten Student Name ("detectedName") in Section 1 and Student ID digits ("detectedStudentId" in ASCII digits) from the 10-digit ID NO box if filled.
- Roll Number Grid: ${omrConfig.rollDigits || 6} columns of 0-9 bubbles (also possibly handwritten roll digits above the bubbles). Read every column carefully into ASCII digits "detectedRoll".
- Set Code Grid: Read darkened Set Code bubble if present ("detectedSetCode").
- Total Questions: ${qCount} (numbered 1 to ${qCount}).
- Options per Question: ${optCount} bubbles labeled left-to-right as ${optionLetters.map((l, idx) => `${idx}=${l}`).join(', ')}.

STRICT BUBBLE DETECTION RULES:
1. Inspect every question from 1 to ${qCount}.
2. Return selectedOptionIndex = 0..${optCount - 1} if ONE bubble is clearly darkened/filled/ticked/crossed by pen or pencil.
3. Return selectedOptionIndex = -1 if NO bubble is marked (left blank).
4. Return selectedOptionIndex = -2 if TWO OR MORE bubbles are filled on the same question row.
5. Never hallucinate filled marks on blank rows.`;

        const aiResult = await callGeminiStructured({
          parts: [
            { inlineData: { mimeType: resolvedMime, data: cleanBase64 } },
            { text: prompt },
          ],
          systemInstruction:
            'You are an exact OMR bubble & header OCR vision engine. Read darkened circle coordinates and handwritten student ID/Roll/Name strictly from image pixels.',
          responseSchema: omrSchema,
          thinkingLevel: ThinkingLevel.MEDIUM,
          primaryTimeoutMs: 20000,
        });

        const detectedSid = toAsciiDigits(String(aiResult.detectedStudentId || '')).trim();
        const detectedRoll = toAsciiDigits(String(aiResult.detectedRoll || '')).replace(/\D/g, '');
        const detectedName = String(aiResult.detectedName || '').trim();
        const detectedSetCode = String(aiResult.detectedSetCode || '').trim();
        const detectedRows = Array.isArray(aiResult.answers)
          ? (aiResult.answers as Array<{ qNo: number; selectedOptionIndex: number }>)
          : [];
        const detectedMap = new Map<number, number>();
        for (const row of detectedRows) {
          if (row && typeof row.qNo === 'number') {
            detectedMap.set(row.qNo, Number(row.selectedOptionIndex));
          }
        }

        const answerKey = omrConfig.answerKey || {};
        const marksPerCorrect = Number(omrConfig.marksPerCorrect) || 1;
        const negativeMarks = Math.max(0, Number(omrConfig.negativeMarks) || 0);

        let correctCount = 0;
        let wrongCount = 0;
        let unansweredCount = 0;
        let obtainedMarks = 0;
        let fullMarks = 0;
        const breakdown: Array<{
          qNo: number;
          detected: string;
          expected: string;
          isCorrect: boolean;
          awardedMarks: number;
          maxMarks: number;
        }> = [];

        for (let q = 1; q <= qCount; q++) {
          const expectedIdx = answerKey[String(q)];
          // Per specification: questions with no Answer Key set are skipped in grading
          if (expectedIdx === undefined || expectedIdx === null || expectedIdx < 0 || expectedIdx >= optCount) {
            continue;
          }
          fullMarks += marksPerCorrect;
          const sel = detectedMap.has(q) ? detectedMap.get(q)! : -1;
          const detectedLabel =
            sel >= 0 && sel < optCount
              ? optionLetters[sel]
              : sel === -2
              ? 'Multiple'
              : 'Blank';
          const expectedLabel = optionLetters[expectedIdx];

          if (sel === -1) {
            unansweredCount++;
            breakdown.push({
              qNo: q,
              detected: detectedLabel,
              expected: expectedLabel,
              isCorrect: false,
              awardedMarks: 0,
              maxMarks: marksPerCorrect,
            });
          } else if (sel === expectedIdx) {
            correctCount++;
            obtainedMarks += marksPerCorrect;
            breakdown.push({
              qNo: q,
              detected: detectedLabel,
              expected: expectedLabel,
              isCorrect: true,
              awardedMarks: marksPerCorrect,
              maxMarks: marksPerCorrect,
            });
          } else {
            wrongCount++;
            obtainedMarks -= negativeMarks;
            breakdown.push({
              qNo: q,
              detected: detectedLabel,
              expected: expectedLabel,
              isCorrect: false,
              awardedMarks: negativeMarks > 0 ? -negativeMarks : 0,
              maxMarks: marksPerCorrect,
            });
          }
        }

        obtainedMarks = Math.max(0, Number(obtainedMarks.toFixed(2)));
        const matched = matchStudentByRollOrId(detectedRoll, detectedSid, detectedName);

        return res.json({
          mode: 'omr',
          extractedRoll: detectedRoll,
          extractedStudentId: detectedSid,
          extractedSetCode: detectedSetCode,
          matchedStudentDocId: matched?.id || '',
          matchedStudentId: matched?.studentId || detectedSid,
          matchedStudentNameBn: matched?.nameBn || detectedName,
          correctCount,
          wrongCount,
          unansweredCount,
          obtainedMarks,
          fullMarks: Number(fullMarks.toFixed(2)),
          questionBreakdown: breakdown,
          remarks: `OMR Auto-Graded: ${correctCount} Right, ${wrongCount} Wrong, ${unansweredCount} Blank`,
        });
      }

      // Written / MCQ + CQ Answer Sheet Evaluation Mode
      const paperItems = Array.isArray(questionPaper?.items) ? questionPaper!.items : [];
      if (paperItems.length === 0) {
        return res.status(400).json({ error: 'Select an OMR Answer Key or Saved Question Paper with items.' });
      }

      const writtenSchema = {
        type: Type.OBJECT,
        properties: {
          detectedRoll: { type: Type.STRING },
          detectedStudentId: { type: Type.STRING },
          detectedName: { type: Type.STRING },
          overallRemarks: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                qNo: { type: Type.NUMBER },
                detectedAnswer: { type: Type.STRING },
                awardedMarks: { type: Type.NUMBER },
                note: { type: Type.STRING },
              },
              required: ['qNo', 'awardedMarks'],
            },
          },
        },
        required: ['items'],
      };

      const rubricPrompt = `You are a fair, accurate Madrasa & school examiner grading a student's photographed/scanned answer sheet against the Official Question Paper and Answer Key.
STUDENT HEADER:
Read student's Roll Number ("detectedRoll" in ASCII digits), Student ID ("detectedStudentId"), and Name ("detectedName") if written on the script.

QUESTION PAPER & MODEL ANSWERS:
${paperItems
  .map(
    (it) =>
      `Q${it.qNo} [${it.type}, Max Marks: ${it.marks}]: ${it.prompt}${
        it.options?.length ? `\n  Options: ${it.options.map((o, idx) => `(${idx + 1}) ${o}`).join(' | ')}` : ''
      }\n  Expected Answer: ${it.answerText || (it.correctOptionIndex !== undefined && it.options?.[it.correctOptionIndex]) || ''}`
  )
  .join('\n\n')}

GRADING RULES:
1. Evaluate each question found on the student's answer sheet carefully.
2. For MCQ / True-False / Fill-blank / One-word / Word-meaning: award full marks if right, 0 if wrong or unanswered.
3. For Short / Comprehension / Creative (CQ) / Math / Descriptive / Essay / Translation: evaluate accuracy, key concepts, and completeness proportionally between 0 and Max Marks.
4. Keep "awardedMarks" strictly within 0..Max Marks and note concise Bangla/English grading feedback in "note".`;

      const aiWritten = await callGeminiStructured({
        parts: [
          { inlineData: { mimeType: resolvedMime, data: cleanBase64 } },
          { text: rubricPrompt },
        ],
        systemInstruction:
          'You are a careful bilingual Bangla/English/Arabic exam script evaluator. Award accurate, fair partial and full marks strictly based on visible student handwriting/markings.',
        responseSchema: writtenSchema,
        thinkingLevel: ThinkingLevel.MEDIUM,
        primaryTimeoutMs: 25000,
      });

      const rawItems = Array.isArray(aiWritten.items)
        ? (aiWritten.items as Array<{ qNo: number; detectedAnswer?: string; awardedMarks: number; note?: string }>)
        : [];
      const itemMap = new Map(rawItems.map((r) => [Number(r.qNo), r]));

      let obtainedMarks = 0;
      let fullMarks = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let unansweredCount = 0;

      const breakdown = paperItems.map((it) => {
        const maxM = Math.max(0.5, Number(it.marks) || 1);
        fullMarks += maxM;
        const graded = itemMap.get(it.qNo);
        const awarded = graded
          ? Math.min(maxM, Math.max(0, Number(graded.awardedMarks) || 0))
          : 0;
        obtainedMarks += awarded;
        const detectedAns = (graded?.detectedAnswer || '').trim();
        if (!detectedAns && awarded === 0) {
          unansweredCount++;
        } else if (awarded >= maxM * 0.5) {
          correctCount++;
        } else {
          wrongCount++;
        }
        return {
          qNo: it.qNo,
          detected: detectedAns || (awarded > 0 ? 'Answered' : 'Blank'),
          expected: it.answerText || '',
          isCorrect: awarded >= maxM * 0.6,
          awardedMarks: Number(awarded.toFixed(2)),
          maxMarks: maxM,
          note: graded?.note || '',
        };
      });

      const detectedRoll = toAsciiDigits(String(aiWritten.detectedRoll || '')).replace(/\D/g, '');
      const detectedSid = toAsciiDigits(String(aiWritten.detectedStudentId || '')).trim();
      const detectedName = String(aiWritten.detectedName || '').trim();
      const matched = matchStudentByRollOrId(detectedRoll, detectedSid, detectedName);

      return res.json({
        mode: 'written_mcq_cq',
        extractedRoll: detectedRoll,
        extractedStudentId: detectedSid,
        matchedStudentDocId: matched?.id || '',
        matchedStudentId: matched?.studentId || detectedSid,
        matchedStudentNameBn: matched?.nameBn || detectedName,
        correctCount,
        wrongCount,
        unansweredCount,
        obtainedMarks: Number(obtainedMarks.toFixed(2)),
        fullMarks: Number(fullMarks.toFixed(2)),
        questionBreakdown: breakdown,
        remarks: String(aiWritten.overallRemarks || '').trim(),
      });
    } catch (error) {
      console.error('Answer sheet evaluation error:', error);
      const info = parseApiError(error);
      return res.status(info.status >= 400 && info.status < 600 ? info.status : 500).json({
        error: info.message || 'Failed to evaluate answer sheet image.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-hmr-client-ws',
          transform(code, id) {
            if (id.includes('vite/dist/client/client')) {
              return code.replace(
                /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
                'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
              );
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base.startsWith('workbox-')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madrasa ERP server listening on http://0.0.0.0:${PORT}`);
  });
  httpServer.requestTimeout = 600_000;
}

startServer();
