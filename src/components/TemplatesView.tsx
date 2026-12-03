import React, { useMemo, useState } from 'react';
import { ArrowRight, LayoutTemplate, Search } from 'lucide-react';
import type { DraftPresetPayload, OfficialVoice, StudioTemplate } from '../types';
import { EMOTIONS, SPEAKING_STYLES, STUDIO_TEMPLATES } from '../lib/constants';

interface TemplatesViewProps {
  voices: OfficialVoice[];
  onApplyTemplate: (targetSection: StudioTemplate['targetSection'], payload: DraftPresetPayload) => void;
}

export const TemplatesView: React.FC<TemplatesViewProps> = ({ voices, onApplyTemplate }) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [customOverrides, setCustomOverrides] = useState<
    Record<string, { voiceName?: string; style?: string; emotion?: string }>
  >({});

  const categories = useMemo(
    () => ['Semua', ...STUDIO_TEMPLATES.map((t) => t.categoryLabel)],
    []
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return STUDIO_TEMPLATES.filter((t) => {
      if (selectedCategory !== 'Semua' && t.categoryLabel !== selectedCategory) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.categoryLabel.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.sampleScript.toLowerCase().includes(q)
      );
    });
  }, [search, selectedCategory]);

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Template Center (15 Format Produksi)</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Pilih template siap pakai untuk berita, dokumenter, dongeng, iklan, hingga drama audio, lalu sesuaikan suara dan gaya sebelum membuka studio.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari template (Berita, Dokumenter, Dongeng, Iklan...)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2.5 text-sm"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              Kategori: {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((tpl) => {
          const ov = customOverrides[tpl.id] || {};
          const activeVoice = ov.voiceName || tpl.voiceName;
          const activeStyle = ov.style || tpl.style;
          const activeEmotion = ov.emotion || tpl.emotion;

          return (
            <div
              key={tpl.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-sky-600 dark:text-sky-400">{tpl.categoryLabel}</span>
                    <LayoutTemplate className="w-4 h-4 text-slate-400" />
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">{tpl.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300 italic line-clamp-3">
                  "{tpl.sampleScript}"
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={activeVoice}
                    onChange={(e) =>
                      setCustomOverrides((prev) => ({
                        ...prev,
                        [tpl.id]: { ...ov, voiceName: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-[11px]"
                    title="Ubah suara"
                  >
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={activeStyle}
                    onChange={(e) =>
                      setCustomOverrides((prev) => ({
                        ...prev,
                        [tpl.id]: { ...ov, style: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-[11px]"
                    title="Ubah gaya"
                  >
                    {SPEAKING_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <select
                    value={activeEmotion}
                    onChange={(e) =>
                      setCustomOverrides((prev) => ({
                        ...prev,
                        [tpl.id]: { ...ov, emotion: e.target.value },
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-[11px]"
                    title="Ubah emosi"
                  >
                    {EMOTIONS.map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onApplyTemplate(tpl.targetSection, {
                    title: tpl.title,
                    script: tpl.sampleScript,
                    voiceName: activeVoice,
                    model: tpl.model,
                    style: activeStyle,
                    emotion: activeEmotion,
                    language: tpl.language,
                  })
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
              >
                Gunakan Template
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
