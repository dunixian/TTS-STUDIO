export type NavSection =
  | 'dashboard'
  | 'tts'
  | 'voice-library'
  | 'multispeaker'
  | 'podcast'
  | 'audiobook'
  | 'ads'
  | 'voice-designer'
  | 'video-vo'
  | 'audio-editor'
  | 'library'
  | 'templates'
  | 'settings';

export type ProjectCategory =
  | 'tts'
  | 'multispeaker'
  | 'podcast'
  | 'audiobook'
  | 'ads'
  | 'video-vo'
  | 'audio-editor';

export interface TtsModelInfo {
  id: string;
  name: string;
  tier: string;
  supportsMultiSpeaker: boolean;
  supportsVoiceDesign: boolean;
  supportsVocalTags: boolean;
  maxRecommendedChars: number;
  description: string;
}

export interface OfficialVoice {
  id: string;
  name: string;
  gender: 'Pria' | 'Wanita';
  categories: string[];
  character: string;
  description: string;
  supportedLanguages: string[];
  recommendedFor: string[];
}

export type StudioTheme = 'studio-dark' | 'studio-light' | 'midnight-amber' | 'emerald-broadcast';

export interface GeminiStatusResponse {
  connected: boolean;
  apiKeyConfigured: boolean;
  availableTtsModels: TtsModelInfo[];
  availableTextModels?: string[];
  activeTextModel: string;
  discoveredModelNames: string[];
  voices: OfficialVoice[];
  errorMessage?: string;
}

export interface VoiceCharacter {
  id: string;
  name: string;
  baseVoiceId: string;
  ageDescription: string;
  vocalCharacter: string;
  pitch: string;
  timbre: string;
  accent: string;
  tempo: string;
  personality: string;
  compiledStylePrompt: string;
  sampleText: string;
  previewAudioBase64?: string;
  createdAt: number;
}

export interface AudioProjectSettings {
  language: string;
  voiceName: string;
  voiceCharacterId?: string;
  voiceCharacterPrompt?: string;
  style: string;
  emotion: string;
  speed: string;
  intonation: string;
  pitch: string;
  pauseSetting: string;
  pronunciationNote: string;
}

export interface AudioProject {
  id: string;
  title: string;
  category: ProjectCategory;
  script: string;
  voiceName: string;
  model: string;
  style: string;
  emotion?: string;
  settings: AudioProjectSettings;
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  format: 'WAV';
  status: 'Selesai' | 'Draf';
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface ActivityEntry {
  id: string;
  action: string;
  detail: string;
  category: ProjectCategory | 'system' | 'voice-designer';
  timestamp: number;
}

export interface StudioSettings {
  theme: StudioTheme;
  defaultModel: string;
  defaultVoice: string;
  defaultLanguage: string;
  defaultExportFormat: 'WAV' | 'PCM';
  autoSaveProjects: boolean;
}

export interface StudioTemplate {
  id: string;
  title: string;
  categoryLabel: string;
  targetSection: 'tts' | 'multispeaker' | 'podcast' | 'ads';
  description: string;
  voiceName: string;
  model: string;
  style: string;
  emotion: string;
  language: string;
  sampleScript: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface MultiSpeakerCharacter {
  id: string;
  name: string;
  voiceName: string;
  style: string;
  character: string;
  language: string;
  emotion: string;
}

export interface DialogueTurn {
  id: string;
  speaker: string;
  text: string;
  emotion: string;
  pauseAfterMs: number;
  audioBase64?: string;
  durationSec?: number;
}

export interface DraftPresetPayload {
  title?: string;
  script?: string;
  voiceName?: string;
  model?: string;
  style?: string;
  emotion?: string;
  language?: string;
  voiceCharacterId?: string;
  voiceCharacterPrompt?: string;
  openProjectId?: string;
}
