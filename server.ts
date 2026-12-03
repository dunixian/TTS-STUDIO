import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import { extractText } from 'unpdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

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

interface OfficialVoice {
  id: string;
  name: string;
  gender: 'Pria' | 'Wanita';
  categories: string[];
  character: string;
  description: string;
  supportedLanguages: string[];
  recommendedFor: string[];
}

const OFFICIAL_GEMINI_VOICES: OfficialVoice[] = [
  {
    id: 'Kore',
    name: 'Kore',
    gender: 'Wanita',
    categories: ['Suara Wanita', 'Penyiar', 'Suara Profesional', 'Narator'],
    character: 'Jernih, Tegas, Profesional',
    description: 'Vokal wanita yang bersih, artikulasi presisi, dan intonasi seimbang untuk berita serta presentasi bisnis.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Berita', 'Presentasi', 'Edukasi', 'Pengumuman'],
  },
  {
    id: 'Puck',
    name: 'Puck',
    gender: 'Pria',
    categories: ['Suara Pria', 'Karakter', 'Penyiar'],
    character: 'Ceria, Energik, Ekspresif',
    description: 'Vokal pria yang dinamis, ramah, dan penuh antusiasme. Sangat responsif terhadap vocal tags dan dialog cepat.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Podcast', 'Iklan Radio', 'Cerita Anak', 'Media Sosial'],
  },
  {
    id: 'Charon',
    name: 'Charon',
    gender: 'Pria',
    categories: ['Suara Pria', 'Narator', 'Suara Profesional'],
    character: 'Dalam, Berwibawa, Tenang',
    description: 'Vokal bariton pria yang hangat dan penuh otoritas, ideal untuk dokumenter, audiobook, dan narasi sinematik.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Dokumenter', 'Audiobook', 'Motivasi', 'Narasi Wisata'],
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    gender: 'Pria',
    categories: ['Suara Pria', 'Karakter', 'Penyiar'],
    character: 'Kuat, Dinamis, Persuasif',
    description: 'Vokal pria berenergi tinggi dengan proyeksi suara kuat untuk promosi produk, trailer, dan drama audio.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Iklan Promosi', 'Drama Audio', 'Video Promosi', 'Olahraga'],
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    gender: 'Wanita',
    categories: ['Suara Wanita', 'Narator', 'Suara Profesional'],
    character: 'Hangat, Ramah, Alami',
    description: 'Vokal wanita bernuansa percakapan natural yang menenangkan, cocok untuk podcast santai dan materi pembelajaran.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Podcast Santai', 'Materi Pembelajaran', 'Narasi Video', 'Layanan Pelanggan'],
  },
  {
    id: 'Aoede',
    name: 'Aoede',
    gender: 'Wanita',
    categories: ['Suara Wanita', 'Narator', 'Karakter'],
    character: 'Lembut, Melodius, Emosional',
    description: 'Vokal wanita ekspresif dengan jangkauan emosi luas untuk dongeng, drama audio, dan pembacaan sastra.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Dongeng', 'Audiobook Fiksi', 'Drama Audio', 'Kontemplasi'],
  },
  {
    id: 'Leda',
    name: 'Leda',
    gender: 'Wanita',
    categories: ['Suara Wanita', 'Penyiar', 'Karakter'],
    character: 'Muda, Segar, Antusias',
    description: 'Vokal wanita muda yang ringan dan atraktif untuk promosi media sosial, konten kreator, dan narasi modern.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Promosi Media Sosial', 'Video Pendek', 'Cerita Remaja', 'Host Acara'],
  },
  {
    id: 'Orus',
    name: 'Orus',
    gender: 'Pria',
    categories: ['Suara Pria', 'Suara Profesional', 'Narator'],
    character: 'Stabil, Informatif, Dewasa',
    description: 'Vokal pria dewasa yang terstruktur dan jelas untuk modul pelatihan, pengumuman resmi, dan laporan korporat.',
    supportedLanguages: ['Bahasa Indonesia', 'English', 'Multilingual (24+ Bahasa Gemini TTS)'],
    recommendedFor: ['Pengumuman Resmi', 'Edukasi', 'Presentasi', 'Berita Bisnis'],
  },
];

const DEFAULT_TTS_MODELS = [
  {
    id: 'gemini-3.8-flash-tts',
    name: 'Gemini 3.8 Flash TTS',
    tier: 'Flagship Ekspresif',
    supportsMultiSpeaker: true,
    supportsVoiceDesign: true,
    supportsVocalTags: true,
    maxRecommendedChars: 3500,
    description: 'Model unggulan untuk Voice Design, dialog 2 pembicara, backchanneling, dan ekspresi vokal kompleks.',
  },
  {
    id: 'gemini-3.8-flash-lite-tts',
    name: 'Gemini 3.8 Flash-Lite TTS',
    tier: 'Cepat & Efisien',
    supportsMultiSpeaker: false,
    supportsVoiceDesign: false,
    supportsVocalTags: false,
    maxRecommendedChars: 4500,
    description: 'Model latensi rendah dan hemat biaya untuk pembacaan artikel, narasi panjang, dan suara tunggal standar.',
  },
];

function hasConfiguredApiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && key !== 'MY_GEMINI_API_KEY');
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      message: 'API key Gemini tidak valid. Periksa pengaturan API key pada panel Settings > Secrets di AI Studio.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Akses ditolak oleh Gemini API. Pastikan API key aktif di panel Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Kuota Gemini API sementara tercapai. Tunggu beberapa saat atau periksa kuota pada Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `Model atau endpoint Gemini tidak ditemukan: ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw || 'Terjadi kesalahan saat memanggil Gemini API.',
  };
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmData: Buffer;
}

function parseWavBuffer(buf: Buffer): ParsedWav {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    // Treat as raw 24kHz mono 16-bit PCM fallback if headerless
    return {
      sampleRate: 24000,
      numChannels: 1,
      bitsPerSample: 16,
      pcmData: buf,
    };
  }

  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let pcmData: Buffer = Buffer.alloc(0);

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(dataStart + chunkSize, buf.length);

    if (chunkId === 'fmt ') {
      numChannels = buf.readUInt16LE(dataStart + 2);
      sampleRate = buf.readUInt32LE(dataStart + 4);
      bitsPerSample = buf.readUInt16LE(dataStart + 14);
    } else if (chunkId === 'data') {
      pcmData = buf.subarray(dataStart, dataEnd);
      break;
    }

    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  return { sampleRate, numChannels, bitsPerSample, pcmData };
}

function buildWavFromPcm(pcmData: Buffer, sampleRate: number, numChannels: number, bitsPerSample: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size for PCM
  header.writeUInt16LE(1, 20); // AudioFormat 1 = PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

function mergeWavSegments(segments: Array<{ buffer: Buffer; gapAfterMs?: number }>, defaultGapMs = 250): {
  wavBuffer: Buffer;
  durationSec: number;
} {
  if (segments.length === 0) {
    const empty = buildWavFromPcm(Buffer.alloc(0), 24000, 1, 16);
    return { wavBuffer: empty, durationSec: 0 };
  }

  const parsed = segments.map((s) => ({
    ...parseWavBuffer(s.buffer),
    gapAfterMs: s.gapAfterMs ?? defaultGapMs,
  }));

  const targetRate = parsed[0].sampleRate;
  const targetChannels = parsed[0].numChannels;
  const targetBits = parsed[0].bitsPerSample;
  const bytesPerSample = targetBits / 8;

  const chunks: Buffer[] = [];
  for (let i = 0; i < parsed.length; i++) {
    chunks.push(parsed[i].pcmData);
    if (i < parsed.length - 1 && parsed[i].gapAfterMs > 0) {
      const silenceSamples = Math.round((parsed[i].gapAfterMs / 1000) * targetRate);
      const silenceBytes = silenceSamples * targetChannels * bytesPerSample;
      chunks.push(Buffer.alloc(silenceBytes));
    }
  }

  const combinedPcm = Buffer.concat(chunks);
  const wavBuffer = buildWavFromPcm(combinedPcm, targetRate, targetChannels, targetBits);
  const totalSamples = combinedPcm.length / (targetChannels * bytesPerSample);
  const durationSec = Number((totalSamples / targetRate).toFixed(2));

  return { wavBuffer, durationSec };
}

function estimateWavDurationSec(wavBuffer: Buffer): number {
  const parsed = parseWavBuffer(wavBuffer);
  const bytesPerSec = parsed.sampleRate * parsed.numChannels * (parsed.bitsPerSample / 8);
  if (bytesPerSec <= 0) return 0;
  return Number((parsed.pcmData.length / bytesPerSec).toFixed(2));
}

function buildSpeechStylePrompt(params: {
  language?: string;
  style?: string;
  emotion?: string;
  speed?: string;
  intonation?: string;
  pitch?: string;
  pauseSetting?: string;
  pronunciationNote?: string;
  voiceCharacterPrompt?: string;
}): string {
  const parts: string[] = [];
  if (params.voiceCharacterPrompt?.trim()) {
    parts.push(`Voice persona: ${params.voiceCharacterPrompt.trim()}`);
  }
  if (params.language?.trim()) {
    parts.push(`Language: ${params.language.trim()}`);
  }
  if (params.style?.trim()) {
    parts.push(`Speaking style: ${params.style.trim()}`);
  }
  if (params.emotion?.trim()) {
    parts.push(`Emotion: ${params.emotion.trim()}`);
  }
  if (params.speed?.trim() && params.speed !== 'Normal') {
    parts.push(`Pace: ${params.speed.trim()}`);
  }
  if (params.intonation?.trim() && params.intonation !== 'Alami') {
    parts.push(`Intonation: ${params.intonation.trim()}`);
  }
  if (params.pitch?.trim() && params.pitch !== 'Normal') {
    parts.push(`Pitch: ${params.pitch.trim()}`);
  }
  if (params.pauseSetting?.trim() && params.pauseSetting !== 'Normal') {
    parts.push(`Pauses: ${params.pauseSetting.trim()}`);
  }
  if (params.pronunciationNote?.trim()) {
    parts.push(`Pronunciation guidance: ${params.pronunciationNote.trim()}`);
  }
  return parts.join('. ');
}

function cleanTextForLiteTts(text: string): string {
  return text
    .replace(/<(breath|laugh|gasp|chuckle|sigh|cough|yawn|groan)>/gi, '')
    .replace(/\[(short pause|long pause|pause)\]/gi, '...')
    .replace(/\|([a-zA-Z0-9\s]+)\|/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeTextForExpressiveTts(text: string): string {
  return text
    .replace(/\[short pause\]/gi, '...')
    .replace(/\[long pause\]/gi, '... ...')
    .replace(/\[pause\]/gi, '...')
    .trim();
}

const FREE_TEXT_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
const FREE_TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const;

const PAID_OR_NON_TEXT_PREFIXES = [
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-3-pro-image',
  'gemini-nano-banana',
  'gemini-3.1-flash-lite-image',
  'gemini-omni',
  'genie',
  'lyria',
  'gemini-1.5',
  'gemini-2.0',
  'gemini-pro',
];

function isFreeTextCandidate(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  if (!lower.startsWith('gemini')) return false;
  if (
    lower.includes('tts') ||
    lower.includes('image') ||
    lower.includes('live') ||
    lower.includes('transcribe') ||
    lower.includes('embedding') ||
    lower.includes('decision')
  ) {
    return false;
  }
  return !PAID_OR_NON_TEXT_PREFIXES.some((banned) => lower.includes(banned));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`TIMEOUT: ${label} melebihi batas ${Math.round(timeoutMs / 1000)} detik.`));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function isRetryableOrFailoverError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('high demand') ||
    msg.includes('not_found') ||
    msg.includes('404') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset')
  );
}

