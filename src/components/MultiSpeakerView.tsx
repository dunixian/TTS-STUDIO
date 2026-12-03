import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Info,
  Loader2,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AudioProject,
  DialogueTurn,
  MultiSpeakerCharacter,
  OfficialVoice,
  VoiceCharacter,
} from '../types';
import { AUDIO_TAGS, EMOTIONS, LANGUAGES, SPEAKING_STYLES } from '../lib/constants';
import { generateMultiSpeakerTts, generateTts, mergeServerWavs } from '../lib/api';
import { AudioPlayerBar } from './AudioPlayerBar';

interface MultiSpeakerViewProps {
  voices: OfficialVoice[];
  customCharacters: VoiceCharacter[];
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const MultiSpeakerView: React.FC<MultiSpeakerViewProps> = ({
  voices,
  customCharacters,
  onSaveProject,
  onOpenInEditor,
  onNotify,
}) => {
  const [title, setTitle] = useState('Dialog Multi-Speaker Studio');
  const [speakers, setSpeakers] = useState<MultiSpeakerCharacter[]>([
    {
      id: 'sp-1',
      name: 'HOST',
      voiceName: 'Puck',
      style: 'Conversational',
      character: 'Pembawa acara podcast yang ramah dan antusias',
      language: 'Bahasa Indonesia',
      emotion: 'Antusias',
    },
    {
      id: 'sp-2',
      name: 'GUEST',
      voiceName: 'Kore',
      style: 'Professional',
      character: 'Narasumber ahli yang tenang dan informatif',
      language: 'Bahasa Indonesia',
      emotion: 'Meyakinkan',
    },
  ]);

  const [turns, setTurns] = useState<DialogueTurn[]>([
    {
      id: 'turn-1',
      speaker: 'HOST',
      text: 'Selamat datang di podcast hari ini! <breath> Senang sekali bisa berdiskusi langsung.',
      emotion: 'Antusias',
      pauseAfterMs: 300,
    },
    {
      id: 'turn-2',
      speaker: 'GUEST',
      text: 'Terima kasih, |yeah| senang sekali bisa hadir dan berbagi pengalaman di sini.',
      emotion: 'Bahagia',
      pauseAfterMs: 350,
    },
    {
      id: 'turn-3',
      speaker: 'HOST',
      text: 'Hari ini kita akan membahas bagaimana teknologi AI mengubah cara kreator memproduksi audio.',
      emotion: 'Semangat',
      pauseAfterMs: 300,
    },
  ]);

  const [defaultGapMs, setDefaultGapMs] = useState(300);
  const [useNativeDualSpeaker, setUseNativeDualSpeaker] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingTurnId, setLoadingTurnId] = useState<string | null>(null);
  const [masterAudioBase64, setMasterAudioBase64] = useState('');
  const [durationSec, setDurationSec] = useState(0);

  const addSpeaker = () => {
    const idx = speakers.length + 1;
    const defaultVoice = voices[(idx - 1) % voices.length]?.id || 'Kore';
    setSpeakers((prev) => [
      ...prev,
      {
        id: `sp-${Date.now()}`,
        name: `PEMBICARA ${idx}`,
        voiceName: defaultVoice,
        style: 'Natural',
        character: 'Karakter suara tambahan',
        language: 'Bahasa Indonesia',
        emotion: 'Tenang',
      },
    ]);
  };

  const removeSpeaker = (id: string) => {
    if (speakers.length <= 1) {
      onNotify('warning', 'Minimal 1 pembicara diperlukan');
      return;
    }
    const target = speakers.find((s) => s.id === id);
    const remaining = speakers.filter((s) => s.id !== id);
    setSpeakers(remaining);
    if (target) {
      setTurns((prev) =>
        prev.map((t) => (t.speaker === target.name ? { ...t, speaker: remaining[0].name } : t))
      );
    }
  };

  const updateSpeaker = (id: string, patch: Partial<MultiSpeakerCharacter>) => {
    setSpeakers((prev) => {
      const old = prev.find((s) => s.id === id);
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      if (old && patch.name && patch.name !== old.name) {
        setTurns((tPrev) =>
          tPrev.map((t) => (t.speaker === old.name ? { ...t, speaker: patch.name! } : t))
        );
      }
      return next;
    });
  };

