import type { GeminiStatusResponse } from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export async function fetchGeminiStatus(force = false): Promise<GeminiStatusResponse> {
  const res = await fetch(`/api/gemini/status${force ? '?force=true' : ''}`);
  if (!res.ok) {
    throw new Error('Gagal memeriksa status koneksi Gemini API.');
  }
  return (await res.json()) as GeminiStatusResponse;
}

export interface GenerateTtsRequest {
  text: string;
  model: string;
  voiceName: string;
  language: string;
  style: string;
  emotion: string;
  speed?: string;
  intonation?: string;
  pitch?: string;
  pauseSetting?: string;
  pronunciationNote?: string;
  voiceCharacterPrompt?: string;
}

export interface GenerateTtsResponse {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  model: string;
  voiceName: string;
  fallbackUsed?: boolean;
  requestedModel?: string;
}

export function generateTts(payload: GenerateTtsRequest): Promise<GenerateTtsResponse> {
  return postJson<GenerateTtsResponse>('/api/tts/generate', payload);
}

export interface MultiSpeakerRequest {
  speakers: Array<{
    name: string;
    voiceName: string;
    style: string;
    character: string;
    language: string;
    emotion: string;
  }>;
  turns: Array<{
    speaker: string;
    text: string;
    emotion: string;
    pauseAfterMs: number;
  }>;
  defaultGapMs?: number;
  preferNativeDualSpeaker?: boolean;
}

export interface MultiSpeakerResponse {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  mode: 'native-dual-speaker' | 'per-turn-merged';
  model: string;
  fallbackUsed?: boolean;
  turnAudios?: Array<{ audioBase64: string; durationSec: number }>;
}

export function generateMultiSpeakerTts(payload: MultiSpeakerRequest): Promise<MultiSpeakerResponse> {
  return postJson<MultiSpeakerResponse>('/api/tts/multi-speaker', payload);
}

export function mergeServerWavs(
  segments: Array<{ audioBase64: string; gapAfterMs?: number }>,
  defaultGapMs = 250
): Promise<{ audioBase64: string; mimeType: string; durationSec: number }> {
  return postJson('/api/tts/merge', { segments, defaultGapMs });
}

export interface PodcastDraftResponse {
  idea: string;
  finalTitle: string;
  openingNote: string;
  transitionsNote: string;
  conclusionNote: string;
  closingNote: string;
  usedModel?: string;
  fallbackUsed?: boolean;
  turns: Array<{
    section: string;
    speaker: string;
    emotion: string;
    text: string;
  }>;
}

export function generatePodcastDraft(payload: {
  title: string;
  topic: string;
  targetDurationMin: number;
  speakerCount: number;
  speakerProfiles: Array<{ name: string; role: string }>;
  discussionStyle: string;
  audience: string;
  language: string;
  formality: string;
  preset: string;
}): Promise<PodcastDraftResponse> {
  return postJson('/api/ai/podcast', payload);
}

export interface AdDraftResponse {
  usedModel?: string;
  fallbackUsed?: boolean;
  versions: Array<{
    durationSec: number;
    label: string;
    script: string;
    ctaLine: string;
  }>;
}

export function generateAdDrafts(payload: {
  adType: string;
  businessName: string;
  productName: string;
  highlights: string;
  price: string;
  promo: string;
  address: string;
  contact: string;
  audience: string;
  tone: string;
}): Promise<AdDraftResponse> {
  return postJson('/api/ai/ads', payload);
}

export function generateVoiceDesignProfile(payload: {
  characterName: string;
  ageDescription: string;
  vocalCharacter: string;
  pitch: string;
  timbre: string;
  accent: string;
  tempo: string;
  personality: string;
  sampleText: string;
}): Promise<{
  recommendedVoiceId: string;
  compiledStylePrompt: string;
  personaSummary: string;
  suggestedSampleText: string;
  usedModel?: string;
  fallbackUsed?: boolean;
}> {
  return postJson('/api/ai/voice-design', payload);
}

export function parseDocumentLocally(payload: {
  filename: string;
  fileBase64: string;
}): Promise<{
  title: string;
  rawText: string;
  totalChars: number;
  chapters: Array<{ id: string; title: string; content: string }>;
}> {
  return postJson('/api/documents/parse', payload);
}

export function generateVideoVoScenes(payload: {
  concept: string;
  sceneCount: number;
  targetTotalSec: number;
  language: string;
}): Promise<{
  scenes: Array<{ title: string; targetSec: number; text: string }>;
  usedModel?: string;
  fallbackUsed?: boolean;
}> {
  return postJson('/api/ai/video-vo', payload);
}
