import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Heart,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { AudioProject } from '../types';
import { formatDurasi, formatTanggalWaktuWIB } from '../lib/constants';
import {
  downloadJsonMetadata,
  downloadPcmFromWavBase64,
  downloadPdfScript,
  downloadTxtScript,
  downloadWavFromBase64,
} from '../lib/audio';
import { ConfirmDialog } from './ConfirmDialog';

interface AudioLibraryViewProps {
  projects: AudioProject[];
  onPlayProject: (project: AudioProject) => void;
  onOpenProject: (project: AudioProject) => void;
  onOpenInEditor: (project: AudioProject) => void;
  onToggleFavorite: (id: string) => void;
  onRenameProject: (id: string, newTitle: string) => Promise<void>;
  onDuplicateProject: (project: AudioProject) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onRegenerateProject: (project: AudioProject) => Promise<void>;
}

const CATEGORY_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'tts', label: 'Text to Speech' },
  { id: 'multispeaker', label: 'Multi-Speaker' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'audiobook', label: 'Audiobook' },
  { id: 'ads', label: 'Iklan' },
  { id: 'video-vo', label: 'Video VO' },
  { id: 'audio-editor', label: 'Audio Editor' },
  { id: 'favorites', label: 'Favorit' },
] as const;

export const AudioLibraryView: React.FC<AudioLibraryViewProps> = ({
  projects,
  onPlayProject,
  onOpenProject,
  onOpenInEditor,
  onToggleFavorite,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onRegenerateProject,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AudioProject | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return projects.filter((p) => {
      if (category === 'favorites' && !p.isFavorite) return false;
      if (category !== 'all' && category !== 'favorites' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.script.toLowerCase().includes(q) ||
        p.voiceName.toLowerCase().includes(q) ||
        p.style.toLowerCase().includes(q)
      );
    });
  }, [projects, category, search]);

  const handleConfirmRename = async (id: string) => {
    if (renameText.trim()) {
      await onRenameProject(id, renameText.trim());
    }
    setRenamingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audio Library (Perpustakaan Proyek)</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Seluruh proyek dan file audio tersimpan permanen di IndexedDB browser Anda.
        </p>
      </div>

      {/* Search & Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul proyek, isi naskah, voice, atau gaya..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategory(f.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                category === f.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Projects List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-[#111827]/50 p-10 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Tidak ada proyek yang cocok dengan filter saat ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba kata kunci lain atau buat audio baru melalui menu Text to Speech.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((proj) => (
            <div key={proj.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                {renamingId === proj.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmRename(proj.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      autoFocus
                      className="rounded-lg border border-sky-500 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-sm font-semibold w-64"
                    />
                    <button
                      type="button"
                      onClick={() => handleConfirmRename(proj.id)}
                      className="px-2.5 py-1 rounded bg-sky-600 text-white text-xs font-medium"
                    >
                      Simpan
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="text-sm font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 truncate text-left"
                    >
                      {proj.title}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="capitalize">{proj.category.replace('-', ' ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>Suara {proj.voiceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.model}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.style}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDurasi(proj.durationSec)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.status}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatTanggalWaktuWIB(proj.createdAt)}</span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">{proj.script}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {proj.audioBase64 && (
                  <button
                    type="button"
                    onClick={() => onPlayProject(proj)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
                    title="Putar di pemutar studio"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Putar
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleFavorite(proj.id)}
                  className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                    proj.isFavorite ? 'text-rose-500' : 'text-slate-400'
                  }`}
                  title="Favorit"
                >
                  <Heart className={`w-3.5 h-3.5 ${proj.isFavorite ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRenamingId(proj.id);
                    setRenameText(proj.title);
                  }}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Ganti nama"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onDuplicateProject(proj)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Duplikasi proyek"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  disabled={regeneratingId === proj.id}
                  onClick={async () => {
                    setRegeneratingId(proj.id);
                    await onRegenerateProject(proj);
                    setRegeneratingId(null);
                  }}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                  title="Regenerate suara dari naskah"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regeneratingId === proj.id ? 'animate-spin' : ''}`} />
                </button>

                {proj.audioBase64 && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenInEditor(proj)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit di Audio Editor"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadWavFromBase64(proj.audioBase64, proj.title)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      title="Unduh WAV"
                    >
                      <Download className="w-3.5 h-3.5" />
                      WAV
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPcmFromWavBase64(proj.audioBase64, proj.title)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Unduh PCM"
                    >
                      PCM
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => downloadTxtScript(proj.script, proj.title)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Ekspor TXT"
                >
                  TXT
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadPdfScript(proj.title, proj.script, [
                      `Suara: ${proj.voiceName} · Model: ${proj.model} · Gaya: ${proj.style}`,
                    ])
                  }
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Ekspor PDF"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonMetadata(
                      { ...proj, audioBase64: proj.audioBase64 ? '[AUDIO_WAV_INCLUDED]' : '' },
                      proj.title
                    )
                  }
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Ekspor Metadata JSON"
                >
                  JSON
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(proj)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Hapus proyek"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Proyek Audio?"
        description={`Proyek "${deleteTarget?.title}" beserta file audionya akan dihapus permanen dari penyimpanan lokal IndexedDB.`}
        confirmLabel="Ya, Hapus Permanen"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteProject(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
