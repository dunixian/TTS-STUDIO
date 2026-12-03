import React, { useState } from 'react';
import { Check, Download, Palette, Server, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { OfficialVoice, StudioSettings, TtsModelInfo } from '../types';
import { LANGUAGES, STUDIO_THEMES } from '../lib/constants';
import {
  clearAllStudioData,
  exportFullBackup,
  restoreFullBackup,
  type StudioBackupPayload,
} from '../lib/db';
import { downloadJsonMetadata } from '../lib/audio';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  settings: StudioSettings;
  models: TtsModelInfo[];
  voices: OfficialVoice[];
  onUpdateSettings: (next: StudioSettings) => Promise<void>;
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, description?: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  models,
  voices,
  onUpdateSettings,
  onDataChanged,
  onNotify,
}) => {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleExportBackup = async () => {
    setIsBackingUp(true);
    try {
      const payload = await exportFullBackup();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJsonMetadata(payload, `backup-suara-ai-studio-${stamp}`);
      onNotify(
        'success',
        'Backup JSON lengkap berhasil diunduh',
        `${payload.projects.length} proyek audio dan ${payload.voiceCharacters.length} karakter suara disertakan.`
      );
    } catch (err) {
      onNotify('error', 'Gagal membuat backup', err instanceof Error ? err.message : undefined);
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleImportRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudioBackupPayload;
      const summary = await restoreFullBackup(parsed);
      await onDataChanged();
      onNotify(
        'success',
        'Restore data berhasil',
        `${summary.projectsCount} proyek dan ${summary.charactersCount} karakter suara dipulihkan.`
      );
    } catch (err) {
      onNotify('error', 'Gagal memulihkan backup', err instanceof Error ? err.message : undefined);
    } finally {
      setIsRestoring(false);
      e.target.value = '';
    }
  };

  const handleDownloadCpanelEnvTemplate = () => {
    const content = [
      '# Template Environment (.env) untuk cPanel Node.js App - SUARA AI STUDIO',
      'NODE_ENV=production',
      'PORT=3000',
      'GEMINI_API_KEY=ISI_API_KEY_GEMINI_GRATIS_ANDA_DI_SINI',
      '',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'env-cpanel-template.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(
      'info',
      'Template .env cPanel diunduh',
      'Ubah namanya menjadi .env di server cPanel atau isi langsung di panel Environment Variables cPanel.'
    );
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-5 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Pengaturan, Tema & Deploy cPanel</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Pilih salah satu dari 4 tema studio, atur default model gratis auto-failover, backup JSON, dan panduan deploy siap pakai ke cPanel.
        </p>
      </div>

      {/* 4 Studio Themes + Defaults */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-sky-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">4 Tema Studio & Preferensi Default</h2>
        </div>

        <div className="space-y-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Pilih Tema Antarmuka (4 Pilihan)</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Seluruh panel, tombol aksen, dan kontras teks langsung menyesuaikan tema pilihan Anda.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {STUDIO_THEMES.map((t) => {
              const active = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                  className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-sky-500 bg-sky-500/10 ring-1 ring-sky-500'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span
                    className="w-8 h-8 rounded-lg border border-slate-400/40 shrink-0 mt-0.5"
                    style={{
                      background: `linear-gradient(135deg, ${t.swatchBg} 45%, ${t.swatchCard} 45%, ${t.swatchCard} 68%, ${t.swatchAccent} 68%)`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{t.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-sky-500 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{t.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Model TTS Default (Gratis + Auto-Failover)
            </label>
            <select
              value={settings.defaultModel}
              onChange={(e) => onUpdateSettings({ ...settings, defaultModel: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Suara Default
            </label>
            <select
              value={settings.defaultVoice}
              onChange={(e) => onUpdateSettings({ ...settings, defaultVoice: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.gender})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Bahasa Default
            </label>
            <select
              value={settings.defaultLanguage}
              onChange={(e) => onUpdateSettings({ ...settings, defaultLanguage: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.autoSaveProjects}
            onChange={(e) => onUpdateSettings({ ...settings, autoSaveProjects: e.target.checked })}
            className="accent-sky-500 w-4 h-4"
          />
          <span>Simpan otomatis setiap audio yang berhasil di-generate ke Audio Library (IndexedDB)</span>
        </label>
      </div>

      {/* cPanel Self-Hosting Deployment Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-sky-500 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Deploy ke Hosting cPanel Sendiri (Siap Pakai)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bundel produksi tunggal tanpa konfigurasi rumit melalui fitur Setup Node.js App di cPanel.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadCpanelEnvTemplate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-sky-500" />
            Unduh Template .env cPanel
          </button>
        </div>

        <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-decimal pl-5">
          <li>
            <strong>Build Proyek:</strong> Jalankan <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">npm run build</code>. Perintah ini otomatis membuat folder <code className="font-mono">dist/</code> (frontend) dan file server tunggal <code className="font-mono">cpanel-server.mjs</code>.
          </li>
          <li>
            <strong>Unggah ke cPanel:</strong> Unggah folder <code className="font-mono">dist/</code>, file <code className="font-mono">cpanel-server.mjs</code>, dan <code className="font-mono">package.json</code> ke direktori aplikasi Anda di cPanel File Manager.
          </li>
          <li>
            <strong>Setup Node.js App di cPanel:</strong> Pilih versi Node.js 18/20/22, atur <strong>Application startup file</strong> ke <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">cpanel-server.mjs</code>, pilih <strong>Application mode: Production</strong>, lalu klik <em>Create / Save</em>.
          </li>
          <li>
            <strong>Isi API Key & Jalankan:</strong> Tambahkan Environment Variable <code className="font-mono">GEMINI_API_KEY</code> di panel cPanel (atau simpan sebagai file <code className="font-mono">.env</code> di folder aplikasi), klik <strong>Run NPM Install</strong>, lalu klik <strong>Restart</strong>. Endpoint cek kesehatan tersedia di <code className="font-mono">/api/health</code>.
          </li>
        </ol>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Backup & Restore Data Lokal</h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Ekspor seluruh proyek, naskah, karakter suara kustom, preferensi, dan file audio WAV ke dalam satu file JSON untuk cadangan atau pemindahan antarperangkat.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={isBackingUp}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {isBackingUp ? 'Menyiapkan Backup...' : 'Ekspor Backup Lengkap (JSON + Audio)'}
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-4 h-4 text-sky-500" />
            {isRestoring ? 'Memulihkan...' : 'Pulihkan dari File Backup JSON'}
            <input type="file" accept=".json" onChange={handleImportRestore} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 sm:ml-auto"
          >
            <Trash2 className="w-4 h-4" />
            Hapus Semua Data Lokal
          </button>
        </div>
      </div>

      {/* Security & Ethics */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Keamanan, Auto-Failover & Etika Audio AI</h2>
        </div>

        <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <strong>Keamanan Kunci API:</strong> Kunci Gemini API dikelola sepenuhnya di sisi server melalui environment variable (AI Studio Secrets atau <code className="font-mono">.env</code> cPanel) dan tidak pernah disimpan di browser.
          </li>
          <li>
            <strong>Model Gratis + Perpindahan Otomatis:</strong> Pembuatan konsep, naskah, dan sintesis suara hanya memakai model Gemini tingkat gratis yang tersedia dan otomatis berpindah ke model cadangan bila terjadi <em>high demand</em>, batas laju, atau timeout.
          </li>
          <li>
            <strong>Penyimpanan Lokal Privat:</strong> Seluruh proyek, naskah, dan hasil audio disimpan secara lokal di IndexedDB browser Anda tanpa dibagikan ke pihak ketiga.
          </li>
          <li>
            <strong>Etika Suara Sintetis:</strong> Seluruh audio yang dihasilkan adalah suara sintetis AI, bukan rekaman manusia asli. Fitur perancangan suara hanya boleh digunakan untuk karakter fiktif atau suara yang memiliki izin eksplisit.
          </li>
        </ul>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Hapus Seluruh Data Studio?"
        description="Seluruh proyek audio, karakter suara, riwayat aktivitas, dan favorit di IndexedDB browser ini akan dihapus permanen. Pastikan Anda sudah mengunduh Backup JSON terlebih dahulu."
        confirmLabel="Ya, Hapus Semua"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          await clearAllStudioData();
          await onDataChanged();
          setConfirmClearOpen(false);
          onNotify('info', 'Seluruh data lokal berhasil dibersihkan');
        }}
      />
    </div>
  );
};
