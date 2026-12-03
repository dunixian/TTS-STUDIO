import React, { useState } from 'react';
import { Loader2, Megaphone, Sparkles, Volume2 } from 'lucide-react';
import type { AudioProject, OfficialVoice } from '../types';
import { generateAdDrafts, generateTts, type AdDraftResponse } from '../lib/api';
import { AudioPlayerBar } from './AudioPlayerBar';

interface AdsStudioViewProps {
  voices: OfficialVoice[];
  onSaveProject: (project: AudioProject) => Promise<void>;
  onOpenInEditor: (project: AudioProject) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

const AD_TYPES = [
  'Iklan radio',
  'Iklan tempat wisata',
  'Promosi produk',
  'Promosi toko',
  'Promosi restoran',
  'Pengumuman event',
  'Promosi WhatsApp',
  'Iklan layanan masyarakat',
  'Promosi media sosial',
] as const;

const AD_TONES = ['Formal', 'Ceria', 'Persuasif', 'Dramatis', 'Santai', 'Enerjik'] as const;

export const AdsStudioView: React.FC<AdsStudioViewProps> = ({
  voices,
  onSaveProject,
  onOpenInEditor,
  onNotify,
}) => {
  const [adType, setAdType] = useState<string>('Iklan radio');
  const [businessName, setBusinessName] = useState('');
  const [productName, setProductName] = useState('');
  const [highlights, setHighlights] = useState('');
  const [price, setPrice] = useState('');
  const [promo, setPromo] = useState('');
  const [address, setAddress] = useState('');
  const [contact, setContact] = useState('');
  const [audience, setAudience] = useState('Masyarakat umum dan keluarga');
  const [tone, setTone] = useState<string>('Persuasif');
  const [selectedDuration, setSelectedDuration] = useState<number>(30);

  const [voiceName, setVoiceName] = useState('Fenrir');
  const [versions, setVersions] = useState<AdDraftResponse['versions']>([]);
  const [activeScript, setActiveScript] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [audioBase64, setAudioBase64] = useState('');
  const [durationSec, setDurationSec] = useState(0);

  const handleGenerateScripts = async () => {
    if (!businessName.trim() || !productName.trim()) {
      onNotify('warning', 'Lengkapi data wajib', 'Nama bisnis dan nama produk/layanan wajib diisi.');
      return;
    }

    setIsDrafting(true);
    try {
      const res = await generateAdDrafts({
        adType,
        businessName,
        productName,
        highlights,
        price,
        promo,
        address,
        contact,
        audience,
        tone,
      });
      setVersions(res.versions || []);
      const match = res.versions?.find((v) => v.durationSec === selectedDuration) || res.versions?.[0];
      if (match) {
        setActiveScript(match.script);
      }
      onNotify(
        'success',
        '4 variasi naskah iklan berhasil dibuat',
        res.fallbackUsed
          ? `Dialihkan otomatis ke model ${res.usedModel}. Seluruh fakta mengikuti data yang Anda masukkan.`
          : 'Seluruh fakta mengikuti data yang Anda masukkan.'
      );
    } catch (err) {
      onNotify('error', 'Gagal menyusun naskah iklan', err instanceof Error ? err.message : undefined);
    } finally {
      setIsDrafting(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!activeScript.trim()) {
      onNotify('warning', 'Naskah iklan masih kosong');
      return;
    }
    setIsGeneratingAudio(true);
    try {
      const res = await generateTts({
        text: activeScript,
        model: 'gemini-3.8-flash-tts',
        voiceName,
        language: 'Bahasa Indonesia',
        style: tone === 'Enerjik' || tone === 'Ceria' ? 'Energetic' : tone === 'Formal' ? 'Professional' : 'Motivational',
        emotion: tone === 'Ceria' ? 'Bahagia' : tone === 'Dramatis' ? 'Serius' : 'Meyakinkan',
      });
      setAudioBase64(res.audioBase64);
      setDurationSec(res.durationSec);
      await onSaveProject(buildProject(res.audioBase64, res.durationSec));
      onNotify(
        'success',
        'Audio iklan profesional berhasil dibuat dan disimpan',
        res.fallbackUsed ? `Model utama sibuk — dialihkan otomatis ke ${res.model}.` : undefined
      );
    } catch (err) {
      onNotify('error', 'Gagal menghasilkan suara iklan', err instanceof Error ? err.message : undefined);
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const buildProject = (audio: string, dur: number): AudioProject => {
    const now = Date.now();
    return {
      id: `ads-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${adType} - ${businessName || productName || 'Promosi'}`,
      category: 'ads',
      script: activeScript,
      voiceName,
      model: 'gemini-3.8-flash-tts',
      style: tone,
      settings: {
        language: 'Bahasa Indonesia',
        voiceName,
        style: tone,
        emotion: 'Meyakinkan',
        speed: 'Normal',
        intonation: 'Tegas & Menekankan',
        pitch: 'Normal',
        pauseSetting: 'Singkat',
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
      metadata: { adType, businessName, productName, tone, selectedDuration },
    };
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Advertisement & Promotion Studio</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Buat naskah iklan 15–60 detik berbasis data faktual bisnis Anda dan ubah menjadi suara penyiar komersial.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Form Inputs */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Jenis Iklan
              </label>
              <select
                value={adType}
                onChange={(e) => setAdType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                {AD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Gaya Iklan
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                {AD_TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Bisnis *
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Contoh: Kedai Kopi Nusantara"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Produk / Acara *
              </label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Contoh: Paket Kopi Gula Aren"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Keunggulan Utama
            </label>
            <textarea
              rows={2}
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="Contoh: Biji kopi arabika segar, diseduh langsung, tempat nyaman..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Harga (Opsional)
              </label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Contoh: Rp 25.000"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Promo (Opsional)
              </label>
              <input
                type="text"
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                placeholder="Contoh: Beli 2 gratis 1"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Alamat (Opsional)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Merdeka No. 10"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kontak / WhatsApp (Opsional)
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target Pendengar
            </label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerateScripts}
            disabled={isDrafting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {isDrafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4 text-sky-400" />}
            {isDrafting ? 'Menyusun Variasi Naskah...' : 'Buat Naskah Iklan (15s, 30s, 45s, 60s)'}
          </button>
        </div>

        {/* Script Versions & Audio Generation */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[15, 30, 45, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setSelectedDuration(sec);
                      const found = versions.find((v) => v.durationSec === sec);
                      if (found) setActiveScript(found.script);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors ${
                      selectedDuration === sec
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sec} Detik
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-slate-400" />
                <select
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.character})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={8}
              value={activeScript}
              onChange={(e) => setActiveScript(e.target.value)}
              placeholder="Naskah iklan akan muncul di sini setelah dibuat, atau ketik naskah iklan Anda langsung..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 text-sm leading-relaxed"
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleGenerateVoiceover}
                disabled={isGeneratingAudio}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-60"
              >
                {isGeneratingAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isGeneratingAudio ? 'Menghasilkan Suara Iklan...' : 'Generate Suara Iklan (Gemini TTS)'}
              </button>
            </div>
          </div>

          {audioBase64 && (
            <AudioPlayerBar
              title={`${adType} - ${businessName || productName || 'Iklan'}`}
              audioBase64={audioBase64}
              script={activeScript}
              subtitle={`${voiceName} · ${tone} · Target ${selectedDuration} dtk`}
              onOpenInEditor={() => onOpenInEditor(buildProject(audioBase64, durationSec))}
            />
          )}
        </div>
      </div>
    </div>
  );
};
