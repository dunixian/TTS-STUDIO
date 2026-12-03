import React, { useState } from 'react';
import {
  FileText,
  Film,
  Info,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AudioProject, OfficialVoice } from '../types';
import { SPEAKING_STYLES, formatDurasi } from '../lib/constants';
import { generateTts, generateVideoVoScenes, mergeServerWavs } from '../lib/api';
import { AudioPlayerBar } from './AudioPlayerBar';

interface VideoVoiceOverViewProps {
  voices: OfficialVoice[];
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

interface SceneSegment {
  id: string;
  title: string;
  targetSec: number;
  pauseAfterMs: number;
  text: string;
  audioBase64?: string;
  durationSec?: number;
}

function parseSrtToScenes(srtContent: string): SceneSegment[] {
  const blocks = srtContent.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  const scenes: SceneSegment[] = [];

  const toSeconds = (tc: string) => {
    const m = tc.match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n').map((l) => l.trim());
    if (lines.length < 2) continue;
    const tcLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (tcLineIdx === -1) continue;

    const [startStr, endStr] = lines[tcLineIdx].split('-->').map((s) => s.trim());
    const startSec = toSeconds(startStr);
    const endSec = toSeconds(endStr);
    const text = lines.slice(tcLineIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;

    scenes.push({
      id: `srt-${i + 1}`,
      title: `Segmen ${scenes.length + 1} (${startStr.slice(0, 8)})`,
      targetSec: Math.max(1, Math.round(endSec - startSec)),
      pauseAfterMs: 300,
      text,
    });
  }

  return scenes;
}

export const VideoVoiceOverView: React.FC<VideoVoiceOverViewProps> = ({
  voices,
  onSaveProject,
  onOpenInEditor,
  onNotify,
}) => {
  const [title, setTitle] = useState('Narasi Video Promosi');
  const [voiceName, setVoiceName] = useState('Kore');
  const [style, setStyle] = useState('Documentary');
  const [concept, setConcept] = useState('');
  const [attachedVideoName, setAttachedVideoName] = useState('');
  const [scenes, setScenes] = useState<SceneSegment[]>([
    {
      id: 'sc-1',
      title: 'Adegan 1: Pembuka Visual',
      targetSec: 10,
      pauseAfterMs: 400,
      text: 'Setiap pagi dimulai dengan secangkir semangat baru untuk melangkah lebih jauh.',
    },
    {
      id: 'sc-2',
      title: 'Adegan 2: Solusi Utama',
      targetSec: 12,
      pauseAfterMs: 400,
      text: 'Hadir dengan desain ringkas dan performa andal untuk mendukung aktivitas Anda sepanjang hari.',
    },
  ]);

  const [isDrafting, setIsDrafting] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [loadingSceneId, setLoadingSceneId] = useState<string | null>(null);
  const [masterAudioBase64, setMasterAudioBase64] = useState('');
  const [masterDurationSec, setMasterDurationSec] = useState(0);

  const handleSrtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseSrtToScenes(text);
    if (parsed.length === 0) {
      onNotify('warning', 'Format SRT tidak terbaca', 'Pastikan file SRT memiliki timestamp dan teks subtitle.');
    } else {
      setScenes(parsed);
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      onNotify('success', `${parsed.length} segmen subtitle SRT dimuat`);
    }
    e.target.value = '';
  };

  const handleDraftScenes = async () => {
    if (!concept.trim()) {
      onNotify('warning', 'Isi deskripsi konsep video terlebih dahulu');
      return;
    }
    setIsDrafting(true);
    try {
      const res = await generateVideoVoScenes({
        concept,
        sceneCount: 4,
        targetTotalSec: 45,
        language: 'Bahasa Indonesia',
      });
      if (res.scenes?.length) {
        setScenes(
          res.scenes.map((s, idx) => ({
            id: `sc-${Date.now()}-${idx}`,
            title: s.title,
            targetSec: s.targetSec || 10,
            pauseAfterMs: 350,
            text: s.text,
          }))
        );
        onNotify(
          'success',
          'Naskah adegan video berhasil disusun',
          res.fallbackUsed ? `Dialihkan otomatis ke model ${res.usedModel}.` : undefined
        );
      }
    } catch (err) {
      onNotify('error', 'Gagal membuat naskah adegan', err instanceof Error ? err.message : undefined);
    } finally {
      setIsDrafting(false);
    }
  };

  const handlePreviewScene = async (sc: SceneSegment) => {
    if (!sc.text.trim()) {
      onNotify('warning', 'Teks adegan kosong');
      return;
    }
    setLoadingSceneId(sc.id);
    try {
      const res = await generateTts({
        text: sc.text,
        model: 'gemini-3.8-flash-lite-tts',
        voiceName,
        language: 'Bahasa Indonesia',
        style,
        emotion: 'Meyakinkan',
      });
      setScenes((prev) =>
        prev.map((item) =>
          item.id === sc.id ? { ...item, audioBase64: res.audioBase64, durationSec: res.durationSec } : item
        )
      );
      new Audio(`data:audio/wav;base64,${res.audioBase64}`).play();
    } catch (err) {
      onNotify('error', 'Gagal memproses segmen', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingSceneId(null);
    }
  };

  const handleGenerateAllAndMerge = async () => {
    const valid = scenes.filter((s) => s.text.trim());
    if (valid.length === 0) {
      onNotify('warning', 'Tambahkan minimal 1 adegan berisi naskah');
      return;
    }

    setIsGeneratingAll(true);
    try {
      const updated = [...scenes];
      for (let i = 0; i < updated.length; i++) {
        if (!updated[i].text.trim()) continue;
        const res = await generateTts({
          text: updated[i].text,
          model: 'gemini-3.8-flash-lite-tts',
          voiceName,
          language: 'Bahasa Indonesia',
          style,
          emotion: 'Meyakinkan',
        });
        updated[i] = { ...updated[i], audioBase64: res.audioBase64, durationSec: res.durationSec };
        setScenes([...updated]);
      }

      const ready = updated.filter((s) => s.audioBase64);
      const merged = await mergeServerWavs(
        ready.map((s) => ({ audioBase64: s.audioBase64!, gapAfterMs: s.pauseAfterMs })),
        350
      );
      setMasterAudioBase64(merged.audioBase64);
      setMasterDurationSec(merged.durationSec);
      await onSaveProject(buildProject(merged.audioBase64, merged.durationSec, updated));
      onNotify('success', 'Seluruh segmen voice over berhasil digabungkan ke WAV');
    } catch (err) {
      onNotify('error', 'Gagal menghasilkan voice over video', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const buildProject = (audio: string, dur: number, scList: SceneSegment[]): AudioProject => {
    const now = Date.now();
    return {
      id: `vo-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title || 'Video Voice Over',
      category: 'video-vo',
      script: scList.map((s, i) => `[${i + 1}. ${s.title} - ${s.targetSec}s]\n${s.text}`).join('\n\n'),
      voiceName,
      model: 'gemini-3.8-flash-lite-tts',
      style,
      settings: {
        language: 'Bahasa Indonesia',
        voiceName,
        style,
        emotion: 'Meyakinkan',
        speed: 'Normal',
        intonation: 'Alami',
        pitch: 'Normal',
        pauseSetting: '350ms',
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
      metadata: { scenes: scList.map(({ id, title: t, targetSec }) => ({ id, title: t, targetSec })) },
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Video Voice Over Studio</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Susun narasi video per adegan atau impor subtitle SRT, lalu gabungkan menjadi audio WAV terpadu.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateAllAndMerge}
          disabled={isGeneratingAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shrink-0 disabled:opacity-60"
        >
          {isGeneratingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isGeneratingAll ? 'Memproduksi Narasi...' : 'Generate & Gabungkan Semua Adegan'}
        </button>
      </div>

      {/* Top Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Judul Proyek</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Suara Narator</label>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.character})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Gaya Narasi</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {SPEAKING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Impor Subtitle (.SRT)
            </label>
            <label className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium cursor-pointer hover:border-sky-500">
              <FileText className="w-3.5 h-3.5 text-sky-500" />
              Unggah File SRT
              <input type="file" accept=".srt" onChange={handleSrtUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Optional Video Reference + AI Scene Drafter */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Bantuan Susun Adegan dari Konsep Video (Opsional)
            </label>
            <input
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Contoh: Video profil kopi lokal dari kebun hingga cangkir pelanggan..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={handleDraftScenes}
              disabled={isDrafting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium disabled:opacity-60"
            >
              {isDrafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-sky-400" />}
              Susun Adegan AI
            </button>
          </div>
          <div className="md:col-span-3">
            <label className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:border-sky-500">
              <Film className="w-3.5 h-3.5 text-slate-400" />
              <span className="truncate">{attachedVideoName || 'Referensi File Video'}</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setAttachedVideoName(f.name);
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {attachedVideoName && (
          <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg p-3">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              File video <strong>{attachedVideoName}</strong> ditautkan sebagai referensi lokal. Sintesis narasi tetap membaca naskah teks atau subtitle SRT yang Anda masukkan tanpa mengklaim pemindaian visual frame video.
            </span>
          </div>
        )}
      </div>

      {/* Scenes Timeline */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Segmen Adegan ({scenes.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setScenes((prev) => [
                ...prev,
                {
                  id: `sc-${Date.now()}`,
                  title: `Adegan ${prev.length + 1}`,
                  targetSec: 10,
                  pauseAfterMs: 350,
                  text: '',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Segmen
          </button>
        </div>

        {scenes.map((sc, idx) => (
          <div
            key={sc.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-slate-400 tabular-nums">#{idx + 1}</span>
                <input
                  type="text"
                  value={sc.title}
                  onChange={(e) =>
                    setScenes((prev) => prev.map((s) => (s.id === sc.id ? { ...s, title: e.target.value } : s)))
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold"
                />
                <span className="text-xs text-slate-500">Target (dtk):</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={sc.targetSec}
                  onChange={(e) =>
                    setScenes((prev) =>
                      prev.map((s) => (s.id === sc.id ? { ...s, targetSec: Number(e.target.value) } : s))
                    )
                  }
                  className="w-16 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                />
                <span className="text-xs text-slate-500">Jeda (ms):</span>
                <input
                  type="number"
                  min={0}
                  max={3000}
                  step={50}
                  value={sc.pauseAfterMs}
                  onChange={(e) =>
                    setScenes((prev) =>
                      prev.map((s) => (s.id === sc.id ? { ...s, pauseAfterMs: Number(e.target.value) } : s))
                    )
                  }
                  className="w-20 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {sc.durationSec !== undefined && (
                  <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mr-2">
                    Aktual: {formatDurasi(sc.durationSec)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handlePreviewScene(sc)}
                  disabled={loadingSceneId === sc.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  {loadingSceneId === sc.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-sky-500" />
                  )}
                  Preview Segmen
                </button>
                <button
                  type="button"
                  onClick={() => setScenes((prev) => prev.filter((s) => s.id !== sc.id))}
                  disabled={scenes.length <= 1}
                  className="p-1.5 rounded text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              value={sc.text}
              onChange={(e) =>
                setScenes((prev) => prev.map((s) => (s.id === sc.id ? { ...s, text: e.target.value } : s)))
              }
              placeholder="Tulis narasi untuk segmen adegan ini..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
            />
          </div>
        ))}
      </div>

      {masterAudioBase64 && (
        <AudioPlayerBar
          title={title}
          audioBase64={masterAudioBase64}
          script={scenes.map((s, i) => `${i + 1}. ${s.title}\n${s.text}`).join('\n\n')}
          subtitle={`Video Voice Over · ${scenes.length} Segmen · Suara ${voiceName}`}
          onOpenInEditor={() => onOpenInEditor(buildProject(masterAudioBase64, masterDurationSec, scenes))}
        />
      )}
    </div>
  );
};
