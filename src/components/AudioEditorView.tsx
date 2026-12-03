import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileAudio,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Save,
  Scissors,
  SlidersHorizontal,
  Square,
  Upload,
} from 'lucide-react';
import type { AudioProject } from '../types';
import {
  audioBufferToWavBase64,
  computeWaveformPeaks,
  decodeBase64ToAudioBuffer,
  decodeFileToAudioBuffer,
  downloadPcmFromWavBase64,
  downloadWavFromBase64,
  mergeAudioBuffersWithGap,
  processAudioBufferDsp,
} from '../lib/audio';
import { formatDurasi } from '../lib/constants';

interface AudioEditorViewProps {
  projects: AudioProject[];
  initialProject?: AudioProject | null;
  onSaveProject: (project: AudioProject) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const AudioEditorView: React.FC<AudioEditorViewProps> = ({
  projects,
  initialProject,
  onSaveProject,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartTimeRef = useRef<number>(0);
  const playOffsetRef = useRef<number>(0);

  const [title, setTitle] = useState('Audio Edit Studio');
  const [originalBuffer, setOriginalBuffer] = useState<AudioBuffer | null>(null);
  const [workingBuffer, setWorkingBuffer] = useState<AudioBuffer | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);

  // DSP controls
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [fadeInSec, setFadeInSec] = useState(0);
  const [fadeOutSec, setFadeOutSec] = useState(0);
  const [normalize, setNormalize] = useState(false);
  const [gainFactor, setGainFactor] = useState(1);

  // Segment Merger
  const [selectedMergeIds, setSelectedMergeIds] = useState<string[]>([]);
  const [mergeGapMs, setMergeGapMs] = useState(300);

  const loadAudioBufferIntoEditor = (buf: AudioBuffer, newTitle: string) => {
    stopPlayback();
    setTitle(newTitle);
    setOriginalBuffer(buf);
    setWorkingBuffer(buf);
    setPeaks(computeWaveformPeaks(buf, 140));
    setTrimStart(0);
    setTrimEnd(Number(buf.duration.toFixed(2)));
    setFadeInSec(0);
    setFadeOutSec(0);
    setNormalize(false);
    setGainFactor(1);
    setCurrentTime(0);
    playOffsetRef.current = 0;
  };

  useEffect(() => {
    if (initialProject?.audioBase64) {
      decodeBase64ToAudioBuffer(initialProject.audioBase64)
        .then((buf) => loadAudioBufferIntoEditor(buf, `${initialProject.title} (Edit)`))
        .catch(() => onNotify('error', 'Gagal memuat audio proyek ke editor'));
    }
    return () => {
      stopPlayback();
    };
  }, [initialProject]);

  // Draw waveform + trim region + playhead
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const dur = workingBuffer?.duration || 0;
    const isDark = document.documentElement.classList.contains('dark');

    // Highlight trim selection region
    if (dur > 0) {
      const xStart = (trimStart / dur) * width;
      const xEnd = (trimEnd / dur) * width;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.12)';
      ctx.fillRect(xStart, 0, Math.max(0, xEnd - xStart), height);
    }

    const bars = peaks.length > 0 ? peaks : Array.from({ length: 100 }, () => 0.1);
    const gap = 2;
    const bw = Math.max(2, (width - (bars.length - 1) * gap) / bars.length);
    const progress = dur > 0 ? currentTime / dur : 0;

    bars.forEach((peak, idx) => {
      const ratio = idx / bars.length;
      const x = idx * (bw + gap);
      const bh = Math.max(4, peak * (height - 14));
      const y = (height - bh) / 2;

      if (dur > 0 && (ratio * dur < trimStart || ratio * dur > trimEnd)) {
        ctx.fillStyle = isDark ? 'rgba(100, 116, 139, 0.2)' : 'rgba(148, 163, 184, 0.25)';
      } else if (ratio <= progress) {
        ctx.fillStyle = '#0EA5E9';
      } else {
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.5)' : 'rgba(71, 85, 105, 0.45)';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, bw, bh, 1.5);
      ctx.fill();
    });

