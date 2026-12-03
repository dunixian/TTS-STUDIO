import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileUp,
  Info,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import type { AudioProject, OfficialVoice } from '../types';
import { PAUSE_OPTIONS, SPEAKING_STYLES, SPEED_OPTIONS, formatAngkaID, formatDurasi } from '../lib/constants';
import { generateTts, mergeServerWavs, parseDocumentLocally } from '../lib/api';
import { splitLongTextBySentences, uint8ArrayToBase64 } from '../lib/audio';
import { AudioPlayerBar } from './AudioPlayerBar';

interface AudiobookViewProps {
  voices: OfficialVoice[];
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

interface ChapterItem {
  id: string;
  title: string;
  content: string;
  status: 'Menunggu' | 'Memproses' | 'Selesai' | 'Gagal';
  audioBase64?: string;
  durationSec?: number;
  error?: string;
}

export const AudiobookView: React.FC<AudiobookViewProps> = ({
  voices,
  onSaveProject,
  onOpenInEditor,
  onNotify,
}) => {
  const [bookTitle, setBookTitle] = useState('Audiobook Baru');
  const [rawText, setRawText] = useState('');
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [narratorMode, setNarratorMode] = useState<'single' | 'dual'>('single');
  const [narrator1Voice, setNarrator1Voice] = useState('Charon');
  const [narrator2Voice, setNarrator2Voice] = useState('Aoede');
  const [storyStyle, setStoryStyle] = useState('Storytelling');
  const [speed, setSpeed] = useState('Normal');
  const [paragraphPause, setParagraphPause] = useState('Normal');
  const [isParsing, setIsParsing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [masterAudioBase64, setMasterAudioBase64] = useState('');
  const [masterDurationSec, setMasterDurationSec] = useState(0);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const base64 = uint8ArrayToBase64(new Uint8Array(arrayBuf));
      const parsed = await parseDocumentLocally({
        filename: file.name,
        fileBase64: base64,
      });

      setBookTitle(parsed.title || file.name.replace(/\.[^.]+$/, ''));
      setRawText(parsed.rawText);
      setChapters(
        parsed.chapters.map((c) => ({
          ...c,
          status: 'Menunggu',
        }))
      );
      onNotify(
        'success',
        'Dokumen berhasil diekstrak secara lokal',
        `${parsed.chapters.length} bab terdeteksi (${formatAngkaID(parsed.totalChars)} karakter).`
      );
    } catch (err) {
      onNotify('error', 'Gagal membaca dokumen', err instanceof Error ? err.message : undefined);
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const handleDetectChaptersFromText = () => {
    if (!rawText.trim()) {
      onNotify('warning', 'Masukkan atau unggah teks dokumen terlebih dahulu');
      return;
    }
    const lines = rawText.replace(/\r\n/g, '\n').split('\n');
    const regex = /^(bab\s+\d+|chapter\s+\d+|bagian\s+\d+|prolog|epilog|pendahuluan|penutup|#\s+.+)/i;
    const detected: ChapterItem[] = [];
    let currentTitle = `${bookTitle || 'Bab'} 1`;
    let buf: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (regex.test(trimmed) && trimmed.length < 120) {
        if (buf.join('\n').trim()) {
          detected.push({
            id: `chap-${detected.length + 1}`,
            title: currentTitle,
            content: buf.join('\n').trim(),
            status: 'Menunggu',
          });
        }
        currentTitle = trimmed.replace(/^#+\s*/, '');
        buf = [];
      } else {
        buf.push(line);
      }
    }
    if (buf.join('\n').trim()) {
      detected.push({
        id: `chap-${detected.length + 1}`,
        title: detected.length === 0 ? bookTitle || 'Bab 1' : currentTitle,
        content: buf.join('\n').trim(),
        status: 'Menunggu',
      });
    }
    setChapters(detected);
    onNotify('info', `${detected.length} bab siap diproses`);
  };

  const synthesizeChapter = async (chap: ChapterItem, chapIndex: number): Promise<ChapterItem> => {
    const chunks = splitLongTextBySentences(chap.content, 1350);
    const chosenVoice =
      narratorMode === 'dual' && chapIndex % 2 === 1 ? narrator2Voice : narrator1Voice;

    const audioChunks: string[] = [];
    for (const chunk of chunks) {
      const res = await generateTts({
        text: chunk,
        model: 'gemini-3.8-flash-lite-tts',
        voiceName: chosenVoice,
        language: 'Bahasa Indonesia',
        style: storyStyle,
        emotion: 'Tenang',
        speed,
        pauseSetting: paragraphPause,
      });
      audioChunks.push(res.audioBase64);
    }

    const gapMs = paragraphPause === 'Singkat' ? 250 : paragraphPause === 'Panjang / Dramatis' ? 700 : 450;
    const merged =
      audioChunks.length === 1
        ? { audioBase64: audioChunks[0], durationSec: 0 }
        : await mergeServerWavs(
            audioChunks.map((b) => ({ audioBase64: b, gapAfterMs: gapMs })),
            gapMs
          );

    // Estimate duration accurately if single chunk
    let dur = merged.durationSec;
    if (audioChunks.length === 1) {
      const singleRes = await mergeServerWavs([{ audioBase64: audioChunks[0], gapAfterMs: 0 }], 0);
      dur = singleRes.durationSec;
    }

    return {
      ...chap,
      status: 'Selesai',
      audioBase64: merged.audioBase64,
      durationSec: dur,
      error: undefined,
    };
  };

  const handleGenerateChapter = async (idx: number) => {
    const chap = chapters[idx];
    if (!chap) return;
    setChapters((prev) => prev.map((c, i) => (i === idx ? { ...c, status: 'Memproses', error: undefined } : c)));
    try {
      const done = await synthesizeChapter(chap, idx);
      setChapters((prev) => prev.map((c, i) => (i === idx ? done : c)));
      onNotify('success', `Bab "${chap.title}" selesai diproses`);
    } catch (err) {
      setChapters((prev) =>
        prev.map((c, i) =>
          i === idx
            ? { ...c, status: 'Gagal', error: err instanceof Error ? err.message : 'Gagal memproses bab' }
            : c
        )
      );
      onNotify('error', `Gagal memproses ${chap.title}`, err instanceof Error ? err.message : undefined);
    }
  };

  const handleGenerateAllChapters = async () => {
    if (chapters.length === 0) {
      if (!rawText.trim()) {
        onNotify('warning', 'Unggah dokumen atau isi teks terlebih dahulu');
        return;
      }
      handleDetectChaptersFromText();
      return;
    }

    setIsGenerating(true);
    const updated = [...chapters];
    for (let i = 0; i < updated.length; i++) {
      updated[i] = { ...updated[i], status: 'Memproses', error: undefined };
      setChapters([...updated]);
      try {
        updated[i] = await synthesizeChapter(updated[i], i);
      } catch (err) {
        updated[i] = {
          ...updated[i],
          status: 'Gagal',
          error: err instanceof Error ? err.message : 'Gagal',
        };
      }
      setChapters([...updated]);
    }

    const completed = updated.filter((c) => c.status === 'Selesai' && c.audioBase64);
    if (completed.length === updated.length && completed.length > 0) {
      try {
        const mergedAll = await mergeServerWavs(
          completed.map((c) => ({ audioBase64: c.audioBase64!, gapAfterMs: 900 })),
          900
        );
        setMasterAudioBase64(mergedAll.audioBase64);
        setMasterDurationSec(mergedAll.durationSec);
        await onSaveProject(buildProject(mergedAll.audioBase64, mergedAll.durationSec, updated));
        onNotify('success', 'Seluruh bab audiobook berhasil digabungkan & disimpan');
      } catch (err) {
        onNotify('error', 'Gagal menggabungkan bab', err instanceof Error ? err.message : undefined);
      }
    } else {
      onNotify('warning', 'Sebagian bab gagal diproses', 'Gunakan tombol Coba Ulang pada bab yang gagal.');
    }
    setIsGenerating(false);
  };

  const buildProject = (audio: string, dur: number, chaps: ChapterItem[]): AudioProject => {
    const now = Date.now();
    return {
      id: `ab-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: bookTitle || 'Proyek Audiobook',
      category: 'audiobook',
      script: chaps.map((c) => `# ${c.title}\n\n${c.content}`).join('\n\n---\n\n'),
      voiceName: narratorMode === 'dual' ? `${narrator1Voice}, ${narrator2Voice}` : narrator1Voice,
      model: 'gemini-3.8-flash-lite-tts',
      style: storyStyle,
      settings: {
        language: 'Bahasa Indonesia',
        voiceName: narrator1Voice,
        style: storyStyle,
        emotion: 'Tenang',
        speed,
        intonation: 'Alami',
        pitch: 'Normal',
        pauseSetting: paragraphPause,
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
      metadata: {
        chapters: chaps.map((c) => ({
          id: c.id,
          title: c.title,
          durationSec: c.durationSec,
        })),
      },
    };
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Audiobook Generator</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Ubah dokumen PDF, DOCX, TXT, atau Markdown menjadi audiobook lengkap per bab tanpa pemotongan isi.
        </p>
      </div>

      {/* Privacy & Local Processing Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
        <span>
          Ekstraksi PDF, DOCX, TXT, dan Markdown dilakukan secara lokal di server aplikasi Anda. Teks bab hanya dikirim ke Gemini TTS saat Anda menekan tombol Generate.
        </span>
      </div>

      {/* Upload & Config */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Judul Audiobook
              </label>
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Unggah Dokumen (PDF, DOCX, TXT, MD)
              </label>
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer">
                {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4 text-sky-500" />}
                <span>{isParsing ? 'Membaca Dokumen...' : 'Pilih File Dokumen'}</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Teks Naskah Buku (Atau Tempel Langsung)
              </label>
              <button
                type="button"
                onClick={handleDetectChaptersFromText}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                Deteksi & Pecah Bab Otomatis
              </button>
            </div>
            <textarea
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Contoh:&#10;Bab 1: Permulaan&#10;Di sebuah kota pelabuhan...&#10;&#10;Bab 2: Perjalanan Baru&#10;Keesokan paginya..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3.5 text-sm leading-relaxed"
            />
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
            Konfigurasi Narator Audiobook
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Mode Narator
            </label>
            <select
              value={narratorMode}
              onChange={(e) => setNarratorMode(e.target.value as 'single' | 'dual')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              <option value="single">Satu Narator Konsisten</option>
              <option value="dual">Dua Narator Bergantian per Bab</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Suara Narator 1
              </label>
              <select
                value={narrator1Voice}
                onChange={(e) => setNarrator1Voice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.character})
                  </option>
                ))}
              </select>
            </div>

            {narratorMode === 'dual' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Suara Narator 2
                </label>
                <select
                  value={narrator2Voice}
                  onChange={(e) => setNarrator2Voice(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.character})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Gaya Cerita
              </label>
              <select
                value={storyStyle}
                onChange={(e) => setStoryStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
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
                Kecepatan
              </label>
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                {SPEED_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jeda Paragraf
              </label>
              <select
                value={paragraphPause}
                onChange={(e) => setParagraphPause(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                {PAUSE_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateAllChapters}
            disabled={isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-60"
          >
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {isGenerating ? 'Memproduksi Audiobook...' : 'Generate Seluruh Bab & Gabungkan'}
          </button>
        </div>
      </div>

      {/* Chapter List */}
      {chapters.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Daftar Bab ({chapters.length} Bab)
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {chapters.filter((c) => c.status === 'Selesai').length}/{chapters.length} Selesai
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {chapters.map((chap, idx) => (
              <div key={chap.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{chap.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {formatAngkaID(chap.content.length)} karakter · Status: {chap.status}
                    {chap.durationSec ? ` · ${formatDurasi(chap.durationSec)}` : ''}
                  </div>
                  {chap.error && <div className="text-xs text-rose-500 mt-0.5">{chap.error}</div>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {chap.audioBase64 && (
                    <button
                      type="button"
                      onClick={() => new Audio(`data:audio/wav;base64,${chap.audioBase64}`).play()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <Play className="w-3.5 h-3.5 text-sky-500" />
                      Putar Bab
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleGenerateChapter(idx)}
                    disabled={chap.status === 'Memproses'}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium disabled:opacity-50"
                  >
                    {chap.status === 'Memproses' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : chap.status === 'Selesai' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : null}
                    {chap.status === 'Gagal' ? 'Coba Ulang' : chap.status === 'Selesai' ? 'Regenerate' : 'Generate Bab'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {masterAudioBase64 && (
        <AudioPlayerBar
          title={bookTitle}
          audioBase64={masterAudioBase64}
          script={chapters.map((c) => `${c.title}\n\n${c.content}`).join('\n\n')}
          subtitle={`Audiobook Lengkap · ${chapters.length} Bab · Narator ${narrator1Voice}`}
          onOpenInEditor={() => onOpenInEditor(buildProject(masterAudioBase64, masterDurationSec, chapters))}
        />
      )}
    </div>
  );
};
