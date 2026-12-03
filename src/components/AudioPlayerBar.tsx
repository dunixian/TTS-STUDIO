import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileAudio,
  FileJson,
  FileText,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  base64WavToObjectUrl,
  computeWaveformPeaks,
  decodeBase64ToAudioBuffer,
  downloadJsonMetadata,
  downloadPcmFromWavBase64,
  downloadPdfScript,
  downloadTxtScript,
  downloadWavFromBase64,
} from '../lib/audio';
import { formatDurasi } from '../lib/constants';

interface AudioPlayerBarProps {
  title: string;
  audioBase64: string;
  script?: string;
  subtitle?: string;
  metadata?: Record<string, unknown>;
  onOpenInEditor?: () => void;
  compact?: boolean;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  title,
  audioBase64,
  script = '',
  subtitle,
  metadata,
  onOpenInEditor,
  compact = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [showExportMenu, setShowExportMenu] = useState(false);

  useEffect(() => {
    if (!audioBase64) {
      setObjectUrl(null);
      return;
    }
    const url = base64WavToObjectUrl(audioBase64, 'audio/wav');
    setObjectUrl(url);
    setIsPlaying(false);
    setCurrentTime(0);

    let cancelled = false;
    decodeBase64ToAudioBuffer(audioBase64)
      .then((buf) => {
        if (cancelled) return;
        setDuration(buf.duration);
        setPeaks(computeWaveformPeaks(buf, compact ? 72 : 120));
      })
      .catch(() => {
        if (!cancelled) setPeaks([]);
      });

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [audioBase64, compact]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
    el.playbackRate = playbackRate;
  }, [volume, muted, playbackRate]);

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

    const bars = peaks.length > 0 ? peaks : Array.from({ length: 80 }, () => 0.15);
    const barGap = 2;
    const barWidth = Math.max(2, (width - (bars.length - 1) * barGap) / bars.length);
    const progress = duration > 0 ? currentTime / duration : 0;
    const isDark = document.documentElement.classList.contains('dark');

    bars.forEach((peak, idx) => {
      const barRatio = idx / bars.length;
      const x = idx * (barWidth + barGap);
      const barH = Math.max(4, peak * (height - 8));
      const y = (height - barH) / 2;

      if (barRatio <= progress) {
        ctx.fillStyle = '#0EA5E9';
      } else {
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.35)';
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, 1.5);
      ctx.fill();
    });
  }, [peaks, currentTime, duration]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      await el.play();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const el = audioRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  };

  if (!audioBase64) return null;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
      {objectUrl && (
        <audio
          ref={audioRef}
          src={objectUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {title || 'Audio Hasil Gemini TTS'}
          </div>
          {subtitle && (
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenInEditor && (
            <button
              type="button"
              onClick={onOpenInEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Edit di Audio Editor
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh / Ekspor
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    downloadWavFromBase64(audioBase64, title);
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <FileAudio className="w-3.5 h-3.5 text-sky-500" />
                  Unduh Audio WAV (24kHz PCM)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadPcmFromWavBase64(audioBase64, title);
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <FileAudio className="w-3.5 h-3.5 text-amber-500" />
                  Unduh Raw PCM (L16)
                </button>
                {script && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        downloadTxtScript(script, title);
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-500" />
                      Ekspor Naskah TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadPdfScript(title, script, subtitle ? [subtitle] : []);
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-500" />
                      Ekspor Naskah PDF
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    downloadJsonMetadata(
                      { title, subtitle, durationSec: duration, script, ...(metadata || {}) },
                      title
                    );
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                >
                  <FileJson className="w-3.5 h-3.5 text-indigo-500" />
                  Ekspor Metadata JSON
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Waveform Canvas */}
      <div className="mb-3 rounded-lg bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-14 cursor-pointer block"
          title="Klik pada waveform untuk melompat ke detik tertentu"
        />
      </div>

      {/* Transport Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors"
            title={isPlaying ? 'Jeda' : 'Putar'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Berhenti"
          >
            <Square className="w-3.5 h-3.5" />
          </button>

          <span className="ml-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {formatDurasi(currentTime)} / {formatDurasi(duration)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Kecepatan:</span>
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200"
            >
              <option value={0.75}>0.75x</option>
              <option value={0.9}>0.9x</option>
              <option value={1}>1.0x</option>
              <option value={1.15}>1.15x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              title={muted ? 'Aktifkan Suara' : 'Bisukan'}
            >
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="w-20 accent-sky-500"
              aria-label="Volume audio"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