  const addTurn = () => {
    const lastSpeaker = turns[turns.length - 1]?.speaker;
    const nextSpeaker =
      speakers.find((s) => s.name !== lastSpeaker)?.name || speakers[0]?.name || 'HOST';
    setTurns((prev) => [
      ...prev,
      {
        id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        speaker: nextSpeaker,
        text: '',
        emotion: 'Natural',
        pauseAfterMs: defaultGapMs,
      },
    ]);
  };

  const moveTurn = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= turns.length) return;
    const next = [...turns];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setTurns(next);
  };

  const handleGenerateTurn = async (turn: DialogueTurn) => {
    if (!turn.text.trim()) {
      onNotify('warning', 'Teks dialog masih kosong');
      return;
    }
    const sp = speakers.find((s) => s.name === turn.speaker) || speakers[0];
    setLoadingTurnId(turn.id);
    try {
      const res = await generateTts({
        text: turn.text,
        model: 'gemini-3.8-flash-tts',
        voiceName: sp.voiceName,
        language: sp.language,
        style: sp.style,
        emotion: turn.emotion || sp.emotion,
        voiceCharacterPrompt: sp.character,
      });

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turn.id ? { ...t, audioBase64: res.audioBase64, durationSec: res.durationSec } : t
        )
      );

      const audio = new Audio(`data:audio/wav;base64,${res.audioBase64}`);
      await audio.play();
      onNotify('success', `Dialog ${sp.name} berhasil diproses`);
    } catch (err) {
      onNotify('error', 'Gagal memproses bagian dialog', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingTurnId(null);
    }
  };

  const handleMergeIndividualTurns = async () => {
    const readyTurns = turns.filter((t) => t.audioBase64);
    if (readyTurns.length === 0) {
      onNotify('warning', 'Belum ada bagian dialog yang di-generate');
      return;
    }
    setIsGenerating(true);
    try {
      const merged = await mergeServerWavs(
        readyTurns.map((t) => ({ audioBase64: t.audioBase64!, gapAfterMs: t.pauseAfterMs })),
        defaultGapMs
      );
      setMasterAudioBase64(merged.audioBase64);
      setDurationSec(merged.durationSec);
      onNotify('success', 'Segmen dialog berhasil digabungkan menjadi satu audio');
    } catch (err) {
      onNotify('error', 'Gagal menggabungkan segmen', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateAll = async () => {
    const validTurns = turns.filter((t) => t.text.trim().length > 0);
    if (validTurns.length === 0) {
      onNotify('warning', 'Isi minimal satu baris dialog sebelum generate');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await generateMultiSpeakerTts({
        speakers: speakers.map((s) => ({
          name: s.name,
          voiceName: s.voiceName,
          style: s.style,
          character: s.character,
          language: s.language,
          emotion: s.emotion,
        })),
        turns: validTurns.map((t) => ({
          speaker: t.speaker,
          text: t.text,
          emotion: t.emotion,
          pauseAfterMs: t.pauseAfterMs,
        })),
        defaultGapMs,
        preferNativeDualSpeaker: useNativeDualSpeaker && speakers.length === 2,
      });

      setMasterAudioBase64(res.audioBase64);
      setDurationSec(res.durationSec);

      if (res.turnAudios && res.turnAudios.length === validTurns.length) {
        let idx = 0;
        setTurns((prev) =>
          prev.map((t) => {
            if (!t.text.trim()) return t;
            const info = res.turnAudios![idx++];
            return info ? { ...t, audioBase64: info.audioBase64, durationSec: info.durationSec } : t;
          })
        );
      }

      const project = buildProject(res.audioBase64, res.durationSec);
      await onSaveProject(project);
      onNotify(
        'success',
        'Dialog Multi-Speaker selesai dibuat',
        res.fallbackUsed
          ? `Dialihkan otomatis ke jalur ${res.model} (${res.mode === 'native-dual-speaker' ? 'Native' : 'Per-Giliran'}) agar tetap lancar.`
          : res.mode === 'native-dual-speaker'
            ? 'Diproses dengan konfigurasi Multi-Speaker resmi Gemini 3.8 Flash TTS.'
            : 'Diproses per giliran dan digabungkan secara presisi (PCM 24kHz).'
      );
    } catch (err) {
      onNotify('error', 'Gagal membuat dialog multi-speaker', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGenerating(false);
    }
  };

  const buildProject = (audio: string, dur: number): AudioProject => {
    const now = Date.now();
    const compiledScript = turns.map((t) => `${t.speaker}:\n${t.text}`).join('\n\n');
    return {
      id: `ms-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || 'Dialog Multi-Speaker',
      category: 'multispeaker',
      script: compiledScript,
      voiceName: speakers.map((s) => s.voiceName).join(', '),
      model: 'gemini-3.8-flash-tts',
      style: 'Multi-Speaker Dialogue',
      settings: {
        language: speakers[0]?.language || 'Bahasa Indonesia',
        voiceName: speakers[0]?.voiceName || 'Puck',
        style: 'Conversational',
        emotion: 'Natural',
        speed: 'Normal',
        intonation: 'Alami',
        pitch: 'Normal',
        pauseSetting: `${defaultGapMs}ms`,
        pronunciationNote: '',
      },
      audioBase64: audio,
      mimeType: 'audio/wav',
      durationSec: dur,
      format: 'WAV',
      status: audio ? 'Selesai' : 'Draf',
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
      metadata: { speakers, turns },
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Multi-Speaker Dialogue Studio</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Rancang percakapan dua hingga banyak karakter dalam linimasa dialog interaktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              await onSaveProject(buildProject(masterAudioBase64, durationSec));
              onNotify('success', 'Proyek dialog disimpan ke Audio Library');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Save className="w-3.5 h-3.5" />
            Simpan
          </button>

          <button
            type="button"
            onClick={handleGenerateAll}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-60"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isGenerating ? 'Menghasilkan Dialog...' : 'Generate Semua Dialog'}
          </button>
        </div>
      </div>

      {/* Project Title & Mode Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Judul Proyek Dialog
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Jeda Default Antargiliran (ms)
          </label>
          <input
            type="number"
            min={0}
            max={3000}
            step={50}
            value={defaultGapMs}
            onChange={(e) => setDefaultGapMs(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pb-1">
          <input
            id="native-dual"
            type="checkbox"
            checked={useNativeDualSpeaker && speakers.length === 2}
            disabled={speakers.length !== 2}
            onChange={(e) => setUseNativeDualSpeaker(e.target.checked)}
            className="accent-sky-500"
          />
          <label htmlFor="native-dual" className="cursor-pointer">
            Gunakan Multi-Speaker Native Gemini (khusus 2 pembicara)
          </label>
        </div>
      </div>

      {speakers.length > 2 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/30 p-3.5 text-xs text-sky-900 dark:text-sky-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-500" />
          <span>
            Mode native Gemini TTS mendukung 2 pembicara per panggilan. Karena Anda menggunakan <strong>{speakers.length} karakter</strong>, SUARA AI STUDIO otomatis melakukan sintesis per giliran lalu menggabungkan seluruh stream PCM 24kHz menjadi satu file WAV mulus.
          </span>
        </div>
      )}

      {/* Characters Manager */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Karakter Pembicara ({speakers.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={addSpeaker}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Karakter
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {speakers.map((sp) => (
            <div
              key={sp.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={sp.name}
                  onChange={(e) => updateSpeaker(sp.id, { name: e.target.value.toUpperCase() })}
                  className="font-semibold text-sm bg-transparent border-b border-slate-200 dark:border-slate-700 focus:border-sky-500 outline-none text-slate-900 dark:text-white w-full"
                  placeholder="NAMA PEMBICARA"
                />
                <button
                  type="button"
                  onClick={() => removeSpeaker(sp.id)}
                  className="text-slate-400 hover:text-rose-500 p-1"
                  title="Hapus karakter"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Suara</label>
                  <select
                    value={sp.voiceName}
                    onChange={(e) => updateSpeaker(sp.id, { voiceName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Gaya</label>
                  <select
                    value={sp.style}
                    onChange={(e) => updateSpeaker(sp.id, { style: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {SPEAKING_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Emosi Default</label>
                  <select
                    value={sp.emotion}
                    onChange={(e) => updateSpeaker(sp.id, { emotion: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {EMOTIONS.map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Bahasa</label>
                  <select
                    value={sp.language}
                    onChange={(e) => updateSpeaker(sp.id, { language: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Deskripsi Karakter / Persona</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={sp.character}
                    onChange={(e) => updateSpeaker(sp.id, { character: e.target.value })}
                    placeholder="Contoh: Hangat, cerdas, santai..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  {customCharacters.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const found = customCharacters.find((c) => c.id === e.target.value);
                        if (found) {
                          updateSpeaker(sp.id, {
                            voiceName: found.baseVoiceId,
                            character: found.compiledStylePrompt,
                          });
                        }
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs"
                      title="Muat dari Karakter Kustom"
                    >
                      <option value="">Kustom</option>
                      {customCharacters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dialogue Timeline */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Linimasa Percakapan ({turns.length} Giliran)
          </h2>
          <div className="flex items-center gap-2">
            {turns.some((t) => t.audioBase64) && (
              <button
                type="button"
                onClick={handleMergeIndividualTurns}
                disabled={isGenerating}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Gabungkan Bagian yang Sudah Jadi
              </button>
            )}
            <button
              type="button"
              onClick={addTurn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-slate-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Dialog
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {turns.map((turn, idx) => (
            <div
              key={turn.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">#{idx + 1}</span>
                  <select
                    value={turn.speaker}
                    onChange={(e) =>
                      setTurns((prev) =>
                        prev.map((t) => (t.id === turn.id ? { ...t, speaker: e.target.value } : t))
                      )
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {speakers.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.voiceName})
                      </option>
                    ))}
                  </select>

                  <select
                    value={turn.emotion}
                    onChange={(e) =>
                      setTurns((prev) =>
                        prev.map((t) => (t.id === turn.id ? { ...t, emotion: e.target.value } : t))
                      )
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
                  >
                    {EMOTIONS.map((em) => (
                      <option key={em} value={em}>
                        Emosi: {em}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <span>Jeda:</span>
                    <input
                      type="number"
                      min={0}
                      max={3000}
                      step={50}
                      value={turn.pauseAfterMs}
                      onChange={(e) =>
                        setTurns((prev) =>
                          prev.map((t) =>
                            t.id === turn.id ? { ...t, pauseAfterMs: Number(e.target.value) } : t
                          )
                        )
                      }
                      className="w-16 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                    />
                    <span>ms</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleGenerateTurn(turn)}
                    disabled={loadingTurnId === turn.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Generate & Preview bagian ini"
                  >
                    {loadingTurnId === turn.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-sky-500" />
                    )}
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTurn(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                    title="Naikkan urutan"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTurn(idx, 1)}
                    disabled={idx === turns.length - 1}
                    className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                    title="Turunkan urutan"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTurns((prev) => prev.filter((t) => t.id !== turn.id))}
                    disabled={turns.length <= 1}
                    className="p-1.5 rounded text-slate-400 hover:text-rose-500 disabled:opacity-30"
                    title="Hapus dialog"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={turn.text}
                onChange={(e) =>
                  setTurns((prev) =>
                    prev.map((t) => (t.id === turn.id ? { ...t, text: e.target.value } : t))
                  )
                }
                placeholder={`Tulis dialog untuk ${turn.speaker}...`}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1">Tag cepat:</span>
                {AUDIO_TAGS.slice(3, 10).map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      setTurns((prev) =>
                        prev.map((t) =>
                          t.id === turn.id ? { ...t, text: `${t.text} ${tag.tag}`.trim() } : t
                        )
                      )
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:border-sky-500"
                  >
                    + {tag.label}
                  </button>
                ))}
                {turn.durationSec !== undefined && (
                  <span className="ml-auto text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    Terproses: {turn.durationSec.toFixed(1)} dtk
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {masterAudioBase64 && (
        <AudioPlayerBar
          title={title}
          audioBase64={masterAudioBase64}
          script={turns.map((t) => `${t.speaker}: ${t.text}`).join('\n\n')}
          subtitle={`Multi-Speaker · ${speakers.map((s) => `${s.name} (${s.voiceName})`).join(' · ')}`}
          onOpenInEditor={() => onOpenInEditor(buildProject(masterAudioBase64, durationSec))}
        />
      )}
    </div>
  );
};
