import React, { useState } from 'react';
import { Loader2, Mic, Plus, Radio, Sparkles, Trash2 } from 'lucide-react';
import type { AudioProject, OfficialVoice } from '../types';
import { EMOTIONS, LANGUAGES } from '../lib/constants';
import { generateMultiSpeakerTts, generatePodcastDraft, type PodcastDraftResponse } from '../lib/api';
import { AudioPlayerBar } from './AudioPlayerBar';

interface PodcastStudioViewProps {
  voices: OfficialVoice[];
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

const PODCAST_PRESETS = [
  'Podcast santai',
  'Podcast bisnis',
  'Podcast edukasi',
  'Podcast berita',
  'Podcast teknologi',
  'Podcast motivasi',
  'Podcast islami',
  'Podcast hiburan',
] as const;

export const PodcastStudioView: React.FC<PodcastStudioViewProps> = ({
  voices,
  onSaveProject,
  onOpenInEditor,
  onNotify,
}) => {
  const [preset, setPreset] = useState<string>('Podcast teknologi');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('Dampak Kecerdasan Buatan bagi Kreator Konten Audio di Indonesia');
  const [targetDurationMin, setTargetDurationMin] = useState(3);
  const [speakerCount, setSpeakerCount] = useState(2);
  const [discussionStyle, setDiscussionStyle] = useState('Santai, mengalir, dan penuh wawasan praktis');
  const [audience, setAudience] = useState('Kreator digital, podcaster, dan profesional muda');
  const [language, setLanguage] = useState('Bahasa Indonesia');
  const [formality, setFormality] = useState('Semi-formal');

  const [hostName, setHostName] = useState('Raka');
  const [hostVoice, setHostVoice] = useState('Puck');
  const [guestName, setGuestName] = useState('Nadia');
  const [guestVoice, setGuestVoice] = useState('Kore');
  const [guest2Name, setGuest2Name] = useState('Bima');
  const [guest2Voice, setGuest2Voice] = useState('Charon');

  const [isDrafting, setIsDrafting] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [draft, setDraft] = useState<PodcastDraftResponse | null>(null);
  const [audioBase64, setAudioBase64] = useState('');
  const [durationSec, setDurationSec] = useState(0);

  const handleGenerateScript = async () => {
    if (!topic.trim()) {
      onNotify('warning', 'Topik podcast wajib diisi');
      return;
    }

    const profiles = [{ name: hostName || 'Host', role: 'Pembawa Acara (Host)' }];
    if (speakerCount >= 2) profiles.push({ name: guestName || 'Narasumber', role: 'Narasumber Utama' });
    if (speakerCount >= 3) profiles.push({ name: guest2Name || 'Panelis', role: 'Narasumber Kedua' });

    setIsDrafting(true);
    try {
      const res = await generatePodcastDraft({
        title,
        topic,
        targetDurationMin,
        speakerCount,
        speakerProfiles: profiles,
        discussionStyle,
        audience,
        language,
        formality,
        preset,
      });
      setDraft(res);
      if (!title.trim() && res.finalTitle) {
        setTitle(res.finalTitle);
      }
      onNotify(
        'success',
        'Naskah podcast berhasil disusun oleh Gemini',
        res.fallbackUsed
          ? `Model sibuk — dialihkan otomatis ke ${res.usedModel}. Anda dapat mengedit dialog sebelum generate suara.`
          : 'Anda dapat mengedit dialog sebelum generate suara.'
      );
    } catch (err) {
      onNotify('error', 'Gagal menyusun naskah podcast', err instanceof Error ? err.message : undefined);
    } finally {
      setIsDrafting(false);
    }
  };

  const handleGenerateAudio = async () => {
    if (!draft || draft.turns.length === 0) {
      onNotify('warning', 'Susun atau isi naskah dialog podcast terlebih dahulu');
      return;
    }

    const activeSpeakers = [
      {
        name: hostName || 'Host',
        voiceName: hostVoice,
        style: 'Conversational',
        character: 'Host podcast yang komunikatif',
        language,
        emotion: 'Antusias',
      },
    ];
    if (speakerCount >= 2) {
      activeSpeakers.push({
        name: guestName || 'Narasumber',
        voiceName: guestVoice,
        style: 'Natural',
        character: 'Narasumber yang artikulatif dan hangat',
        language,
        emotion: 'Meyakinkan',
      });
    }
    if (speakerCount >= 3) {
      activeSpeakers.push({
        name: guest2Name || 'Panelis',
        voiceName: guest2Voice,
        style: 'Professional',
        character: 'Narasumber kedua yang analitis',
        language,
        emotion: 'Tenang',
      });
    }

    setIsGeneratingAudio(true);
    try {
      const res = await generateMultiSpeakerTts({
        speakers: activeSpeakers,
        turns: draft.turns.map((t) => ({
          speaker: t.speaker,
          text: t.text,
          emotion: t.emotion || 'Natural',
          pauseAfterMs: 320,
        })),
        defaultGapMs: 320,
        preferNativeDualSpeaker: activeSpeakers.length === 2 && draft.turns.length <= 24,
      });

      setAudioBase64(res.audioBase64);
      setDurationSec(res.durationSec);

      const proj = buildProject(res.audioBase64, res.durationSec);
      await onSaveProject(proj);
      onNotify(
        'success',
        'Audio podcast berhasil diproduksi dan disimpan',
        res.fallbackUsed ? `Dialihkan otomatis ke model ${res.model} agar tetap lancar.` : undefined
      );
    } catch (err) {
      onNotify('error', 'Gagal memproduksi audio podcast', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const buildProject = (audio: string, dur: number): AudioProject => {
    const now = Date.now();
    const scriptText =
      draft?.turns.map((t) => `[${t.section}] ${t.speaker}: ${t.text}`).join('\n\n') || topic;
    return {
      id: `pod-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title || draft?.finalTitle || topic.slice(0, 48),
      category: 'podcast',
      script: scriptText,
      voiceName: speakerCount >= 2 ? `${hostVoice}, ${guestVoice}` : hostVoice,
      model: 'gemini-3.8-flash-tts',
      style: preset,
      settings: {
        language,
        voiceName: hostVoice,
        style: discussionStyle,
        emotion: 'Antusias',
        speed: 'Normal',
        intonation: 'Alami',
        pitch: 'Normal',
        pauseSetting: '320ms',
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
      metadata: { preset, draft },
    };
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Podcast Studio</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Rancang konsep, struktur pembukaan, tanya jawab narasumber, hingga produksi suara podcast lengkap.
        </p>
      </div>

      {/* Presets */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
        {PODCAST_PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPreset(p)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              preset === p
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Configuration Form */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Judul Podcast (Opsional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Biarkan kosong agar Gemini mengusulkan judul"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Topik Pembahasan
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Durasi Target (Menit)
            </label>
            <input
              type="number"
              min={1}
              max={15}
              value={targetDurationMin}
              onChange={(e) => setTargetDurationMin(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Jumlah Pembicara
            </label>
            <select
              value={speakerCount}
              onChange={(e) => setSpeakerCount(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value={1}>1 Pembicara (Monolog)</option>
              <option value={2}>2 Pembicara (Host + Narasumber)</option>
              <option value={3}>3 Pembicara (Panel Diskusi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Bahasa</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tingkat Formalitas
            </label>
            <select
              value={formality}
              onChange={(e) => setFormality(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="Kasual / Akrab">Kasual / Akrab</option>
              <option value="Semi-formal">Semi-formal</option>
              <option value="Formal / Profesional">Formal / Profesional</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Gaya Pembahasan
            </label>
            <input
              type="text"
              value={discussionStyle}
              onChange={(e) => setDiscussionStyle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Pendengar
            </label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Speaker Casting */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Host Utama</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
              />
              <select
                value={hostVoice}
                onChange={(e) => setHostVoice(e.target.value)}
                className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {speakerCount >= 2 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Narasumber 1</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={guestVoice}
                  onChange={(e) => setGuestVoice(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {speakerCount >= 3 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">Narasumber 2</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={guest2Name}
                  onChange={(e) => setGuest2Name(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={guest2Voice}
                  onChange={(e) => setGuest2Voice(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={handleGenerateScript}
            disabled={isDrafting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {isDrafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-sky-400" />}
            {isDrafting ? 'Menyusun Naskah Podcast...' : 'Buat Konsep & Naskah dengan Gemini'}
          </button>
        </div>
      </div>

      {/* Editable Podcast Script */}
      {draft && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-sky-500" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {draft.finalTitle || title}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{draft.idea}</p>
            </div>

            <button
              type="button"
              onClick={handleGenerateAudio}
              disabled={isGeneratingAudio}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shrink-0 disabled:opacity-60"
            >
              {isGeneratingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              {isGeneratingAudio ? 'Memproduksi Audio Podcast...' : 'Generate Audio Podcast'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Pembukaan & Transisi:</span>{' '}
              {draft.openingNote} {draft.transitionsNote}
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-900/60 p-3">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Kesimpulan & Penutup:</span>{' '}
              {draft.conclusionNote} {draft.closingNote}
            </div>
          </div>

          <div className="space-y-3">
            {draft.turns.map((turn, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400">#{idx + 1}</span>
                    <input
                      type="text"
                      value={turn.section}
                      onChange={(e) => {
                        const next = [...draft.turns];
                        next[idx] = { ...turn, section: e.target.value };
                        setDraft({ ...draft, turns: next });
                      }}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-medium w-32"
                    />
                    <select
                      value={turn.speaker}
                      onChange={(e) => {
                        const next = [...draft.turns];
                        next[idx] = { ...turn, speaker: e.target.value };
                        setDraft({ ...draft, turns: next });
                      }}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold"
                    >
                      <option value={hostName}>{hostName}</option>
                      {speakerCount >= 2 && <option value={guestName}>{guestName}</option>}
                      {speakerCount >= 3 && <option value={guest2Name}>{guest2Name}</option>}
                    </select>
                    <select
                      value={turn.emotion}
                      onChange={(e) => {
                        const next = [...draft.turns];
                        next[idx] = { ...turn, emotion: e.target.value };
                        setDraft({ ...draft, turns: next });
                      }}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                    >
                      {EMOTIONS.map((em) => (
                        <option key={em} value={em}>
                          {em}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const next = draft.turns.filter((_, i) => i !== idx);
                      setDraft({ ...draft, turns: next });
                    }}
                    className="text-slate-400 hover:text-rose-500 p-1"
                    title="Hapus baris"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={turn.text}
                  onChange={(e) => {
                    const next = [...draft.turns];
                    next[idx] = { ...turn, text: e.target.value };
                    setDraft({ ...draft, turns: next });
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  turns: [
                    ...draft.turns,
                    { section: 'Diskusi', speaker: hostName, emotion: 'Natural', text: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Segmen Dialog
            </button>
          </div>
        </div>
      )}

      {audioBase64 && (
        <AudioPlayerBar
          title={title || draft?.finalTitle || 'Podcast Studio'}
          audioBase64={audioBase64}
          script={draft?.turns.map((t) => `${t.speaker}: ${t.text}`).join('\n\n') || ''}
          subtitle={`${preset} · ${speakerCount} Pembicara · ${language}`}
          onOpenInEditor={() => onOpenInEditor(buildProject(audioBase64, durationSec))}
        />
      )}
    </div>
  );
};