// Cached model availability probe (refreshed every 2 minutes)
let cachedStatus: {
  checkedAt: number;
  connected: boolean;
  availableTtsModels: typeof DEFAULT_TTS_MODELS;
  availableTextModels: string[];
  activeTextModel: string;
  discoveredModelNames: string[];
  errorMessage?: string;
} | null = null;

async function probeGeminiAvailability(force = false) {
  if (!hasConfiguredApiKey()) {
    return {
      connected: false,
      apiKeyConfigured: false,
      availableTtsModels: DEFAULT_TTS_MODELS,
      availableTextModels: [...FREE_TEXT_MODELS],
      activeTextModel: 'gemini-4-hydrogen',
      discoveredModelNames: [] as string[],
      voices: OFFICIAL_GEMINI_VOICES,
      errorMessage: 'GEMINI_API_KEY belum dikonfigurasi pada environment server.',
    };
  }

  const now = Date.now();
  if (!force && cachedStatus && now - cachedStatus.checkedAt < 120_000) {
    return {
      ...cachedStatus,
      apiKeyConfigured: true,
      voices: OFFICIAL_GEMINI_VOICES,
    };
  }

  try {
    const pager = await withTimeout(ttsAi.models.list({ config: { pageSize: 100 } }), 12_000, 'models.list');
    const discovered: string[] = [];
    for await (const m of pager) {
      if (m.name) {
        discovered.push(m.name.replace(/^models\//, ''));
      }
      if (discovered.length >= 120) break;
    }

    const ttsFiltered = DEFAULT_TTS_MODELS.filter((candidate) =>
      discovered.length === 0 ? true : discovered.some((d) => d === candidate.id || d.includes(candidate.id))
    );

    const extraTts = discovered
      .filter((d) => d.includes('tts') && !DEFAULT_TTS_MODELS.some((m) => m.id === d))
      .map((id) => ({
        id,
        name: id,
        tier: 'Gratis / Tersedia',
        supportsMultiSpeaker: id.includes('flash-tts') && !id.includes('lite'),
        supportsVoiceDesign: id.includes('flash-tts') && !id.includes('lite'),
        supportsVocalTags: id.includes('flash-tts') && !id.includes('lite'),
        maxRecommendedChars: 3500,
        description: `Model TTS gratis terdeteksi aktif pada Gemini API (${id}).`,
      }));

    const availableTtsModels = [...(ttsFiltered.length > 0 ? ttsFiltered : DEFAULT_TTS_MODELS), ...extraTts];

    const discoveredFreeText = discovered.filter(isFreeTextCandidate);
    const availableTextModels = Array.from(new Set([...FREE_TEXT_MODELS, ...discoveredFreeText]));

    cachedStatus = {
      checkedAt: now,
      connected: true,
      availableTtsModels,
      availableTextModels,
      activeTextModel: availableTextModels[0] || 'gemini-4-hydrogen',
      discoveredModelNames: discovered.filter((d) => d.includes('tts') || isFreeTextCandidate(d)),
    };

    return {
      ...cachedStatus,
      apiKeyConfigured: true,
      voices: OFFICIAL_GEMINI_VOICES,
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    cachedStatus = {
      checkedAt: now,
      connected: false,
      availableTtsModels: DEFAULT_TTS_MODELS,
      availableTextModels: [...FREE_TEXT_MODELS],
      activeTextModel: 'gemini-4-hydrogen',
      discoveredModelNames: [],
      errorMessage: formatted.message,
    };
    return {
      ...cachedStatus,
      apiKeyConfigured: true,
      voices: OFFICIAL_GEMINI_VOICES,
    };
  }
}

function parseJsonSafely(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}');
}

async function generateTextWithFallback(params: {
  contents: string;
  systemInstruction?: string;
  responseSchema?: Record<string, unknown>;
  preferredModel?: string;
}): Promise<{ text: string; usedModel: string; fallbackUsed: boolean }> {
  const status = await probeGeminiAvailability(false);
  const candidates = Array.from(
    new Set([
      ...(params.preferredModel ? [params.preferredModel] : []),
      ...status.availableTextModels,
      ...FREE_TEXT_MODELS,
    ])
  ).filter(isFreeTextCandidate);

  let lastError: unknown;
  for (let idx = 0; idx < candidates.length; idx++) {
    const candidate = candidates[idx];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await withTimeout(
          ai.models.generateContent({
            model: candidate,
            contents: params.contents,
            config: {
              ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
              responseMimeType: 'application/json',
              ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
            },
          }),
          26_000,
          candidate
        );

        const text = (res.text ?? '').trim();
        if (!text) {
          throw new Error(`Model ${candidate} mengembalikan respons kosong.`);
        }
        return {
          text,
          usedModel: candidate,
          fallbackUsed: idx > 0,
        };
      } catch (err) {
        lastError = err;
        const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
        if (msg.includes('api_key_invalid') || msg.includes('permission_denied')) {
          throw err;
        }
        // If rate limited / high demand / 404 / timeout, break inner loop immediately and switch to next model!
        if (
          msg.includes('429') ||
          msg.includes('resource_exhausted') ||
          msg.includes('503') ||
          msg.includes('404') ||
          msg.includes('not_found') ||
          msg.includes('timeout') ||
          msg.includes('high demand') ||
          msg.includes('overloaded')
        ) {
          break;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    }
  }

  throw lastError || new Error('Semua model teks Gemini sedang sibuk. Silakan coba beberapa saat lagi.');
}

async function generateSingleTtsWithFallback(params: {
  rawText: string;
  preferredModel: string;
  voiceName: string;
  stylePrompt: string;
}): Promise<{ audioBase64: string; usedModel: string; fallbackUsed: boolean; durationSec: number }> {
  const status = await probeGeminiAvailability(false);
  const discoveredTtsIds = status.availableTtsModels.map((m) => m.id);
  const candidates = Array.from(
    new Set([params.preferredModel, ...FREE_TTS_MODELS, ...discoveredTtsIds])
  );

  let lastError: unknown;
  for (let idx = 0; idx < candidates.length; idx++) {
    const candidateModel = candidates[idx];
    const isExpressive = candidateModel.includes('flash-tts') && !candidateModel.includes('lite');
    const spokenText = isExpressive
      ? normalizeTextForExpressiveTts(params.rawText)
      : cleanTextForLiteTts(params.rawText);

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withTimeout(
          ttsAi.models.generateContent({
            model: candidateModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: spokenText,
                    ...(params.stylePrompt ? { speechMetadata: { style: params.stylePrompt } } : {}),
                  } as { text: string; speechMetadata?: { style: string } },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: params.voiceName || 'Kore' },
                },
              },
            },
          }),
          36_000,
          candidateModel
        );

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error(`Model ${candidateModel} tidak mengembalikan audio.`);
        }

        const wavBuf = Buffer.from(base64Audio, 'base64');
        return {
          audioBase64: base64Audio,
          usedModel: candidateModel,
          fallbackUsed: idx > 0,
          durationSec: estimateWavDurationSec(wavBuf),
        };
      } catch (err) {
        lastError = err;
        const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
        if (msg.includes('api_key_invalid') || msg.includes('permission_denied')) {
          throw err;
        }
        if (isRetryableOrFailoverError(err)) {
          break; // switch immediately to next available TTS model
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }
    }
  }

  throw lastError || new Error('Semua model Gemini TTS sedang sibuk. Silakan coba kembali.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Healthcheck endpoint for cPanel / Passenger / Uptime monitors
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, app: 'SUARA AI STUDIO', timestamp: Date.now() });
  });

  // 1. Gemini Connectivity & Official Model / Voice Discovery
  app.get('/api/gemini/status', async (req: Request, res: Response) => {
    const force = req.query.force === 'true';
    const status = await probeGeminiAvailability(force);
    res.json(status);
  });

  // 2. Single-Speaker & Voice Design TTS
  app.post('/api/tts/generate', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    try {
      const {
        text,
        model = 'gemini-3.8-flash-lite-tts',
        voiceName = 'Kore',
        language = 'Bahasa Indonesia',
        style = 'Natural',
        emotion = 'Tenang',
        speed = 'Normal',
        intonation = 'Alami',
        pitch = 'Normal',
        pauseSetting = 'Normal',
        pronunciationNote = '',
        voiceCharacterPrompt = '',
      } = req.body as Record<string, string>;

      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Teks naskah tidak boleh kosong.' });
        return;
      }

      const preferredModel = model || 'gemini-3.8-flash-tts';
      const stylePrompt = buildSpeechStylePrompt({
        language,
        style,
        emotion,
        speed,
        intonation,
        pitch,
        pauseSetting,
        pronunciationNote,
        voiceCharacterPrompt,
      });

      const result = await generateSingleTtsWithFallback({
        rawText: text,
        preferredModel,
        voiceName: voiceName || 'Kore',
        stylePrompt,
      });

      res.json({
        audioBase64: result.audioBase64,
        mimeType: 'audio/wav',
        durationSec: result.durationSec,
        model: result.usedModel,
        fallbackUsed: result.fallbackUsed,
        requestedModel: preferredModel,
        voiceName,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Multi-Speaker Dialogue TTS
  app.post('/api/tts/multi-speaker', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    try {
      const {
        speakers = [],
        turns = [],
        defaultGapMs = 300,
        preferNativeDualSpeaker = true,
      } = req.body as {
        speakers: Array<{
          name: string;
          voiceName: string;
          style?: string;
          character?: string;
          language?: string;
          emotion?: string;
        }>;
        turns: Array<{
          speaker: string;
          text: string;
          emotion?: string;
          pauseAfterMs?: number;
        }>;
        defaultGapMs?: number;
        preferNativeDualSpeaker?: boolean;
      };

      if (!Array.isArray(speakers) || speakers.length === 0) {
        res.status(400).json({ error: 'Minimal 1 pembicara diperlukan.' });
        return;
      }
      if (!Array.isArray(turns) || turns.length === 0) {
        res.status(400).json({ error: 'Daftar dialog tidak boleh kosong.' });
        return;
      }

      const validTurns = turns.filter((t) => t.text && t.text.trim().length > 0);
      if (validTurns.length === 0) {
        res.status(400).json({ error: 'Semua baris dialog masih kosong.' });
        return;
      }

      const speakerMap = new Map(speakers.map((s) => [s.name, s]));

      // Official Gemini 3.8 Flash TTS Dual-Speaker Mode when exactly 2 speakers are configured (auto-fails over to per-turn on error/overload)
      if (preferNativeDualSpeaker && speakers.length === 2 && validTurns.length <= 24) {
        try {
          const parts = validTurns.map((t) => {
            const sp = speakerMap.get(t.speaker) || speakers[0];
            const styleDesc = buildSpeechStylePrompt({
              language: sp.language || 'Bahasa Indonesia',
              style: sp.style || 'Conversational',
              emotion: t.emotion || sp.emotion || 'Natural',
              voiceCharacterPrompt: sp.character,
            });
            return {
              text: `${sp.name}: ${normalizeTextForExpressiveTts(t.text)}`,
              speechMetadata: {
                speaker: sp.name,
                style: styleDesc || 'Natural conversational dialogue',
              },
            };
          });

          const response = await withTimeout(
            ttsAi.models.generateContent({
              model: 'gemini-3.8-flash-tts',
              contents: [{ role: 'user', parts: parts as Array<{ text: string }> }],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  multiSpeakerVoiceConfig: {
                    speakerVoiceConfigs: speakers.slice(0, 2).map((sp) => ({
                      speaker: sp.name,
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: sp.voiceName || 'Kore' },
                      },
                    })),
                  },
                },
              },
            }),
            40_000,
            'gemini-3.8-flash-tts-multispeaker'
          );

          const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) {
            const wavBuf = Buffer.from(base64Audio, 'base64');
            res.json({
              audioBase64: base64Audio,
              mimeType: 'audio/wav',
              durationSec: estimateWavDurationSec(wavBuf),
              mode: 'native-dual-speaker',
              model: 'gemini-3.8-flash-tts',
              fallbackUsed: false,
            });
            return;
          }
        } catch (nativeErr) {
          // Automatic failover to per-turn synthesis with multi-model TTS failover!
          if (!isRetryableOrFailoverError(nativeErr)) {
            const m = (nativeErr instanceof Error ? nativeErr.message : String(nativeErr)).toLowerCase();
            if (m.includes('api_key_invalid') || m.includes('permission_denied')) {
              throw nativeErr;
            }
          }
        }
      }

      // Per-turn synthesis + exact PCM WAV merging with automatic TTS model failover
      const turnOutputs: Array<{
        buffer: Buffer;
        gapAfterMs: number;
        turnBase64: string;
        durationSec: number;
        usedModel: string;
      }> = [];
      let anyFallback = false;

      for (const turn of validTurns) {
        const sp = speakerMap.get(turn.speaker) || speakers[0];
        const styleDesc = buildSpeechStylePrompt({
          language: sp.language || 'Bahasa Indonesia',
          style: sp.style || 'Conversational',
          emotion: turn.emotion || sp.emotion || 'Natural',
          voiceCharacterPrompt: sp.character,
        });

        const ttsRes = await generateSingleTtsWithFallback({
          rawText: turn.text,
          preferredModel: 'gemini-3.8-flash-tts',
          voiceName: sp.voiceName || 'Kore',
          stylePrompt: styleDesc,
        });
        if (ttsRes.fallbackUsed) anyFallback = true;

        const buf = Buffer.from(ttsRes.audioBase64, 'base64');
        turnOutputs.push({
          buffer: buf,
          gapAfterMs: turn.pauseAfterMs ?? defaultGapMs,
          turnBase64: ttsRes.audioBase64,
          durationSec: ttsRes.durationSec,
          usedModel: ttsRes.usedModel,
        });
      }

      const merged = mergeWavSegments(
        turnOutputs.map((t) => ({ buffer: t.buffer, gapAfterMs: t.gapAfterMs })),
        defaultGapMs
      );

      res.json({
        audioBase64: merged.wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        durationSec: merged.durationSec,
        mode: 'per-turn-merged',
        model: turnOutputs[0]?.usedModel || 'gemini-3.8-flash-tts',
        fallbackUsed: anyFallback || (preferNativeDualSpeaker && speakers.length === 2),
        turnAudios: turnOutputs.map((t) => ({ audioBase64: t.turnBase64, durationSec: t.durationSec })),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Server-side WAV Merge Utility (PCM-aware)
  app.post('/api/tts/merge', (req: Request, res: Response) => {
    try {
      const { segments = [], defaultGapMs = 250 } = req.body as {
        segments: Array<{ audioBase64: string; gapAfterMs?: number }>;
        defaultGapMs?: number;
      };
      if (!Array.isArray(segments) || segments.length === 0) {
        res.status(400).json({ error: 'Tidak ada segmen audio untuk digabungkan.' });
        return;
      }
      const buffers = segments.map((s) => ({
        buffer: Buffer.from(s.audioBase64, 'base64'),
        gapAfterMs: s.gapAfterMs ?? defaultGapMs,
      }));
      const merged = mergeWavSegments(buffers, defaultGapMs);
      res.json({
        audioBase64: merged.wavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        durationSec: merged.durationSec,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menggabungkan audio.';
      res.status(500).json({ error: msg });
    }
  });

  // 5. Podcast Studio AI Script Generator
  app.post('/api/ai/podcast', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }
    try {
      const {
        title,
        topic,
        targetDurationMin = 3,
        speakerCount = 2,
        speakerProfiles = [],
        discussionStyle = 'Santai dan Informatif',
        audience = 'Umum',
        language = 'Bahasa Indonesia',
        formality = 'Semi-formal',
        preset = 'Podcast santai',
      } = req.body as {
        title?: string;
        topic: string;
        targetDurationMin?: number;
        speakerCount?: number;
        speakerProfiles?: Array<{ name: string; role: string }>;
        discussionStyle?: string;
        audience?: string;
        language?: string;
        formality?: string;
        preset?: string;
      };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: 'Topik podcast wajib diisi.' });
        return;
      }

      const speakersList =
        speakerProfiles.length > 0
          ? speakerProfiles.map((s) => `${s.name} (${s.role})`).join(', ')
          : speakerCount === 1
            ? 'Host Tunggal'
            : 'Host, Narasumber';

      const prompt = `Buat rancangan dan naskah podcast lengkap dalam ${language}.
Judul awal: ${title || '(Buat judul menarik)'}
Topik: ${topic}
Preset Kategori: ${preset}
Target Durasi: ${targetDurationMin} menit (sekitar ${Math.max(120, Math.min(900, targetDurationMin * 130))} kata dialog)
Pembicara: ${speakersList}
Gaya Pembahasan: ${discussionStyle}
Target Pendengar: ${audience}
Tingkat Formalitas: ${formality}

Sertakan: ide konsep podcast, judul final, segmen pembukaan, dialog tanya jawab alami dengan pertanyaan host, jawaban narasumber, transisi pembahasan, kesimpulan, dan penutup. Gunakan tag vokal seperti <breath> atau <laugh> secukupnya hanya jika natural.`;

      const result = await generateTextWithFallback({
        contents: prompt,
        systemInstruction:
          'Anda adalah produser podcast dan penulis naskah audio profesional berbahasa Indonesia. Tulis dialog yang alami untuk dibacakan oleh suara AI TTS.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            idea: { type: Type.STRING },
            finalTitle: { type: Type.STRING },
            openingNote: { type: Type.STRING },
            transitionsNote: { type: Type.STRING },
            conclusionNote: { type: Type.STRING },
            closingNote: { type: Type.STRING },
            turns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  section: { type: Type.STRING },
                  speaker: { type: Type.STRING },
                  emotion: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
              },
            },
          },
        },
      });

      const parsed = parseJsonSafely(result.text) as Record<string, unknown>;
      res.json({ ...parsed, usedModel: result.usedModel, fallbackUsed: result.fallbackUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Advertisement & Promotion AI Script Generator (strictly grounded)
  app.post('/api/ai/ads', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }
    try {
      const {
        adType,
        businessName,
        productName,
        highlights,
        price,
        promo,
        address,
        contact,
        audience,
        tone,
      } = req.body as Record<string, string>;

      if (!businessName?.trim() || !productName?.trim()) {
        res.status(400).json({ error: 'Nama bisnis dan nama produk/layanan wajib diisi.' });
        return;
      }

      const prompt = `Buat naskah iklan audio profesional dalam Bahasa Indonesia berdasarkan data FAKTUAL berikut.
ATURAN KETAT: JANGAN PERNAH mengarang harga, promo, alamat, nomor kontak, atau klaim produk yang tidak tertulis di bawah. Jika suatu kolom kosong, cukup jangan sebutkan kolom tersebut.

Jenis Iklan: ${adType || 'Iklan Radio'}
Nama Bisnis: ${businessName}
Nama Produk/Layanan: ${productName}
Keunggulan: ${highlights || '-'}
Harga: ${price || '(Tidak dicantumkan)'}
Promo: ${promo || '(Tidak dicantumkan)'}
Alamat: ${address || '(Tidak dicantumkan)'}
Nomor Kontak: ${contact || '(Tidak dicantumkan)'}
Target Pendengar: ${audience || 'Masyarakat umum'}
Gaya/Nada Iklan: ${tone || 'Persuasif'}

Buat 4 variasi durasi naskah siap baca TTS: 15 detik (~35 kata), 30 detik (~70 kata), 45 detik (~105 kata), dan 60 detik (~140 kata).`;

      const result = await generateTextWithFallback({
        contents: prompt,
        systemInstruction:
          'Anda adalah copywriter iklan radio profesional. Dilarang keras mengarang informasi faktual seperti harga, nomor telepon, atau alamat di luar input pengguna. Output naskah murni siap baca tanpa tanda kurung efek suara berlebihan.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            versions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  durationSec: { type: Type.INTEGER },
                  label: { type: Type.STRING },
                  script: { type: Type.STRING },
                  ctaLine: { type: Type.STRING },
                },
              },
            },
          },
        },
      });

      const parsed = parseJsonSafely(result.text) as Record<string, unknown>;
      res.json({ ...parsed, usedModel: result.usedModel, fallbackUsed: result.fallbackUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Voice Character Designer Prompt Optimizer
  app.post('/api/ai/voice-design', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }
    try {
      const {
        characterName,
        ageDescription,
        vocalCharacter,
        pitch,
        timbre,
        accent,
        tempo,
        personality,
        sampleText,
      } = req.body as Record<string, string>;

      const prompt = `Analisis deskripsi karakter suara berikut dan rekomendasikan konfigurasi Gemini TTS terbaik dari daftar voice resmi: ${OFFICIAL_GEMINI_VOICES.map((v) => `${v.id} (${v.gender}: ${v.character})`).join('; ')}.

Nama Karakter: ${characterName || 'Karakter Kustom'}
Usia Suara: ${ageDescription || 'Dewasa'}
Karakter Vokal: ${vocalCharacter || 'Hangat'}
Pitch: ${pitch || 'Sedang'}
Timbre: ${timbre || 'Halus'}
Aksen/Logat: ${accent || 'Indonesia netral'}
Tempo: ${tempo || 'Sedang'}
Kepribadian: ${personality || 'Ramah dan profesional'}

Hasilkan:
1. recommendedVoiceId (harus salah satu dari: ${OFFICIAL_GEMINI_VOICES.map((v) => v.id).join(', ')})
2. compiledStylePrompt (instruksi style bahasa Inggris ringkas namun detail untuk field speechMetadata.style Gemini TTS agar karakter suara terbentuk akurat)
3. personaSummary (ringkasan karakter dalam Bahasa Indonesia)
4. suggestedSampleText (jika pengguna belum mengisi contoh teks: "${sampleText || ''}")`;

      const result = await generateTextWithFallback({
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendedVoiceId: { type: Type.STRING },
            compiledStylePrompt: { type: Type.STRING },
            personaSummary: { type: Type.STRING },
            suggestedSampleText: { type: Type.STRING },
          },
        },
      });

      const parsed = parseJsonSafely(result.text) as Record<string, unknown>;
      res.json({ ...parsed, usedModel: result.usedModel, fallbackUsed: result.fallbackUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 8. Local Document Extraction for Audiobook (PDF, DOCX, TXT, MD, SRT)
  app.post('/api/documents/parse', async (req: Request, res: Response) => {
    try {
      const { filename, fileBase64 } = req.body as { filename: string; fileBase64: string };
      if (!filename || !fileBase64) {
        res.status(400).json({ error: 'Nama file dan data file wajib dikirim.' });
        return;
      }

      const ext = path.extname(filename).toLowerCase();
      const buffer = Buffer.from(fileBase64, 'base64');
      let extracted = '';

      if (ext === '.txt' || ext === '.md' || ext === '.srt') {
        extracted = buffer.toString('utf-8');
      } else if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer });
        extracted = result.value || '';
      } else if (ext === '.pdf') {
        const uint8 = new Uint8Array(buffer);
        const result = await extractText(uint8, { mergePages: true });
        extracted = Array.isArray(result.text) ? result.text.join('\n\n') : result.text || '';
      } else {
        res.status(400).json({ error: 'Format file belum didukung. Gunakan PDF, DOCX, TXT, atau Markdown.' });
        return;
      }

      // Clean whitespace & formatting while preserving chapter boundaries
      const cleaned = extracted
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      const chapters = detectChaptersLocally(cleaned, filename.replace(/\.[^.]+$/, ''));

      res.json({
        title: filename.replace(/\.[^.]+$/, ''),
        rawText: cleaned,
        totalChars: cleaned.length,
        chapters,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca dokumen.';
      res.status(500).json({ error: `Gagal mengekstrak dokumen: ${msg}` });
    }
  });

  // 9. Optional Gemini Chapter Structuring (only invoked when user explicitly approves sending text to Gemini)
  app.post('/api/ai/audiobook-structure', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }
    try {
      const { text, title } = req.body as { text: string; title?: string };
      if (!text?.trim()) {
        res.status(400).json({ error: 'Teks dokumen kosong.' });
        return;
      }

      // Split locally if huge so nothing is lost
      const chapters = detectChaptersLocally(text, title || 'Audiobook');
      res.json({ title: title || 'Audiobook', chapters });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 10. Video Voice-Over Scene Script Helper
  app.post('/api/ai/video-vo', async (req: Request, res: Response) => {
    if (!hasConfiguredApiKey()) {
      res.status(400).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }
    try {
      const { concept, sceneCount = 4, targetTotalSec = 60, language = 'Bahasa Indonesia' } = req.body as {
        concept: string;
        sceneCount?: number;
        targetTotalSec?: number;
        language?: string;
      };
      if (!concept?.trim()) {
        res.status(400).json({ error: 'Deskripsi konsep video wajib diisi.' });
        return;
      }

      const prompt = `Buat naskah voice over video terstruktur per adegan dalam ${language}.
Konsep Video: ${concept}
Jumlah Adegan: ${sceneCount}
Total Target Durasi: ${targetTotalSec} detik

Setiap adegan harus memiliki label adegan singkat, durasi target detik, dan teks narasi yang pas dibacakan dalam durasi tersebut.`;

      const result = await generateTextWithFallback({
        contents: prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  targetSec: { type: Type.INTEGER },
                  text: { type: Type.STRING },
                },
              },
            },
          },
        },
      });

      const parsed = parseJsonSafely(result.text) as Record<string, unknown>;
      res.json({ ...parsed, usedModel: result.usedModel, fallbackUsed: result.fallbackUsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vite dev middleware vs Production / cPanel static build
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isDevMode = process.env.NODE_ENV === 'development' || !fs.existsSync(distIndex);

  if (isDevMode && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output tidak ditemukan. Jalankan npm run build terlebih dahulu.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SUARA AI STUDIO server running at http://localhost:${PORT}`);
  });
}

function detectChaptersLocally(rawText: string, fallbackTitle: string) {
  const lines = rawText.split('\n');
  const chapterRegex = /^(bab\s+\d+|chapter\s+\d+|bagian\s+\d+|prolog|epilog|pendahuluan|penutup|#\s+.+)/i;
  const chapters: Array<{ id: string; title: string; content: string }> = [];

  let currentTitle = `${fallbackTitle} - Bagian 1`;
  let buffer: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (chapterRegex.test(trimmed) && trimmed.length < 120) {
      const accumulated = buffer.join('\n').trim();
      if (accumulated.length > 0) {
        chapters.push({
          id: `chap-${chapters.length + 1}`,
          title: currentTitle,
          content: accumulated,
        });
      }
      currentTitle = trimmed.replace(/^#+\s*/, '');
      buffer = [];
    } else {
      buffer.push(line);
    }
  }

  const remaining = buffer.join('\n').trim();
  if (remaining.length > 0) {
    chapters.push({
      id: `chap-${chapters.length + 1}`,
      title: chapters.length === 0 ? fallbackTitle : currentTitle,
      content: remaining,
    });
  }

  if (chapters.length === 0 && rawText.trim().length > 0) {
    chapters.push({
      id: 'chap-1',
      title: fallbackTitle,
      content: rawText.trim(),
    });
  }

  return chapters;
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
