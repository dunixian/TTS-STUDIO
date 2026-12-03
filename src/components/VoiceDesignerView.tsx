import React, { useState } from 'react';
import { Loader2, Play, Save, Sparkles, Trash2, UserPlus, Wand2 } from 'lucide-react';
import type { OfficialVoice, VoiceCharacter } from '../types';
import { generateTts, generateVoiceDesignProfile } from '../lib/api';
import { formatTanggalWaktuWIB } from '../lib/constants';
import { AudioPlayerBar } from './AudioPlayerBar';

interface VoiceDesignerViewProps {
  voices: OfficialVoice[];
  characters: VoiceCharacter[];
  onSaveCharacter: (char: VoiceCharacter) => Promise<void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onUseCharacterInTts: (char: VoiceCharacter) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

const PRESET_EXAMPLES = [
  {
    label: 'Pria Berwibawa',
    name: 'Arga Narator',
    age: 'Pria dewasa (35-45 tahun)',
    vocal: 'Berat, hangat, penuh wibawa, tenang',
    pitch: 'Rendah / Bariton',
    timbre: 'Resonan & Bulat',
    accent: 'Indonesia baku yang elegan',
    tempo: 'Sedang-lambat, terukur',
    personality: 'Bijaksana, menenangkan, dapat dipercaya',
    sample: 'Di setiap sudut sejarah Nusantara, tersimpan jejak keberanian yang menginspirasi generasi masa kini.',
  },
  {
    label: 'Wanita Muda Ceria',
    name: 'Klara Sahabat',
    age: 'Wanita muda (20-26 tahun)',
    vocal: 'Lembut, ceria, ramah, ekspresif',
    pitch: 'Agak tinggi & cerah',
    timbre: 'Jernih & Ringan',
    accent: 'Indonesia modern kasual',
    tempo: 'Lincah & natural',
    personality: 'Antusias, bersahabat, mudah akrab',
    sample: 'Hai teman-teman! Hari ini aku mau kasih tips simpel biar produktivitas pagi kalian makin maksimal!',
  },
  {
    label: 'Penyiar Radio Energik',
    name: 'Bima On-Air',
    age: 'Pria muda-dewasa (27-35 tahun)',
    vocal: 'Cepat, bertenaga, punchy, penuh semangat',
    pitch: 'Menengah-dinamis',
    timbre: 'Tajam & Proyektif',
    accent: 'Indonesia urban enerjik',
    tempo: 'Cepat & ritmis',
    personality: 'Optimis, persuasif, menghibur',
    sample: 'Jangan lewatkan promo spesial akhir pekan ini! Diskon langsung hanya berlaku tiga hari di gerai terdekat!',
  },
  {
    label: 'Karakter Kartun Lucu',
    name: 'Piko Si Rubah',
    age: 'Karakter muda ceria',
    vocal: 'Ekspresif, jenaka, penuh kejutan',
    pitch: 'Tinggi & elastis',
    timbre: 'Cerita & Animatif',
    accent: 'Indonesia ekspresif',
    tempo: 'Dinamis berubah-ubah',
    personality: 'Penasaran, kocak, penuh tingkah',
    sample: '<giggle> Eh tunggu dulu! Kenapa kue cokelatku tinggal remah-remahnya saja?! <gasp> Pasti ada pencuri kue!',
  },
];

export const VoiceDesignerView: React.FC<VoiceDesignerViewProps> = ({
  voices,
  characters,
  onSaveCharacter,
  onDeleteCharacter,
  onUseCharacterInTts,
  onNotify,
}) => {
  const [characterName, setCharacterName] = useState('Narator Dokumenter Nusantara');
  const [ageDescription, setAgeDescription] = useState('Pria dewasa (35-45 tahun)');
  const [vocalCharacter, setVocalCharacter] = useState('Berat, hangat, tenang, dan berwibawa');
  const [pitch, setPitch] = useState('Rendah / Bariton');
  const [timbre, setTimbre] = useState('Hangat & Resonan');
  const [accent, setAccent] = useState('Bahasa Indonesia baku');
  const [tempo, setTempo] = useState('Sedang dan terukur');
  const [personality, setPersonality] = useState('Tenang, mendalam, meyakinkan');
  const [baseVoiceId, setBaseVoiceId] = useState('Charon');
  const [compiledStylePrompt, setCompiledStylePrompt] = useState(
    'Warm, deep authoritative adult male voice, rich baritone timbre, measured calm documentary pace, trustworthy personality'
  );
  const [sampleText, setSampleText] = useState(
    'Di balik hamparan hutan hujan tropis Kalimantan, kehidupan bergerak dalam harmoni yang nyaris tak terdengar.'
  );

  const [isDesigning, setIsDesigning] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewAudioBase64, setPreviewAudioBase64] = useState('');

  const applyPreset = (ex: (typeof PRESET_EXAMPLES)[number]) => {
    setCharacterName(ex.name);
    setAgeDescription(ex.age);
    setVocalCharacter(ex.vocal);
    setPitch(ex.pitch);
    setTimbre(ex.timbre);
    setAccent(ex.accent);
    setTempo(ex.tempo);
    setPersonality(ex.personality);
    setSampleText(ex.sample);
  };

