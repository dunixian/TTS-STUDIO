import React from 'react';
import {
  ArrowRight,
  Download,
  Heart,
  Mic2,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import type { ActivityEntry, AudioProject, GeminiStatusResponse, NavSection } from '../types';
import { formatAngkaID, formatDurasi, formatTanggalWaktuWIB } from '../lib/constants';
import { downloadWavFromBase64 } from '../lib/audio';

interface DashboardViewProps {
  projects: AudioProject[];
  activities: ActivityEntry[];
  geminiStatus: GeminiStatusResponse | null;
  statusLoading: boolean;
  onRefreshStatus: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (project: AudioProject) => void;
  onToggleFavorite: (projectId: string) => void;
  onQuickPlayProject: (project: AudioProject) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  activities,
  geminiStatus,
  statusLoading,
  onRefreshStatus,
  onNavigate,
  onOpenProject,
  onToggleFavorite,
  onQuickPlayProject,
}) => {
  const totalProjects = projects.length;
  const totalGeneratedAudio = projects.filter((p) => Boolean(p.audioBase64)).length;
  const favoriteProjects = projects.filter((p) => p.isFavorite);
  const recentProjects = projects.slice(0, 5);
  const activeModels = geminiStatus?.availableTtsModels ?? [];

  return (
    <div className="space-y-8">
      {/* Header Hero Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
            Studio Produksi Audio SUARA AI
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola proyek narasi, dialog multi-speaker, podcast, audiobook, dan iklan radio dengan suara nyata Gemini TTS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('templates')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Proyek Baru
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tts')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Mic2 className="w-4 h-4" />
            Generate Audio
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Proyek Tersimpan</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatAngkaID(totalProjects)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Penyimpanan lokal permanen IndexedDB
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Audio Dihasilkan</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatAngkaID(totalGeneratedAudio)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Audio WAV 24kHz dari Gemini TTS
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Audio Favorit</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatAngkaID(favoriteProjects.length)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Ditandai siap pakai & referensi cepat
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Koneksi Gemini API</span>
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={statusLoading}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
              title="Periksa ulang koneksi"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`text-sm font-semibold ${
                geminiStatus?.connected
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {statusLoading
                ? 'Memeriksa API...'
                : geminiStatus?.connected
                  ? 'Terhubung & Siap'
                  : 'Belum Terhubung'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            {activeModels.length > 0
              ? `Model aktif: ${activeModels.map((m) => m.id).join(', ')}`
              : 'Menunggu verifikasi model TTS'}
          </div>
        </div>
      </div>

      {/* Active TTS Models Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Model Gemini TTS Aktif</h2>
          <button
            type="button"
            onClick={() => onNavigate('voice-library')}
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
          >
            Buka Voice Library
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeModels.map((model) => (
            <div
              key={model.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{model.name}</h3>
                  <span className="text-xs font-mono text-sky-600 dark:text-sky-400">{model.id}</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {model.description}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <span>{model.tier}</span>
                <span aria-hidden="true">·</span>
                <span>{model.supportsMultiSpeaker ? 'Multi-Speaker & Voice Design' : 'Single-Speaker Cepat'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Maks {formatAngkaID(model.maxRecommendedChars)} karakter/segmen</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two-column Projects & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Projects */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Proyek Terakhir</h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
            >
              Lihat Semua di Audio Library
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-[#111827]/60 p-8 text-center">
              <Volume2 className="w-8 h-8 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Belum ada proyek audio yang tersimpan
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Mulai buat narasi pertama Anda di Text to Speech Studio atau pilih dari 15 Template siap pakai.
              </p>
              <div className="mt-4 flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('tts')}
                  className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors"
                >
                  Buat Proyek Pertama
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800">
              {recentProjects.map((project) => (
                <div
                  key={project.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 truncate text-left"
                      >
                        {project.title}
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize">{project.category.replace('-', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>Suara {project.voiceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDurasi(project.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatTanggalWaktuWIB(project.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {project.audioBase64 && (
                      <button
                        type="button"
                        onClick={() => onQuickPlayProject(project)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Putar audio"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(project.id)}
                      className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        project.isFavorite ? 'text-rose-500' : 'text-slate-400'
                      }`}
                      title="Tandai Favorit"
                    >
                      <Heart className={`w-3.5 h-3.5 ${project.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                    {project.audioBase64 && (
                      <button
                        type="button"
                        onClick={() => downloadWavFromBase64(project.audioBase64, project.title)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Unduh WAV"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Buka Proyek"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Favorite Audio Section */}
          {favoriteProjects.length > 0 && (
            <div className="pt-4 space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Audio Favorit</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favoriteProjects.slice(0, 4).map((fav) => (
                  <div
                    key={fav.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {fav.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {fav.voiceName} · {formatDurasi(fav.durationSec)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickPlayProject(fav)}
                      className="p-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white shrink-0"
                      title="Putar audio favorit"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Activities */}
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Aktivitas Terakhir</h2>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Belum ada riwayat aktivitas studio.
              </p>
            ) : (
              <div className="space-y-4">
                {activities.slice(0, 8).map((act) => (
                  <div key={act.id} className="pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">{act.action}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">{act.detail}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                      {formatTanggalWaktuWIB(act.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
