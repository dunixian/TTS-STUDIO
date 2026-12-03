import React, { useMemo, useState } from 'react';
import { Heart, Loader2, Play, Search, Square, UserCheck, Volume2 } from 'lucide-react';
import type { OfficialVoice, VoiceCharacter } from '../types';
import { generateTts } from '../lib/api';
import { base64WavToObjectUrl } from '../lib/audio';

interface VoiceLibraryViewProps {
  voices: OfficialVoice[];
  customCharacters: VoiceCharacter[];
  favoriteVoiceIds: string[];
  onToggleFavoriteVoice: (voiceId: string) => void;
  onUseVoiceInStudio: (voiceId: string, character?: VoiceCharacter) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const CATEGORIES = [
  'Semua',
  'Suara Pria',
  'Suara Wanita',
  'Narator',
  'Penyiar',
  'Karakter',
  'Suara Profesional',
  'Suara Anak',
  'Favorit',
  'Karakter Kustom',
] as const;

export const VoiceLibraryView: React.FC<VoiceLibraryViewProps> = ({
  voices,
  customCharacters,
  favoriteVoiceIds,
  onToggleFavoriteVoice,
  onUseVoiceInStudio,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [sampleText, setSampleText] = useState(
    'Halo, selamat datang di Suara AI Studio. Saya siap membantu menyuarakan naskah Anda secara alami.'
  );
  const [previewCache, setPreviewCache] = useState<Record<string, string>>({});
  const [loadingVoiceId, setLoadingVoiceId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  const filteredVoices = useMemo(() => {
    const q = search.toLowerCase().trim();
    return voices.filter((v) => {
      if (selectedCategory === 'Favorit' && !favoriteVoiceIds.includes(v.id)) return false;
      if (selectedCategory === 'Suara Anak') return false; // Official Gemini prebuilt list does not expose a native child voice
      if (selectedCategory === 'Karakter Kustom') return false;
      if (
        selectedCategory !== 'Semua' &&
        selectedCategory !== 'Favorit' &&
        !v.categories.includes(selectedCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.character.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.recommendedFor.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [voices, selectedCategory, favoriteVoiceIds, search]);

  const filteredCustom = useMemo(() => {
    if (selectedCategory !== 'Semua' && selectedCategory !== 'Karakter Kustom') return [];
    const q = search.toLowerCase().trim();
    return customCharacters.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.vocalCharacter.toLowerCase().includes(q) ||
        c.personality.toLowerCase().includes(q)
      );
    });
  }, [customCharacters, selectedCategory, search]);

  const stopAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    setPlayingId(null);
  };

  const playBase64 = (id: string, base64: string) => {
    stopAudio();
    const url = base64WavToObjectUrl(base64, 'audio/wav');
    const el = new Audio(url);
    el.onended = () => {
      setPlayingId(null);
      URL.revokeObjectURL(url);
    };
    el.play();
    setAudioEl(el);
    setPlayingId(id);
  };

  const handlePreviewVoice = async (voice: OfficialVoice) => {
    if (playingId === voice.id) {
      stopAudio();
      return;
    }

    const cacheKey = `${voice.id}::${sampleText.trim()}`;
    if (previewCache[cacheKey]) {
      playBase64(voice.id, previewCache[cacheKey]);
      return;
    }

    setLoadingVoiceId(voice.id);
    try {
      const res = await generateTts({
        text: sampleText.trim() || 'Halo, ini adalah pratinjau suara resmi Gemini TTS.',
        model: 'gemini-3.8-flash-lite-tts',
        voiceName: voice.id,
        language: 'Bahasa Indonesia',
        style: 'Natural',
        emotion: 'Tenang',
      });
      setPreviewCache((prev) => ({ ...prev, [cacheKey]: res.audioBase64 }));
      playBase64(voice.id, res.audioBase64);
    } catch (err) {
      onNotify(
        'error',
        `Gagal memutar contoh suara ${voice.name}`,
        err instanceof Error ? err.message : 'Terjadi kesalahan API.'
      );
    } finally {
      setLoadingVoiceId(null);
    }
  };

  const handlePreviewCustom = async (char: VoiceCharacter) => {
    if (playingId === char.id) {
      stopAudio();
      return;
    }
    if (char.previewAudioBase64) {
      playBase64(char.id, char.previewAudioBase64);
      return;
    }
    setLoadingVoiceId(char.id);
    try {
      const res = await generateTts({
        text: char.sampleText || sampleText,
        model: 'gemini-3.8-flash-tts',
        voiceName: char.baseVoiceId,
        language: 'Bahasa Indonesia',
        style: 'Natural',
        emotion: 'Tenang',
        voiceCharacterPrompt: char.compiledStylePrompt,
      });
      playBase64(char.id, res.audioBase64);
    } catch (err) {
      onNotify('error', 'Gagal memutar suara karakter', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingVoiceId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Perpustakaan Suara (Voice Library)</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Daftar suara resmi Gemini TTS beserta karakter vokal, dukungan bahasa, dan pratinjau audio langsung dari API.
        </p>
      </div>

      {/* Search & Sample Text */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama suara, karakter vokal, atau kegunaan..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
        <div>
          <input
            type="text"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="Teks contoh untuk tombol Preview suara..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 p-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {selectedCategory === 'Suara Anak' && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-5">
          <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Status Suara Anak Resmi pada Gemini TTS
          </h3>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            Konfigurasi voice bawaan resmi Gemini TTS saat ini menyediakan profil suara pria dan wanita dewasa (Kore, Puck, Charon, Fenrir, Zephyr, Aoede, Leda, Orus) tanpa preset voice anak khusus. Sebagai alternatif realistis, gunakan fitur <strong>Voice Character Designer</strong> dengan model <code>gemini-3.8-flash-tts</code> untuk merancang persona suara bernada tinggi, ceria, dan muda.
          </p>
        </div>
      )}

      {/* Official Voices Grid */}
      {filteredVoices.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVoices.map((voice) => {
            const isFav = favoriteVoiceIds.includes(voice.id);
            const isLoading = loadingVoiceId === voice.id;
            const isPlaying = playingId === voice.id;

            return (
              <div
                key={voice.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-sky-500" />
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{voice.name}</h3>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {voice.gender} <span aria-hidden="true">·</span> {voice.character}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteVoice(voice.id)}
                      className={`p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                        isFav ? 'text-rose-500' : 'text-slate-400'
                      }`}
                      title={isFav ? 'Hapus dari favorit' : 'Tambah ke favorit'}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {voice.description}
                  </p>

                  <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">Cocok untuk:</span>{' '}
                      {voice.recommendedFor.join(' · ')}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700 dark:text-slate-300">Bahasa:</span>{' '}
                      {voice.supportedLanguages.join(', ')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handlePreviewVoice(voice)}
                    disabled={isLoading}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Memuat Suara...
                      </>
                    ) : isPlaying ? (
                      <>
                        <Square className="w-3.5 h-3.5 text-rose-500" />
                        Hentikan
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-sky-500" />
                        Preview Asli
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onUseVoiceInStudio(voice.id)}
                    className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    Gunakan
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Voice Characters Section */}
      {filteredCustom.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Karakter Suara Kustom (Voice Character Designer)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredCustom.map((char) => (
              <div
                key={char.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-500" />
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{char.name}</h3>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Basis: {char.baseVoiceId} · {char.ageDescription} · {char.pitch}
                  </div>
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {char.vocalCharacter} — {char.personality}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handlePreviewCustom(char)}
                    disabled={loadingVoiceId === char.id}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {loadingVoiceId === char.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : playingId === char.id ? (
                      <Square className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-sky-500" />
                    )}
                    {playingId === char.id ? 'Hentikan' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseVoiceInStudio(char.baseVoiceId, char)}
                    className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium whitespace-nowrap"
                  >
                    Gunakan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
