import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Info,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
import type {
  AudioProject,
  DraftPresetPayload,
  OfficialVoice,
  StudioSettings,
  TtsModelInfo,
  VoiceCharacter,
} from '../types';
import {
  AUDIO_TAGS,
  EMOTIONS,
  INTONATION_OPTIONS,
  LANGUAGES,
  PAUSE_OPTIONS,
  PITCH_OPTIONS,
  SPEAKING_STYLES,
  SPEED_OPTIONS,
  formatAngkaID,
} from '../lib/constants';
import { generateTts, mergeServerWavs } from '../lib/api';
import { splitLongTextBySentences } from '../lib/audio';
import { AudioPlayerBar } from './AudioPlayerBar';

interface TextToSpeechViewProps {
  voices: OfficialVoice[];
  models: TtsModelInfo[];
  customCharacters: VoiceCharacter[];
  defaultSettings: StudioSettings;
  presetPayload?: DraftPresetPayload | null;
  editingProject?: AudioProject | null;
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNavigateVoiceLibrary: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

interface SegmentStatus {
  index: number;
  text: string;
  status: 'Menunggu' | 'Memproses' | 'Selesai' | 'Gagal';
  audioBase64?: string;
  error?: string;
}

export const TextToSpeechView: React.FC<TextToSpeechViewProps> = ({
  voices,
  models,
  customCharacters,
  defaultSettings,
  presetPayload,
  editingProject,
  onSaveProject,
  onOpenInEditor,
  onNavigateVoiceLibrary,
  onNotify,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const [projectId, setProjectId] = useState<string>('');
  const [title, setTitle] = useState('Narasi Studio Baru');
  const [script, setScript] = useState(
    'Selamat datang di Suara AI Studio. <breath> Ketik atau tempelkan naskah Anda di sini untuk menghasilkan suara manusia yang natural dan ekspresif.'
  );
  const [language, setLanguage] = useState(defaultSettings.defaultLanguage || 'Bahasa Indonesia');
  const [model, setModel] = useState(defaultSettings.defaultModel || 'gemini-3.8-flash-tts');
  const [voiceName, setVoiceName] = useState(defaultSettings.defaultVoice || 'Kore');
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>('');
  const [style, setStyle] = useState<string>('Natural');
  const [emotion, setEmotion] = useState<string>('Tenang');
  const [speed, setSpeed] = useState<string>('Normal');
  const [intonation, setIntonation] = useState<string>('Alami');
  const [pitch, setPitch] = useState<string>('Normal');
  const [pauseSetting, setPauseSetting] = useState<string>('Normal');
  const [pronunciationNote, setPronunciationNote] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isTagPreviewLoading, setIsTagPreviewLoading] = useState(false);
  const [audioBase64, setAudioBase64] = useState('');
  const [durationSec, setDurationSec] = useState(0);
  const [segments, setSegments] = useState<SegmentStatus[]>([]);
  const [isPausedPlayback, setIsPausedPlayback] = useState(false);
  const [showTagDirector, setShowTagDirector] = useState(true);

  useEffect(() => {
    if (editingProject) {
      setProjectId(editingProject.id);
      setTitle(editingProject.title);
      setScript(editingProject.script);
      setLanguage(editingProject.settings.language || 'Bahasa Indonesia');
      setModel(editingProject.model || 'gemini-3.8-flash-tts');
      setVoiceName(editingProject.voiceName || 'Kore');
      setSelectedCharacterId(editingProject.settings.voiceCharacterId || '');
      setStyle(editingProject.settings.style || 'Natural');
      setEmotion(editingProject.settings.emotion || 'Tenang');
      setSpeed(editingProject.settings.speed || 'Normal');
      setIntonation(editingProject.settings.intonation || 'Alami');
      setPitch(editingProject.settings.pitch || 'Normal');
      setPauseSetting(editingProject.settings.pauseSetting || 'Normal');
      setPronunciationNote(editingProject.settings.pronunciationNote || '');
      setAudioBase64(editingProject.audioBase64 || '');
      setDurationSec(editingProject.durationSec || 0);
      setSegments([]);
    }
  }, [editingProject]);

  useEffect(() => {
    if (!presetPayload) return;
    if (presetPayload.title) setTitle(presetPayload.title);
    if (presetPayload.script) setScript(presetPayload.script);
    if (presetPayload.voiceName) setVoiceName(presetPayload.voiceName);
    if (presetPayload.model) setModel(presetPayload.model);
    if (presetPayload.style) setStyle(presetPayload.style);
    if (presetPayload.emotion) setEmotion(presetPayload.emotion);
    if (presetPayload.language) setLanguage(presetPayload.language);
    if (presetPayload.voiceCharacterId !== undefined) {
      setSelectedCharacterId(presetPayload.voiceCharacterId);
    }
  }, [presetPayload]);

  const activeModelInfo = useMemo(
    () => models.find((m) => m.id === model) || models[0],
    [models, model]
  );

  const selectedCharacter = useMemo(
    () => customCharacters.find((c) => c.id === selectedCharacterId),
    [customCharacters, selectedCharacterId]
  );

  const chunkLimit = Math.min(1400, activeModelInfo?.maxRecommendedChars || 1400);
  const plannedChunks = useMemo(() => splitLongTextBySentences(script, chunkLimit), [script, chunkLimit]);

  const insertTagAtCursor = (tagText: string) => {
    const el = textareaRef.current;
    if (!el) {
      setScript((prev) => `${prev} ${tagText}`);
      return;
    }
    const start = el.selectionStart ?? script.length;
    const end = el.selectionEnd ?? script.length;
    const before = script.slice(0, start);
    const after = script.slice(end);
    const spacerBefore = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : '';
    const spacerAfter = after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n') ? ' ' : '';
    const next = `${before}${spacerBefore}${tagText}${spacerAfter}${after}`;
    setScript(next);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + spacerBefore.length + tagText.length + spacerAfter.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const buildCurrentProjectObject = (audio: string, dur: number, savedId?: string): AudioProject => {
    const now = Date.now();
    return {
      id: savedId || projectId || `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || 'Proyek Narasi Audio',
      category: 'tts',
      script,
      voiceName,
      model,
      style,
      emotion,
      settings: {
        language,
        voiceName,
        voiceCharacterId: selectedCharacterId || undefined,
        voiceCharacterPrompt: selectedCharacter?.compiledStylePrompt,
        style,
        emotion,
        speed,
        intonation,
        pitch,
        pauseSetting,
        pronunciationNote,
      },
      audioBase64: audio,
      mimeType: 'audio/wav',
      durationSec: dur,
      format: 'WAV',
      status: audio ? 'Selesai' : 'Draf',
      isFavorite: editingProject?.isFavorite ?? false,
      createdAt: editingProject?.createdAt ?? now,
      updatedAt: now,
    };
  };

  const handleGenerate = async () => {
    if (!script.trim()) {
      onNotify('warning', 'Naskah masih kosong', 'Masukkan teks yang ingin diubah menjadi suara.');
      return;
    }

    setIsGenerating(true);
    try {
      const chunks = splitLongTextBySentences(script, chunkLimit);

      if (chunks.length <= 1) {
        setSegments([]);
        const res = await generateTts({
          text: chunks[0] || script,
          model,
          voiceName: selectedCharacter?.baseVoiceId || voiceName,
          language,
          style,
          emotion,
          speed,
          intonation,
          pitch,
          pauseSetting,
          pronunciationNote,
          voiceCharacterPrompt: selectedCharacter?.compiledStylePrompt,
        });

        setAudioBase64(res.audioBase64);
        setDurationSec(res.durationSec);

        if (defaultSettings.autoSaveProjects) {
          const saved = buildCurrentProjectObject(res.audioBase64, res.durationSec);
          setProjectId(saved.id);
          await onSaveProject(saved);
        }
        onNotify(
          'success',
          'Audio berhasil dibuat',
          res.fallbackUsed
            ? `Durasi ${res.durationSec.toFixed(1)} dtk (${voiceName}). Model utama sibuk, dialihkan otomatis ke ${res.model}.`
            : `Durasi ${res.durationSec.toFixed(1)} detik dengan ${voiceName}.`
        );
      } else {
        // Long text multi-segment processing
        const initial: SegmentStatus[] = chunks.map((text, index) => ({
          index,
          text,
          status: 'Menunggu',
        }));
        setSegments(initial);

        const completed: SegmentStatus[] = [...initial];
        for (let i = 0; i < chunks.length; i++) {
          completed[i] = { ...completed[i], status: 'Memproses' };
          setSegments([...completed]);

          try {
            const res = await generateTts({
              text: chunks[i],
              model,
              voiceName: selectedCharacter?.baseVoiceId || voiceName,
              language,
              style,
              emotion,
              speed,
              intonation,
              pitch,
              pauseSetting,
              pronunciationNote,
              voiceCharacterPrompt: selectedCharacter?.compiledStylePrompt,
            });
            completed[i] = { ...completed[i], status: 'Selesai', audioBase64: res.audioBase64 };
          } catch (segErr) {
            completed[i] = {
              ...completed[i],
              status: 'Gagal',
              error: segErr instanceof Error ? segErr.message : 'Gagal',
            };
          }
          setSegments([...completed]);
        }

        const allDone = completed.every((s) => s.status === 'Selesai' && s.audioBase64);
        if (allDone) {
          const merged = await mergeServerWavs(
            completed.map((s) => ({ audioBase64: s.audioBase64!, gapAfterMs: 320 })),
            320
          );
          setAudioBase64(merged.audioBase64);
          setDurationSec(merged.durationSec);

          if (defaultSettings.autoSaveProjects) {
            const saved = buildCurrentProjectObject(merged.audioBase64, merged.durationSec);
            setProjectId(saved.id);
            await onSaveProject(saved);
          }
          onNotify(
            'success',
            `${chunks.length} segmen berhasil digabungkan`,
            `Total durasi ${merged.durationSec.toFixed(1)} detik.`
          );
        } else {
          onNotify(
            'warning',
            'Sebagian segmen gagal diproses',
            'Klik tombol Coba Ulang pada segmen yang gagal lalu gabungkan hasilnya.'
          );
        }
      }
    } catch (err) {
      onNotify('error', 'Gagal menghasilkan audio', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRetrySegment = async (segIndex: number) => {
    const target = segments[segIndex];
    if (!target) return;

    const updated = [...segments];
    updated[segIndex] = { ...target, status: 'Memproses', error: undefined };
    setSegments(updated);

    try {
      const res = await generateTts({
        text: target.text,
        model,
        voiceName: selectedCharacter?.baseVoiceId || voiceName,
        language,
        style,
        emotion,
        speed,
        intonation,
        pitch,
        pauseSetting,
        pronunciationNote,
        voiceCharacterPrompt: selectedCharacter?.compiledStylePrompt,
      });

      const next = [...updated];
      next[segIndex] = { ...target, status: 'Selesai', audioBase64: res.audioBase64 };
      setSegments(next);

      if (next.every((s) => s.status === 'Selesai' && s.audioBase64)) {
        const merged = await mergeServerWavs(
          next.map((s) => ({ audioBase64: s.audioBase64!, gapAfterMs: 320 })),
          320
        );
        setAudioBase64(merged.audioBase64);
        setDurationSec(merged.durationSec);
        onNotify('success', 'Seluruh segmen selesai dan digabungkan');
      }
    } catch (err) {
      const next = [...updated];
      next[segIndex] = {
        ...target,
        status: 'Gagal',
        error: err instanceof Error ? err.message : 'Gagal memproses segmen',
      };
      setSegments(next);
    }
  };

  const handlePreviewSelectedText = async () => {
    const el = textareaRef.current;
    const selectedText =
      el && el.selectionStart !== el.selectionEnd
        ? script.slice(el.selectionStart, el.selectionEnd).trim()
        : script.slice(0, 260).trim();

    if (!selectedText) {
      onNotify('warning', 'Tidak ada teks untuk preview');
      return;
    }

    setIsTagPreviewLoading(true);
    try {
      const res = await generateTts({
        text: selectedText,
        model,
        voiceName: selectedCharacter?.baseVoiceId || voiceName,
        language,
        style,
        emotion,
        speed,
        intonation,
        pitch,
        pauseSetting,
        pronunciationNote,
        voiceCharacterPrompt: selectedCharacter?.compiledStylePrompt,
      });

      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      const audio = new Audio(`data:audio/wav;base64,${res.audioBase64}`);
      previewAudioRef.current = audio;
      setIsPausedPlayback(false);
      audio.onended = () => setIsPausedPlayback(false);
      await audio.play();
      onNotify('info', 'Memutar preview cepat teks pilihan');
    } catch (err) {
      onNotify('error', 'Preview gagal', err instanceof Error ? err.message : undefined);
    } finally {
      setIsTagPreviewLoading(false);
    }
  };

  const handlePauseResumeQuickPreview = () => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play();
      setIsPausedPlayback(false);
    } else {
      audio.pause();
      setIsPausedPlayback(true);
    }
  };

  const handleSaveManually = async () => {
    const obj = buildCurrentProjectObject(audioBase64, durationSec);
    setProjectId(obj.id);
    await onSaveProject(obj);
    onNotify('success', 'Proyek berhasil disimpan ke Audio Library');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Text to Speech Studio</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Editor narasi suara profesional dengan kontrol gaya bicara, emosi, tag ekspresi, dan pemrosesan teks panjang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveManually}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan Proyek
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Menghasilkan Audio...
              </>
            ) : audioBase64 ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate Audio
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Generate Audio
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Script Editor + Audio Tag Director */}
        <div className="xl:col-span-8 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Proyek
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Narasi Dokumenter Nusantara"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Model Gemini TTS Aktif
                </label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.tier})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Audio Tag Director Panel */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowTagDirector((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <Tag className="w-3.5 h-3.5 text-sky-500" />
                  Audio Tag Director (Sisipkan di Posisi Kursor)
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeModelInfo?.supportsVocalTags
                    ? 'Didukung penuh oleh Gemini 3.8 Flash TTS'
                    : 'Model Flash-Lite otomatis membersihkan tag vokal kompleks'}
                </span>
              </div>

              {showTagDirector && (
                <>
                  <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-md px-3 py-2 border border-slate-200/80 dark:border-slate-800">
                    <Info className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                    <span>
                      Tag ekspresi berfungsi sebagai <strong>instruksi performa vokal</strong> (napas, tawa, jeda, bisikan), bukan kata yang harus dibacakan oleh penyiar.
                    </span>
                  </div>

                  <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5">
                    {AUDIO_TAGS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => insertTagAtCursor(item.tag)}
                        title={`${item.description} (${item.tag})`}
                        className="shrink-0 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap"
                      >
                        + {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Textarea */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Naskah Suara
                </label>
                <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatAngkaID(script.length)} karakter · {formatAngkaID(script.trim() ? script.trim().split(/\s+/).length : 0)} kata
                  {plannedChunks.length > 1 && ` · ${plannedChunks.length} segmen otomatis`}
                </div>
              </div>
              <textarea
                ref={textareaRef}
                rows={10}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="Tulis naskah yang akan dibacakan oleh Gemini TTS..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Quick Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePreviewSelectedText}
                  disabled={isTagPreviewLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {isTagPreviewLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-sky-500" />
                  )}
                  Preview Teks / Tag
                </button>

                {previewAudioRef.current && (
                  <button
                    type="button"
                    onClick={handlePauseResumeQuickPreview}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {isPausedPlayback ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {isPausedPlayback ? 'Resume Preview' : 'Pause Preview'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors disabled:opacity-60"
              >
                {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isGenerating ? 'Memproses Gemini TTS...' : 'Generate Suara Sekarang'}
              </button>
            </div>
          </div>

          {/* Long Text Segment Progress */}
          {segments.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Progres Pemrosesan Teks Panjang ({segments.filter((s) => s.status === 'Selesai').length}/{segments.length} Segmen)
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Pemecahan aman per batas kalimat
                </span>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {segments.map((seg) => (
                  <div
                    key={seg.index}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Segmen {seg.index + 1} · {seg.status}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{seg.text}</p>
                      {seg.error && <p className="text-xs text-rose-500 mt-0.5">{seg.error}</p>}
                    </div>

                    <div className="shrink-0">
                      {seg.status === 'Selesai' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                      {seg.status === 'Memproses' && <Loader2 className="w-4 h-4 animate-spin text-sky-500" />}
                      {seg.status === 'Gagal' && (
                        <button
                          type="button"
                          onClick={() => handleRetrySegment(seg.index)}
                          className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium"
                        >
                          Coba Ulang
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Output Audio Player */}
          {audioBase64 && (
            <AudioPlayerBar
              title={title}
              audioBase64={audioBase64}
              script={script}
              subtitle={`${voiceName} · ${style} · ${emotion} · ${model}`}
              metadata={{
                voiceName,
                model,
                style,
                emotion,
                language,
                speed,
                intonation,
                pitch,
              }}
              onOpenInEditor={() => {
                const proj = buildCurrentProjectObject(audioBase64, durationSec);
                onOpenInEditor(proj);
              }}
            />
          )}
        </div>

        {/* Right: Voice & Performance Controls Panel */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-500" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Pengaturan Suara & Gaya</h2>
              </div>
              <button
                type="button"
                onClick={onNavigateVoiceLibrary}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                Jelajahi Suara
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Bahasa</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Pilihan Suara Resmi Gemini
              </label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender} · {v.character})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Karakter Suara Kustom (Opsional)
              </label>
              <select
                value={selectedCharacterId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedCharacterId(id);
                  const found = customCharacters.find((c) => c.id === id);
                  if (found) {
                    setVoiceName(found.baseVoiceId);
                    setModel('gemini-3.8-flash-tts');
                  }
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">-- Gunakan Suara Bawaan Standar --</option>
                {customCharacters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Basis: {c.baseVoiceId})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Gaya Bicara
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {SPEAKING_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Emosi</label>
                <select
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {EMOTIONS.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kecepatan
                </label>
                <select
                  value={speed}
                  onChange={(e) => setSpeed(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {SPEED_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Intonasi
                </label>
                <select
                  value={intonation}
                  onChange={(e) => setIntonation(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {INTONATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pitch (Arahan)
                </label>
                <select
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {PITCH_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pengaturan Jeda
                </label>
                <select
                  value={pauseSetting}
                  onChange={(e) => setPauseSetting(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {PAUSE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Instruksi Pengucapan Khusus
              </label>
              <textarea
                rows={3}
                value={pronunciationNote}
                onChange={(e) => setPronunciationNote(e.target.value)}
                placeholder="Contoh: Ucapkan kata 'AI' sebagai 'e-ai', tekankan nama merek dengan jelas..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Dikirim terpisah melalui speechMetadata.style sehingga tidak dibacakan sebagai naskah.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