    // Playhead line
    if (dur > 0) {
      const px = progress * width;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }
  }, [peaks, currentTime, workingBuffer, trimStart, trimEnd]);

  const stopPlayback = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    playOffsetRef.current = 0;
    setCurrentTime(0);
  };

  const pausePlayback = () => {
    if (!isPlaying || !audioCtxRef.current) return;
    const elapsed = (audioCtxRef.current.currentTime - playStartTimeRef.current) * playbackRate;
    playOffsetRef.current = Math.min(workingBuffer?.duration || 0, playOffsetRef.current + elapsed);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch {
        // ignore
      }
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
    setCurrentTime(playOffsetRef.current);
  };

  const startPlayback = async (offsetSec = playOffsetRef.current) => {
    if (!workingBuffer) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioContext();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch {
        // ignore
      }
      sourceNodeRef.current.disconnect();
    }

    const source = ctx.createBufferSource();
    source.buffer = workingBuffer;
    source.playbackRate.value = playbackRate;

    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(ctx.destination);

    const safeOffset = Math.max(0, Math.min(workingBuffer.duration - 0.01, offsetSec));
    playOffsetRef.current = safeOffset;
    playStartTimeRef.current = ctx.currentTime;

    source.onended = () => {
      if (sourceNodeRef.current === source) {
        setIsPlaying(false);
        playOffsetRef.current = 0;
        setCurrentTime(0);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      }
    };

    source.start(0, safeOffset);
    sourceNodeRef.current = source;
    gainNodeRef.current = gain;
    setIsPlaying(true);

    const tick = () => {
      if (!audioCtxRef.current || !workingBuffer) return;
      const elapsed = (audioCtxRef.current.currentTime - playStartTimeRef.current) * playbackRate;
      const pos = Math.min(workingBuffer.duration, safeOffset + elapsed);
      setCurrentTime(pos);
      if (pos < workingBuffer.duration && sourceNodeRef.current === source) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  const handleLoadFromProject = async (projectId: string) => {
    const found = projects.find((p) => p.id === projectId);
    if (!found || !found.audioBase64) return;
    try {
      const buf = await decodeBase64ToAudioBuffer(found.audioBase64);
      loadAudioBufferIntoEditor(buf, `${found.title} (Edit)`);
      onNotify('info', `Audio "${found.title}" dimuat ke editor`);
    } catch {
      onNotify('error', 'Gagal mendekode audio proyek');
    }
  };

  const handleUploadLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await decodeFileToAudioBuffer(file);
      loadAudioBufferIntoEditor(buf, file.name.replace(/\.[^.]+$/, ''));
      onNotify('success', 'File audio lokal berhasil dimuat');
    } catch {
      onNotify('error', 'Gagal membuka file audio', 'Pastikan format WAV, MP3, atau OGG valid.');
    }
    e.target.value = '';
  };

  const handleApplyDsp = async () => {
    if (!workingBuffer) return;
    if (trimEnd <= trimStart + 0.05) {
      onNotify('warning', 'Rentang potong tidak valid', 'Durasi hasil minimal 0.1 detik.');
      return;
    }
    stopPlayback();
    try {
      const processed = await processAudioBufferDsp(workingBuffer, {
        trimStartSec: trimStart,
        trimEndSec: trimEnd,
        fadeInSec,
        fadeOutSec,
        normalize,
        gain: gainFactor,
      });
      setWorkingBuffer(processed);
      setPeaks(computeWaveformPeaks(processed, 140));
      setTrimStart(0);
      setTrimEnd(Number(processed.duration.toFixed(2)));
      setFadeInSec(0);
      setFadeOutSec(0);
      setGainFactor(1);
      onNotify('success', 'Pemrosesan audio (Trim/Fade/Normalisasi) diterapkan');
    } catch (err) {
      onNotify('error', 'Gagal memproses audio', err instanceof Error ? err.message : undefined);
    }
  };

  const handleResetToOriginal = () => {
    if (!originalBuffer) return;
    loadAudioBufferIntoEditor(originalBuffer, title);
    onNotify('info', 'Audio dikembalikan ke kondisi awal');
  };

  const handleMergeSelectedProjects = async () => {
    if (selectedMergeIds.length < 2) {
      onNotify('warning', 'Pilih minimal 2 proyek audio untuk digabungkan');
      return;
    }
    try {
      const buffers: AudioBuffer[] = [];
      for (const id of selectedMergeIds) {
        const proj = projects.find((p) => p.id === id);
        if (proj?.audioBase64) {
          buffers.push(await decodeBase64ToAudioBuffer(proj.audioBase64));
        }
      }
      const merged = await mergeAudioBuffersWithGap(buffers, mergeGapMs);
      loadAudioBufferIntoEditor(merged, 'Gabungan Multi-Segmen');
      onNotify(
        'success',
        `${buffers.length} segmen berhasil digabungkan via Web Audio DSP`,
        `Sample rate disamakan ke ${merged.sampleRate} Hz, durasi ${merged.duration.toFixed(1)} dtk.`
      );
    } catch (err) {
      onNotify('error', 'Gagal menggabungkan segmen', err instanceof Error ? err.message : undefined);
    }
  };

  const handleExportWav = () => {
    if (!workingBuffer) return;
    const base64 = audioBufferToWavBase64(workingBuffer);
    downloadWavFromBase64(base64, title);
    onNotify('success', 'File WAV hasil edit berhasil diunduh');
  };

  const handleExportPcm = () => {
    if (!workingBuffer) return;
    const base64 = audioBufferToWavBase64(workingBuffer);
    downloadPcmFromWavBase64(base64, title);
    onNotify('success', 'File PCM hasil edit berhasil diunduh');
  };

  const handleSaveToLibrary = async () => {
    if (!workingBuffer) return;
    const base64 = audioBufferToWavBase64(workingBuffer);
    const now = Date.now();
    await onSaveProject({
      id: `ed-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || 'Hasil Audio Editor',
      category: 'audio-editor',
      script: 'Audio diproses melalui Audio Editor (Web Audio DSP)',
      voiceName: initialProject?.voiceName || 'Campuran / Editor',
      model: initialProject?.model || 'Web Audio DSP',
      style: 'Mastered',
      settings: {
        language: 'Bahasa Indonesia',
        voiceName: initialProject?.voiceName || 'Editor',
        style: 'Mastered',
        emotion: 'Natural',
        speed: `${playbackRate}x`,
        intonation: 'Alami',
        pitch: 'Normal',
        pauseSetting: `${mergeGapMs}ms`,
        pronunciationNote: '',
      },
      audioBase64: base64,
      mimeType: 'audio/wav',
      durationSec: Number(workingBuffer.duration.toFixed(2)),
      format: 'WAV',
      status: 'Selesai',
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    });
    onNotify('success', 'Audio hasil edit disimpan ke Audio Library');
  };

  const projectsWithAudio = projects.filter((p) => Boolean(p.audioBase64));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audio Editor (Web Audio DSP)</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Potong audio, atur fade in/fade out, normalisasi volume, dan gabungkan beberapa segmen dengan presisi PCM.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5 text-sky-500" />
            Buka File Lokal
            <input type="file" accept="audio/*" onChange={handleUploadLocalFile} className="hidden" />
          </label>
          {workingBuffer && (
            <>
              <button
                type="button"
                onClick={handleSaveToLibrary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan ke Library
              </button>
              <button
                type="button"
                onClick={handleExportWav}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh WAV
              </button>
            </>
          )}
        </div>
      </div>

      {/* Source Selector */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Judul Audio Hasil Edit
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Muat dari Audio Library
          </label>
          <select
            value=""
            onChange={(e) => handleLoadFromProject(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="">-- Pilih Proyek Audio untuk Diedit --</option>
            {projectsWithAudio.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({formatDurasi(p.durationSec)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Waveform & DSP Editor */}
      {!workingBuffer ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#111827]/60 p-10 text-center">
          <FileAudio className="w-10 h-10 mx-auto text-slate-400 mb-3" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Belum ada audio yang dimuat ke Audio Editor
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pilih proyek dari daftar di atas, klik "Edit di Audio Editor" dari studio lain, atau unggah file audio lokal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>
                {workingBuffer.sampleRate} Hz · {workingBuffer.numberOfChannels} ch · 16-bit PCM
              </span>
              <span>
                Posisi: {formatDurasi(currentTime)} / {formatDurasi(workingBuffer.duration)}
              </span>
            </div>

            <div className="rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
              <canvas
                ref={canvasRef}
                onClick={(e) => {
                  const canvas = canvasRef.current;
                  if (!canvas || !workingBuffer) return;
                  const rect = canvas.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const target = ratio * workingBuffer.duration;
                  setCurrentTime(target);
                  playOffsetRef.current = target;
                  if (isPlaying) startPlayback(target);
                }}
                className="w-full h-36 cursor-pointer block"
              />
            </div>

            {/* Seek Slider */}
            <input
              type="range"
              min={0}
              max={workingBuffer.duration}
              step={0.01}
              value={currentTime}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                playOffsetRef.current = t;
                if (isPlaying) startPlayback(t);
              }}
              className="w-full accent-sky-500"
            />

            {/* Transport */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (isPlaying ? pausePlayback() : startPlayback())}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? 'Jeda' : 'Putar'}
                </button>
                <button
                  type="button"
                  onClick={stopPlayback}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
                <button
                  type="button"
                  onClick={handleResetToOriginal}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Awal
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Speed:</span>
                  <select
                    value={playbackRate}
                    onChange={(e) => setPlaybackRate(Number(e.target.value))}
                    className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 font-mono"
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={0.75}>0.75x</option>
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={2}>2.0x</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Volume:</span>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-20 accent-sky-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* DSP Controls */}
          <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <SlidersHorizontal className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Pemrosesan Audio DSP</h2>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Potong Awal (Trim Start)</span>
                  <span className="font-mono tabular-nums">{trimStart.toFixed(2)} dtk</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, workingBuffer.duration - 0.1)}
                  step={0.05}
                  value={trimStart}
                  onChange={(e) => setTrimStart(Math.min(Number(e.target.value), trimEnd - 0.1))}
                  className="w-full accent-sky-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Potong Akhir (Trim End)</span>
                  <span className="font-mono tabular-nums">{trimEnd.toFixed(2)} dtk</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={workingBuffer.duration}
                  step={0.05}
                  value={trimEnd}
                  onChange={(e) => setTrimEnd(Math.max(Number(e.target.value), trimStart + 0.1))}
                  className="w-full accent-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Fade In (detik)</label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    value={fadeInSec}
                    onChange={(e) => setFadeInSec(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Fade Out (detik)</label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    value={fadeOutSec}
                    onChange={(e) => setFadeOutSec(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Penguatan Gain</span>
                  <span className="font-mono tabular-nums">{gainFactor.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={gainFactor}
                  onChange={(e) => setGainFactor(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalize}
                  onChange={(e) => setNormalize(e.target.checked)}
                  className="accent-sky-500"
                />
                <span>Normalisasi Volume Otomatis (-1 dBFS)</span>
              </label>

              <button
                type="button"
                onClick={handleApplyDsp}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold"
              >
                <Scissors className="w-3.5 h-3.5" />
                Terapkan Potong, Fade & Normalisasi
              </button>

              <button
                type="button"
                onClick={handleExportPcm}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Raw PCM (L16)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Segment Combiner */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-500" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Penggabung Beberapa Segmen Audio
              </h2>
              <p className="text-xs text-slate-500">
                Menyamakan sample rate (24kHz) dan channel secara akurat melalui Web Audio API sebelum ekspor WAV.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Jeda (ms):</span>
            <input
              type="number"
              min={0}
              max={5000}
              step={50}
              value={mergeGapMs}
              onChange={(e) => setMergeGapMs(Number(e.target.value))}
              className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleMergeSelectedProjects}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              Gabungkan ({selectedMergeIds.length})
            </button>
          </div>
        </div>

        {projectsWithAudio.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada audio di Audio Library untuk digabungkan.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {projectsWithAudio.map((p) => {
              const checked = selectedMergeIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedMergeIds((prev) => [...prev, p.id]);
                      } else {
                        setSelectedMergeIds((prev) => prev.filter((id) => id !== p.id));
                      }
                    }}
                    className="accent-sky-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{p.title}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {p.voiceName} · {formatDurasi(p.durationSec)}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