  const handleCompileAndPreview = async () => {
    if (!characterName.trim()) {
      onNotify('warning', 'Nama karakter wajib diisi');
      return;
    }

    setIsDesigning(true);
    try {
      const profile = await generateVoiceDesignProfile({
        characterName,
        ageDescription,
        vocalCharacter,
        pitch,
        timbre,
        accent,
        tempo,
        personality,
        sampleText,
      });

      const chosenVoice = voices.some((v) => v.id === profile.recommendedVoiceId)
        ? profile.recommendedVoiceId
        : baseVoiceId;
      const finalPrompt = profile.compiledStylePrompt || compiledStylePrompt;
      const finalSample = sampleText.trim() || profile.suggestedSampleText;

      setBaseVoiceId(chosenVoice);
      setCompiledStylePrompt(finalPrompt);
      setSampleText(finalSample);

      setIsPreviewing(true);
      const tts = await generateTts({
        text: finalSample,
        model: 'gemini-3.8-flash-tts',
        voiceName: chosenVoice,
        language: 'Bahasa Indonesia',
        style: 'Natural',
        emotion: 'Tenang',
        voiceCharacterPrompt: finalPrompt,
      });

      setPreviewAudioBase64(tts.audioBase64);
      onNotify(
        'success',
        'Karakter suara berhasil dirancang & diuji',
        tts.fallbackUsed || profile.fallbackUsed
          ? `Basis suara ${chosenVoice} aktif (failover otomatis ke ${tts.model}).`
          : `Menggunakan basis suara ${chosenVoice} pada model ${tts.model}.`
      );
    } catch (err) {
      onNotify('error', 'Gagal merancang karakter suara', err instanceof Error ? err.message : undefined);
    } finally {
      setIsDesigning(false);
      setIsPreviewing(false);
    }
  };

  const handleSaveCharacter = async () => {
    if (!characterName.trim()) {
      onNotify('warning', 'Nama karakter wajib diisi');
      return;
    }
    const char: VoiceCharacter = {
      id: `vc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: characterName.trim(),
      baseVoiceId,
      ageDescription,
      vocalCharacter,
      pitch,
      timbre,
      accent,
      tempo,
      personality,
      compiledStylePrompt,
      sampleText,
      previewAudioBase64: previewAudioBase64 || undefined,
      createdAt: Date.now(),
    };
    await onSaveCharacter(char);
    onNotify('success', `Karakter "${char.name}" disimpan`, 'Kini dapat dipilih langsung di TTS & Multi-Speaker.');
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Voice Character Designer</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Rancang persona suara unik menggunakan deskripsi bahasa alami melalui Gemini 3.8 Flash TTS Voice Design.
        </p>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2">
        <span className="shrink-0 text-xs font-medium text-slate-500">Contoh Cepat:</span>
        {PRESET_EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => applyPreset(ex)}
            className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-sky-500 whitespace-nowrap"
          >
            {ex.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Karakter
              </label>
              <input
                type="text"
                value={characterName}
                onChange={(e) => setCharacterName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Suara Dasar Gemini (Otomatis/Manual)
              </label>
              <select
                value={baseVoiceId}
                onChange={(e) => setBaseVoiceId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.gender} · {v.character})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Deskripsi Usia Suara
              </label>
              <input
                type="text"
                value={ageDescription}
                onChange={(e) => setAgeDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Karakter Vokal
              </label>
              <input
                type="text"
                value={vocalCharacter}
                onChange={(e) => setVocalCharacter(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Pitch</label>
              <input
                type="text"
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Timbre</label>
              <input
                type="text"
                value={timbre}
                onChange={(e) => setTimbre(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Aksen</label>
              <input
                type="text"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tempo</label>
              <input
                type="text"
                value={tempo}
                onChange={(e) => setTempo(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Kepribadian</label>
            <input
              type="text"
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Contoh Teks Pengujian
            </label>
            <textarea
              rows={3}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Instruksi Gaya Terkompilasi (speechMetadata.style)
            </label>
            <textarea
              rows={2}
              value={compiledStylePrompt}
              onChange={(e) => setCompiledStylePrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-600 dark:text-slate-300"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSaveCharacter}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Karakter
            </button>

            <button
              type="button"
              onClick={handleCompileAndPreview}
              disabled={isDesigning || isPreviewing}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-60"
            >
              {isDesigning || isPreviewing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              {isDesigning ? 'Merancang & Menghasilkan Suara...' : 'Rancang & Uji Suara'}
            </button>
          </div>
        </div>

        {/* Saved Voice Characters */}
        <div className="xl:col-span-5 space-y-4">
          {previewAudioBase64 && (
            <AudioPlayerBar
              title={`Preview: ${characterName}`}
              audioBase64={previewAudioBase64}
              script={sampleText}
              subtitle={`Voice Design · Basis ${baseVoiceId} · gemini-3.8-flash-tts`}
            />
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <UserPlus className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Karakter Tersimpan ({characters.length})
              </h2>
            </div>

            {characters.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada karakter suara tersimpan. Rancang dan klik Simpan Karakter untuk menggunakannya berulang kali.
              </p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {characters.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{c.name}</div>
                        <div className="text-[11px] text-slate-500">
                          Basis: {c.baseVoiceId} · {c.ageDescription} · {formatTanggalWaktuWIB(c.createdAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCharacter(c.id)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                        title="Hapus karakter"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {c.vocalCharacter} ({c.personality})
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      {c.previewAudioBase64 && (
                        <button
                          type="button"
                          onClick={() => new Audio(`data:audio/wav;base64,${c.previewAudioBase64}`).play()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          <Play className="w-3 h-3 text-sky-500" />
                          Putar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUseCharacterInTts(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
                      >
                        <Sparkles className="w-3 h-3" />
                        Pakai di TTS Studio
                      </button>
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
